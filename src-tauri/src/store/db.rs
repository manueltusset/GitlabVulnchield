use std::collections::HashMap;
use std::path::Path;

use compact_str::CompactString;
use rusqlite::{params, Connection};

use crate::error::VulnShieldError;
use crate::models::filter::{FilterParams, PaginatedResult, SortField, SortOrder};
use crate::models::project::SeverityCounts;
use crate::models::vulnerability::*;

pub struct VulnDb {
    conn: Connection,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct DashboardStats {
    pub total: u64,
    pub by_severity: SeverityCounts,
    pub by_state: HashMap<VulnState, u64>,
    pub by_report_type: HashMap<ReportType, u64>,
    pub by_project: HashMap<u64, ProjectVulnCount>,
    pub new_last_7_days: u64,
    pub kev_count: u64,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ProjectVulnCount {
    pub project_name: String,
    pub counts: SeverityCounts,
}

impl VulnDb {
    pub fn open(path: &Path) -> Result<Self, VulnShieldError> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| VulnShieldError::Database(format!("Create dir: {e}")))?;
        }
        let conn = Connection::open(path)?;
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA foreign_keys = ON;
             PRAGMA cache_size = -8000;
             PRAGMA busy_timeout = 5000;",
        )?;
        let db = Self { conn };
        db.run_migrations()?;
        Ok(db)
    }

    fn run_migrations(&self) -> Result<(), VulnShieldError> {
        self.conn.execute_batch(
            "CREATE TABLE IF NOT EXISTS vulnerabilities (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                gitlab_id TEXT UNIQUE NOT NULL,
                title TEXT NOT NULL,
                severity TEXT NOT NULL,
                state TEXT NOT NULL,
                report_type TEXT NOT NULL,
                confidence TEXT NOT NULL,
                scanner_name TEXT NOT NULL,
                project_id INTEGER NOT NULL,
                project_name TEXT NOT NULL,
                project_full_path TEXT NOT NULL,
                location_file TEXT NOT NULL,
                location_line INTEGER,
                detected_at INTEGER NOT NULL,
                resolved_at INTEGER,
                dismissed_at INTEGER,
                dismissed_reason TEXT,
                epss_score REAL,
                kev INTEGER NOT NULL DEFAULT 0,
                has_issue INTEGER NOT NULL DEFAULT 0,
                has_mr INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS identifiers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                vuln_id INTEGER NOT NULL REFERENCES vulnerabilities(id) ON DELETE CASCADE,
                name TEXT NOT NULL,
                external_type TEXT NOT NULL,
                external_id TEXT NOT NULL,
                url TEXT
            );
            CREATE TABLE IF NOT EXISTS sync_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_vuln_gitlab_id ON vulnerabilities(gitlab_id);
            CREATE INDEX IF NOT EXISTS idx_vuln_severity ON vulnerabilities(severity);
            CREATE INDEX IF NOT EXISTS idx_vuln_state ON vulnerabilities(state);
            CREATE INDEX IF NOT EXISTS idx_vuln_report_type ON vulnerabilities(report_type);
            CREATE INDEX IF NOT EXISTS idx_vuln_project_id ON vulnerabilities(project_id);
            CREATE INDEX IF NOT EXISTS idx_vuln_detected_at ON vulnerabilities(detected_at);
            CREATE INDEX IF NOT EXISTS idx_vuln_kev ON vulnerabilities(kev) WHERE kev = 1;
            CREATE INDEX IF NOT EXISTS idx_ident_vuln_id ON identifiers(vuln_id);",
        )?;
        Ok(())
    }

    // --- Operacoes de escrita ---

    pub fn upsert_batch(&mut self, vulns: &[VulnSummary]) -> Result<(), VulnShieldError> {
        let tx = self.conn.transaction()?;
        {
            let mut upsert = tx.prepare(
                "INSERT INTO vulnerabilities (
                    gitlab_id, title, severity, state, report_type, confidence,
                    scanner_name, project_id, project_name, project_full_path,
                    location_file, location_line, detected_at, resolved_at,
                    dismissed_at, dismissed_reason, epss_score, kev, has_issue, has_mr
                ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19,?20)
                ON CONFLICT(gitlab_id) DO UPDATE SET
                    title=excluded.title, severity=excluded.severity, state=excluded.state,
                    report_type=excluded.report_type, confidence=excluded.confidence,
                    scanner_name=excluded.scanner_name, project_id=excluded.project_id,
                    project_name=excluded.project_name, project_full_path=excluded.project_full_path,
                    location_file=excluded.location_file, location_line=excluded.location_line,
                    detected_at=excluded.detected_at, resolved_at=excluded.resolved_at,
                    dismissed_at=excluded.dismissed_at, dismissed_reason=excluded.dismissed_reason,
                    epss_score=excluded.epss_score, kev=excluded.kev,
                    has_issue=excluded.has_issue, has_mr=excluded.has_mr
                RETURNING id",
            )?;
            let mut del_ident = tx.prepare("DELETE FROM identifiers WHERE vuln_id = ?")?;
            let mut ins_ident = tx.prepare(
                "INSERT INTO identifiers (vuln_id, name, external_type, external_id, url)
                 VALUES (?1,?2,?3,?4,?5)",
            )?;

            for vuln in vulns {
                let vuln_id: i64 = upsert.query_row(
                    params![
                        vuln.gitlab_id.as_str(),
                        vuln.title.as_str(),
                        severity_to_str(&vuln.severity),
                        state_to_str(&vuln.state),
                        report_type_to_str(&vuln.report_type),
                        confidence_to_str(&vuln.confidence),
                        vuln.scanner_name.as_str(),
                        vuln.project_id as i64,
                        vuln.project_name.as_str(),
                        vuln.project_full_path.as_str(),
                        vuln.location_file.as_str(),
                        vuln.location_line.map(|l| l as i64),
                        vuln.detected_at,
                        vuln.resolved_at,
                        vuln.dismissed_at,
                        vuln.dismissed_reason.as_ref().map(dismissal_to_str),
                        vuln.epss_score.map(|f| f as f64),
                        vuln.kev as i32,
                        vuln.has_issue as i32,
                        vuln.has_mr as i32,
                    ],
                    |row| row.get(0),
                )?;

                del_ident.execute(params![vuln_id])?;
                for ident in &vuln.identifiers {
                    ins_ident.execute(params![
                        vuln_id,
                        ident.name.as_str(),
                        ident.external_type.as_str(),
                        ident.external_id.as_str(),
                        ident.url.as_deref(),
                    ])?;
                }
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn update_state(&self, gitlab_id: &str, new_state: VulnState) -> Result<bool, VulnShieldError> {
        let updated = self.conn.execute(
            "UPDATE vulnerabilities SET state = ? WHERE gitlab_id = ?",
            params![state_to_str(&new_state), gitlab_id],
        )?;
        Ok(updated > 0)
    }

    pub fn set_sync_meta(&self, key: &str, value: &str) -> Result<(), VulnShieldError> {
        self.conn.execute(
            "INSERT INTO sync_meta (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
        Ok(())
    }

    // --- Operacoes de leitura ---

    pub fn total_count(&self) -> Result<u64, VulnShieldError> {
        let count: i64 =
            self.conn
                .query_row("SELECT COUNT(*) FROM vulnerabilities", [], |row| row.get(0))?;
        Ok(count as u64)
    }

    pub fn get_sync_meta(&self, key: &str) -> Result<Option<String>, VulnShieldError> {
        match self.conn.query_row(
            "SELECT value FROM sync_meta WHERE key = ?",
            params![key],
            |row| row.get::<_, String>(0),
        ) {
            Ok(val) => Ok(Some(val)),
            Err(rusqlite::Error::QueryReturnedNoRows) => Ok(None),
            Err(e) => Err(e.into()),
        }
    }

    pub fn query(&self, params: &FilterParams) -> Result<PaginatedResult<VulnSummary>, VulnShieldError> {
        let (where_sql, mut bind) = build_where_clause(params);

        // COUNT
        let total: u64 = {
            let count_sql = format!("SELECT COUNT(*) FROM vulnerabilities {}", where_sql);
            let refs: Vec<&dyn rusqlite::types::ToSql> =
                bind.iter().map(|v| v as &dyn rusqlite::types::ToSql).collect();
            self.conn.query_row(&count_sql, refs.as_slice(), |row| {
                row.get::<_, i64>(0).map(|v| v as u64)
            })?
        };

        if total == 0 {
            return Ok(PaginatedResult::empty(params.page.max(1), params.page_size));
        }

        // SELECT paginado
        let page_size = params.page_size.max(1) as i64;
        let offset = ((params.page.max(1) - 1) * params.page_size) as i64;
        let total_pages = ((total as f64) / (page_size as f64)).ceil() as u32;
        let order_sql = build_order_clause(params.sort_by, params.sort_order);

        let select_sql = format!(
            "SELECT id, gitlab_id, title, severity, state, report_type, confidence, \
             scanner_name, project_id, project_name, project_full_path, location_file, \
             location_line, detected_at, resolved_at, dismissed_at, dismissed_reason, \
             epss_score, kev, has_issue, has_mr \
             FROM vulnerabilities {} {} LIMIT ? OFFSET ?",
            where_sql, order_sql
        );

        bind.push(rusqlite::types::Value::Integer(page_size));
        bind.push(rusqlite::types::Value::Integer(offset));
        let refs: Vec<&dyn rusqlite::types::ToSql> =
            bind.iter().map(|v| v as &dyn rusqlite::types::ToSql).collect();

        let mut stmt = self.conn.prepare(&select_sql)?;
        let rows = stmt.query_map(refs.as_slice(), row_to_summary)?;

        let mut items: Vec<VulnSummary> = Vec::new();
        for row in rows {
            items.push(row?);
        }

        // Carrega identifiers dos resultados
        if !items.is_empty() {
            let ids: Vec<i64> = items.iter().map(|v| v.id as i64).collect();
            let mut ident_map = self.load_identifiers(&ids)?;
            for vuln in &mut items {
                if let Some(idents) = ident_map.remove(&(vuln.id as i64)) {
                    vuln.identifiers = idents;
                }
            }
        }

        Ok(PaginatedResult {
            items,
            total,
            page: params.page.max(1),
            page_size: params.page_size,
            total_pages,
        })
    }

    pub fn get_stats(&self) -> Result<DashboardStats, VulnShieldError> {
        let total: u64 = self.conn.query_row(
            "SELECT COUNT(*) FROM vulnerabilities",
            [],
            |row| row.get::<_, i64>(0).map(|v| v as u64),
        )?;

        // Por severidade
        let mut by_severity = SeverityCounts::default();
        {
            let mut stmt = self
                .conn
                .prepare("SELECT severity, COUNT(*) FROM vulnerabilities GROUP BY severity")?;
            let rows = stmt.query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)? as u64))
            })?;
            for row in rows {
                let (s, count) = row?;
                match str_to_severity(&s) {
                    Severity::Critical => by_severity.critical = count,
                    Severity::High => by_severity.high = count,
                    Severity::Medium => by_severity.medium = count,
                    Severity::Low => by_severity.low = count,
                    Severity::Info => by_severity.info = count,
                    Severity::Unknown => by_severity.unknown = count,
                }
            }
        }

        // Por estado
        let mut by_state: HashMap<VulnState, u64> = HashMap::new();
        {
            let mut stmt = self
                .conn
                .prepare("SELECT state, COUNT(*) FROM vulnerabilities GROUP BY state")?;
            let rows = stmt.query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)? as u64))
            })?;
            for row in rows {
                let (s, count) = row?;
                by_state.insert(str_to_state(&s), count);
            }
        }

        // Por report type
        let mut by_report_type: HashMap<ReportType, u64> = HashMap::new();
        {
            let mut stmt = self
                .conn
                .prepare("SELECT report_type, COUNT(*) FROM vulnerabilities GROUP BY report_type")?;
            let rows = stmt.query_map([], |row| {
                Ok((row.get::<_, String>(0)?, row.get::<_, i64>(1)? as u64))
            })?;
            for row in rows {
                let (s, count) = row?;
                by_report_type.insert(str_to_report_type(&s), count);
            }
        }

        // Por projeto com breakdown por severidade
        let mut by_project: HashMap<u64, ProjectVulnCount> = HashMap::new();
        {
            let mut stmt = self.conn.prepare(
                "SELECT project_id, project_name, severity, COUNT(*) \
                 FROM vulnerabilities GROUP BY project_id, project_name, severity",
            )?;
            let rows = stmt.query_map([], |row| {
                Ok((
                    row.get::<_, i64>(0)? as u64,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                    row.get::<_, i64>(3)? as u64,
                ))
            })?;
            for row in rows {
                let (pid, pname, sev_str, count) = row?;
                let entry = by_project
                    .entry(pid)
                    .or_insert_with(|| ProjectVulnCount {
                        project_name: pname,
                        counts: SeverityCounts::default(),
                    });
                match str_to_severity(&sev_str) {
                    Severity::Critical => entry.counts.critical += count,
                    Severity::High => entry.counts.high += count,
                    Severity::Medium => entry.counts.medium += count,
                    Severity::Low => entry.counts.low += count,
                    Severity::Info => entry.counts.info += count,
                    Severity::Unknown => entry.counts.unknown += count,
                }
            }
        }

        // Novos nos ultimos 7 dias
        let seven_days_ago = chrono::Utc::now().timestamp() - 7 * 24 * 3600;
        let new_last_7_days: u64 = self.conn.query_row(
            "SELECT COUNT(*) FROM vulnerabilities WHERE detected_at >= ?",
            params![seven_days_ago],
            |row| row.get::<_, i64>(0).map(|v| v as u64),
        )?;

        // KEV
        let kev_count: u64 = self.conn.query_row(
            "SELECT COUNT(*) FROM vulnerabilities WHERE kev = 1",
            [],
            |row| row.get::<_, i64>(0).map(|v| v as u64),
        )?;

        Ok(DashboardStats {
            total,
            by_severity,
            by_state,
            by_report_type,
            by_project,
            new_last_7_days,
            kev_count,
        })
    }

    pub fn get_projects(&self) -> Result<Vec<(u64, String, String, SeverityCounts)>, VulnShieldError> {
        let mut projects: HashMap<u64, (String, String, SeverityCounts)> = HashMap::new();
        let mut stmt = self.conn.prepare(
            "SELECT project_id, project_name, project_full_path, severity, COUNT(*) \
             FROM vulnerabilities GROUP BY project_id, project_name, project_full_path, severity",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok((
                row.get::<_, i64>(0)? as u64,
                row.get::<_, String>(1)?,
                row.get::<_, String>(2)?,
                row.get::<_, String>(3)?,
                row.get::<_, i64>(4)? as u64,
            ))
        })?;
        for row in rows {
            let (pid, pname, ppath, sev_str, count) = row?;
            let entry = projects
                .entry(pid)
                .or_insert_with(|| (pname, ppath, SeverityCounts::default()));
            match str_to_severity(&sev_str) {
                Severity::Critical => entry.2.critical += count,
                Severity::High => entry.2.high += count,
                Severity::Medium => entry.2.medium += count,
                Severity::Low => entry.2.low += count,
                Severity::Info => entry.2.info += count,
                Severity::Unknown => entry.2.unknown += count,
            }
        }
        Ok(projects
            .into_iter()
            .map(|(id, (name, path, counts))| (id, name, path, counts))
            .collect())
    }

    // --- Helpers privados ---

    fn load_identifiers(
        &self,
        vuln_ids: &[i64],
    ) -> Result<HashMap<i64, Vec<Identifier>>, VulnShieldError> {
        if vuln_ids.is_empty() {
            return Ok(HashMap::new());
        }
        let placeholders: Vec<&str> = vuln_ids.iter().map(|_| "?").collect();
        let sql = format!(
            "SELECT vuln_id, name, external_type, external_id, url \
             FROM identifiers WHERE vuln_id IN ({})",
            placeholders.join(",")
        );
        let bind: Vec<rusqlite::types::Value> = vuln_ids
            .iter()
            .map(|id| rusqlite::types::Value::Integer(*id))
            .collect();
        let refs: Vec<&dyn rusqlite::types::ToSql> =
            bind.iter().map(|v| v as &dyn rusqlite::types::ToSql).collect();

        let mut stmt = self.conn.prepare(&sql)?;
        let mut map: HashMap<i64, Vec<Identifier>> = HashMap::new();
        let rows = stmt.query_map(refs.as_slice(), |row| {
            Ok((
                row.get::<_, i64>(0)?,
                Identifier {
                    name: CompactString::from(row.get::<_, String>(1)?),
                    external_type: CompactString::from(row.get::<_, String>(2)?),
                    external_id: CompactString::from(row.get::<_, String>(3)?),
                    url: row.get::<_, Option<String>>(4)?,
                },
            ))
        })?;
        for row in rows {
            let (vuln_id, ident) = row?;
            map.entry(vuln_id).or_default().push(ident);
        }
        Ok(map)
    }
}

