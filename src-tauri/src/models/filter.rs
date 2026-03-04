use serde::{Deserialize, Serialize};

use super::vulnerability::{ReportType, Severity, VulnState};

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct FilterParams {
    #[serde(default)]
    pub severities: Vec<Severity>,
    #[serde(default)]
    pub states: Vec<VulnState>,
    #[serde(default)]
    pub report_types: Vec<ReportType>,
    #[serde(default)]
    pub project_ids: Vec<u64>,
    #[serde(default)]
    pub search: Option<String>,
    #[serde(default)]
    pub kev_only: bool,
    #[serde(default)]
    pub epss_min: Option<f32>,
    #[serde(default)]
    pub epss_max: Option<f32>,
    #[serde(default)]
    pub detected_after: Option<i64>,
    #[serde(default)]
    pub detected_before: Option<i64>,
    #[serde(default = "default_sort_field")]
    pub sort_by: SortField,
    #[serde(default)]
    pub sort_order: SortOrder,
    #[serde(default = "default_page")]
    pub page: u32,
    #[serde(default = "default_page_size")]
    pub page_size: u32,
}

fn default_sort_field() -> SortField {
    SortField::DetectedAt
}
fn default_page() -> u32 {
    1
}
fn default_page_size() -> u32 {
    50
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SortField {
    Severity,
    State,
    Title,
    Scanner,
    Project,
    DetectedAt,
    EpssScore,
}

impl Default for SortField {
    fn default() -> Self {
        SortField::DetectedAt
    }
}

#[derive(Debug, Clone, Copy, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SortOrder {
    Asc,
    #[default]
    Desc,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PaginatedResult<T> {
    pub items: Vec<T>,
    pub total: u64,
    pub page: u32,
    pub page_size: u32,
    pub total_pages: u32,
}

impl<T> PaginatedResult<T> {
    pub fn empty(page: u32, page_size: u32) -> Self {
        Self {
            items: Vec::new(),
            total: 0,
            page,
            page_size,
            total_pages: 0,
        }
    }
}
