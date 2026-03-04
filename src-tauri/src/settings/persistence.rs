use tauri::AppHandle;
use tauri_plugin_store::StoreExt;

use crate::error::VulnShieldError;
use crate::models::settings::AppSettings;

const STORE_FILE: &str = "settings.json";
const SETTINGS_KEY: &str = "app_settings";

pub fn load_settings(app: &AppHandle) -> Result<AppSettings, VulnShieldError> {
    let store = app.store(STORE_FILE)?;
    match store.get(SETTINGS_KEY) {
        Some(value) => {
            let settings: AppSettings = serde_json::from_value(value)?;
            Ok(settings)
        }
        None => Ok(AppSettings::default()),
    }
}

pub fn save_settings(app: &AppHandle, settings: &AppSettings) -> Result<(), VulnShieldError> {
    let store = app.store(STORE_FILE)?;
    let value = serde_json::to_value(settings)?;
    store.set(SETTINGS_KEY, value);
    store.save().map_err(|e| VulnShieldError::Store(e.to_string()))?;
    Ok(())
}
