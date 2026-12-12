# CampusFix 🛠️
> **Campus Facility Complaint & Service Request System**  
> Production-quality facility management portal for university campuses.

CampusFix streamlines reporting, tracking, triaging, and dispatching facility maintenance complaints (electrical, plumbing, HVAC, civil, cleanliness, safety hazards) across campus buildings and rooms.

---

## 📑 Table of Contents

- [Tech Stack](#-tech-stack)
- [Design System & Color Palette](#-design-system--color-palette)
- [User Roles & Permissions](#-user-roles--permissions)
- [Demo Login Credentials](#-demo-login-credentials)
- [How to Run CampusFix](#-how-to-run-campusfix)
  - [Option 1: Docker Compose (Full Stack — Easiest & Recommended)](#option-1-docker-compose-full-stack--easiest--recommended)
  - [Option 2: Hybrid (PostgreSQL in Docker, Next.js on Host — Best for Dev)](#option-2-hybrid-postgresql-in-docker-nextjs-on-host--best-for-dev)
  - [Option 3: Full Local Setup (Native Node.js & Local PostgreSQL)](#option-3-full-local-setup-native-nodejs--local-postgresql)
  - [Option 4: Local Production Build](#option-4-local-production-build)
- [Testing & Quality Assurance](#-testing--code-quality)
- [API Testing & Integration Contract](#-api-testing--integration-contract)
- [System Health Check](#-system-health-check)
- [Troubleshooting & FAQs](#-troubleshooting--faqs)

---

## 🚀 Tech Stack

- **Framework**: [Next.js 14](https://nextjs.org/) (App Router, Server Components, Route Handlers)
- **Language**: TypeScript (strict mode)
- **Database & ORM**: PostgreSQL 16 with [Prisma](https://www.prisma.io/)
- **Styling**: Tailwind CSS with custom institutional blue/navy design palette
- **Authentication**: Custom email/password with `bcryptjs` password hashing and signed JWT sessions (`jose`) in `httpOnly` secure cookies
- **Validation**: [Zod](https://zod.dev/) schema validation on all inputs
- **Storage**: Cloudinary with seamless local `/public/uploads` disk fallback
- **Testing**: Jest with unit and API tests
- **Containerization & CI**: Docker, Docker Compose, GitHub Actions CI

---

## 🎨 Design System & Color Palette

- **Navy (`#1B365D`)**: Sidebar, top bar, headers, page titles
- **Blue (`#005A9C`)**: Primary action buttons, active navigation, links
- **Sky (`#60C1E5`)**: Accents, focus rings, progress indicators
- **Ice (`#A0E0EF`)**: Hover rows, selected states, badge backgrounds
- **Semantic Colors**:
  - 🔴 **Red (`#DC2626`)**: Critical priority, overdue notices, rejected tickets
  - 🟠 **Orange (`#EA580C`)**: High priority
  - 🟡 **Amber (`#D97706`)**: Medium priority, On Hold, Needs Info
  - 🟢 **Green (`#16A34A`)**: Resolved, Closed
  - 🔘 **Slate (`#64748B`)**: Low priority, Merged, Cancelled

---

## 👥 User Roles & Permissions

| Role | Access Scope | Default Home |
| :--- | :--- | :--- |
| **REPORTER** (Students, Staff, Lecturers) | Submit complaints, view and track own tickets | `/requests` |
| **ADMIN** (Facilities Dispatcher) | Full ticket inbox, triage, assign technicians, master data, user directory | `/inbox` |
| **TECHNICIAN** (Maintenance Crews) | View assigned jobs, update work status (In Progress, On Hold, Resolve) | `/jobs` |
| **UNIT_HEAD** (Management) | High-level facility dashboard, analytics, read-only ticket inbox | `/dashboard` |

---

## 🔑 Demo Login Credentials

All demo accounts use the standard password: **`Password123!`**

| Role | Email Address | Description |
| :--- | :--- | :--- |
| **Admin** | `admin@campusfix.edu` | Facilities dispatcher & master data manager |
| **Unit Head** | `unithead@campusfix.edu` | Facilities director / executive view |
| **Technician (Electrical)** | `tech.electrical@campusfix.edu` | Assigned electrical maintenance jobs |
| **Technician (Plumbing)** | `tech.plumbing@campusfix.edu` | Assigned plumbing & water jobs |
| **Technician (HVAC)** | `tech.hvac@campusfix.edu` | Assigned air conditioning jobs |
| **Reporter (Student)** | `reporter1@campusfix.edu` | Student sample reporter |
| **Reporter (Lecturer)** | `reporter2@campusfix.edu` | Faculty sample reporter |
| **Reporter (Staff)** | `reporter3@campusfix.edu` | Administrative staff reporter |

> *Tip: The login page at `/login` provides 1-click Quick Login chips to test any role instantly.*

---

## 💻 How to Run CampusFix

Select the method that best matches your workflow:

```
┌────────────────────────────────────────────────────────────────────────────┐
│ QUICK DECISION GUIDE:                                                      │
│ 1. Want to test immediately without installing Node/Postgres? ──> Option 1 │
│ 2. Active feature development with Fast Refresh (HMR)?        ──> Option 2 │
│ 3. Already have PostgreSQL running natively on your machine?  ──> Option 3 │
│ 4. Want to test the production build locally before deploy?   ──> Option 4 │
└────────────────────────────────────────────────────────────────────────────┘
```

---

### Option 1: Docker Compose (Full Stack — Easiest & Recommended)
Runs the entire application (Next.js web app + PostgreSQL database) inside isolated Docker containers. No local Node.js or PostgreSQL installations required.

#### 1. Start the Containers
```bash
docker compose up --build -d
```
The automated container entrypoint script:
- Polls PostgreSQL on port 5432 until it is healthy and ready to accept connections.
- Automatically syncs the Prisma database schema (`prisma db push`).
- Starts Next.js in production mode on port 3000.

#### 2. Seed Sample Demo Data (Optional but Recommended)
Populate the database with campus buildings, rooms, categories, and 25+ demo tickets:
```bash
docker compose exec app npm run prisma:seed
```

#### 3. Monitor Status & Logs
```bash
# Check container status
docker compose ps

# Stream application logs in real time
docker compose logs -f app

# Stream PostgreSQL database logs
docker compose logs -f postgres
```

#### 4. Access the Application
- **Web App**: [http://localhost:3000](http://localhost:3000)
- **Health Check Endpoint**: [http://localhost:3000/api/health](http://localhost:3000/api/health)

#### 5. Container Management Commands
```bash
# Restart services
docker compose restart

# Stop containers
docker compose down

# Stop containers and wipe the database volume (clean reset)
docker compose down -v
```

---

### Option 2: Hybrid (PostgreSQL in Docker, Next.js on Host — Best for Dev)
Recommended for daily development: PostgreSQL runs in a lightweight Docker container, while Next.js runs directly on your host machine with full **Fast Refresh / Hot Module Replacement (HMR)** support.

#### Prerequisites
- Node.js 20+ installed (`node -v`)
- Docker Desktop installed and running

#### Setup Steps:
```bash
# 1. Clone repository and navigate to root directory
cd CampusFix

# 2. Copy the environment variables template
cp .env.example .env

# 3. Start PostgreSQL container in the background
docker compose up -d postgres

# 4. Install dependencies
npm install

# 5. Generate Prisma Client & synchronize database schema
npx prisma generate
npx prisma db push

# 6. Seed master data & demo tickets
npm run prisma:seed

# 7. Start the local development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

### Option 3: Full Local Setup (Native Node.js & Local PostgreSQL)
For environments where Docker is not used and you have PostgreSQL installed directly on your machine (e.g., via Homebrew, Postgres.app, or native installers):

#### Steps:
1. Ensure your local PostgreSQL service is running:
   ```bash
   # Example for macOS with Homebrew:
   brew services start postgresql@16
   ```

2. Create a new database named `campusfix`:
   ```bash
   createdb campusfix
   # Or via psql:
   # psql -U postgres -c "CREATE DATABASE campusfix;"
   ```

3. Configure your `.env` file accordingly:
   ```env
   DATABASE_URL="postgresql://<user>:<password>@localhost:5432/campusfix?schema=public"
   JWT_SECRET="super-secret-campusfix-key-change-in-production-min-32-chars"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   NEXT_PUBLIC_EMERGENCY_PHONE="+62 21 555-0911 / Extension 911"
   ```

4. Install dependencies and initialize database:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run prisma:seed
   ```

5. Launch development server:
   ```bash
   npm run dev
   ```

---

### Option 4: Local Production Build
To test the optimized production build and verify bundle performance before cloud deployment:

```bash
# 1. Ensure schema is generated and pushed
npx prisma generate
npx prisma db push

# 2. Compile production bundle
npm run build

# 3. Start the production server
npm start
```

The optimized application will be served at [http://localhost:3000](http://localhost:3000).

---

## 🧪 Testing & Code Quality

All business logic, status transitions, SLA calculations, and auto-closure rules are thoroughly tested using Jest:

```bash
# Run unit and integration test suites
npm test

# Run tests with code coverage report
npm run test:coverage

# Run ESLint validation
npm run lint
```

---

## 📡 API Testing & Integration Contract

CampusFix provides an agreed API Contract specification and Postman collection:

- **Formal API Contract**: See [`docs/API_CONTRACT.md`](file:///Users/rangga/Documents/Haris/docs/API_CONTRACT.md) for full endpoint definitions, JSON payloads, headers, and HTTP status codes.
- **Operational User Manual**: Step-by-step role guides are documented in [`docs/USER_MANUAL.md`](file:///Users/rangga/Documents/Haris/docs/USER_MANUAL.md).
- **Postman Collection**: Import [`postman/CampusFix.postman_collection.json`](file:///Users/rangga/Documents/Haris/postman/CampusFix.postman_collection.json) into Postman for automated API regression testing.

#### Example API Requests via cURL:

```bash
# 1. Health check status
curl -i http://localhost:3000/api/health

# 2. Authenticate as Admin
curl -i -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@campusfix.edu","password":"Password123!"}'
```

---

## 🩺 System Health Check

CampusFix provides an automated health diagnostic probe for monitoring uptime and database connectivity:
```http
GET /api/health
```

Example successful response (`200 OK`):
```json
{
  "status": "ok",
  "version": "1.0.0",
  "uptime": "120s",
  "database": "connected",
  "timestamp": "2026-11-28T07:31:07.185Z"
}
```

---

## 💡 Troubleshooting & FAQs

### 1. Port 3000 or 5432 Already in Use
If you encounter a `port is already allocated` error when running Docker Compose:
- Find the process occupying the port: `lsof -i :5432` or `lsof -i :3000`
- Alternatively, modify the host port binding in `docker-compose.yml` (e.g., `"5433:5432"` for Postgres or `"3001:3000"` for the Next.js app).

### 2. Prisma Client Out of Sync / Query Engine Errors
If changes are made to `prisma/schema.prisma`:
```bash
npx prisma generate
npx prisma db push
```

### 3. Resetting the Database to Initial State
To wipe all test data and re-apply fresh demo seed data:
```bash
# On local host:
npm run prisma:seed

# Inside running Docker container:
docker compose exec app npm run prisma:seed
```

---

## 📧 Email Notifications (Optional SMTP)

CampusFix supports optional plain-text email notifications to reporters on ticket status transitions (`ASSIGNED`, `IN_PROGRESS`, `ON_HOLD`, `NEEDS_INFO`, `RESOLVED`, `REJECTED`) via `lib/email.ts` (`nodemailer`):

- **Optional Configuration**: Add `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, and `APP_BASE_URL` in `.env` (see `.env.example`).
- **Graceful Fallback**: When `SMTP_HOST` is unset or empty, CampusFix logs `"email disabled"` and skips sending emails without blocking ticket status transitions.

---

© 2026 CampusFix Team — All Rights Reserved.
