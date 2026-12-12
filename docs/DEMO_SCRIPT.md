# CampusFix — Live Demo Script

**FINAL REPO LINK:** TODO

Use this end-to-end walkthrough to demonstrate CampusFix across all 4 user roles (`REPORTER` -> `ADMIN` -> `TECHNICIAN` -> `REPORTER` -> `UNIT_HEAD`).

> **Prerequisites**: App running at `http://localhost:3000`, database pushed and seeded (`npm run prisma:seed`). Demo password for all accounts: `Password123!`.

---

## Step 1: Reporter Submits a Facility Complaint (`REPORTER`)
1. Open `http://localhost:3000/login` and click **Reporter (Student/Staff)** (`reporter1@campusfix.edu`) -> click **Sign In**.
   - **Expected Result**: Redirects to `/requests` showing only Reporter 1's tickets.
2. Click **New Request** (`/requests/new`).
3. Select Building `ENG-A`, Room `Lecture Hall A-201`, Category `Electrical`.
   - **Expected Result**: Suggested Priority hint displays `MEDIUM`; life-safety emergency phone notice is visible.
4. Enter description (e.g. `"Overhead projector flickering and power socket warm"`), optionally attach a JPG/PNG under 5 MB, and click **Submit Ticket**.
   - **Expected Result**: Redirects to `/requests/new/success?ticket=CF-YYYYMM-NNNN` showing the newly generated unique ticket number; status is `SUBMITTED`.

---

## Step 2: Admin Triages, Checks Workload, and Assigns Technician (`ADMIN`)
1. Log out and sign in as **Admin** (`admin@campusfix.edu`).
   - **Expected Result**: Redirects to `/inbox` showing all campus tickets sorted by priority and age.
2. Open **Tech Workload** (`/admin/workload`) from the sidebar.
   - **Expected Result**: Displays active technicians (`Agus Pratama`, `Rian Setiawan`, `Dedi Kusuma`) with `Assigned`, `In Progress`, `On Hold`, `Overdue`, `Total Open`, and `Nearest Target Date`.
3. Return to `/inbox` and open the newly created ticket (`/tickets/[id]`).
4. In the **Adjust Priority** tab, change priority to `HIGH` and attempt saving without a reason, then enter a justification reason and save.
   - **Expected Result**: Empty reason is blocked; with reason, priority updates to `HIGH` and a history row appears on the timeline.
5. In the **Assign Tech** tab, pick `Agus Pratama (electrical)`, confirm a future target completion date (past dates are blocked), add an instruction note, and click **Confirm Assignment**.
   - **Expected Result**: Ticket transitions to `ASSIGNED`, timeline logs assignment, and notifications are created for both technician and reporter.

---

## Step 3: Technician Works & Resolves the Job (`TECHNICIAN`)
1. Log out and sign in as **Technician (Electrical)** (`tech.electrical@campusfix.edu`).
   - **Expected Result**: Redirects to `/jobs` showing **only** tickets assigned to Agus Pratama (never plumbing/HVAC or unassigned tickets).
2. Open the newly assigned job (`/jobs/[id]`).
3. Click **Start Work** (`ASSIGNED -> IN_PROGRESS`).
   - **Expected Result**: Status chip updates to `IN_PROGRESS` and timeline logs the transition.
4. *(Optional Hold Demo)* Click **Put On Hold**, enter a reason (e.g. `"Fetching spare ballast from storeroom"`), then click **Resume Work**.
   - **Expected Result**: Transitions `IN_PROGRESS -> ON_HOLD -> IN_PROGRESS`.
5. Click **Mark Resolved**, enter completion notes (e.g. `"Replaced faulty ballast and tested power outlet"`), optionally attach an after-repair photo, and submit.
   - **Expected Result**: Status becomes `RESOLVED`, `resolvedAt` timestamp is set, and reporter receives an in-app notification (plus optional SMTP email if configured).

---

## Step 4: Reporter Verifies Bell Notification, Confirms & Rates (`REPORTER`)
1. Log out and sign in as `reporter1@campusfix.edu`.
   - **Expected Result**: Top bar **Notification Bell** displays a red unread count badge.
2. Click the bell icon (`/notifications`), review the status alerts, and click **View Ticket** (or **Mark read** / **Mark All as Read**).
   - **Expected Result**: Unread count decrements immediately; clicking ticket link opens `/requests/[id]`.
3. On `/requests/[id]`, review completion notes and timeline, choose a **5-star** rating + comment, and click **Confirm Resolution & Close Ticket**.
   - **Expected Result**: Ticket transitions to terminal status `CLOSED`, feedback is saved (submitting duplicate feedback is blocked with `409`), and timeline shows full audit trail.

---

## Step 5: Unit Head Reviews Executive Dashboard, Workload & CSV Export (`UNIT_HEAD`)
1. Log out and sign in as **Unit Head** (`unithead@campusfix.edu`).
   - **Expected Result**: Redirects to `/dashboard` with KPI summary cards (`Total Tickets`, `Total Open`, `Overdue`, `Critical Open`, `Avg Rating`), status/building charts, and the unresolved backlog table.
2. Open **Tech Workload** (`/admin/workload`) from the sidebar.
   - **Expected Result**: Unit Head can view technician workload breakdown (read-only), while `/admin/users` and `/tickets/new` remain restricted to `ADMIN`.
3. Click **Export CSV** on `/dashboard` (or call `GET /api/reports/export`).
   - **Expected Result**: Downloads `campusfix-tickets-YYYYMMDD.csv` containing all ticket records.
