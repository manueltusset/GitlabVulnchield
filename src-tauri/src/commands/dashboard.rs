use tauri::State;

use crate::error::VulnShieldError;
use crate::state::AppState;
use crate::store::db::DashboardStats;

#[tauri::command]
pub fn get_stats(state: State<'_, AppState>) -> Result<DashboardStats, VulnShieldError> {
    let db = state.db.lock();
    db.get_stats()
}
