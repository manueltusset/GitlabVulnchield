use std::sync::Arc;

use parking_lot::{Mutex, RwLock};

use crate::gitlab::client::GitLabClient;
use crate::models::sync::SyncStatus;
use crate::store::db::VulnDb;

pub struct AppState {
    pub db: Arc<Mutex<VulnDb>>,
    pub sync_status: Arc<RwLock<SyncStatus>>,
    pub gitlab_client: Arc<RwLock<Option<GitLabClient>>>,
}

impl AppState {
    pub fn new(db: VulnDb) -> Self {
        Self {
            db: Arc::new(Mutex::new(db)),
            sync_status: Arc::new(RwLock::new(SyncStatus::default())),
            gitlab_client: Arc::new(RwLock::new(None)),
        }
    }
}
