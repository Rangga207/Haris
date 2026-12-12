# CampusFix — Official API Contract Specification

This document serves as the formal **API Contract & Integration Specification** agreed upon for QA automation, backend integration, and end-to-end testing.

---

## 1. Global Standards & Conventions

### 1.1 Authentication & Session
- **Mechanism**: Signed JSON Web Token (JWT) using `jose` with `HS256`.
- **Storage**: Cookie named `campusfix_session` (`httpOnly`, `SameSite=lax`, `secure` in production, path `/`, 7-day expiration).
- **Session Payload**:
  ```json
  {
    "userId": "string (UUID)",
    "email": "string (email)",
    "name": "string",
    "role": "REPORTER | ADMIN | TECHNICIAN | UNIT_HEAD",
    "specialization": "string | null",
    "iat": 1700000000,
    "exp": 1700604800
  }
  ```

### 1.2 Common Response & Error Shapes
All error responses adhere to the standard JSON error schema:
```json
{
  "code": "ERROR_CODE_STRING",
  "message": "Human-readable explanation of error.",
  "details": {}
}
```

### 1.3 HTTP Status Codes
| Code | Meaning | Usage |
| :--- | :--- | :--- |
| **200 OK** | Success | Standard successful response for `GET`, `PATCH`, and certain `POST` requests. |
| **201 Created** | Created | Resource successfully created (`POST /api/tickets`). |
| **400 Bad Request** | Validation Failure | Zod schema validation errors, missing mandatory parameters, or file size/type errors. |
| **401 Unauthorized** | Unauthenticated | Missing or expired `campusfix_session` cookie. |
| **403 Forbidden** | Access Denied | Authenticated user lacks role permissions (e.g. Reporter calling Admin endpoint). |
| **404 Not Found** | Not Found | Resource ID does not exist. |
| **409 Conflict** | State Conflict | Invalid state machine transition (e.g. trying to transition out of terminal status). |
| **500 Internal Error** | Server Error | Uncaught server exception. |
| **503 Unavailable** | Database Failure | Database health check probe failure. |

---

## 2. API Contract Inventory

### 2.1 System & Health

#### `GET /api/health`
- **Access**: Public
- **Description**: Probes service status, version, uptime, and PostgreSQL connectivity.
- **Response 200 OK**:
  ```json
  {
    "status": "ok",
    "version": "1.0.0",
    "uptime": "245s",
    "database": "connected",
    "timestamp": "2026-11-24T15:00:00.000Z"
  }
  ```
- **Response 503 Service Unavailable** (if DB down):
  ```json
  {
    "status": "error",
    "version": "1.0.0",
    "uptime": "245s",
    "database": "disconnected",
    "error": "Connection timeout",
    "timestamp": "2026-11-24T15:00:00.000Z"
  }
  ```

---

### 2.2 Authentication

