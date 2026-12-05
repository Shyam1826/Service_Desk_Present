# Enterprise IT Service Desk Portal

A full-stack, real-time IT Service Management (ITSM) and ticketing platform engineered to streamline incident and service request workflows, enforce dynamic Service Level Agreements (SLAs), and manage organizational infrastructure across multi-unit enterprise environments.

---

## 📋 Table of Contents
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [System Architecture & Directory Structure](#-system-architecture--directory-structure)
- [Role-Based Access Control (RBAC)](#-role-based-access-control-rbac)
- [Getting Started](#-getting-started)
- [Excel Bulk Ingestion Guide](#-excel-bulk-ingestion-guide)
- [Deployment Notes](#-deployment-notes)

---

## ✨ Key Features

### 🎫 Ticket Lifecycle & SLA Engine
* **Multi-Tier Request Dispatching:** Supports both **Service Requests** and **Incident Requests** with cascading searchable selectors (`Unit / Location` → `Department` → `Application` → `Category` → `Sub-Category`), plus fallback custom category entry.
* **Real-Time SLA Countdown & Pause/Resume Tracking:** Automatically calculates resolution deadlines based on priority tiers (**Basic**, **Moderate**, **Severe**) and tracks active vs. paused (`On Hold`) durations to compute accurate **Net Processing Time / Turnaround Time (TAT)**.
* **Unified Ticket Detail Trace:** Interactive modal displaying complete ticket telemetry—raiser details, assignment chain, start/close timestamps (IST), paused duration, problem description, and mandatory resolution remarks.
* **User Self-Closure:** End users can track their personal active/archived tickets and self-close resolved requests with solution remarks.

### 🏢 Enterprise Master Data & Infrastructure Management
* **Master User Profiles:** Provision and edit user accounts with multi-select assignments across Units, Departments, and Applications.
* **Application & Classification Matrix:** Manage software asset profiles, map application URLs, and configure custom SLA thresholds per category/sub-category.
* **Infrastructure Configuration:** Dynamically add and toggle active/deactivated states for organizational **Units (Locations)** and **Departments**.
* **Soft-Delete & Status Toggles:** Non-destructive activation and deactivation workflows with visual status badges and visibility scope filters (`Active Only`, `Deactivated Only`, `All Records`).

### 📊 Reporting, Audit Logs & UI/UX
* **Excel Bulk Ingestion & Export:** Download standardized `.xlsx` templates to bulk-import classification matrices, and export filtered Ticket Queues or System Audit Logs directly to formatted Excel spreadsheets.
* **System Audit Logs:** Immutable activity tracking capturing operator actions, event types, descriptions, and IST timestamps with date-range filtering.
* **Adaptive Dark & Light Mode:** Semantic theme architecture ensuring WCAG-compliant contrast across data grids, modals, and forms, paired with customizable table columns and arrow-navigated pagination.
* **Real-Time Sync:** Powered by WebSockets (`Socket.io`) for live queue updates and infrastructure synchronization across active sessions.

---

## 🛠 Tech Stack

* **Frontend:** React.js (Vite), Tailwind CSS, Lucide Icons, SheetJS (`xlsx`), Socket.io Client
* **Backend:** Node.js, Express.js, Socket.io
* **Database:** MS-SQL Server (`mssql` / T-SQL)
* **Hosting / Reverse Proxy:** Windows IIS with `iisnode` & URL Rewrite (Production) / Vite Dev Server (Development)

---

## 📁 System Architecture & Directory Structure

```text
Service_Desk_present/
├── api/                        # Backend REST API route controllers
│   ├── audit-logs/             # System audit trail endpoints
│   ├── classifications/        # Applications, categories, SLA & bulk Excel import routes
│   ├── infrastructure/         # Units (Locations) and Departments management routes
│   ├── tickets/                # Ticket creation, assignment, pause/resume & closure routes
│   └── users/                  # Authentication, profile provisioning & team mapping routes
├── frontend-src/               # React + Vite frontend source code
│   ├── src/
│   │   ├── components/         # Reusable UI components (Navbar, Theme toggle, etc.)
│   │   ├── pages/
│   │   │   └── Dashboard.jsx   # Main workspace, Ticket Queue, Admin grids & modals
│   │   ├── App.jsx             # Root routing, session gate & Socket.io initialization
│   │   └── index.css           # Global CSS variables & light/dark theme tokens
│   └── package.json
├── client-build/               # Compiled production frontend bundle served by Express/IIS
├── server.js                   # Express server entry point, API mounting & Socket.io setup
└── web.config                  # Windows IIS / iisnode reverse proxy & URL rewrite rules
```

---

## 🔐 Role-Based Access Control (RBAC)

The portal enforces strict separation between **Personal Desk View** (where all roles only see tickets they personally raised) and **Work Workspace View** (scoped by operational clearance):

| Role | Raise & Self-Close Tickets | View Team Queue | Pause / Resume / Resolve | Assign Tickets | Manage Users | Manage Apps & Infrastructure | System Audit Logs |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **User** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Team Member (Engineer)** | ✅ | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Application Support Manager** | ✅ | ✅ | ✅ | ✅ | ✅ (View/Edit) | ❌ | ❌ |
| **Admin / Administrator** | ✅ | ✅ | ✅ | ✅ | ✅ (Full CRUD) | ✅ | ✅ |

---

## 🚀 Getting Started

### Prerequisites
* **Node.js** (v18+ recommended)
* **Microsoft SQL Server** instance with configured schema tables (`Users`, `Tickets`, `Projects`, `Classifications`, `Units`, `Departments`, `AuditLogs`)

### 1. Clone the Repository
```bash
git clone <your-repository-url>
cd Service_Desk_present
```

### 2. Configure Environment Variables
Create a `.env` file in the root directory (and in `frontend-src/` if overriding the API base URL):

**Root `.env` (Backend):**
```env
PORT=5000
DB_USER=your_mssql_username
DB_PASSWORD=your_mssql_password
DB_SERVER=localhost
DB_DATABASE=ServiceDeskDB
DB_PORT=1433
```

**`frontend-src/.env` (Optional Frontend Override):**
```env
VITE_API_URL=/api
```

### 3. Install Dependencies & Build Frontend
```bash
# Install backend dependencies
npm install

# Install frontend dependencies and build production assets
cd frontend-src
npm install
npm run build
cd ..
```

### 4. Start the Application
```bash
# Start the Express + Socket.io server (serves API and compiled client-build)
node server.js
```
Visit `http://localhost:5000` in your browser.

---

## 📥 Excel Bulk Ingestion Guide

Administrators can bulk-upload classification matrices under **Manage Applications → Add Classification**:
1. Click **Download Template** to obtain the formatted `.xlsx` spreadsheet.
2. Populate columns with valid `ProjectName`, `TicketType` (`Service Request` or `Incident Request`), `Category`, `SubCategory`, `SLA_Basic_Mins`, `SLA_Moderate_Mins`, and `SLA_Severe_Mins`.
3. Select the file in the **Excel Bulk Ingestion Hub** and click **Confirm Upload & Ingest**.

---

## 🌐 Deployment Notes (Windows IIS / iisnode)

When deploying on Windows Server with IIS:
1. Ensure the **IIS URL Rewrite** module and **iisnode** are installed.
2. Point the IIS Site physical path to the root directory containing `server.js`, `web.config`, and `client-build/`.
3. Ensure `web.config` routes `/api/*` and `/socket.io/*` requests to `server.js` while serving static assets from `client-build/`.