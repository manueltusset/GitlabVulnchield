use serde::Serialize;
use tauri::State;

use crate::error::VulnShieldError;
use crate::models::project::SeverityCounts;
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct ProjectListItem {
    pub id: u64,
    pub name: String,
    pub full_path: String,
    pub counts: SeverityCounts,
    pub total: u64,
}

#[tauri::command]
pub fn list_projects(state: State<'_, AppState>) -> Result<Vec<ProjectListItem>, VulnShieldError> {
    let db = state.db.lock();
    let projects = db.get_projects()?;

    let mut items: Vec<ProjectListItem> = projects
        .into_iter()
        .map(|(id, name, path, counts)| {
            let total = counts.total();
            ProjectListItem {
                id,
                name,
                full_path: path,
                counts,
                total,
            }
        })
        .collect();

    items.sort_by(|a, b| b.total.cmp(&a.total));

    Ok(items)
}
