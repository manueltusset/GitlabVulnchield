use std::sync::Arc;

use tauri::Manager;
use tracing_subscriber::EnvFilter;

mod commands;
mod error;
mod gitlab;
mod models;
mod settings;
mod state;
mod store;
mod sync;

use crate::gitlab::client::GitLabClient;
use crate::settings::persistence;
use crate::state::AppState;
use crate::store::db::VulnDb;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("vulnshield=debug,info")),
        )
        .init();

    tracing::info!("Starting VulnShield");

    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // Cria janela programaticamente para controle por SO
            let mut builder = tauri::WebviewWindowBuilder::new(
                app,
                "main",
                tauri::WebviewUrl::default(),
            )
            .title("Gitlab VulnChield")
            .inner_size(1280.0, 800.0)
            .min_inner_size(1024.0, 600.0);

            #[cfg(target_os = "macos")]
            {
                builder = builder
                    .accept_first_mouse(true)
                    .decorations(true)
                    .title_bar_style(tauri::TitleBarStyle::Overlay)
                    .hidden_title(true);
            }

            #[cfg(target_os = "linux")]
            {
                builder = builder.decorations(false);
            }

            #[cfg(target_os = "windows")]
            {
                builder = builder.decorations(false);
            }

            builder.build()?;

            let db_path = app
                .path()
                .app_data_dir()
                .expect("Failed to resolve app data dir")
                .join("vulnshield.db");

            let db = VulnDb::open(&db_path).expect("Failed to open database");

            let app_state = AppState::new(db);
            app.manage(app_state);
            let state = app.state::<AppState>();

            // Carrega sync metadata do SQLite
            {
                let db = state.db.lock();
                let mut status = state.sync_status.write();
                if let Ok(Some(val)) = db.get_sync_meta("last_full_sync") {
                    status.last_full_sync = val.parse::<i64>().ok();
                }
                if let Ok(Some(val)) = db.get_sync_meta("last_incremental_sync") {
                    status.last_incremental_sync = val.parse::<i64>().ok();
                }
                status.total_in_store = db.total_count().unwrap_or(0);
            }

            if state.sync_status.read().total_in_store > 0 {
                tracing::info!(
                    "Database loaded: {} vulnerabilities",
                    state.sync_status.read().total_in_store
                );
            } else {
                tracing::info!("Empty database, will do full sync");
            }

            // Inicializa GitLab client e sync worker
            match persistence::load_settings(&app.handle()) {
                Ok(settings) if settings.is_configured() => {
                    match GitLabClient::new(&settings) {
                        Ok(client) => {
                            *state.gitlab_client.write() = Some(client);
                            tracing::info!("GitLab client initialized");

                            let db = state.db.clone();
                            let sync_status = state.sync_status.clone();
                            let client = Arc::new(
                                GitLabClient::new(&settings)
                                    .expect("Failed to create sync client"),
                            );
                            let handle = app.handle().clone();
                            let interval = settings.sync_interval_secs;
                            let synced_groups = settings.synced_groups.clone();

                            tauri::async_runtime::spawn(async move {
                                let worker = sync::worker::SyncWorker::new(
                                    db,
                                    client,
                                    sync_status,
                                    handle,
                                    synced_groups,
                                );
                                worker.run(interval).await;
                            });
                        }
                        Err(e) => {
                            tracing::warn!("Failed to create GitLab client: {}", e);
                        }
                    }
                }
                _ => {
                    tracing::info!("Settings not configured, skipping sync");
                }
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::system::get_platform,
            commands::dashboard::get_stats,
            commands::vulnerabilities::list_vulnerabilities,
            commands::vulnerabilities::get_vulnerability_detail,
            commands::actions::confirm_vulnerability,
            commands::actions::dismiss_vulnerability,
            commands::actions::resolve_vulnerability,
            commands::actions::revert_vulnerability,
            commands::projects::list_projects,
            commands::sync::get_sync_status,
            commands::sync::trigger_sync,
            commands::settings::get_settings,
            commands::settings::save_settings,
            commands::settings::test_connection,
            commands::settings::list_gitlab_groups,
        ])
        .run(tauri::generate_context!())
        .expect("Failed to run VulnShield");
}