// --- Mapeamento de row para struct ---

fn row_to_summary(row: &rusqlite::Row) -> rusqlite::Result<VulnSummary> {
    Ok(VulnSummary {
        id: row.get::<_, i64>(0)? as u64,
        gitlab_id: CompactString::from(row.get::<_, String>(1)?),
        title: CompactString::from(row.get::<_, String>(2)?),
        severity: str_to_severity(&row.get::<_, String>(3)?),
        state: str_to_state(&row.get::<_, String>(4)?),
        report_type: str_to_report_type(&row.get::<_, String>(5)?),
        confidence: str_to_confidence(&row.get::<_, String>(6)?),
        scanner_name: CompactString::from(row.get::<_, String>(7)?),
        project_id: row.get::<_, i64>(8)? as u64,
        project_name: CompactString::from(row.get::<_, String>(9)?),
        project_full_path: CompactString::from(row.get::<_, String>(10)?),
        location_file: CompactString::from(row.get::<_, String>(11)?),
        location_line: row.get::<_, Option<i64>>(12)?.map(|l| l as u32),
        detected_at: row.get::<_, i64>(13)?,
        resolved_at: row.get::<_, Option<i64>>(14)?,
        dismissed_at: row.get::<_, Option<i64>>(15)?,
        dismissed_reason: row.get::<_, Option<String>>(16)?.map(|s| str_to_dismissal(&s)),
        epss_score: row.get::<_, Option<f64>>(17)?.map(|f| f as f32),
        kev: row.get::<_, i32>(18)? != 0,
        has_issue: row.get::<_, i32>(19)? != 0,
        has_mr: row.get::<_, i32>(20)? != 0,
        identifiers: Vec::new(),
    })
}

