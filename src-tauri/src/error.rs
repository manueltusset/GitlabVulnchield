use serde::Serialize;

#[derive(Debug, thiserror::Error)]
pub enum VulnShieldError {
    #[error("GitLab API error: {0}")]
    GitLabApi(String),

    #[error("HTTP error: {0}")]
    Http(#[from] reqwest::Error),

    #[error("JSON error: {0}")]
Json(#[from] serde_json::Error),

    #[error("Settings not configured: {0}")]
    SettingsNotConfigured(String),

    #[error("Store error: {0}")]
    Store(String),

    #[error("Sync error: {0}")]
    Sync(String),

    #[error("Not found: {0}")]
    NotFound(String),

    #[error("Tauri error: {0}")]
    Tauri(String),

    #[error("Database error: {0}")]
    Database(String),
}

// Tauri commands exigem que o erro seja serializavel
impl Serialize for VulnShieldError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

impl From<tauri::Error> for VulnShieldError {
    fn from(e: tauri::Error) -> Self {
        VulnShieldError::Tauri(e.to_string())
    }
}

impl From<tauri_plugin_store::Error> for VulnShieldError {
    fn from(e: tauri_plugin_store::Error) -> Self {
        VulnShieldError::Store(e.to_string())
    }
}

impl From<rusqlite::Error> for VulnShieldError {
    fn from(e: rusqlite::Error) -> Self {
        VulnShieldError::Database(e.to_string())
    }
}
