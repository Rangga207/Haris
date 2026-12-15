# CampusFix — Official User & Operational Manual

**System:** CampusFix — Campus Facility Complaint & Service Request System  
**Production URL:** `https://haris-isapm.vercel.app`  
**Facilities Unit:** Campus Facilities Unit  
**Emergency Life-Safety Hotline:** `+62 21 555-0911` (Extension `911`)  
**Document Version:** `v1.0` (Updated `2026-12-15`)

---

## Table of Contents

1. [System Overview](#1-system-overview)
2. [Roles & Access Matrix](#2-roles--access-matrix)
3. [Authentication, Self-Registration & Mobile Navigation](#3-authentication-self-registration--mobile-navigation)
4. [Reporter Guide (Students, Lecturers & Staff)](#4-reporter-guide-students-lecturers--staff)
5. [Technician Guide (Field Maintenance Crews)](#5-technician-guide-field-maintenance-crews)
6. [Facilities Admin / Dispatcher Guide](#6-facilities-admin--dispatcher-guide)
7. [Unit Head & Executive Oversight Guide](#7-unit-head--executive-oversight-guide)
8. [Automated Operations & Policies](#8-automated-operations--policies)

---

## 1. System Overview

**CampusFix** replaces fragmented manual, verbal, and chat-based facility complaints with a centralized, transaction-safe service ticketing platform. Every issue submitted through CampusFix receives:

- **Unique Tracking ID:** Monthly atomic sequence (`CF-YYYYMM-NNNN`, e.g., `CF-202612-0007`).
- **Automated Priority & SLA Baseline:** Category-based initial priority with automatic escalation to `CRITICAL` (`30 minutes` response SLA) when flagged as a safety hazard.
- **Persistent Cloud Photo Evidence:** Before-repair and after-repair JPG/PNG photos (up to `5 MB`) uploaded securely to Supabase Object Storage (`campusfix-attachments`).
- **Immutable Audit Trail:** Every triage note, hold reason, assignment, and resolution step is permanently recorded in `TicketStatusHistory`.

> [!CAUTION]
> **Life-Safety Emergency Policy:** CampusFix is an asynchronous maintenance workflow platform and **must not** be used to report active fires, gas leaks, electrical fires, flooding, or medical emergencies. Call Campus Emergency directly at **`+62 21 555-0911` (Ext. 911)** shown in the top navigation bar.

---

## 2. Roles & Access Matrix

| Role | Access Scope | Default Portal | Core Capabilities |
| :--- | :--- | :--- | :--- |
| **Reporter** (`REPORTER`) | Own tickets only | `/requests` | Self-register online, submit complaints + `BEFORE` photos, reply to `NEEDS_INFO`, verify fixes (1–5★ rating) or reopen within 3 days. |
| **Technician** (`TECHNICIAN`) | Assigned tickets only | `/jobs` | View prioritized work queue, log `Start Work`, interim notes, `Hold` reason, `Resume`, and `Resolve` with completion notes + `AFTER` photos. |
| **Facilities Admin** (`ADMIN`) | System-wide | `/inbox` | Triage complaints, adjust priority (with justification when overriding), assign/reassign technicians, merge duplicates, log walk-in/WhatsApp/phone tickets, manage buildings/rooms/categories/users. |
| **Unit Head** (`UNIT_HEAD`) | Read-only oversight | `/dashboard` | Monitor Executive KPIs, interactive 7D/14D activity charts, status/urgency/building/category breakdowns, technician load, overdue backlogs, and CSV exports. |

---

## 3. Authentication, Self-Registration & Mobile Navigation

### 3.1 Signing In (`/login`)
1. Open the portal (`/login`).
2. Enter your institutional **Email** and **Password** (click **Show** to verify password characters if needed).
3. Click **Sign In →**. You are automatically routed to your role-specific workspace (`/requests`, `/jobs`, `/inbox`, or `/dashboard`).
4. On desktop, the left **Workflow Explorer** cycles through the 4 lifecycle stages (`Report → Triage → Fix → Verify`). Hovering or clicking any stage pauses auto-advance to inspect details.

![CampusFix Desktop Login Portal](./screenshots/01-login-desktop.png)

### 3.2 Self-Registration for Reporters (`/register` or `Create Account` Tab)
Students, lecturers, and staff without an existing account can self-register immediately:
1. Click **Create Account** at the top of the auth card (or visit `/register`).
2. Fill in **Full Name**, **Email**, optional **Phone / WhatsApp**, **Password**, and **Confirm Password**.
   - **Password policy enforced:** Minimum `8` characters, at least `1` uppercase letter (`A-Z`), `1` lowercase letter (`a-z`), and `1` digit (`0-9`). A 3-bar strength indicator updates live as you type.
3. Click **Create Account →**. You are automatically signed in with `REPORTER` access and directed to `/requests`.
   - *Note:* Dispatcher (`ADMIN`), `TECHNICIAN`, and `UNIT_HEAD` accounts cannot be self-registered publicly and are provisioned strictly by a Facilities Admin under **Users** (`/admin/users`).

![CampusFix Registration Screen](./screenshots/02-register-desktop.png)

### 3.3 Mobile App Experience (`< 768px`)
On phones and narrow tablets, CampusFix adapts into a thumb-friendly mobile layout:
- **Login Form First:** The sign-in/registration card renders immediately above the fold without horizontal scrolling.
- **Docked Bottom Navigation Bar:** Instead of a desktop left sidebar, mobile screens place primary role tabs at the bottom edge (`Requests / Report / Alerts / Menu` for Reporters; `Inbox / New / Overview / Alerts / More` for Admins; `My Jobs / Alerts / Menu` for Technicians).
- **Menu / More Bottom Sheet:** Tapping **More** or **Menu** opens a slide-up sheet containing secondary admin pages, the Campus Emergency hotline, and **Sign Out**.

| Mobile Login View (`390×844`) | Mobile Reporter Portal & Bottom Bar |
| :---: | :---: |
| ![CampusFix Mobile Login](./screenshots/11-login-mobile.png) | ![CampusFix Mobile Bottom Navigation](./screenshots/12-reporter-mobile-bottomnav.png) |

---

## 4. Reporter Guide (Students, Lecturers & Staff)

### 4.1 Tracking Requests (`/requests`)
1. The **My Requests** workspace displays all your submitted issues alongside visual progress steppers (`Submitted → Assigned → Fixing → Resolved`).
2. Use the horizontal status filter pills (`All`, `Submitted`, `Assigned`, `In Progress`, `On Hold`, `Resolved`, `Closed`) to filter active or historical complaints.
3. Click **View Timeline & Details** or **Track** on any ticket to inspect technician notes, timestamps, and attachments.

![Reporter My Requests Dashboard](./screenshots/09-reporter-requests.png)

### 4.2 Submitting a New Facility Issue (`/requests/new`)
Click **Report an Issue** from the top banner (or **Report** in the mobile bottom bar) to open the 3-step form:
1. **1. Location:** Select the **Building** first; the **Room** selector dynamically loads rooms inside that building.
2. **2. Issue Type:** Tap the matching category tile (e.g., *Electrical*, *Plumbing and water*, *Air conditioning and ventilation*). An **Auto Priority** pill displays the baseline urgency.
3. **3. Details & Photo:**
   - Describe the symptom clearly (minimum 5 characters, e.g., *"Ceiling light flickering near podium"*).
   - Tick **Urgent safety risk** if exposed live wires, gas leaks, structural hazards, or flooding are present (automatically escalates initial priority to `CRITICAL`).
   - Optionally tap/drag a JPG or PNG photo (max `5 MB`) into the dropzone. Photos are stored directly in the Supabase cloud bucket.
4. Click **Submit Report**. You will see a confirmation screen with your permanent Ticket Number (`CF-YYYYMM-NNNN`).

![Reporter New Request Form](./screenshots/10-reporter-new-request.png)

### 4.3 Answering Dispatcher Questions (`NEEDS_INFO`)
If Facilities Admin needs clarification before dispatching:
1. Open the ticket from **Alerts** (`/notifications`) or **My Requests**.
2. An amber **More Info Requested** panel displays the dispatcher's question.
3. Enter your clarification and click **Send Reply**. The ticket automatically returns to `SUBMITTED` for dispatch.

### 4.4 Verifying Completion or Reopening (`RESOLVED` → `CLOSED` / `REOPENED`)
Once a technician marks the issue `RESOLVED`:
1. Review the technician's completion notes and any attached **After Photo** on `/requests/[id]`.
2. **If resolved satisfactorily:** Select a `1–5` star quality rating, optionally add feedback comments, and click **Confirm & Close**.
3. **If the fault persists:** Within **3 days (72 hours)** of resolution, click **Reopen Issue**, state why the repair is incomplete, and submit to route the ticket back to the dispatch queue.
4. *Auto-Close Policy:* Resolved tickets left unconfirmed for more than 72 hours are automatically transitioned to `CLOSED` by the scheduled `/api/cron/auto-close` job.

---

## 5. Technician Guide (Field Maintenance Crews)

### 5.1 My Assigned Jobs (`/jobs`)
- Displays only tickets assigned to your account, sorted automatically by **Priority** (`CRITICAL` first) and **Target Date**.
- Cards show live status progress, overdue SLA highlights (`OVERDUE` badge + red left accent border), building/room code, and due date.
- Filter quickly using the top count pills (`All`, `Assigned`, `In Progress`, `On Hold`, `Resolved`).

![Technician Assigned Jobs Queue](./screenshots/07-technician-jobs.png)

### 5.2 Field Execution Workspace (`/jobs/[id]`)
Open any job card to access location details, reporter contact information, `BEFORE` photos, the full timeline, and **Field Actions**:
- **Start Work** (`ASSIGNED → IN_PROGRESS`): Tap when arriving on site (optional start note).
- **Add Note** *(available while Assigned, In Progress, or On Hold)*: Append interim diagnostic updates (e.g., *"Replaced blown fuse, monitoring circuit stability"*) without changing ticket status.
- **Hold** (`IN_PROGRESS → ON_HOLD`): Pause work when blocked by spare parts or external vendors. Requires a mandatory **Hold Reason**.
- **Resume** (`ON_HOLD → IN_PROGRESS`): Restart work once parts or access are ready.
- **Resolve** (`IN_PROGRESS → RESOLVED`): Enter required **What did you fix?** completion summary and optionally attach an **After Photo** (`JPG`/`PNG` up to `5 MB`) uploaded to Supabase Storage.
- **Clear Status Feedback:** During submission, a live spinner message indicates the step (`"Uploading after-photo to Supabase & resolving..."`); once finished, a green confirmation banner confirms the new status and offers a direct **Back to My Jobs →** link.

![Technician Job Workspace](./screenshots/08-technician-workspace.png)

---

## 6. Facilities Admin / Dispatcher Guide

### 6.1 Ticket Inbox (`/inbox`)
- **Triage Summary Strip:** Clickable counters at the top filter immediately to **Showing (All)**, **Needs Triage (`SUBMITTED`)**, **Critical**, or **Past Deadline (`OVERDUE`)**.
- **Search & Multi-Filter Bar:** Search by ticket number, keyword, or reporter name, or expand **Filter by status, priority, building, or category** for fine-grained filtering.

![Admin Operational Ticket Inbox](./screenshots/04-admin-inbox.png)

### 6.2 Triaging, Assigning & Merging Duplicates (`/tickets/[id]`)
Open any ticket from `/inbox` to access **Dispatcher Actions**:
1. **Assign Tab:** Choose a technician (showing live active and critical job counts), confirm or adjust the **Due Date** (auto-suggested using Mon–Fri campus working days), add optional instructions, and click **Assign Technician**. Reassigning an already assigned ticket automatically closes the previous assignment log (`unassignedAt`).
2. **Priority Tab:** Override priority using the color-coded urgency buttons (`CRITICAL`, `HIGH`, `MEDIUM`, `LOW`). Changing away from the system-suggested baseline requires a **mandatory justification reason** stored in `TicketStatusHistory`. Escalating a ticket to `CRITICAL` triggers both in-app alerts and automated admin email alerts (`CR-01`).
3. **Ask Info / Reject Tabs:** When status is `SUBMITTED`, send clarification questions (`NEEDS_INFO`) or reject out-of-scope requests (`REJECTED`) with mandatory explanations.
4. **Duplicate Merge Banner:** When an open ticket matches the same building, room, and category as another active ticket, select the primary ticket in the warning banner and click **Merge** (`MERGED`).

![Admin Ticket Detail and Triage Console](./screenshots/05-admin-triage-detail.png)

### 6.3 Logging Offline Complaints (`/tickets/new`)
Click **New Ticket** in `/inbox` to record complaints reported via **Walk-in**, **WhatsApp**, **Phone**, or **Web** on behalf of registered campus users or walk-in visitors.

### 6.4 Master Data & User Directory (`/admin/master-data`, `/admin/users`)
- **Locations & Types (`/admin/master-data`):** Create, edit, toggle active state, or safely delete campus **Buildings**, **Rooms**, and **Categories** (including default SLA priorities). Deletion is blocked with a clear warning if historical tickets reference that record.
- **Users (`/admin/users`):** Provision new `ADMIN`, `UNIT_HEAD`, `TECHNICIAN` (with trade specialization: `general`, `electrical`, `plumbing`, `HVAC`), or `REPORTER` accounts, update profiles/passwords, or deactivate/reactivate accounts via accessible confirmation modals.

![Admin Master Data Management](./screenshots/06-admin-master-data.png)

---

## 7. Unit Head & Executive Oversight Guide

### 7.1 Executive Facilities Overview (`/dashboard`)
1. **Executive KPI Band:** Displays live counts for **Open Issues**, **Past Deadline (Overdue SLA)**, **Critical Safety (`30m SLA`)**, and average **Campus Rating**.
2. **Interactive Functional Charts:**
   - **Ticket Activity & Resolution (`7D` / `14D`):** Hover or tap any day bar to inspect exact *New* vs *Fixed* counts for that date.
   - **Status Mix (Donut Chart):** Tap any chart slice or status legend item to inspect share percentages and jump directly to **`Open <Status> →`** in `/inbox`.
   - **Urgency Breakdown:** Click any priority bar (`Critical`, `High`, `Medium`, `Low`) to drill down into `/inbox?priority=...`.
   - **Top Buildings / Top Types Switcher:** Toggle between **Buildings** and **Types** to identify maintenance hotspots; click any bar to filter the inbox by that building or category.
   - **Technician Load:** Displays current active & critical job counts assigned to each active technician.
3. **Unresolved & Overdue Queue:** Lists active unresolved tickets sorted by urgency and age, with direct **Inspect** links.
4. **Export CSV:** Click **Export CSV** in the top-right executive band to download `campusfix-tickets-YYYYMMDD.csv` for external KPI/audit spreadsheets.

![Unit Head Executive Overview Dashboard](./screenshots/03-unithead-dashboard.png)

---

## 8. Automated Operations & Policies

| Mechanism | Schedule / Endpoint | Operational Behavior |
| :--- | :--- | :--- |
| **Critical Ticket Email Alert (`CR-01`)** | Real-time on `POST /api/tickets` & `PATCH /api/tickets/[id]/priority` | Emails all active `ADMIN` users via Resend API or Nodemailer SMTP (up to 3 retries) whenever a ticket enters `CRITICAL` priority. |
| **3-Day Auto-Close Cron (`US-23`)** | `POST /api/cron/auto-close` (Bearer `CRON_SECRET`) | Transitions `RESOLVED` tickets older than `72 hours` to `CLOSED` with an audit note and notifies reporters. |
| **System Health Check (`TC-020`)** | `GET /health` & `GET /api/health` | Verifies Next.js server uptime, `APP_VERSION`, and PostgreSQL `SELECT 1` connectivity (`200 OK` / `503` on DB outage). |
| **Working-Day SLA Calculation** | `lib/priority.ts` | Computes due dates on Mon–Fri campus working hours (`CRITICAL`: 1 working day / `30m` first response, `HIGH`: 2 working days, `MEDIUM`: 5 working days, `LOW`: 15 working days). |