// --- Construcao dinamica de query ---

fn build_where_clause(params: &FilterParams) -> (String, Vec<rusqlite::types::Value>) {
    use rusqlite::types::Value;

    let mut conditions: Vec<String> = Vec::new();
    let mut values: Vec<Value> = Vec::new();

    if !params.severities.is_empty() {
        let ph: Vec<&str> = params.severities.iter().map(|_| "?").collect();
        conditions.push(format!("severity IN ({})", ph.join(",")));
        for s in &params.severities {
            values.push(Value::Text(severity_to_str(s).to_string()));
        }
    }

    if !params.states.is_empty() {
        let ph: Vec<&str> = params.states.iter().map(|_| "?").collect();
        conditions.push(format!("state IN ({})", ph.join(",")));
        for s in &params.states {
            values.push(Value::Text(state_to_str(s).to_string()));
        }
    }

    if !params.report_types.is_empty() {
        let ph: Vec<&str> = params.report_types.iter().map(|_| "?").collect();
        conditions.push(format!("report_type IN ({})", ph.join(",")));
        for r in &params.report_types {
            values.push(Value::Text(report_type_to_str(r).to_string()));
        }
    }

    if !params.project_ids.is_empty() {
        let ph: Vec<&str> = params.project_ids.iter().map(|_| "?").collect();
        conditions.push(format!("project_id IN ({})", ph.join(",")));
        for p in &params.project_ids {
            values.push(Value::Integer(*p as i64));
        }
    }

    if let Some(ref search) = params.search {
        if !search.is_empty() {
            let pattern = format!("%{}%", search);
            conditions.push(
                "(title LIKE ? COLLATE NOCASE \
                 OR location_file LIKE ? COLLATE NOCASE \
                 OR project_name LIKE ? COLLATE NOCASE \
                 OR scanner_name LIKE ? COLLATE NOCASE \
                 OR EXISTS (SELECT 1 FROM identifiers i \
                    WHERE i.vuln_id = vulnerabilities.id \
                    AND i.name LIKE ? COLLATE NOCASE))"
                    .to_string(),
            );
            for _ in 0..5 {
                values.push(Value::Text(pattern.clone()));
            }
        }
    }

    if params.kev_only {
        conditions.push("kev = 1".to_string());
    }

    if let Some(min) = params.epss_min {
        conditions.push("epss_score >= ?".to_string());
        values.push(Value::Real(min as f64));
    }

    if let Some(max) = params.epss_max {
        conditions.push("epss_score <= ?".to_string());
        values.push(Value::Real(max as f64));
    }

    if let Some(after) = params.detected_after {
        conditions.push("detected_at >= ?".to_string());
        values.push(Value::Integer(after));
    }

    if let Some(before) = params.detected_before {
        conditions.push("detected_at <= ?".to_string());
        values.push(Value::Integer(before));
    }

    let where_sql = if conditions.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conditions.join(" AND "))
    };

    (where_sql, values)
}

