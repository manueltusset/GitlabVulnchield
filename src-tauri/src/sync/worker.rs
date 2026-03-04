use std::sync::Arc;
use std::time::Duration;

use compact_str::CompactString;
use parking_lot::{Mutex, RwLock};
use tauri::{AppHandle, Emitter};

use crate::error::VulnShieldError;
use crate::gitlab::client::GitLabClient;
use crate::gitlab::pagination::VulnPage;
use crate::gitlab::types::VulnerabilityNode;
use crate::models::sync::{GroupSyncInfo, GroupSyncStatus, SyncPhase, SyncStatus};
use crate::models::vulnerability::*;
use crate::store::db::VulnDb;

const MAX_RETRIES: u32 = 3;
const BASE_RETRY_DELAY_SECS: u64 = 5;

pub struct SyncWorker {
    db: Arc<Mutex<VulnDb>>,
    client: Arc<GitLabClient>,
    status: Arc<RwLock<SyncStatus>>,
    app_handle: AppHandle,
    synced_groups: Vec<String>,
}

impl SyncWorker {
    pub fn new(
        db: Arc<Mutex<VulnDb>>,
        client: Arc<GitLabClient>,
        status: Arc<RwLock<SyncStatus>>,
        app_handle: AppHandle,
        synced_groups: Vec<String>,
    ) -> Self {
        Self {
            db,
            client,
            status,
            app_handle,
            synced_groups,
        }
    }

    pub async fn run(self, sync_interval_secs: u64) {
        tracing::info!("Sync worker started");

        let needs_full = {
            let status = self.status.read();
            match status.last_full_sync {
                Some(ts) => {
                    let age_hours = (chrono::Utc::now().timestamp() - ts) / 3600;
                    age_hours > 6
                }
                None => true,
            }
        };

        if needs_full {
            if let Err(e) = self.full_sync().await {
                tracing::error!("Full sync failed: {}", e);
                self.set_error(&e.to_string());
            }
        } else {
            tracing::info!("Database is fresh, skipping full sync");
            if let Err(e) = self.incremental_sync().await {
                tracing::error!("Startup incremental sync failed: {}", e);
                self.set_error(&e.to_string());
            }
        }

        let mut interval = tokio::time::interval(Duration::from_secs(sync_interval_secs));
        loop {
            interval.tick().await;
            tracing::debug!("Running incremental sync");
            if let Err(e) = self.incremental_sync().await {
                tracing::error!("Incremental sync failed: {}", e);
                self.set_error(&e.to_string());
            }
        }
    }

    pub async fn full_sync(&self) -> Result<(), VulnShieldError> {
        tracing::info!("Starting full sync");

        let group_paths = self.resolve_groups();
        let total_groups = group_paths.len() as u32;
        let group_infos: Vec<GroupSyncInfo> = group_paths
            .iter()
            .map(|p| GroupSyncInfo {
                path: p.clone(),
                status: GroupSyncStatus::Pending,
                fetched: 0,
                error_message: None,
            })
            .collect();

        {
            let mut status = self.status.write();
            status.phase = SyncPhase::FullSync;
            status.fetched = 0;
            status.total = None;
            status.error_message = None;
            status.current_group_index = 0;
            status.total_groups = total_groups;
            status.retry_attempt = None;
            status.retry_max = None;
            status.failed_groups.clear();
            status.groups = group_infos;
            status.started_at = Some(chrono::Utc::now().timestamp());
        }
        self.emit_status();

        let mut total_fetched: u64 = 0;
        let mut failed_groups: Vec<String> = Vec::new();

        for (idx, group_path) in group_paths.iter().enumerate() {
            {
                let mut status = self.status.write();
                status.current_group = Some(group_path.clone());
                status.current_group_index = (idx + 1) as u32;
                status.retry_attempt = None;
                status.groups[idx].status = GroupSyncStatus::Syncing;
            }
            self.emit_status();

            match self.sync_group(group_path, SyncPhase::FullSync, None, idx).await {
                Ok(fetched) => {
                    total_fetched += fetched;
                    let mut status = self.status.write();
                    status.groups[idx].status = GroupSyncStatus::Completed;
                    status.groups[idx].fetched = fetched;
                }
                Err(e) => {
                    tracing::error!("Group {} failed after retries: {}", group_path, e);
                    failed_groups.push(group_path.clone());
                    let mut status = self.status.write();
                    status.groups[idx].status = GroupSyncStatus::Failed;
                    status.groups[idx].error_message = Some(e.to_string());
                }
            }
            self.emit_status();
        }

        let now = chrono::Utc::now().timestamp();
        let total = {
            let db = self.db.lock();
            db.set_sync_meta("last_full_sync", &now.to_string())?;
            db.total_count().unwrap_or(0)
        };

        {
            let mut status = self.status.write();
            status.last_full_sync = Some(now);
            status.total_in_store = total;
            status.current_group = None;
            status.retry_attempt = None;

            if failed_groups.is_empty() {
                status.phase = SyncPhase::Completed;
                status.error_message = None;
            } else {
                status.phase = SyncPhase::Error;
                status.error_message = Some(format!(
                    "{} group(s) failed: {}",
                    failed_groups.len(),
                    failed_groups.join(", ")
                ));
            }
            status.failed_groups = failed_groups;
        }
        self.emit_status();

        tracing::info!(
            "Full sync completed: {} vulnerabilities from {} groups",
            total_fetched,
            group_paths.len()
        );
        Ok(())
    }

