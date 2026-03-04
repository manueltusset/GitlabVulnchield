pub const CONFIRM_MUTATION: &str = r#"
mutation ConfirmVulnerability($id: VulnerabilityID!) {
  vulnerabilityConfirm(input: { id: $id }) {
    errors
  }
}
"#;

pub const DISMISS_MUTATION: &str = r#"
mutation DismissVulnerability($id: VulnerabilityID!, $comment: String!, $dismissalReason: VulnerabilityDismissalReason!) {
  vulnerabilityDismiss(input: { id: $id, comment: $comment, dismissalReason: $dismissalReason }) {
    errors
  }
}
"#;

pub const RESOLVE_MUTATION: &str = r#"
mutation ResolveVulnerability($id: VulnerabilityID!) {
  vulnerabilityResolve(input: { id: $id }) {
    errors
  }
}
"#;

pub const REVERT_MUTATION: &str = r#"
mutation RevertVulnerability($id: VulnerabilityID!) {
  vulnerabilityRevertToDetected(input: { id: $id }) {
    errors
  }
}
"#;

pub const CREATE_NOTE_MUTATION: &str = r#"
mutation CreateNote($noteableId: NoteableID!, $body: String!) {
  createNote(input: { noteableId: $noteableId, body: $body }) {
    errors
  }
}
"#;
