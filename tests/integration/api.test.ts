import request from "supertest";

const BASE_URL =
  process.env.API_BASE_URL || process.env.BASE_URL || "http://localhost:3000";

function extractSessionCookie(res: request.Response): string {
  const raw = res.headers["set-cookie"];
  const cookies = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const sessionCookie = cookies.find((c) => c.startsWith("campusfix_session="));
  if (!sessionCookie) {
    throw new Error("Expected campusfix_session cookie in Set-Cookie header");
  }
  return sessionCookie.split(";")[0];
}

async function loginAs(email: string, password = "Password123!") {
  const res = await request(BASE_URL)
    .post("/api/auth/login")
    .send({ email, password })
    .expect(200);
  return {
    cookie: extractSessionCookie(res),
    user: res.body.user as {
      id: string;
      name: string;
      email: string;
      role: string;
    },
  };
}

describe("CampusFix API Integration Tests (Supertest)", () => {
  let adminCookie: string;
  let adminId: string;
  let reporter1Cookie: string;
  let reporter1Id: string;
  let reporter2Cookie: string;
  let techElecCookie: string;
  let techElecId: string;
  let techHvacCookie: string;
  let techHvacId: string;

  let buildingId: string;
  let roomId: string;
  let categoryId: string;

  let reporterTicketId: string;
  let onBehalfTicketId: string;

  beforeAll(async () => {
    const health = await request(BASE_URL).get("/api/health").expect(200);
    expect(health.body.status).toBe("ok");
    expect(health.body.database).toBe("connected");

    const admin = await loginAs("admin@campusfix.edu");
    adminCookie = admin.cookie;
    adminId = admin.user.id;

    const r1 = await loginAs("reporter1@campusfix.edu");
    reporter1Cookie = r1.cookie;
    reporter1Id = r1.user.id;

    const r2 = await loginAs("reporter2@campusfix.edu");
    reporter2Cookie = r2.cookie;

    const tElec = await loginAs("tech.electrical@campusfix.edu");
    techElecCookie = tElec.cookie;
    techElecId = tElec.user.id;

    const tHvac = await loginAs("tech.hvac@campusfix.edu");
    techHvacCookie = tHvac.cookie;
    techHvacId = tHvac.user.id;

    const [bRes, cRes] = await Promise.all([
      request(BASE_URL)
        .get("/api/buildings")
        .set("Cookie", adminCookie)
        .expect(200),
      request(BASE_URL)
        .get("/api/categories")
        .set("Cookie", adminCookie)
        .expect(200),
    ]);

    buildingId = bRes.body.buildings[0].id;
    const roomsRes = await request(BASE_URL)
      .get(`/api/buildings/${buildingId}/rooms`)
      .set("Cookie", adminCookie)
      .expect(200);
    roomId = roomsRes.body.rooms[0].id;

    const electricalCat = cRes.body.categories.find((c: { name: string }) =>
      c.name.toLowerCase().includes("electrical")
    );
    categoryId = (electricalCat || cRes.body.categories[0]).id;
  });

  describe("Auth & Session", () => {
    it("rejects invalid login credentials with 401", async () => {
      const res = await request(BASE_URL)
        .post("/api/auth/login")
        .send({ email: "admin@campusfix.edu", password: "WrongPassword!" })
        .expect(401);
      expect(res.body.code).toBe("INVALID_CREDENTIALS");
    });

    it("returns current user on GET /api/auth/me with cookie and 401 without cookie", async () => {
      await request(BASE_URL).get("/api/auth/me").expect(401);

      const meRes = await request(BASE_URL)
        .get("/api/auth/me")
        .set("Cookie", adminCookie)
        .expect(200);
      expect(meRes.body.user.email).toBe("admin@campusfix.edu");
      expect(meRes.body.user.role).toBe("ADMIN");
    });
  });

  describe("RBAC & Unauthenticated Protection", () => {
    it("returns 401 when accessing protected endpoints without cookie", async () => {
      await request(BASE_URL).get("/api/tickets").expect(401);
      await request(BASE_URL).get("/api/notifications").expect(401);
    });

    it("returns 403 when REPORTER calls ADMIN-only endpoints", async () => {
      await request(BASE_URL)
        .get("/api/users")
        .set("Cookie", reporter1Cookie)
        .expect(403);
    });
  });

  describe("Ticket Creation (Reporter & Admin On-Behalf)", () => {
    it("allows REPORTER to create a ticket via multipart form", async () => {
      const res = await request(BASE_URL)
        .post("/api/tickets")
        .set("Cookie", reporter1Cookie)
        .field("buildingId", buildingId)
        .field("roomId", roomId)
        .field("categoryId", categoryId)
        .field(
          "description",
          "Supertest: flickering ceiling lamp in lecture room"
        )
        .field("isSafetyHazard", "false")
        .expect(201);

      const ticket = res.body.ticket;
      expect(ticket.ticketNo).toMatch(/^CF-\d{6}-\d{4}$/);
      expect(ticket.reporterId).toBe(reporter1Id);
      expect(ticket.createdById).toBe(reporter1Id);
      expect(ticket.channel).toBe("WEB");
      reporterTicketId = ticket.id;
    });

    it("allows ADMIN to create a ticket on behalf of reporter with WALK_IN channel", async () => {
      const res = await request(BASE_URL)
        .post("/api/tickets")
        .set("Cookie", adminCookie)
        .field("buildingId", buildingId)
        .field("roomId", roomId)
        .field("categoryId", categoryId)
        .field("description", "Supertest walk-in: damaged wall socket cover")
        .field("isSafetyHazard", "false")
        .field("channel", "WALK_IN")
        .field("reporterId", reporter1Id)
        .expect(201);

      const ticket = res.body.ticket;
      expect(ticket.ticketNo).toMatch(/^CF-\d{6}-\d{4}$/);
      expect(ticket.createdById).toBe(adminId);
      expect(ticket.reporterId).toBe(reporter1Id);
      expect(ticket.createdById).not.toBe(ticket.reporterId);
      expect(ticket.channel).toBe("WALK_IN");
      onBehalfTicketId = ticket.id;
    });

    it("persists verbal reporter details when ADMIN logs manual PHONE complaint", async () => {
      const res = await request(BASE_URL)
        .post("/api/tickets")
        .set("Cookie", adminCookie)
        .field("buildingId", buildingId)
        .field("roomId", roomId)
        .field("categoryId", categoryId)
        .field("description", "Phone report: broken corridor switch")
        .field("isSafetyHazard", "false")
        .field("channel", "PHONE")
        .field("reporterName", "Pak Hasan")
        .field("reporterPhone", "+62 812 9988 7766")
        .expect(201);

      expect(res.body.ticket.channel).toBe("PHONE");
      expect(res.body.ticket.description).toContain("Pak Hasan");
    });

    it("rejects REPORTER calling priority or assign endpoints with 403", async () => {
      await request(BASE_URL)
        .patch(`/api/tickets/${reporterTicketId}/priority`)
        .set("Cookie", reporter1Cookie)
        .send({ priority: "HIGH", reason: "Urgent" })
        .expect(403);

      await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/assign`)
        .set("Cookie", reporter1Cookie)
        .send({
          technicianId: techElecId,
          targetDate: new Date(Date.now() + 86400000).toISOString(),
        })
        .expect(403);
    });
  });

  describe("Priority, Assignment, Technician Scoping & Lifecycle", () => {
    it("requires a reason when overriding suggested priority", async () => {
      await request(BASE_URL)
        .patch(`/api/tickets/${reporterTicketId}/priority`)
        .set("Cookie", adminCookie)
        .send({ priority: "HIGH" })
        .expect(400);

      const okRes = await request(BASE_URL)
        .patch(`/api/tickets/${reporterTicketId}/priority`)
        .set("Cookie", adminCookie)
        .send({ priority: "HIGH", reason: "Affects scheduled lab session" })
        .expect(200);
      expect(okRes.body.ticket.priority).toBe("HIGH");
    });

    it("rejects non-technician and past target dates, then assigns valid technician", async () => {
      const futureDate = new Date(
        Date.now() + 3 * 24 * 60 * 60 * 1000
      ).toISOString();
      const pastDate = new Date(
        Date.now() - 2 * 24 * 60 * 60 * 1000
      ).toISOString();

      await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/assign`)
        .set("Cookie", adminCookie)
        .send({ technicianId: reporter1Id, targetDate: futureDate })
        .expect(400);

      await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/assign`)
        .set("Cookie", adminCookie)
        .send({ technicianId: techElecId, targetDate: pastDate })
        .expect(400);

      const assignRes = await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/assign`)
        .set("Cookie", adminCookie)
        .send({
          technicianId: techElecId,
          targetDate: futureDate,
          note: "Assigned via Supertest",
        })
        .expect(200);

      expect(assignRes.body.ticket.status).toBe("ASSIGNED");
      expect(assignRes.body.ticket.assigneeId).toBe(techElecId);
    });

    it("scopes technician GET /api/tickets strictly to own assigned jobs", async () => {
      const elecJobs = await request(BASE_URL)
        .get("/api/tickets?limit=100")
        .set("Cookie", techElecCookie)
        .expect(200);

      const elecIds = elecJobs.body.tickets.map((t: { id: string }) => t.id);
      expect(elecIds).toContain(reporterTicketId);
      expect(elecIds).not.toContain(onBehalfTicketId);
      for (const t of elecJobs.body.tickets) {
        expect(t.assigneeId).toBe(techElecId);
      }

      const hvacJobs = await request(BASE_URL)
        .get("/api/tickets?limit=100")
        .set("Cookie", techHvacCookie)
        .expect(200);

      const hvacIds = hvacJobs.body.tickets.map((t: { id: string }) => t.id);
      expect(hvacIds).not.toContain(reporterTicketId);
      for (const t of hvacJobs.body.tickets) {
        expect(t.assigneeId).toBe(techHvacId);
      }
    });

    it("enforces valid/invalid status transitions and reporter ticket privacy", async () => {
      // Invalid transition: ASSIGNED -> RESOLVED directly
      await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/status`)
        .set("Cookie", techElecCookie)
        .send({ status: "RESOLVED", note: "Skipping IN_PROGRESS" })
        .expect(409);

      // Valid transition: ASSIGNED -> IN_PROGRESS -> RESOLVED
      const inProg = await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/status`)
        .set("Cookie", techElecCookie)
        .send({ status: "IN_PROGRESS", note: "Inspection started" })
        .expect(200);
      expect(inProg.body.ticket.status).toBe("IN_PROGRESS");

      const resolved = await request(BASE_URL)
        .post(`/api/tickets/${reporterTicketId}/status`)
        .set("Cookie", techElecCookie)
        .send({ status: "RESOLVED", note: "Replaced ceiling ballast" })
        .expect(200);
      expect(resolved.body.ticket.status).toBe("RESOLVED");

      // Reporter2 cannot access Reporter1's ticket or history
      await request(BASE_URL)
        .get(`/api/tickets/${reporterTicketId}`)
        .set("Cookie", reporter2Cookie)
        .expect(403);
      await request(BASE_URL)
        .get(`/api/tickets/${reporterTicketId}/history`)
        .set("Cookie", reporter2Cookie)
        .expect(403);

      // Reporter1 sees chronological history with actor metadata
      const histRes = await request(BASE_URL)
        .get(`/api/tickets/${reporterTicketId}/history`)
        .set("Cookie", reporter1Cookie)
        .expect(200);
      expect(histRes.body.history.length).toBeGreaterThanOrEqual(4);
      for (let i = 1; i < histRes.body.history.length; i++) {
        const prev = new Date(histRes.body.history[i - 1].createdAt).getTime();
        const curr = new Date(histRes.body.history[i].createdAt).getTime();
        expect(curr).toBeGreaterThanOrEqual(prev);
      }
      expect(histRes.body.history[0].changedBy.name).toBeTruthy();
    });
  });

  describe("In-App Notifications & Read Controls", () => {
    it("creates unread notifications on status change, blocks foreign read, and marks read/read-all", async () => {
      const listRes = await request(BASE_URL)
        .get("/api/notifications")
        .set("Cookie", reporter1Cookie)
        .expect(200);

      expect(listRes.body.unreadCount).toBeGreaterThan(0);
      const targetNotif = listRes.body.notifications.find(
        (n: { ticketId: string | null; isRead: boolean }) =>
          n.ticketId === reporterTicketId && !n.isRead
      );
      expect(targetNotif).toBeDefined();

      // Another user cannot mark reporter1's notification as read
      await request(BASE_URL)
        .patch(`/api/notifications/${targetNotif.id}/read`)
        .set("Cookie", reporter2Cookie)
        .expect(403);

      // Owner marks single notification read
      const markRes = await request(BASE_URL)
        .patch(`/api/notifications/${targetNotif.id}/read`)
        .set("Cookie", reporter1Cookie)
        .expect(200);
      expect(markRes.body.notification.isRead).toBe(true);

      const afterSingle = await request(BASE_URL)
        .get("/api/notifications")
        .set("Cookie", reporter1Cookie)
        .expect(200);
      expect(afterSingle.body.unreadCount).toBe(listRes.body.unreadCount - 1);

      // Owner marks all remaining notifications read
      await request(BASE_URL)
        .post("/api/notifications/read-all")
        .set("Cookie", reporter1Cookie)
        .expect(200);

      const afterAll = await request(BASE_URL)
        .get("/api/notifications")
        .set("Cookie", reporter1Cookie)
        .expect(200);
      expect(afterAll.body.unreadCount).toBe(0);
    });
  });
});
