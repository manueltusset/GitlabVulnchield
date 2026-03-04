use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub gitlab_url: String,
    #[serde(default)]
    pub gitlab_token: String,
    /// Grupos selecionados para sync (full_path de cada grupo)
    #[serde(default)]
    pub synced_groups: Vec<String>,
    /// Intervalo de sync incremental em segundos (padrao: 300 = 5min)
    #[serde(default = "default_sync_interval")]
    pub sync_interval_secs: u64,
    #[serde(default)]
    pub sla: SlaSettings,
    #[serde(default)]
    pub ui: UiSettings,
}

fn default_sync_interval() -> u64 {
    300
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SlaSettings {
    /// SLA para criticas em horas (padrao: 72)
    #[serde(default = "default_critical_hours")]
    pub critical_hours: u64,
    /// SLA para high em dias (padrao: 30)
    #[serde(default = "default_high_days")]
    pub high_days: u64,
    /// SLA para medium em dias (padrao: 90)
    #[serde(default = "default_medium_days")]
    pub medium_days: u64,
    /// SLA para low em dias (padrao: 180)
    #[serde(default = "default_low_days")]
    pub low_days: u64,
}

impl Default for SlaSettings {
    fn default() -> Self {
        Self {
            critical_hours: default_critical_hours(),
            high_days: default_high_days(),
            medium_days: default_medium_days(),
            low_days: default_low_days(),
        }
    }
}

fn default_critical_hours() -> u64 {
    72
}
fn default_high_days() -> u64 {
    30
}
fn default_medium_days() -> u64 {
    90
}
fn default_low_days() -> u64 {
    180
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UiSettings {
    #[serde(default = "default_page_size")]
    pub page_size: u32,
    #[serde(default = "default_theme")]
    pub theme: String,
}

impl Default for UiSettings {
    fn default() -> Self {
        Self {
            page_size: default_page_size(),
            theme: default_theme(),
        }
    }
}

fn default_page_size() -> u32 {
    50
}
fn default_theme() -> String {
    "dark".to_string()
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            gitlab_url: String::new(),
            gitlab_token: String::new(),
            synced_groups: Vec::new(),
            sync_interval_secs: default_sync_interval(),
            sla: SlaSettings::default(),
            ui: UiSettings::default(),
        }
    }
}

impl AppSettings {
    pub fn is_configured(&self) -> bool {
        !self.gitlab_url.is_empty()
            && !self.gitlab_token.is_empty()
            && !self.synced_groups.is_empty()
    }
}