    async fn incremental_sync(&self) -> Result<(), VulnShieldError> {
        let group_paths = self.resolve_groups();
        let total_groups = group_paths.len() as u32;
        let group_infos: Vec<GroupSyncInfo> = group_paths
            .iter()
            .map(|p| GroupSyncInfo {
                path: p.clone(),
                status: GroupSyncStatus::Pending,
                fetched: 0,
                error_message: None,
            })
            .collect();

        {
            let mut status = self.status.write();
            status.phase = SyncPhase::IncrementalSync;
            status.fetched = 0;
            status.total = None;
            status.error_message = None;
            status.current_group_index = 0;
            status.total_groups = total_groups;
            status.retry_attempt = None;
            status.retry_max = None;
            status.failed_groups.clear();
            status.groups = group_infos;
            status.started_at = Some(chrono::Utc::now().timestamp());
        }
        self.emit_status();

        let mut total_fetched: u64 = 0;
        let mut failed_groups: Vec<String> = Vec::new();

        for (idx, group_path) in group_paths.iter().enumerate() {
            {
                let mut status = self.status.write();
                status.current_group = Some(group_path.clone());
                status.current_group_index = (idx + 1) as u32;
                status.retry_attempt = None;
                status.groups[idx].status = GroupSyncStatus::Syncing;
            }
            self.emit_status();

            match self
                .sync_group(group_path, SyncPhase::IncrementalSync, Some(500), idx)
                .await
            {
                Ok(fetched) => {
                    total_fetched += fetched;
                    let mut status = self.status.write();
                    status.groups[idx].status = GroupSyncStatus::Completed;
                    status.groups[idx].fetched = fetched;
                }
                Err(e) => {
                    tracing::error!("Incremental group {} failed: {}", group_path, e);
                    failed_groups.push(group_path.clone());
                    let mut status = self.status.write();
                    status.groups[idx].status = GroupSyncStatus::Failed;
                    status.groups[idx].error_message = Some(e.to_string());
                }
            }
            self.emit_status();
        }

        let now = chrono::Utc::now().timestamp();
        let total = {
            let db = self.db.lock();
            db.set_sync_meta("last_incremental_sync", &now.to_string())?;
            db.total_count().unwrap_or(0)
        };

        {
            let mut status = self.status.write();
            status.last_incremental_sync = Some(now);
            status.total_in_store = total;
            status.current_group = None;
            status.retry_attempt = None;

            if failed_groups.is_empty() {
                status.phase = SyncPhase::Completed;
            } else {
                status.phase = SyncPhase::Error;
                status.error_message = Some(format!(
                    "{} group(s) failed: {}",
                    failed_groups.len(),
                    failed_groups.join(", ")
                ));
            }
            status.failed_groups = failed_groups;
        }
        self.emit_status();

        tracing::debug!("Incremental sync: {} vulnerabilities updated", total_fetched);
        Ok(())
    }

