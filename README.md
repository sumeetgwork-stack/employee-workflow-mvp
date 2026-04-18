# 🌌 DeepShell OS: The AI-Powered Focus Workspace

![DeepShell Banner](https://img.shields.io/badge/Status-Production--Ready-blueviolet?style=for-the-badge)
![Tech-Stack](https://img.shields.io/badge/Stack-React%20%7C%20Node%20%7C%20SQLite%20%7C%20Jira-blue?style=for-the-badge)

**DeepShell OS** is a keyboard-first, focus-oriented operating environment designed for elite engineering teams. It bridges the gap between high-level project management (Jira) and the granular execution of daily engineering tasks using native OS-level monitoring and Gemini AI.

---

## 🚀 Key Features

### 1. ⚡ AI-Driven Task Breakdown
Transform vague Jira tickets into actionable 2-hour subtask checklists.
- Powered by **Gemini 2.0 Flash**.
- Understands technical context to suggest optimal dev workflows.
- One-click synchronization from Jira key to local checklist.

### 2. 🛡️ Deep Focus Mode
A distraction-free, locked-down environment for "the zone."
- Active window management to ensure focus on development tools.
- Real-time productivity tracking.
- Interactive terminal integration.

### 3. 📊 Live OS Activity Monitor
Native integration with the Windows OS to track what's actually happening on the desktop.
- Multi-app tracking (VS Code, Chrome, Slack, etc.).
- **Windows-Native**: Uses PowerShell and User32.dll for precise foreground window detection.
- Historical logging with task mapping for project transparency.

### 4. 👨‍💼 Manager Sprint Dashboard
High-level visibility into team health without the micromanagement.
- Real-time sprint board for ticket creation.
- Direct-to-Jira synchronization (Assignees, Titles, Descriptions).
- Productivity scoring and top-app analysis per team member.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite, Tailwind CSS (Glassmorphism UI) |
| **Backend** | Node.js (Express), Better-SQLite3 |
| **AI Engine** | Google Gemini (Generative AI) |
| **Integration** | Jira REST API v3, PowerShell (OS Hooking) |
| **Auth** | JWT (JSON Web Tokens), Bcrypt.js |

---

## ⚙️ Installation & Setup

### Prerequisites
- Node.js (v18+)
- Jira Cloud Account (Email & API Token)
- Google Gemini API Key

### 1. Clone & Install
```bash
git clone <repository-url>
cd deepshell-os
npm install
cd frontend && npm install
cd ../backend && npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory:
```env
PORT=3001
VITE_API_URL=http://localhost:3001

# AI
GEMINI_API_KEY=your_gemini_key

# Jira
JIRA_DOMAIN=your-domain.atlassian.net
JIRA_EMAIL=your-jira-email@company.com
JIRA_API_TOKEN=your_jira_token

# Auth
JWT_SECRET=your_secure_random_string
```

### 3. Launch
Run the unified development command from the root:
```bash
npm run dev
```

---

## 📂 Project Structure

```text
├── backend/
│   ├── server.js            # Express API Server
│   ├── database.sqlite      # Local storage for tasks & activity
│   ├── services/            # Jira, AI, and Monitor business logic
│   └── windows-monitor.ps1  # Native OS Hook script
├── frontend/
│   ├── src/                 # React UI Components
│   └── vite.config.js       # Frontend build config
└── electron/                # Desktop app wrappers (Main entry)
```

---

## 📜 License
DeepShell OS is proprietary software. All rights reserved.
