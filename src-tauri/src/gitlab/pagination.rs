use serde_json::json;

use crate::error::VulnShieldError;

use super::client::GitLabClient;
use super::types::{GraphQLResponse, GroupVulnerabilitiesData, VulnerabilityNode};

impl GitLabClient {
    /// Busca uma pagina de vulnerabilidades de um grupo especifico
    pub async fn fetch_vulnerabilities_page(
        &self,
        group_path: &str,
        after: Option<&str>,
        first: u32,
        states: Option<&[&str]>,
    ) -> Result<VulnPage, VulnShieldError> {
        let mut variables = json!({
            "groupPath": group_path,
            "first": first,
        });

        if let Some(cursor) = after {
            variables["after"] = json!(cursor);
        }

        if let Some(states) = states {
            variables["state"] = json!(states);
        }

        let body = json!({
            "query": super::queries::GROUP_VULNERABILITIES_QUERY,
            "variables": variables,
        });

        let resp = self
            .http
            .post(self.graphql_url())
            .header("Authorization", format!("Bearer {}", self.token))
            .header("Content-Type", "application/json")
            .json(&body)
            .send()
            .await?;

        let status = resp.status();
        if !status.is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(VulnShieldError::GitLabApi(format!(
                "HTTP {}: {}",
                status, text
            )));
        }

        let gql_resp: GraphQLResponse<GroupVulnerabilitiesData> = resp.json().await?;

        if let Some(errors) = gql_resp.errors {
            if !errors.is_empty() {
                let msgs: Vec<String> = errors.into_iter().map(|e| e.message).collect();
                return Err(VulnShieldError::GitLabApi(msgs.join(", ")));
            }
        }

        let data = gql_resp
            .data
            .and_then(|d| d.group)
            .ok_or_else(|| VulnShieldError::GitLabApi("Group not found".to_string()))?;

        Ok(VulnPage {
            nodes: data.vulnerabilities.nodes,
            end_cursor: data.vulnerabilities.page_info.end_cursor,
            has_next_page: data.vulnerabilities.page_info.has_next_page,
        })
    }
}

pub struct VulnPage {
    pub nodes: Vec<VulnerabilityNode>,
    pub end_cursor: Option<String>,
    pub has_next_page: bool,
}