    fn resolve_groups(&self) -> Vec<String> {
        self.synced_groups.clone()
    }

    async fn sync_group(
        &self,
        group_path: &str,
        phase: SyncPhase,
        max_items: Option<u64>,
        group_idx: usize,
    ) -> Result<u64, VulnShieldError> {
        tracing::info!("Syncing group: {}", group_path);

        let mut after: Option<String> = None;
        let mut total_fetched: u64 = 0;

        loop {
            let page = self
                .fetch_page_with_retry(group_path, after.as_deref(), group_idx)
                .await?;

            let count = page.nodes.len() as u64;
            if count == 0 {
                break;
            }
            total_fetched += count;

            let summaries: Vec<VulnSummary> =
                page.nodes.into_iter().map(node_to_summary).collect();

            {
                let mut db = self.db.lock();
                db.upsert_batch(&summaries)?;
            }

            {
                let mut status = self.status.write();
                status.phase = phase;
                status.fetched += count;
                status.error_message = None;
                status.retry_attempt = None;
                status.groups[group_idx].fetched = total_fetched;
                status.groups[group_idx].status = GroupSyncStatus::Syncing;
            }
            self.emit_status();

            let should_stop = !page.has_next_page
                || max_items.map(|m| total_fetched >= m).unwrap_or(false);
            if should_stop {
                break;
            }
            after = page.end_cursor;
        }

        Ok(total_fetched)
    }

    /// Busca uma pagina com retry e backoff exponencial
    async fn fetch_page_with_retry(
        &self,
        group_path: &str,
        after: Option<&str>,
        group_idx: usize,
    ) -> Result<VulnPage, VulnShieldError> {
        for attempt in 0..=MAX_RETRIES {
            match self
                .client
                .fetch_vulnerabilities_page(group_path, after, 100, None)
                .await
            {
                Ok(page) => return Ok(page),
                Err(e) if attempt < MAX_RETRIES => {
                    let delay = BASE_RETRY_DELAY_SECS * 2u64.pow(attempt);
                    tracing::warn!(
                        "Page fetch failed (attempt {}/{}), retrying in {}s: {}",
                        attempt + 1,
                        MAX_RETRIES,
                        delay,
                        e
                    );
                    {
                        let mut status = self.status.write();
                        status.retry_attempt = Some(attempt + 1);
                        status.retry_max = Some(MAX_RETRIES);
                        status.groups[group_idx].status = GroupSyncStatus::Retrying;
                    }
                    self.emit_status();
                    tokio::time::sleep(Duration::from_secs(delay)).await;
                }
                Err(e) => return Err(e),
            }
        }
        unreachable!()
    }

    fn set_error(&self, msg: &str) {
        let total = self.db.lock().total_count().unwrap_or(0);
        let mut status = self.status.write();
        status.phase = SyncPhase::Error;
        status.error_message = Some(msg.to_string());
        status.total_in_store = total;
        drop(status);
        self.emit_status();
    }

    fn emit_status(&self) {
        let status = self.status.read().clone();
        let _ = self.app_handle.emit("sync-progress", &status);
    }
}

