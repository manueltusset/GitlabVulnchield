use reqwest::Client;
use serde::{Deserialize, Serialize};

use crate::error::VulnShieldError;
use crate::models::settings::AppSettings;

#[derive(Debug, Serialize, Deserialize)]
pub struct GitLabGroup {
    pub id: u64,
    pub full_path: String,
    pub name: String,
}

pub struct GitLabClient {
    pub(crate) http: Client,
    pub(crate) base_url: String,
    pub(crate) token: String,
}

impl GitLabClient {
    pub fn new(settings: &AppSettings) -> Result<Self, VulnShieldError> {
        let http = Client::builder()
            .timeout(std::time::Duration::from_secs(30))
            .build()?;

        Ok(Self {
            http,
            base_url: settings.gitlab_url.trim_end_matches('/').to_string(),
            token: settings.gitlab_token.clone(),
        })
    }

    pub fn graphql_url(&self) -> String {
        format!("{}/api/graphql", self.base_url)
    }

    pub fn api_v4_url(&self, path: &str) -> String {
        format!("{}/api/v4{}", self.base_url, path)
    }

    /// Lista todos os top-level groups acessiveis ao usuario
    pub async fn fetch_groups(&self) -> Result<Vec<GitLabGroup>, VulnShieldError> {
        let mut groups = Vec::new();
        let mut page = 1u32;

        loop {
            let url = self.api_v4_url(&format!(
                "/groups?per_page=100&page={}",
                page
            ));

            let resp = self
                .http
                .get(&url)
                .header("PRIVATE-TOKEN", &self.token)
                .send()
                .await?;

            let next_page = resp
                .headers()
                .get("x-next-page")
                .and_then(|v| v.to_str().ok())
                .and_then(|s| s.parse::<u32>().ok());

            if !resp.status().is_success() {
                let text = resp.text().await.unwrap_or_default();
                return Err(VulnShieldError::GitLabApi(format!(
                    "Failed to fetch groups: {}",
                    text
                )));
            }

            let page_groups: Vec<GitLabGroup> = resp.json().await?;
            if page_groups.is_empty() {
                break;
            }
            groups.extend(page_groups);

            match next_page {
                Some(n) if n > page => page = n,
                _ => break,
            }
        }

        tracing::info!("Found {} accessible groups", groups.len());
        Ok(groups)
    }
}
