use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SyncPhase {
    Idle,
    FullSync,
    IncrementalSync,
    Completed,
    Error,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum GroupSyncStatus {
    Pending,
    Syncing,
    Completed,
    Failed,
    Retrying,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GroupSyncInfo {
    pub path: String,
    pub status: GroupSyncStatus,
    pub fetched: u64,
    pub error_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SyncStatus {
    pub phase: SyncPhase,
    pub fetched: u64,
    pub total: Option<u64>,
    pub last_full_sync: Option<i64>,
    pub last_incremental_sync: Option<i64>,
    pub total_in_store: u64,
    pub error_message: Option<String>,
    pub current_group: Option<String>,
    pub current_group_index: u32,
    pub total_groups: u32,
    pub retry_attempt: Option<u32>,
    pub retry_max: Option<u32>,
    pub failed_groups: Vec<String>,
    pub groups: Vec<GroupSyncInfo>,
    pub started_at: Option<i64>,
}

impl Default for SyncStatus {
    fn default() -> Self {
        Self {
            phase: SyncPhase::Idle,
            fetched: 0,
            total: None,
            last_full_sync: None,
            last_incremental_sync: None,
            total_in_store: 0,
            error_message: None,
            current_group: None,
            current_group_index: 0,
            total_groups: 0,
            retry_attempt: None,
            retry_max: None,
            failed_groups: Vec::new(),
            groups: Vec::new(),
            started_at: None,
        }
    }
}