fn node_to_summary(node: VulnerabilityNode) -> VulnSummary {
    let (file, line) = extract_location(&node.location);
    let project = node.project.as_ref();
    let project_id = project
        .map(|p| extract_numeric_id(&p.id))
        .unwrap_or(0);

    VulnSummary {
        id: 0,
        gitlab_id: CompactString::new(&node.id),
        title: CompactString::new(&node.title),
        severity: parse_severity(&node.severity),
        state: parse_state(&node.state),
        report_type: parse_report_type(&node.report_type),
        confidence: Confidence::Unknown,
        scanner_name: CompactString::new(
            node.scanner.as_ref().map(|s| s.name.as_str()).unwrap_or("Unknown"),
        ),
        project_id,
        project_name: CompactString::new(
            project.map(|p| p.name.as_str()).unwrap_or("Unknown"),
        ),
        project_full_path: CompactString::new(
            project.map(|p| p.full_path.as_str()).unwrap_or(""),
        ),
        location_file: CompactString::new(&file),
        location_line: line,
        detected_at: parse_timestamp(node.detected_at.as_deref()),
        resolved_at: node.resolved_at.as_deref().map(|t| parse_timestamp(Some(t))),
        dismissed_at: node.dismissed_at.as_deref().map(|t| parse_timestamp(Some(t))),
        dismissed_reason: node.dismissal_reason.as_deref().map(parse_dismissal_reason),
        epss_score: None,
        kev: false,
        has_issue: node
            .issue_links
            .as_ref()
            .map(|l| !l.nodes.is_empty())
            .unwrap_or(false),
        has_mr: node
            .merge_requests
            .as_ref()
            .map(|l| !l.nodes.is_empty())
            .unwrap_or(false),
        identifiers: node
            .identifiers
            .unwrap_or_default()
            .into_iter()
            .map(|i| Identifier {
                name: CompactString::new(&i.name),
                external_type: CompactString::new(&i.external_type),
                external_id: CompactString::new(&i.external_id),
                url: i.url,
            })
            .collect(),
    }
}

fn extract_location(location: &Option<serde_json::Value>) -> (String, Option<u32>) {
    match location {
        Some(loc) => {
            let file = loc
                .get("file")
                .or_else(|| loc.get("image"))
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            let line = loc
                .get("startLine")
                .and_then(|v| v.as_u64())
                .map(|l| l as u32);
            (file, line)
        }
        None => (String::new(), None),
    }
}

fn extract_numeric_id(gid: &str) -> u64 {
    gid.rsplit('/').next().and_then(|s| s.parse().ok()).unwrap_or(0)
}

fn parse_severity(s: &str) -> Severity {
    match s.to_uppercase().as_str() {
        "CRITICAL" => Severity::Critical,
        "HIGH" => Severity::High,
        "MEDIUM" => Severity::Medium,
        "LOW" => Severity::Low,
        "INFO" => Severity::Info,
        _ => Severity::Unknown,
    }
}

fn parse_state(s: &str) -> VulnState {
    match s.to_uppercase().as_str() {
        "DETECTED" => VulnState::Detected,
        "CONFIRMED" => VulnState::Confirmed,
        "DISMISSED" => VulnState::Dismissed,
        "RESOLVED" => VulnState::Resolved,
        _ => VulnState::Detected,
    }
}

fn parse_report_type(s: &str) -> ReportType {
    match s.to_uppercase().as_str() {
        "SAST" => ReportType::Sast,
        "SECRET_DETECTION" => ReportType::SecretDetection,
        "DEPENDENCY_SCANNING" => ReportType::DependencyScanning,
        "CONTAINER_SCANNING" => ReportType::ContainerScanning,
        "DAST" => ReportType::Dast,
        "CLUSTER_IMAGE_SCANNING" => ReportType::ClusterImageScanning,
        "COVERAGE_FUZZING" => ReportType::CoverageFuzzing,
        "API_FUZZING" => ReportType::ApiFuzzing,
        _ => ReportType::Other,
    }
}

fn parse_dismissal_reason(s: &str) -> DismissalReason {
    match s.to_uppercase().as_str() {
        "FALSE_POSITIVE" => DismissalReason::FalsePositive,
        "ACCEPTABLE_RISK" => DismissalReason::AcceptableRisk,
        "MITIGATING_CONTROL" => DismissalReason::MitigatingControl,
        "USED_IN_TESTS" => DismissalReason::UsedInTests,
        "NOT_APPLICABLE" => DismissalReason::NotApplicable,
        _ => DismissalReason::NotApplicable,
    }
}

fn parse_timestamp(ts: Option<&str>) -> i64 {
    ts.and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.timestamp())
        .unwrap_or(0)
}
