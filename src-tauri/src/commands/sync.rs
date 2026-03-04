use tauri::State;

use crate::error::VulnShieldError;
use crate::models::sync::SyncStatus;
use crate::state::AppState;

#[tauri::command]
pub fn get_sync_status(state: State<'_, AppState>) -> Result<SyncStatus, VulnShieldError> {
    let status = state.sync_status.read().clone();
    Ok(status)
}

#[tauri::command]
pub async fn trigger_sync(
    state: State<'_, AppState>,
    app: tauri::AppHandle,
) -> Result<(), VulnShieldError> {
    {
        let client_guard = state.gitlab_client.read();
        client_guard
            .as_ref()
            .ok_or_else(|| VulnShieldError::SettingsNotConfigured("GitLab not configured".into()))?;
    }

    let db = state.db.clone();
    let sync_status = state.sync_status.clone();

    let settings = crate::settings::persistence::load_settings(&app)?;
    let client = std::sync::Arc::new(crate::gitlab::client::GitLabClient::new(&settings)?);
    let synced_groups = settings.synced_groups.clone();

    let worker = crate::sync::worker::SyncWorker::new(
        db,
        client,
        sync_status,
        app,
        synced_groups,
    );

    tokio::spawn(async move {
        if let Err(e) = worker.full_sync().await {
            tracing::error!("Manual sync failed: {}", e);
        }
    });

    Ok(())
}
