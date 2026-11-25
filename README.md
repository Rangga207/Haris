# CampusFix 🛠️
> **Campus Facility Complaint & Service Request System**  
> Production-quality facility management portal for university campuses.

CampusFix streamlines reporting, tracking, triaging, and dispatching facility maintenance complaints (electrical, plumbing, HVAC, civil, cleanliness, safety hazards) across campus buildings and rooms.

---

## 📑 Table of Contents

- [Tech Stack](#-tech-stack)
- [Design System & Palette](#-design-system--color-palette)
- [User Roles & Permissions](#-user-roles--permissions)
- [Demo Login Credentials](#-demo-login-credentials)
- [Cara Menjalankan / How to Run](#-cara-menjalankan--how-to-run)
  - [Opsi 1: Docker Compose (Full Stack - Paling Praktis)](#opsi-1-docker-compose-full-stack---paling-praktis)
  - [Opsi 2: Hybrid (Postgres di Docker, Next.js di Host - Rekomendasi Dev)](#opsi-2-hybrid-postgres-di-docker-nextjs-di-host---rekomendasi-dev)
  - [Opsi 3: Full Local (Node.js & Postgres Mandiri / Tanpa Docker)](#opsi-3-full-local-nodejs--postgres-mandiri--tanpa-docker)
  - [Opsi 4: Production Build Lokal](#opsi-4-production-build-lokal)
- [Testing & Quality Assurance](#-testing--code-quality)
- [API Testing & Postman](#-api-testing--contract)
- [Health Check & Diagnostics](#-system-health-check)
- [Troubleshooting & Tips](#-troubleshooting--tips)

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

## 💻 Cara Menjalankan / How to Run

Pilih salah satu metode di bawah ini sesuai kebutuhan Anda:

```
┌────────────────────────────────────────────────────────────────────────────┐
│ PANDUAN CEPAT MEMILIH CARA RUN:                                           │
│ 1. Mau langsung coba tanpa install Node.js/Postgres? ──> Opsi 1 (Docker)   │
│ 2. Mau ngoding/development dengan Fast Refresh?      ──> Opsi 2 (Hybrid)   │
│ 3. Sudah punya Postgres lokal di laptop?             ──> Opsi 3 (Local)    │
│ 4. Mau simulasi production build di laptop?          ──> Opsi 4 (Prod)     │
└────────────────────────────────────────────────────────────────────────────┘
```

---

### Opsi 1: Docker Compose (Full Stack - Paling Praktis)
Menjalankan seluruh aplikasi (Next.js App + PostgreSQL) di dalam container Docker yang terisolasi. Tidak perlu menginstall PostgreSQL di mesin lokal.

#### 1. Jalankan Container
```bash
docker compose up --build -d
```
Container entrypoint secara otomatis:
- Menunggu PostgreSQL siap menerima koneksi pada port 5432
- Melakukan sinkronisasi schema Prisma (`prisma db push`)
- Menjalankan Next.js dalam mode production pada port 3000

#### 2. Seed Data Demo (Opsional tapi Direkomendasikan)
Untuk mengisi database dengan master data (gedung, ruangan, kategori) dan 25+ tiket sample:
```bash
docker compose exec app npm run prisma:seed
```

#### 3. Cek Status & Log
```bash
# Cek apakah container running
docker compose ps

# Memantau logs aplikasi secara realtime
docker compose logs -f app

# Memantau logs PostgreSQL
docker compose logs -f postgres
```

#### 4. Akses Aplikasi
- **Web App**: [http://localhost:3000](http://localhost:3000)
- **Health Check**: [http://localhost:3000/api/health](http://localhost:3000/api/health)

#### 5. Perintah Berguna Lainnya
```bash
# Restart container
docker compose restart

# Menghentikan container
docker compose down

# Menghentikan container dan mereset volume database (fresh start)
docker compose down -v
```

---

### Opsi 2: Hybrid (Postgres di Docker, Next.js di Host - Rekomendasi Dev)
Rekomendasi terbaik untuk active development: database berjalan di Docker, sedangkan Next.js berjalan langsung di host dengan Node.js sehingga fitur **Fast Refresh / Hot Module Replacement (HMR)** aktif penuh.

#### Prasyarat
- Node.js 20+ installed (`node -v`)
- Docker Desktop aktif

#### Langkah-langkah:
```bash
# 1. Clone & masuk ke direktori project
cd CampusFix

# 2. Siapkan file environment
cp .env.example .env

# 3. Jalankan container PostgreSQL saja
docker compose up -d postgres

# 4. Install dependencies
npm install

# 5. Generate Prisma Client & sync skema database
npx prisma generate
npx prisma db push

# 6. Masukkan data dummy & master data (Seed)
npm run prisma:seed

# 7. Jalankan development server
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser Anda.

---

### Opsi 3: Full Local (Node.js & Postgres Mandiri / Tanpa Docker)
Jika Anda sudah memiliki PostgreSQL terinstall langsung di sistem operasi lokal Anda (misal via Homebrew, Postgres.app, atau installer resmi):

#### Langkah-langkah:
1. Pastikan service PostgreSQL lokal sedang aktif:
   ```bash
   # Contoh macOS (Homebrew):
   brew services start postgresql@16
   ```

2. Buat database baru bernama `campusfix`:
   ```bash
   createdb campusfix
   # atau via psql:
   # psql -U postgres -c "CREATE DATABASE campusfix;"
   ```

3. Sesuaikan konfigurasi file `.env`:
   ```env
   DATABASE_URL="postgresql://<user>:<password>@localhost:5432/campusfix?schema=public"
   JWT_SECRET="super-secret-campusfix-key-change-in-production-min-32-chars"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   NEXT_PUBLIC_EMERGENCY_PHONE="(021) 555-9999"
   ```

4. Install dependencies & inisialisasi database:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run prisma:seed
   ```

5. Jalankan aplikasi:
   ```bash
   npm run dev
   ```

---

### Opsi 4: Production Build Lokal
Untuk memverifikasi performa dan build bundle sebelum deployment:

```bash
# 1. Pastikan database aktif dan sudah di-push
npx prisma generate
npx prisma db push

# 2. Jalankan build produksi
npm run build

# 3. Jalankan server produksi
npm start
```

Aplikasi akan menyajikan bundle yang sudah dioptimasi di [http://localhost:3000](http://localhost:3000).

---

## 🧪 Testing & Code Quality

Semua business logic, validasi prioritas, transisi status tiket, dan auto-close diuji secara menyeluruh dengan Jest:

```bash
# Menjalankan seluruh test suite unit & integrasi
npm test

# Menjalankan test dengan laporan code coverage
npm run test:coverage

# Menjalankan linter ESLint
npm run lint
```

---

## 📡 API Testing & Contract

CampusFix menyediakan spesifikasi API lengkap dan Postman Collection:

- **Dokumentasi Kontrak API**: Baca [`docs/API_CONTRACT.md`](file:///Users/rangga/Documents/Haris/docs/API_CONTRACT.md) untuk detail semua endpoint, payload JSON, dan status codes.
- **User Manual**: Panduan penggunaan fitur per role dapat dilihat di [`docs/USER_MANUAL.md`](file:///Users/rangga/Documents/Haris/docs/USER_MANUAL.md).
- **Postman Collection**: Import file [`postman/CampusFix.postman_collection.json`](file:///Users/rangga/Documents/Haris/postman/CampusFix.postman_collection.json) ke Postman untuk pengujian otomatis.

#### Contoh Request via cURL:

```bash
# 1. Cek status kesehatan sistem
curl -i http://localhost:3000/api/health

# 2. Login sebagai Admin
curl -i -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@campusfix.edu","password":"Password123!"}'
```

---

## 🩺 System Health Check

CampusFix menyediakan endpoint audit kesehatan untuk memonitor uptime dan konektivitas database:
```http
GET /api/health
```

Contoh respon sukses (`200 OK`):
```json
{
  "status": "ok",
  "version": "1.0.0",
  "uptime": "120s",
  "database": "connected",
  "timestamp": "2026-11-25T05:31:07.185Z"
}
```

---

## 💡 Troubleshooting & Tips

### 1. Port 3000 atau 5432 sudah terpakai
Jika muncul pesan `port is already allocated` saat menjalankan Docker Compose:
- Cek proses yang menggunakan port tersebut: `lsof -i :5432` atau `lsof -i :3000`
- Atau ubah mapping port di `docker-compose.yml`, misalnya `"5433:5432"` untuk Postgres atau `"3001:3000"` untuk aplikasi Next.js.

### 2. Error Prisma Client Mismatch / Engine Error
Jika ada perubahan schema pada `prisma/schema.prisma`:
```bash
npx prisma generate
npx prisma db push
```

### 3. Mereset Database ke Kondisi Awal
Jika ingin menghapus seluruh data percobaan dan mengembalikan data seed demo:
```bash
# Di lokal host:
npm run prisma:seed

# Di dalam Docker:
docker compose exec app npm run prisma:seed
```

---

© 2026 CampusFix Team — All Rights Reserved.
