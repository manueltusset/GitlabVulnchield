use tauri::State;

use crate::error::VulnShieldError;
use crate::gitlab::client::{GitLabClient, GitLabGroup};
use crate::models::settings::AppSettings;
use crate::settings::persistence;
use crate::state::AppState;

#[tauri::command]
pub fn get_settings(app: tauri::AppHandle) -> Result<AppSettings, VulnShieldError> {
    persistence::load_settings(&app)
}

#[tauri::command]
pub fn save_settings(
    state: State<'_, AppState>,
    app: tauri::AppHandle,
    settings: AppSettings,
) -> Result<(), VulnShieldError> {
    persistence::save_settings(&app, &settings)?;

    // Atualiza o client com as novas configuracoes
    if settings.is_configured() {
        let client = GitLabClient::new(&settings)?;
        *state.gitlab_client.write() = Some(client);
        tracing::info!("GitLab client updated with new settings");
    }

    Ok(())
}

#[tauri::command]
pub async fn test_connection(
    settings: AppSettings,
) -> Result<String, VulnShieldError> {
    let client = GitLabClient::new(&settings)?;

    // Testa com uma query simples
    let body = serde_json::json!({
        "query": "query { currentUser { name } }",
    });

    let resp = client
        .http
        .post(client.graphql_url())
        .header("Authorization", format!("Bearer {}", client.token))
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await?;

    let status = resp.status();
    if !status.is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(VulnShieldError::GitLabApi(format!(
            "Connection failed (HTTP {}): {}",
            status,
            text
        )));
    }

    let data: serde_json::Value = resp.json().await?;
    let username = data
        .pointer("/data/currentUser/name")
        .and_then(|v| v.as_str())
        .unwrap_or("Unknown");

    Ok(format!("Connected as: {}", username))
}

#[tauri::command]
pub async fn list_gitlab_groups(
    settings: AppSettings,
) -> Result<Vec<GitLabGroup>, VulnShieldError> {
    let client = GitLabClient::new(&settings)?;
    client.fetch_groups().await
}
