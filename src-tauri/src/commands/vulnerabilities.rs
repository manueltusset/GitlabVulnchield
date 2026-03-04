use tauri::State;

use crate::error::VulnShieldError;
use crate::models::filter::{FilterParams, PaginatedResult};
use crate::models::vulnerability::{VulnDetail, VulnSummary};
use crate::state::AppState;

#[tauri::command]
pub fn list_vulnerabilities(
    state: State<'_, AppState>,
    params: FilterParams,
) -> Result<PaginatedResult<VulnSummary>, VulnShieldError> {
    let db = state.db.lock();
    db.query(&params)
}

#[tauri::command]
pub async fn get_vulnerability_detail(
    state: State<'_, AppState>,
    gitlab_id: String,
) -> Result<VulnDetail, VulnShieldError> {
    tracing::info!("Fetching vulnerability detail for: {}", gitlab_id);

    // Extrai dados do client antes de dropar o guard (parking_lot nao e Send)
    let (graphql_url, token) = {
        let client_guard = state.gitlab_client.read();
        let client = client_guard
            .as_ref()
            .ok_or_else(|| VulnShieldError::SettingsNotConfigured("GitLab not configured".into()))?;
        (client.graphql_url(), client.token.clone())
    };

    let body = serde_json::json!({
        "query": crate::gitlab::queries::VULNERABILITY_DETAIL_QUERY,
        "variables": { "id": gitlab_id },
    });

    let http = reqwest::Client::new();
    let resp = http
        .post(&graphql_url)
        .header("Authorization", format!("Bearer {}", token))
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(VulnShieldError::GitLabApi(format!("HTTP error: {}", text)));
    }

    let text = resp.text().await?;
    tracing::debug!("Detail response (first 500 chars): {}", &text[..text.len().min(500)]);

    let gql_resp: crate::gitlab::types::GraphQLResponse<
        crate::gitlab::types::VulnerabilityDetailData,
    > = match serde_json::from_str(&text) {
        Ok(v) => v,
        Err(e) => {
            tracing::error!("Failed to parse detail response: {}", e);
            tracing::error!("Raw response: {}", &text[..text.len().min(2000)]);
            return Err(VulnShieldError::GitLabApi(format!("Parse error: {}", e)));
        }
    };

    if let Some(errors) = &gql_resp.errors {
        if !errors.is_empty() {
            let msgs: Vec<&str> = errors.iter().map(|e| e.message.as_str()).collect();
            tracing::error!("GraphQL errors: {:?}", msgs);
            return Err(VulnShieldError::GitLabApi(msgs.join(", ")));
        }
    }

    let node = gql_resp
        .data
        .and_then(|d| d.vulnerability)
        .ok_or_else(|| {
            tracing::error!("Vulnerability not found for gitlab_id: {}", gitlab_id);
            VulnShieldError::NotFound("Vulnerability not found".into())
        })?;

    Ok(node_to_detail(node))
}

fn node_to_detail(node: crate::gitlab::types::VulnerabilityNode) -> VulnDetail {
    use crate::models::vulnerability::*;

    let project = node.project.as_ref();
    let project_id = project
        .map(|p| p.id.rsplit('/').next().and_then(|s| s.parse().ok()).unwrap_or(0))
        .unwrap_or(0);

    let (file, line, class, method) = extract_detail_location(&node.location);

    VulnDetail {
        id: 0,
        gitlab_id: node.id,
        title: node.title,
        description: node.description,
        severity: parse_enum_or(&node.severity, Severity::Unknown),
        state: parse_enum_or(&node.state, VulnState::Detected),
        report_type: parse_report_type_str(&node.report_type),
        confidence: Confidence::Unknown,
        scanner_name: node.scanner.map(|s| s.name).unwrap_or_default(),
        project_id,
        project_name: project.map(|p| p.name.clone()).unwrap_or_default(),
        project_full_path: project.map(|p| p.full_path.clone()).unwrap_or_default(),
        location_file: file,
        location_line: line,
        location_class: class,
        location_method: method,
        detected_at: parse_ts(node.detected_at.as_deref()),
        resolved_at: node.resolved_at.as_deref().map(|t| parse_ts(Some(t))),
        dismissed_at: node.dismissed_at.as_deref().map(|t| parse_ts(Some(t))),
        dismissed_reason: node.dismissal_reason.as_deref().map(parse_dismissal),
        solution: node.solution,
        epss_score: None,
        kev: false,
        identifiers: node
            .identifiers
            .unwrap_or_default()
            .into_iter()
            .map(|i| Identifier {
                name: i.name.into(),
                external_type: i.external_type.into(),
                external_id: i.external_id.into(),
                url: i.url,
            })
            .collect(),
        links: node
            .links
            .unwrap_or_default()
            .into_iter()
            .map(|l| VulnLink {
                name: l.name,
                url: l.url,
            })
            .collect(),
        notes: node
            .notes
            .map(|n| {
                n.nodes
                    .into_iter()
                    .map(|note| VulnNote {
                        body: note.body,
                        author: note.author.name,
                        created_at: note.created_at,
                    })
                    .collect()
            })
            .unwrap_or_default(),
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
        issue_iids: node
            .issue_links
            .map(|l| {
                l.nodes
                    .into_iter()
                    .filter_map(|n| n.issue.iid.parse().ok())
                    .collect()
            })
            .unwrap_or_default(),
        mr_iids: node
            .merge_requests
            .map(|l| {
                l.nodes
                    .into_iter()
                    .filter_map(|n| n.iid.parse().ok())
                    .collect()
            })
            .unwrap_or_default(),
    }
}

fn extract_detail_location(
    location: &Option<serde_json::Value>,
) -> (String, Option<u32>, Option<String>, Option<String>) {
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
            let class = loc.get("class").and_then(|v| v.as_str()).map(String::from);
            let method = loc.get("method").and_then(|v| v.as_str()).map(String::from);
            (file, line, class, method)
        }
        None => (String::new(), None, None, None),
    }
}

fn parse_enum_or<T: serde::de::DeserializeOwned>(s: &str, default: T) -> T {
    serde_json::from_value(serde_json::Value::String(s.to_lowercase()))
        .unwrap_or(default)
}

fn parse_report_type_str(s: &str) -> crate::models::vulnerability::ReportType {
    use crate::models::vulnerability::ReportType;
    match s.to_uppercase().as_str() {
        "SAST" => ReportType::Sast,
        "SECRET_DETECTION" => ReportType::SecretDetection,
        "DEPENDENCY_SCANNING" => ReportType::DependencyScanning,
        "CONTAINER_SCANNING" => ReportType::ContainerScanning,
        "DAST" => ReportType::Dast,
        _ => ReportType::Other,
    }
}

fn parse_dismissal(s: &str) -> crate::models::vulnerability::DismissalReason {
    use crate::models::vulnerability::DismissalReason;
    match s.to_uppercase().as_str() {
        "FALSE_POSITIVE" => DismissalReason::FalsePositive,
        "ACCEPTABLE_RISK" => DismissalReason::AcceptableRisk,
        "MITIGATING_CONTROL" => DismissalReason::MitigatingControl,
        "USED_IN_TESTS" => DismissalReason::UsedInTests,
        _ => DismissalReason::NotApplicable,
    }
}

fn parse_ts(ts: Option<&str>) -> i64 {
    ts.and_then(|s| chrono::DateTime::parse_from_rfc3339(s).ok())
        .map(|dt| dt.timestamp())
        .unwrap_or(0)
}
