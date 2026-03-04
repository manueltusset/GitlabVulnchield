#[tauri::command]
pub fn get_platform() -> &'static str {
    std::env::consts::OS
}
