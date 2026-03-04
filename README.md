<p align="center">
  <img src="src/assets/logo.png" alt="Gitlab VulnChield" width="120" />
</p>

<h1 align="center">Gitlab VulnChield</h1>

<p align="center">
  A native desktop vulnerability management tool for GitLab.
  <br />
  Built with Tauri v2, React and Rust.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.1.0-green" alt="Version 0.1.0" />
  <img src="https://img.shields.io/badge/Tauri-v2-blue" alt="Tauri v2" />
  <img src="https://img.shields.io/badge/Rust-2021-orange" alt="Rust" />
  <img src="https://img.shields.io/badge/React-19-61dafb" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178c6" alt="TypeScript" />
  <img src="https://img.shields.io/badge/License-MIT-green" alt="License" />
</p>

---

## What is Gitlab VulnChield?

Gitlab VulnChield is a cross-platform desktop application for managing and triaging security vulnerabilities from GitLab instances. It connects to the GitLab GraphQL API to aggregate vulnerability data across multiple groups and projects, providing a fast, native interface for security teams.

Unlike web-based dashboards, VulnChield runs natively on macOS, Linux and Windows with near-instant startup, offline access to cached data and a glassmorphism-inspired UI.

## Key Features

### Dashboard
- **Severity breakdown** - Visual overview of Critical, High, Medium and Low vulnerabilities
- **Scanner distribution** - Pie chart showing SAST, DAST, Dependency Scanning, Container Scanning and Secret Detection
- **Top vulnerable projects** - Ranked list of projects with the most open vulnerabilities
- **Trend indicators** - Delta metrics showing changes since last sync

### Vulnerability List
- **Virtual scrolling** - Handles 40,000+ vulnerabilities without lag
- **Advanced filtering** - By severity, state, scanner, project and date range
- **Sortable columns** - Title, severity, state, scanner, project, detected date
- **Full-text search** - Filter by vulnerability title or identifier
- **Bulk selection** - Multi-select for batch triage operations

### Vulnerability Detail
- **Full description** - Markdown-rendered vulnerability details from GitLab
- **Location info** - File path, line number and blob link to source code
- **Identifiers** - CVE, CWE and external references with clickable links
- **Solution** - Remediation guidance when available
- **State actions** - Confirm, Dismiss (with reason) or Resolve directly from the app

### Triage Queue
- **Focused workflow** - Card-based view for processing unconfirmed vulnerabilities
- **Severity grouping** - Organized by severity for priority-based triage
- **Quick actions** - One-click Confirm, Dismiss or Resolve with keyboard shortcuts

### Project Explorer
- **Group hierarchy** - Browse projects organized by GitLab groups
- **Per-project stats** - Vulnerability counts by severity for each project
- **Direct navigation** - Click to filter vulnerability list by project

### Sync Engine
- **Full sync** - Initial bulk import of all vulnerabilities via cursor-based GraphQL pagination
- **Incremental sync** - Periodic delta updates fetching only changed records
- **Multi-group** - Sync across multiple GitLab groups simultaneously
- **SQLite storage** - Persistent local cache with indexed queries
- **Real-time status** - Live sync progress with items synced, duration and error reporting

### Settings
- **GitLab connection** - URL, personal access token and API configuration
- **Group selection** - Choose which GitLab groups to sync
- **Sync interval** - Configurable automatic sync frequency
- **Connection test** - Validate GitLab connectivity before saving

## Architecture

```
src/                          # React frontend (TypeScript)
  components/
    layout/                   # AppLayout, Sidebar, WindowTitleBar
    ui/                       # Design system (shadcn/ui based)
  pages/                      # Dashboard, Vulnerabilities, Detail, Triage, Projects, Sync, Settings
  stores/                     # Zustand stores (filters, UI state)
  lib/                        # Tauri IPC wrappers, utilities, platform detection
  styles/                     # Global CSS with glassmorphism tokens

src-tauri/                    # Rust backend
  src/
    commands/                 # Tauri command handlers (IPC layer)
    gitlab/                   # GitLab GraphQL client, queries and types
    sync/                     # Full and incremental sync worker
    store/                    # SQLite database with indexed queries
    models/                   # Vulnerability, Project, Severity data structures
    settings/                 # Persistent settings via tauri-plugin-store
    state/                    # AppState with shared RwLock-based access
```

### Design Decisions
- **No web server** - Tauri IPC for all backend communication (type-safe, no HTTP overhead)
- **SQLite cache** - Local database for offline access and fast queries without network
- **Cursor-based pagination** - Handles GitLab's GraphQL pagination for large datasets
- **Incremental sync** - Only fetches changed records after initial full sync
- **parking_lot::RwLock** - Fast read-write locking for concurrent state access
- **Custom titlebar** - Platform-native window controls (macOS traffic lights / Linux+Windows buttons)
- **Glassmorphism UI** - Frosted glass surfaces with backdrop blur and animated orbs

## Tech Stack

| Layer | Technology |
|-------|-----------:|
| **Framework** | Tauri v2 |
| **Backend** | Rust (2021 edition) |
| **Frontend** | React 19, TypeScript 5.7, Vite 6 |
| **Styling** | Tailwind CSS 3 |
| **UI Components** | shadcn/ui |
| **State** | Zustand 5, TanStack Query 5 |
| **Data Table** | TanStack Table 8, TanStack Virtual 3 |
| **Charts** | Recharts 2 |
| **Database** | SQLite (rusqlite) |
| **HTTP** | reqwest (rustls) |
| **Font** | IBM Plex Sans, JetBrains Mono |

## Getting Started

### Prerequisites
- [Rust](https://rustup.rs/) (stable toolchain)
- [Node.js](https://nodejs.org/) (v18+)
- [Tauri v2 prerequisites](https://v2.tauri.app/start/prerequisites/)
- A GitLab instance with API access (personal access token with `read_api` scope)

### Development

```bash
npm install
npm run tauri dev
```

### Build

```bash
npm run tauri build
```

Artifacts are written to `src-tauri/target/release/bundle/`.

| Platform | Artifacts |
|----------|-----------:|
| macOS (Apple Silicon) | `.dmg` |
| macOS (Intel) | `.dmg` |
| Linux | `.deb`, `.AppImage` |
| Windows | `.exe` (NSIS installer) |

## Configuration

On first launch, go to **Settings** and configure:

1. **GitLab URL** - Your GitLab instance URL (e.g. `https://gitlab.example.com`)
2. **Access Token** - Personal access token with `read_api` scope
3. **Groups** - Select which GitLab groups to sync vulnerabilities from
4. **Sync Interval** - How often to fetch updates (default: 300 seconds)

Click **Test Connection** to validate before saving.

## Recommended IDE Setup

- [VS Code](https://code.visualstudio.com/) + [Tauri](https://marketplace.visualstudio.com/items?itemName=tauri-apps.tauri-vscode) + [rust-analyzer](https://marketplace.visualstudio.com/items?itemName=rust-lang.rust-analyzer)
