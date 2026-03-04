export type Severity = "critical" | "high" | "medium" | "low" | "info" | "unknown";
export type VulnState = "detected" | "confirmed" | "dismissed" | "resolved";
export type ReportType =
  | "sast"
  | "secret_detection"
  | "dependency_scanning"
  | "container_scanning"
  | "dast"
  | "other";
export type Confidence = "confirmed" | "high" | "medium" | "low" | "unknown";
export type DismissalReason =
  | "FALSE_POSITIVE"
  | "ACCEPTABLE_RISK"
  | "MITIGATING_CONTROL"
  | "USED_IN_TESTS"
  | "NOT_APPLICABLE";

export interface Identifier {
  name: string;
  external_type: string;
  external_id: string;
  url?: string;
}

export interface VulnSummary {
  id: number;
  gitlab_id: string;
  title: string;
  severity: Severity;
  state: VulnState;
  report_type: ReportType;
  confidence: Confidence;
  scanner_name: string;
  project_id: number;
  project_name: string;
  project_full_path: string;
  location_file: string;
  location_line: number | null;
  detected_at: number;
  resolved_at: number | null;
  dismissed_at: number | null;
  dismissed_reason: DismissalReason | null;
  epss_score: number | null;
  kev: boolean;
  has_issue: boolean;
  has_mr: boolean;
  identifiers: Identifier[];
}

export interface VulnDetail extends VulnSummary {
  description: string | null;
  solution: string | null;
  location_class: string | null;
  location_method: string | null;
  links: VulnLink[];
  notes: VulnNote[];
  issue_iids: number[];
  mr_iids: number[];
}

export interface VulnLink {
  name: string | null;
  url: string;
}

export interface VulnNote {
  body: string;
  author: string;
  created_at: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface FilterParams {
  severities?: Severity[];
  states?: VulnState[];
  report_types?: ReportType[];
  project_ids?: number[];
  search?: string;
  kev_only?: boolean;
  epss_min?: number;
  epss_max?: number;
  detected_after?: number;
  detected_before?: number;
  sort_by?: SortField;
  sort_order?: SortOrder;
  page?: number;
  page_size?: number;
}

export type SortField =
  | "severity"
  | "state"
  | "title"
  | "scanner"
  | "project"
  | "detected_at"
  | "epss_score";
export type SortOrder = "asc" | "desc";

export interface SeverityCounts {
  critical: number;
  high: number;
  medium: number;
  low: number;
  info: number;
  unknown: number;
}

export interface DashboardStats {
  total: number;
  by_severity: SeverityCounts;
  by_state: Record<VulnState, number>;
  by_report_type: Record<ReportType, number>;
  by_project: Record<number, { project_name: string; counts: SeverityCounts }>;
  new_last_7_days: number;
  kev_count: number;
}

export type GroupSyncStatusType = "pending" | "syncing" | "completed" | "failed" | "retrying";

export interface GroupSyncInfo {
  path: string;
  status: GroupSyncStatusType;
  fetched: number;
  error_message: string | null;
}

export interface SyncStatus {
  phase: "idle" | "full_sync" | "incremental_sync" | "completed" | "error";
  fetched: number;
  total: number | null;
  last_full_sync: number | null;
  last_incremental_sync: number | null;
  total_in_store: number;
  error_message: string | null;
  current_group: string | null;
  current_group_index: number;
  total_groups: number;
  retry_attempt: number | null;
  retry_max: number | null;
  failed_groups: string[];
  groups: GroupSyncInfo[];
  started_at: number | null;
}

export interface GitLabGroup {
  id: number;
  full_path: string;
  name: string;
}

export interface AppSettings {
  gitlab_url: string;
  gitlab_token: string;
  synced_groups: string[];
  sync_interval_secs: number;
  sla: SlaSettings;
  ui: UiSettings;
}

export interface SlaSettings {
  critical_hours: number;
  high_days: number;
  medium_days: number;
  low_days: number;
}

export interface UiSettings {
  page_size: number;
  theme: string;
}

export interface ProjectListItem {
  id: number;
  name: string;
  full_path: string;
  counts: SeverityCounts;
  total: number;
}

export interface ActionPayload {
  gitlab_id: string;
  comment?: string;
  dismissal_reason?: DismissalReason;
}