fn build_order_clause(sort_by: SortField, sort_order: SortOrder) -> String {
    let column = match sort_by {
        SortField::Severity => {
            "CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 \
             WHEN 'medium' THEN 2 WHEN 'low' THEN 3 WHEN 'info' THEN 4 ELSE 5 END"
        }
        SortField::State => {
            "CASE state WHEN 'detected' THEN 0 WHEN 'confirmed' THEN 1 \
             WHEN 'dismissed' THEN 2 WHEN 'resolved' THEN 3 ELSE 4 END"
        }
        SortField::Title => "title COLLATE NOCASE",
        SortField::Scanner => "scanner_name COLLATE NOCASE",
        SortField::Project => "project_name COLLATE NOCASE",
        SortField::DetectedAt => "detected_at",
        SortField::EpssScore => "COALESCE(epss_score, 0)",
    };
    let dir = match sort_order {
        SortOrder::Asc => "ASC",
        SortOrder::Desc => "DESC",
    };
    format!("ORDER BY {} {}", column, dir)
}

// --- Conversores enum <-> string ---

fn severity_to_str(s: &Severity) -> &'static str {
    match s {
        Severity::Critical => "critical",
        Severity::High => "high",
        Severity::Medium => "medium",
        Severity::Low => "low",
        Severity::Info => "info",
        Severity::Unknown => "unknown",
    }
}