#### `POST /api/auth/login`
- **Access**: Public
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "email": "admin@campusfix.edu",
    "password": "Password123!"
  }
  ```
- **Validation**:
  - `email`: valid email string.
  - `password`: string, min length 1.
- **Response 200 OK** (Sets `Set-Cookie: campusfix_session=...`):
  ```json
  {
    "user": {
      "id": "c6130097-1563-4700-ae98-65b141944510",
      "name": "Budi Santoso (Admin)",
      "email": "admin@campusfix.edu",
      "role": "ADMIN",
      "specialization": null
    }
  }
  ```
- **Response 401 Unauthorized**:
  ```json
  {
    "code": "INVALID_CREDENTIALS",
    "message": "The email address or password you entered is incorrect."
  }
  ```

#### `GET /api/auth/me`
- **Access**: Authenticated (Any role)
- **Response 200 OK**:
  ```json
  {
    "user": {
      "id": "c6130097-1563-4700-ae98-65b141944510",
      "name": "Budi Santoso (Admin)",
      "email": "admin@campusfix.edu",
      "role": "ADMIN",
      "phone": "+62 812-3456-7890",
      "specialization": null,
      "isActive": true
    }
  }
  ```

#### `POST /api/auth/logout`
- **Access**: Public
- **Response 200 OK** (Clears `campusfix_session` cookie):
  ```json
  {
    "success": true,
    "message": "Logged out successfully"
  }
  ```

---

### 2.3 Master Data

#### `GET /api/buildings`
- **Access**: Authenticated
- **Response 200 OK**:
  ```json
  {
    "buildings": [
      {
        "id": "4b7fc148-5c49-43a9-a9a5-7833ae8a0e82",
        "code": "ENG-A",
        "name": "Engineering Complex Tower A"
      }
    ]
  }
  ```

#### `GET /api/buildings/:id/rooms`
- **Access**: Authenticated
- **URL Params**: `id` (Building UUID)
- **Response 200 OK**:
  ```json
  {
    "rooms": [
      {
        "id": "76ba370b-6078-4ea1-b27e-8c70d45ee9bc",
        "buildingId": "4b7fc148-5c49-43a9-a9a5-7833ae8a0e82",
        "name": "Lab Electrical 101",
        "floor": "1st Floor"
      }
    ]
  }
  ```

#### `GET /api/categories`
- **Access**: Authenticated
- **Response 200 OK**:
  ```json
  {
    "categories": [
      {
        "id": "22ff7584-3c58-479e-a89a-05a907aa5267",
        "name": "Electrical",
        "defaultPriority": "MEDIUM"
      }
    ]
  }
  ```

#### `GET /api/technicians`
- **Access**: `ADMIN`, `UNIT_HEAD`
- **Description**: Returns all active technicians alongside real-time workload counts for dispatch.
- **Response 200 OK**:
  ```json
  {
    "technicians": [
      {
        "id": "97e682ca-8ab5-46aa-bd16-928646b933d1",
        "name": "Agus Pratama",
        "email": "tech.electrical@campusfix.edu",
        "phone": "+62 813-1122-3344",
        "specialization": "electrical",
        "activeJobsCount": 4,
        "criticalJobsCount": 1
      }
    ]
  }
  ```

#### `GET /api/technicians/workload`
- **Access**: `ADMIN`, `UNIT_HEAD`
- **Description**: Returns per-technician open workload breakdown across `ASSIGNED`, `IN_PROGRESS`, and `ON_HOLD` statuses, including overdue count and nearest target date.
- **Response 200 OK**:
  ```json
  {
    "technicians": [
      {
        "id": "97e682ca-8ab5-46aa-bd16-928646b933d1",
        "name": "Agus Pratama",
        "email": "tech.electrical@campusfix.edu",
        "phone": "+62 813-1122-3344",
        "specialization": "electrical",
        "assignedCount": 2,
        "inProgressCount": 1,
        "onHoldCount": 0,
        "overdueCount": 1,
        "totalOpen": 3,
        "nearestTargetDate": "2026-12-13T16:00:00.000Z"
      }
    ],
    "generatedAt": "2026-12-12T08:00:00.000Z"
  }
  ```

#### `GET /api/users`
- **Access**: `ADMIN`
- **Query Params**: `includeInactive=true` (optional, returns inactive accounts alongside active ones)
- **Response 200 OK**:
  ```json
  {
    "users": [
      {
        "id": "c6130097-1563-4700-ae98-65b141944510",
        "name": "Budi Santoso",
        "email": "admin@campusfix.edu",
        "role": "ADMIN",
        "phone": "+62 812-3456-7890",
        "specialization": null,
        "isActive": true
      }
    ]
  }
  ```

#### `POST /api/buildings` & `PATCH / DELETE /api/buildings/:id`
- **Access**: `ADMIN` (`401` unauthenticated, `403` non-admin)
- **Create Body (`POST`)**: `{ "code": "ENG-B", "name": "Engineering Tower B", "isActive": true }` → **201 Created**
- **Update Body (`PATCH`)**: `{ "code"?: string, "name"?: string, "isActive"?: boolean }` → **200 OK**
- **Delete (`DELETE`)**: Deletes building if unused; returns **409 Conflict** if linked to rooms or tickets.

#### `GET / POST /api/rooms`, `POST /api/buildings/:id/rooms`, & `PATCH / DELETE /api/rooms/:id`
- **Access**: `GET` authenticated; `POST / PATCH / DELETE` `ADMIN` only
- **Create Body (`POST /api/rooms`)**: `{ "buildingId": "uuid", "name": "Lab 204", "floor"?: "2nd Floor" }` → **201 Created**
- **Update Body (`PATCH /api/rooms/:id`)**: `{ "buildingId"?: "uuid", "name"?: string, "floor"?: string | null }` → **200 OK**
- **Delete (`DELETE /api/rooms/:id`)**: Deletes room if no tickets reference it; **409 Conflict** otherwise.

#### `POST /api/categories` & `PATCH / DELETE /api/categories/:id`
- **Access**: `ADMIN`
- **Create Body (`POST`)**: `{ "name": "Elevator & Access", "defaultPriority": "HIGH", "isActive": true }` → **201 Created**
- **Update Body (`PATCH`)**: `{ "name"?: string, "defaultPriority"?: Priority, "isActive"?: boolean }` → **200 OK**
- **Delete (`DELETE`)**: Deletes category if unused; returns **409 Conflict** if referenced by tickets.

#### `POST /api/users` & `PATCH / DELETE /api/users/:id`
- **Access**: `ADMIN`
- **Create Body (`POST`)**: `{ "name": string, "email": string, "password": string, "role": Role, "phone"?: string, "specialization"?: string }` → **201 Created** (never returns `passwordHash`)
- **Update Body (`PATCH`)**: Any subset of `{ name, email, password, role, phone, specialization, isActive }`. Admin cannot deactivate or demote their own account (**400 Bad Request**).
- **Deactivate (`DELETE`)**: Soft-deactivates user (`isActive = false`) per BR-09 so ticket history remains intact → **200 OK**.

---

### 2.4 Ticket Creation & Querying

#### `POST /api/tickets`
- **Access**: `REPORTER`, `ADMIN`
- **Headers**: `Content-Type: multipart/form-data`
- **Form Data Fields**:
  - `buildingId` (string, UUID, required)
  - `roomId` (string, UUID, required)
  - `categoryId` (string, UUID, required)
  - `description` (string, min length 5, required)
  - `isSafetyHazard` (string: `"true"` | `"false"`, default `"false"`)
  - `channel` (optional enum: `WEB`, `WHATSAPP`, `WALK_IN`, `PHONE`, default `WEB`)
  - `reporterId` (optional UUID, allowed for Admin on behalf)
  - `reporterName` (optional string, manual on behalf)
  - `reporterPhone` (optional string, manual on behalf)
  - `photo` (optional File: JPG or PNG only verified by MIME & magic bytes, max 5 MB)
- **Response 201 Created**:
  ```json
  {
    "ticket": {
      "id": "42617a9e-c8aa-4e94-bf3e-86867a42144d",
      "ticketNo": "CF-202611-0026",
      "reporterId": "reporter-uuid",
      "channel": "WEB",
      "buildingId": "building-uuid",
      "roomId": "room-uuid",
      "categoryId": "category-uuid",
      "description": "Ceiling light fixture flickering and humming loudly.",
      "isSafetyHazard": false,
      "priority": "MEDIUM",
      "status": "SUBMITTED",
      "createdAt": "2026-11-24T15:00:00.000Z",
      "attachments": [
        {
          "id": "attachment-uuid",
          "fileUrl": "/uploads/1732460400000-a1b2c3d4e5f60708.jpg",
          "kind": "BEFORE",
          "createdAt": "2026-11-24T15:00:00.000Z"
        }
      ]
    }
  }
  ```

#### `GET /api/tickets`
- **Access**: Authenticated (Role Scoped)
  - `REPORTER`: only own tickets
  - `TECHNICIAN`: only assigned tickets
  - `ADMIN`, `UNIT_HEAD`: all tickets
- **Query Parameters**:
  - `status`: `TicketStatus` enum
  - `priority`: `Priority` enum
  - `categoryId`: UUID
  - `buildingId`: UUID
  - `search`: string (matches ticketNo, description, reporter name)
  - `overdue`: `"true"` (filters where `targetDate < now` and active)
  - `page`: integer (default 1)
  - `limit`: integer (default 25)
- **Response 200 OK**:
  ```json
  {
    "tickets": [
      {
        "id": "uuid",
        "ticketNo": "CF-202611-0005",
        "priority": "HIGH",
        "status": "ASSIGNED",
        "description": "Flush valve leaking onto restroom floor.",
        "isSafetyHazard": false,
        "isOverdue": true,
        "createdAt": "2026-11-20T10:00:00.000Z",
        "targetDate": "2026-11-22T16:00:00.000Z",
        "reporter": { "id": "uuid", "name": "Siti Nurhaliza", "email": "reporter1@campusfix.edu" },
        "assignee": { "id": "uuid", "name": "Rian Setiawan", "specialization": "plumbing" },
        "building": { "code": "ENG-A", "name": "Engineering Tower A" },
        "room": { "name": "Restroom Male 2F", "floor": "2nd Floor" },
        "category": { "name": "Plumbing and water" }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 25,
      "total": 26,
      "totalPages": 2
    }
  }
  ```

#### `GET /api/tickets/:id`
- **Access**: Role Scoped
- **Response 200 OK**:
  ```json
  {
    "ticket": {
      "id": "uuid",
      "ticketNo": "CF-202611-0005",
      "priority": "HIGH",
      "status": "ASSIGNED",
      "description": "...",
      "isOverdue": false,
      "targetDate": "2026-11-26T16:00:00.000Z",
      "reporter": { "name": "...", "email": "...", "phone": "..." },
      "assignee": { "name": "...", "specialization": "..." },
      "building": { "code": "...", "name": "..." },
      "room": { "name": "..." },
      "category": { "name": "..." },
      "attachments": [
        { "id": "uuid", "fileUrl": "/uploads/123.jpg", "kind": "BEFORE" }
      ],
      "statusHistory": [
        {
          "id": "uuid",
          "fromStatus": null,
          "toStatus": "SUBMITTED",
          "note": "Initial ticket submitted",
          "createdAt": "...",
          "changedBy": { "name": "...", "role": "REPORTER" }
        }
      ]
    }
  }
  ```

#### `GET /api/tickets/:id/history`
- **Access**: Role Scoped
- **Response 200 OK**:
  ```json
  {
    "history": [
      {
        "id": "uuid",
        "fromStatus": "SUBMITTED",
        "toStatus": "ASSIGNED",
        "note": "Assigned to Agus Pratama. Target date: 2026-11-26",
        "createdAt": "2026-11-24T10:00:00.000Z",
        "changedBy": { "id": "uuid", "name": "Budi Santoso", "role": "ADMIN" }
      }
    ]
  }
  ```

---

### 2.5 Workflow Operations

#### `PATCH /api/tickets/:id/priority`
- **Access**: `ADMIN`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "priority": "HIGH",
    "reason": "Examination hall during exam week; urgent restoration required."
  }
  ```
- **Business Rule**: If `priority` departs from suggested priority, `reason` is **mandatory**.
- **Response 200 OK**:
  ```json
  {
    "ticket": { "id": "uuid", "priority": "HIGH" }
  }
  ```
- **Response 400 Bad Request** (if departing without reason):
  ```json
  {
    "code": "PRIORITY_UPDATE_ERROR",
    "message": "A justification reason is required when departing from the suggested priority (MEDIUM)."
  }
  ```

#### `POST /api/tickets/:id/assign`
- **Access**: `ADMIN`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "technicianId": "97e682ca-8ab5-46aa-bd16-928646b933d1",
    "targetDate": "2026-11-26T16:00:00.000Z",
    "note": "Bring replacement 40W fluorescent ballast."
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "ticket": {
      "id": "uuid",
      "status": "ASSIGNED",
      "assigneeId": "97e682ca-8ab5-46aa-bd16-928646b933d1",
      "targetDate": "2026-11-26T16:00:00.000Z"
    }
  }
  ```

#### `POST /api/tickets/:id/status`
- **Access**: `TECHNICIAN`, `ADMIN`, `REPORTER` (strictly per state machine rules)
- **Headers**: `application/json` OR `multipart/form-data`
- **Payload Schema**:
  - `status`: target `TicketStatus`
  - `note`: string (mandatory for `RESOLVED`)
  - `reason`: string (mandatory for `ON_HOLD`, `NEEDS_INFO`, `REJECTED`, `REOPENED`)
  - `photo`: optional file (for `RESOLVED` after-repair photo)
- **Valid Transitions**:
  - `SUBMITTED -> TRIAGED` (Admin)
  - `SUBMITTED -> NEEDS_INFO` (Admin, reason required)
  - `NEEDS_INFO -> SUBMITTED` (Reporter, note required)
  - `SUBMITTED -> REJECTED` (Admin, reason required)
  - `SUBMITTED -> CANCELLED` (Reporter, before triage)
  - `TRIAGED -> ASSIGNED` (Admin, tech & targetDate required)
  - `ASSIGNED -> IN_PROGRESS` (Technician assignee)
  - `IN_PROGRESS -> ON_HOLD` (Technician assignee, reason required)
  - `ON_HOLD -> IN_PROGRESS` (Technician assignee)
  - `IN_PROGRESS -> RESOLVED` (Technician assignee, notes required, optional after-photo)
  - `ASSIGNED or IN_PROGRESS -> ASSIGNED` (Admin reassignment)
  - `RESOLVED -> CLOSED` (Reporter / Admin)
  - `RESOLVED -> REOPENED` (Reporter within 3 days, reason required)
  - `REOPENED -> ASSIGNED` (Admin)
- **Response 200 OK**:
  ```json
  {
    "ticket": { "id": "uuid", "status": "IN_PROGRESS" }
  }
  ```
- **Response 409 Conflict** (Invalid transition attempt):
  ```json
  {
    "code": "TRANSITION_ERROR",
    "message": "Transition from 'SUBMITTED' to 'RESOLVED' is not permitted."
  }
  ```

#### `GET /api/tickets/:id/merge`
- **Access**: `ADMIN`, `UNIT_HEAD`
- **Description**: Returns other open duplicate-candidate tickets in the same room & category (`app/api/tickets/[id]/merge/route.ts`).
- **Response 200 OK**:
  ```json
  {
    "duplicates": [
      {
        "id": "primary-uuid",
        "ticketNo": "CF-202611-0001",
        "description": "Same flickering light report",
        "createdAt": "2026-11-20T08:00:00.000Z",
        "reporter": { "name": "Ahmad Fauzi" }
      }
    ]
  }
  ```

#### `POST /api/tickets/:id/merge`
- **Access**: `ADMIN`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "primaryTicketId": "primary-ticket-uuid",
    "reason": "Duplicate report from lecturer for same fixture"
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "ticket": { "id": "uuid", "status": "MERGED", "parentTicketId": "primary-ticket-uuid" },
    "message": "Ticket merged successfully"
  }
  ```

