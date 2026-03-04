import { invoke } from "@tauri-apps/api/core";
import type {
  ActionPayload,
  AppSettings,
  DashboardStats,
  FilterParams,
  GitLabGroup,
  PaginatedResult,
  ProjectListItem,
  SyncStatus,
  VulnDetail,
  VulnSummary,
} from "./types";

export const api = {
  getStats: () => invoke<DashboardStats>("get_stats"),

  listVulnerabilities: (params: FilterParams) =>
    invoke<PaginatedResult<VulnSummary>>("list_vulnerabilities", { params }),

  getVulnerabilityDetail: (gitlabId: string) =>
    invoke<VulnDetail>("get_vulnerability_detail", { gitlabId }),

  confirmVulnerability: (payload: ActionPayload) =>
    invoke<void>("confirm_vulnerability", { payload }),

  dismissVulnerability: (payload: ActionPayload) =>
    invoke<void>("dismiss_vulnerability", { payload }),

  resolveVulnerability: (payload: ActionPayload) =>
    invoke<void>("resolve_vulnerability", { payload }),

  revertVulnerability: (payload: ActionPayload) =>
    invoke<void>("revert_vulnerability", { payload }),

  listProjects: () => invoke<ProjectListItem[]>("list_projects"),

  getSyncStatus: () => invoke<SyncStatus>("get_sync_status"),

  triggerSync: () => invoke<void>("trigger_sync"),

  getSettings: () => invoke<AppSettings>("get_settings"),

  saveSettings: (settings: AppSettings) =>
    invoke<void>("save_settings", { settings }),

  testConnection: (settings: AppSettings) =>
    invoke<string>("test_connection", { settings }),

  listGitlabGroups: (settings: AppSettings) =>
    invoke<GitLabGroup[]>("list_gitlab_groups", { settings }),
};
