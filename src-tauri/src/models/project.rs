use serde::{Deserialize, Serialize};
use std::collections::HashMap;

use super::vulnerability::Severity;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectSummary {
    pub id: u64,
    pub name: String,
    pub full_path: String,
    pub vuln_counts: HashMap<String, u64>,
    pub total_vulns: u64,
    pub risk_score: f64,
    pub last_scan: Option<String>,
    pub scanners: Vec<String>,
    pub sla_breached: u64,
    pub sla_at_risk: u64,
}

/// Contagens de vulnerabilidades por severidade
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SeverityCounts {
    pub critical: u64,
    pub high: u64,
    pub medium: u64,
    pub low: u64,
    pub info: u64,
    pub unknown: u64,
}

impl SeverityCounts {
    pub fn increment(&mut self, severity: &Severity) {
        match severity {
            Severity::Critical => self.critical += 1,
            Severity::High => self.high += 1,
            Severity::Medium => self.medium += 1,
            Severity::Low => self.low += 1,
            Severity::Info => self.info += 1,
            Severity::Unknown => self.unknown += 1,
        }
    }

    pub fn total(&self) -> u64 {
        self.critical + self.high + self.medium + self.low + self.info + self.unknown
    }
}