fn str_to_severity(s: &str) -> Severity {
    match s {
        "critical" => Severity::Critical,
        "high" => Severity::High,
        "medium" => Severity::Medium,
        "low" => Severity::Low,
        "info" => Severity::Info,
        _ => Severity::Unknown,
    }
}

fn state_to_str(s: &VulnState) -> &'static str {
    match s {
        VulnState::Detected => "detected",
        VulnState::Confirmed => "confirmed",
        VulnState::Dismissed => "dismissed",
        VulnState::Resolved => "resolved",
    }
}

fn str_to_state(s: &str) -> VulnState {
    match s {
        "detected" => VulnState::Detected,
        "confirmed" => VulnState::Confirmed,
        "dismissed" => VulnState::Dismissed,
        "resolved" => VulnState::Resolved,
        _ => VulnState::Detected,
    }
}

fn report_type_to_str(r: &ReportType) -> &'static str {
    match r {
        ReportType::Sast => "sast",
        ReportType::SecretDetection => "secret_detection",
        ReportType::DependencyScanning => "dependency_scanning",
        ReportType::ContainerScanning => "container_scanning",
        ReportType::Dast => "dast",
        ReportType::ClusterImageScanning => "cluster_image_scanning",
        ReportType::CoverageFuzzing => "coverage_fuzzing",
        ReportType::ApiFuzzing => "api_fuzzing",
        ReportType::Other => "other",
    }
}

