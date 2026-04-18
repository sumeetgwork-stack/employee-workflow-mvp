# DeepShell OS: Technical Implementation Report

## 1. Project Overview
DeepShell is a specialized Operating Environment designed to eliminate developer distraction by merging the project management layer (Jira) with the execution layer (IDE/Terminal). It provides managers with non-intrusive visibility while giving developers AI-assisted task decomposition.

## 2. System Architecture

```mermaid
graph TD
    subgraph "Frontend (React + Vite)"
        UI[Glassmorphic UI]
        State[Task & Activity State]
        UI --> State
    end

    subgraph "Backend (Node.js + Express)"
        API[API Endpoints]
        Auth[JWT Authentication]
        DB[(SQLite File-DB)]
        API --> Auth
        API --> DB
    end

    subgraph "External Integrations"
        Jira[Jira Cloud API]
        Gemini[Gemini Vision/Text AI]
        API --> Jira
        API --> Gemini
    end

    subgraph "OS Layer"
        PS[PowerShell Monitor]
        API --> PS
    end
```

## 3. Implementation Details

### 3.1 OS-Level Monitoring
Instead of relying on browser extensions, DeepShell uses a **native PowerShell hook** (`windows-monitor.ps1`). 
- **Mechanism**: Calls `GetForegroundWindow` via `user32.dll`.
- **Sync**: Backend polls the OS every 5 seconds and pushes the focus state to the SQLite DB.
- **Privacy**: Only application names and window titles are tracked; content is never captured.

### 3.2 AI Task Decomposition
DeepShell solves the "blank page" problem in engineering.
- **Context**: The `ai.service.js` compiles the Jira ticket title and description.
- **Prompting**: Uses Gemini 2.0 to generate a checklist where each item is estimated at <2 hours.
- **Workflow**: Mapping specific developer tools to subtasks (e.g., "Run migrations in Terminal").

### 3.3 Security Model
- **Tokenization**: Standard JWT flow with 7-day expiration.
- **Proxy Pattern**: The frontend never talks to Jira directly. The backend acts as a secure proxy, shielding the `JIRA_API_TOKEN` and handling user-email mapping.
- **Database**: SQLite is utilized for localized, high-speed data access with WAL (Write-Ahead Logging) for reliability.

## 4. Database Schema

| Table | Purpose |
| :--- | :--- |
| **users** | Auth and role management (Manager vs Employee). |
| **tasks** | Local copy of Jira subtasks and execution state. |
| **activities** | Granular OS focus logs mapped to tasks. |
| **daily_stats** | Aggregated productivity data for dashboards. |

## 5. Future Roadmap
1. **Application Lock-out**: Hard-closing non-work apps during Focus Mode.
2. **Multi-Platform Support**: Mac and Linux native porting of the monitor script.
3. **Peer Collaboration**: Integrated "Deep Focus" status sharing across teams.

---
*Report Generated: 2026-04-18*
