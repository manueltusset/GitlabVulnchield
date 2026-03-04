/// Query principal para listar vulnerabilidades de um grupo
pub const GROUP_VULNERABILITIES_QUERY: &str = r#"
query GroupVulnerabilities($groupPath: ID!, $after: String, $first: Int!, $state: [VulnerabilityState!]) {
  group(fullPath: $groupPath) {
    vulnerabilities(first: $first, after: $after, state: $state, sort: detected_desc) {
      pageInfo {
        endCursor
        hasNextPage
      }
      nodes {
        id
        title
        severity
        state
        reportType
        detectedAt
        confirmedAt
        resolvedAt
        dismissedAt
        dismissalReason
        scanner {
          name
        }
        project {
          id
          name
          fullPath
        }
        location {
          ... on VulnerabilityLocationSast {
            file
            startLine
          }
          ... on VulnerabilityLocationDependencyScanning {
            file
          }
          ... on VulnerabilityLocationSecretDetection {
            file
            startLine
          }
          ... on VulnerabilityLocationContainerScanning {
            image
          }
        }
        identifiers {
          name
          externalType
          externalId
          url
        }
        issueLinks(first: 1) {
          nodes {
            issue {
              iid
            }
          }
        }
        mergeRequests(first: 1) {
          nodes {
            iid
          }
        }
      }
    }
  }
}
"#;

/// Query para buscar detalhes completos de uma vulnerabilidade
pub const VULNERABILITY_DETAIL_QUERY: &str = r#"
query VulnerabilityDetail($id: VulnerabilityID!) {
  vulnerability(id: $id) {
    id
    title
    description
    severity
    state
    reportType
    detectedAt
    confirmedAt
    resolvedAt
    dismissedAt
    dismissalReason
    solution
    scanner {
      name
    }
    project {
      id
      name
      fullPath
    }
    location {
      ... on VulnerabilityLocationSast {
        file
        startLine
        endLine
      }
      ... on VulnerabilityLocationDependencyScanning {
        file
      }
      ... on VulnerabilityLocationSecretDetection {
        file
        startLine
        endLine
      }
      ... on VulnerabilityLocationContainerScanning {
        image
      }
    }
    identifiers {
      name
      externalType
      externalId
      url
    }
    links {
      name
      url
    }
    notes {
      nodes {
        body
        author {
          name
        }
        createdAt
      }
    }
    issueLinks {
      nodes {
        issue {
          iid
        }
      }
    }
    mergeRequests {
      nodes {
        iid
      }
    }
  }
}
"#;

/// Query para contar vulnerabilidades por dia (trend)
pub const VULNERABILITY_COUNT_BY_DAY_QUERY: &str = r#"
query VulnerabilityCountByDay($groupPath: ID!, $startDate: ISO8601Date!, $endDate: ISO8601Date!) {
  group(fullPath: $groupPath) {
    vulnerabilitiesCountByDay(startDate: $startDate, endDate: $endDate) {
      nodes {
        date
        critical
        high
        medium
        low
        info
        unknown
        total
      }
    }
  }
}
"#;
