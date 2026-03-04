use serde::Deserialize;
use tauri::State;

use crate::error::VulnShieldError;
use crate::gitlab::mutations;
use crate::models::vulnerability::VulnState;
use crate::state::AppState;

#[derive(Debug, Deserialize)]
pub struct ActionPayload {
    pub gitlab_id: String,
    #[serde(default)]
    pub comment: Option<String>,
    #[serde(default)]
    pub dismissal_reason: Option<String>,
}

#[tauri::command]
pub async fn confirm_vulnerability(
    state: State<'_, AppState>,
    payload: ActionPayload,
) -> Result<(), VulnShieldError> {
    let (graphql_url, token) = get_client_info(&state)?;

    execute_mutation(
        &graphql_url,
        &token,
        mutations::CONFIRM_MUTATION,
        serde_json::json!({ "id": payload.gitlab_id }),
    )
    .await?;

    if let Some(comment) = &payload.comment {
        if !comment.is_empty() {
            create_note(&graphql_url, &token, &payload.gitlab_id, comment).await?;
        }
    }

    state.db.lock().update_state(&payload.gitlab_id, VulnState::Confirmed)?;

    Ok(())
}

#[tauri::command]
pub async fn dismiss_vulnerability(
    state: State<'_, AppState>,
    payload: ActionPayload,
) -> Result<(), VulnShieldError> {
    let (graphql_url, token) = get_client_info(&state)?;

    let comment = payload
        .comment
        .as_deref()
        .unwrap_or("");
    let reason = payload
        .dismissal_reason
        .as_deref()
        .unwrap_or("NOT_APPLICABLE");

    execute_mutation(
        &graphql_url,
        &token,
        mutations::DISMISS_MUTATION,
        serde_json::json!({
            "id": payload.gitlab_id,
            "comment": comment,
            "dismissalReason": reason,
        }),
    )
    .await?;

    state.db.lock().update_state(&payload.gitlab_id, VulnState::Dismissed)?;

    Ok(())
}

#[tauri::command]
pub async fn resolve_vulnerability(
    state: State<'_, AppState>,
    payload: ActionPayload,
) -> Result<(), VulnShieldError> {
    let (graphql_url, token) = get_client_info(&state)?;

    execute_mutation(
        &graphql_url,
        &token,
        mutations::RESOLVE_MUTATION,
        serde_json::json!({ "id": payload.gitlab_id }),
    )
    .await?;

    if let Some(comment) = &payload.comment {
        if !comment.is_empty() {
            create_note(&graphql_url, &token, &payload.gitlab_id, comment).await?;
        }
    }

    state.db.lock().update_state(&payload.gitlab_id, VulnState::Resolved)?;

    Ok(())
}

#[tauri::command]
pub async fn revert_vulnerability(
    state: State<'_, AppState>,
    payload: ActionPayload,
) -> Result<(), VulnShieldError> {
    let (graphql_url, token) = get_client_info(&state)?;

    execute_mutation(
        &graphql_url,
        &token,
        mutations::REVERT_MUTATION,
        serde_json::json!({ "id": payload.gitlab_id }),
    )
    .await?;

    if let Some(comment) = &payload.comment {
        if !comment.is_empty() {
            create_note(&graphql_url, &token, &payload.gitlab_id, comment).await?;
        }
    }

    state.db.lock().update_state(&payload.gitlab_id, VulnState::Detected)?;

    Ok(())
}

fn get_client_info(state: &State<'_, AppState>) -> Result<(String, String), VulnShieldError> {
    let client_guard = state.gitlab_client.read();
    let client = client_guard
        .as_ref()
        .ok_or_else(|| VulnShieldError::SettingsNotConfigured("GitLab not configured".into()))?;
    Ok((client.graphql_url(), client.token.clone()))
}

async fn execute_mutation(
    graphql_url: &str,
    token: &str,
    query: &str,
    variables: serde_json::Value,
) -> Result<(), VulnShieldError> {
    let http = reqwest::Client::new();
    let body = serde_json::json!({
        "query": query,
        "variables": variables,
    });

    let resp = http
        .post(graphql_url)
        .header("Authorization", format!("Bearer {}", token))
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await?;

    if !resp.status().is_success() {
        let text = resp.text().await.unwrap_or_default();
        return Err(VulnShieldError::GitLabApi(format!("Mutation failed: {}", text)));
    }

    let resp_json: serde_json::Value = resp.json().await?;
    if let Some(errors) = resp_json.get("errors") {
        if let Some(arr) = errors.as_array() {
            if !arr.is_empty() {
                let msgs: Vec<String> = arr
                    .iter()
                    .filter_map(|e| e.get("message").and_then(|m| m.as_str()).map(String::from))
                    .collect();
                return Err(VulnShieldError::GitLabApi(msgs.join(", ")));
            }
        }
    }

    Ok(())
}

async fn create_note(
    graphql_url: &str,
    token: &str,
    noteable_id: &str,
    body: &str,
) -> Result<(), VulnShieldError> {
    execute_mutation(
        graphql_url,
        token,
        mutations::CREATE_NOTE_MUTATION,
        serde_json::json!({
            "noteableId": noteable_id,
            "body": body,
        }),
    )
    .await
}