---

### 2.6 Closure & Feedback

#### `POST /api/tickets/:id/confirm`
- **Access**: `REPORTER` (ticket owner), `ADMIN`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "rating": 5,
    "comment": "Fast and clean work. Light works perfectly."
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "ticket": { "id": "uuid", "status": "CLOSED", "closedAt": "2026-11-24T15:00:00.000Z" },
    "message": "Ticket marked as closed"
  }
  ```

#### `POST /api/tickets/:id/reopen`
- **Access**: `REPORTER` (ticket owner within 3 days)
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "reason": "Light began humming and flickering again today."
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "ticket": { "id": "uuid", "status": "REOPENED" },
    "message": "Ticket successfully reopened"
  }
  ```
- **Response 400 Bad Request** (if past 3-day window):
  ```json
  {
    "code": "REOPEN_ERROR",
    "message": "The 3-day reopen window has expired. Please submit a new ticket instead."
  }
  ```

#### `POST /api/tickets/:id/feedback`
- **Access**: `REPORTER` (ticket owner)
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "rating": 4,
    "comment": "Good job, but arrived slightly late."
  }
  ```
- **Response 200 OK**:
  ```json
  {
    "feedback": { "rating": 4, "comment": "Good job, but arrived slightly late." },
    "message": "Feedback submitted successfully"
  }
  ```

---

### 2.7 Dashboard & Reports

#### `GET /api/dashboard/summary`
- **Access**: `ADMIN`, `UNIT_HEAD`
- **Response 200 OK**:
  ```json
  {
    "summary": {
      "totalTickets": 26,
      "totalOpen": 18,
      "overdueCount": 3,
      "criticalOpenCount": 2,
      "averageRating": 4.8,
      "totalFeedbacks": 12
    },
    "statusDistribution": {
      "SUBMITTED": 4,
      "ASSIGNED": 6,
      "IN_PROGRESS": 5,
      "ON_HOLD": 2,
      "RESOLVED": 3,
      "CLOSED": 6
    },
    "priorityDistribution": {
      "CRITICAL": 3,
      "HIGH": 8,
      "MEDIUM": 11,
      "LOW": 4
    },
    "buildingDistribution": [
      { "name": "ENG-A", "fullName": "Engineering Complex Tower A", "count": 7 },
      { "name": "SCI-B", "fullName": "Science & Mathematics Center", "count": 5 }
    ]
  }
  ```

#### `GET /api/dashboard/unresolved`
- **Access**: `ADMIN`, `UNIT_HEAD`
- **Query Params**: `sort=age_desc` | `sort=priority`
- **Response 200 OK**:
  ```json
  {
    "tickets": [
      {
        "id": "uuid",
        "ticketNo": "CF-202611-0006",
        "ageDays": 4,
        "ageHours": 98,
        "isOverdue": true,
        "priority": "HIGH",
        "status": "ASSIGNED",
        "assignee": { "name": "Rian Setiawan", "specialization": "plumbing" }
      }
    ]
  }
  ```

#### `GET /api/reports/export`
- **Access**: `ADMIN`, `UNIT_HEAD`
- **Response 200 OK**:
  - `Content-Type: text/csv; charset=utf-8`
  - `Content-Disposition: attachment; filename="campusfix-tickets-20261124.csv"`
  - Returns properly formatted RFC-4180 CSV rows.

---

### 2.8 Automation & Notifications

#### `POST /api/cron/auto-close`
- **Access**: Internal Cron (`Authorization: Bearer <CRON_SECRET>`) OR `ADMIN` session
- **Description**: Closes all tickets in `RESOLVED` status whose `resolvedAt` timestamp exceeds 72 hours (3 days).
- **Response 200 OK**:
  ```json
  {
    "success": true,
    "message": "Successfully auto-closed 3 resolved tickets.",
    "closedCount": 3,
    "ticketIds": ["uuid-1", "uuid-2", "uuid-3"]
  }
  ```

#### `GET /api/notifications`
- **Access**: Authenticated (Any role)
- **Response 200 OK**:
  ```json
  {
    "unreadCount": 2,
    "notifications": [
      {
        "id": "uuid",
        "message": "Ticket CF-202611-0001 status updated to RESOLVED by Agus Pratama.",
        "isRead": false,
        "createdAt": "2026-11-24T14:30:00.000Z",
        "ticket": { "id": "uuid", "ticketNo": "CF-202611-0001", "status": "RESOLVED" }
      }
    ]
  }
  ```

#### `PATCH /api/notifications/:id/read`
- **Access**: Authenticated (Notification owner)
- **Response 200 OK**:
  ```json
  {
    "notification": { "id": "uuid", "isRead": true }
  }
  ```

#### `POST /api/notifications/read-all`
- **Access**: Authenticated
- **Response 200 OK**:
  ```json
  {
    "success": true,
    "message": "All notifications marked as read"
  }
  ```
