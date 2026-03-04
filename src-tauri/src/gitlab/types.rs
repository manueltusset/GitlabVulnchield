use serde::Deserialize;

/// Wrapper para respostas GraphQL
#[derive(Debug, Deserialize)]
pub struct GraphQLResponse<T> {
    pub data: Option<T>,
    pub errors: Option<Vec<GraphQLError>>,
}

#[derive(Debug, Deserialize)]
pub struct GraphQLError {
    pub message: String,
}

/// Resposta da query de vulnerabilidades do grupo
#[derive(Debug, Deserialize)]
pub struct GroupVulnerabilitiesData {
    pub group: Option<GroupData>,
}

#[derive(Debug, Deserialize)]
pub struct GroupData {
    pub vulnerabilities: VulnerabilityConnection,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnerabilityConnection {
    pub page_info: PageInfo,
    pub nodes: Vec<VulnerabilityNode>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageInfo {
    pub end_cursor: Option<String>,
    pub has_next_page: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnerabilityNode {
    pub id: String,
    pub title: String,
    pub severity: String,
    pub state: String,
    pub report_type: String,
    pub detected_at: Option<String>,
    pub confirmed_at: Option<String>,
    pub resolved_at: Option<String>,
    pub dismissed_at: Option<String>,
    pub dismissal_reason: Option<String>,
    pub description: Option<String>,
    pub solution: Option<String>,
    pub scanner: Option<ScannerNode>,
    pub project: Option<ProjectNode>,
    pub location: Option<serde_json::Value>,
    pub identifiers: Option<Vec<IdentifierNode>>,
    pub links: Option<Vec<LinkNode>>,
    pub notes: Option<NotesConnection>,
    pub issue_links: Option<IssueLinkConnection>,
    pub merge_requests: Option<MrConnection>,
}

#[derive(Debug, Deserialize)]
pub struct ScannerNode {
    pub name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectNode {
    pub id: String,
    pub name: String,
    pub full_path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct IdentifierNode {
    pub name: String,
    pub external_type: String,
    pub external_id: String,
    pub url: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct LinkNode {
    pub name: Option<String>,
    pub url: String,
}

#[derive(Debug, Deserialize)]
pub struct NotesConnection {
    pub nodes: Vec<NoteNode>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteNode {
    pub body: String,
    pub author: AuthorNode,
    pub created_at: String,
}

#[derive(Debug, Deserialize)]
pub struct AuthorNode {
    pub name: String,
}

#[derive(Debug, Deserialize)]
pub struct IssueLinkConnection {
    pub nodes: Vec<IssueLinkNode>,
}

#[derive(Debug, Deserialize)]
pub struct IssueLinkNode {
    pub issue: IssueRef,
}

#[derive(Debug, Deserialize)]
pub struct IssueRef {
    pub iid: String,
}

#[derive(Debug, Deserialize)]
pub struct MrConnection {
    pub nodes: Vec<MrNode>,
}

#[derive(Debug, Deserialize)]
pub struct MrNode {
    pub iid: String,
}

/// Resposta da query de detalhe
#[derive(Debug, Deserialize)]
pub struct VulnerabilityDetailData {
    pub vulnerability: Option<VulnerabilityNode>,
}

/// Resposta de mutations
#[derive(Debug, Deserialize)]
pub struct MutationResponse {
    pub errors: Option<Vec<String>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnerabilityConfirmResponse {
    pub vulnerability_confirm: Option<MutationResponse>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnerabilityDismissResponse {
    pub vulnerability_dismiss: Option<MutationResponse>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnerabilityResolveResponse {
    pub vulnerability_resolve: Option<MutationResponse>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnerabilityRevertResponse {
    pub vulnerability_revert_to_detected: Option<MutationResponse>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateNoteResponse {
    pub create_note: Option<MutationResponse>,
}

/// Trend data
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnCountByDayData {
    pub group: Option<VulnCountByDayGroup>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VulnCountByDayGroup {
    pub vulnerabilities_count_by_day: VulnCountByDayConnection,
}

#[derive(Debug, Deserialize)]
pub struct VulnCountByDayConnection {
    pub nodes: Vec<VulnCountByDayNode>,
}

#[derive(Debug, Clone, Deserialize, serde::Serialize)]
pub struct VulnCountByDayNode {
    pub date: String,
    pub critical: u64,
    pub high: u64,
    pub medium: u64,
    pub low: u64,
    pub info: u64,
    pub unknown: u64,
    pub total: u64,
}