fn str_to_report_type(s: &str) -> ReportType {
    match s {
        "sast" => ReportType::Sast,
        "secret_detection" => ReportType::SecretDetection,
        "dependency_scanning" => ReportType::DependencyScanning,
        "container_scanning" => ReportType::ContainerScanning,
        "dast" => ReportType::Dast,
        "cluster_image_scanning" => ReportType::ClusterImageScanning,
        "coverage_fuzzing" => ReportType::CoverageFuzzing,
        "api_fuzzing" => ReportType::ApiFuzzing,
        _ => ReportType::Other,
    }
}

fn confidence_to_str(c: &Confidence) -> &'static str {
    match c {
        Confidence::Confirmed => "confirmed",
        Confidence::High => "high",
        Confidence::Medium => "medium",
        Confidence::Low => "low",
        Confidence::Unknown => "unknown",
        Confidence::Experimental => "experimental",
        Confidence::Ignore => "ignore",
    }
}

fn str_to_confidence(s: &str) -> Confidence {
    match s {
        "confirmed" => Confidence::Confirmed,
        "high" => Confidence::High,
        "medium" => Confidence::Medium,
        "low" => Confidence::Low,
        "experimental" => Confidence::Experimental,
        "ignore" => Confidence::Ignore,
        _ => Confidence::Unknown,
    }
}

fn dismissal_to_str(d: &DismissalReason) -> &'static str {
    match d {
        DismissalReason::FalsePositive => "FALSE_POSITIVE",
        DismissalReason::AcceptableRisk => "ACCEPTABLE_RISK",
        DismissalReason::MitigatingControl => "MITIGATING_CONTROL",
        DismissalReason::UsedInTests => "USED_IN_TESTS",
        DismissalReason::NotApplicable => "NOT_APPLICABLE",
    }
}

fn str_to_dismissal(s: &str) -> DismissalReason {
    match s {
        "FALSE_POSITIVE" => DismissalReason::FalsePositive,
        "ACCEPTABLE_RISK" => DismissalReason::AcceptableRisk,
        "MITIGATING_CONTROL" => DismissalReason::MitigatingControl,
        "USED_IN_TESTS" => DismissalReason::UsedInTests,
        _ => DismissalReason::NotApplicable,
    }
}
