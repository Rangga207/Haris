import nodemailer from "nodemailer";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { buildCriticalTicketAlertEmail, sendEmail } from "@/lib/email";
import { sendCriticalTicketAdminEmailAlert } from "@/lib/notifications";

const mockSendMail = jest.fn();

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(() => ({
      sendMail: mockSendMail,
    })),
  },
}));

jest.mock("@/lib/db", () => ({
  db: {
    user: {
      findMany: jest.fn(),
    },
    notification: {
      create: jest.fn(),
      createMany: jest.fn(),
    },
  },
}));

describe("US-22 / CR-01 Critical Ticket Admin Email Alerts", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    env.RESEND_API_KEY = "";
    env.SMTP_HOST = "";
    env.SMTP_PORT = "587";
    env.SMTP_SECURE = "false";
    env.SMTP_USER = "";
    env.SMTP_PASS = "";
    env.EMAIL_FROM = "CampusFix Alerts <no-reply@campusfix.edu>";
    env.APP_URL = "https://haris-isapm.vercel.app";
  });

  afterAll(() => {
    global.fetch = originalFetch;
    env.RESEND_API_KEY = "";
    env.SMTP_HOST = "";
  });

  it("builds safe HTML and plain-text alert payloads for critical tickets", () => {
    const payload = buildCriticalTicketAlertEmail({
      id: "ticket-123",
      ticketNo: "CF-202612-0001",
      description: "Exposed spark <script>alert(1)</script> near main panel",
      isSafetyHazard: true,
      channel: "WEB",
      buildingCode: "ENG-A",
      roomName: "Lecture Hall A-201",
      categoryName: "Electrical",
      reporterName: "Siti Nurhaliza",
      reporterEmail: "reporter1@campusfix.edu",
      triggerReason: "NEW_CRITICAL_TICKET",
    });

    expect(payload.subject).toContain("[CRITICAL ALERT] CF-202612-0001");
    expect(payload.text).toContain("30 min response");
    expect(payload.text).toContain("https://haris-isapm.vercel.app/tickets/ticket-123");
    expect(payload.html).not.toContain("<script>");
    expect(payload.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("skips gracefully when no email provider credentials are configured", async () => {
    const result = await sendEmail({
      to: ["admin@campusfix.edu"],
      subject: "Test Critical Alert",
      text: "Body",
      html: "<p>Body</p>",
    });

    expect(result.sent).toBe(false);
    expect(result.skipped).toBe(true);
    expect(result.provider).toBe("none");
    expect(result.attempts).toBe(0);
  });

  it("retries transient Resend API failures and succeeds on retry", async () => {
    env.RESEND_API_KEY = "re_test_123";
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 502,
        statusText: "Bad Gateway",
        json: async () => ({ message: "Upstream error" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ id: "resend_msg_1" }),
      });
    global.fetch = fetchMock as any;

    const result = await sendEmail({
      to: ["admin@campusfix.edu"],
      subject: "Critical Ticket",
      text: "Urgent",
      html: "<p>Urgent</p>",
      maxRetries: 2,
      retryDelayMs: 0,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.sent).toBe(true);
    expect(result.provider).toBe("resend");
    expect(result.attempts).toBe(2);
    expect(result.messageId).toBe("resend_msg_1");
  });

  it("sends email via Nodemailer SMTP when SMTP_HOST is configured", async () => {
    env.SMTP_HOST = "smtp.campusfix.edu";
    env.SMTP_PORT = "587";
    env.SMTP_USER = "alerts@campusfix.edu";
    env.SMTP_PASS = "secret";
    mockSendMail.mockResolvedValueOnce({ messageId: "smtp-id-1" });

    const result = await sendEmail({
      to: ["admin@campusfix.edu", "admin@campusfix.edu"],
      subject: "SMTP Alert",
      text: "Body",
      html: "<p>Body</p>",
      retryDelayMs: 0,
    });

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.campusfix.edu",
        port: 587,
        secure: false,
      })
    );
    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "admin@campusfix.edu",
        subject: "SMTP Alert",
      })
    );
    expect(result.sent).toBe(true);
    expect(result.provider).toBe("smtp");
    expect(result.recipients).toEqual(["admin@campusfix.edu"]);
  });

  it("returns sent=false without throwing when SMTP fails all retry attempts", async () => {
    env.SMTP_HOST = "smtp.campusfix.edu";
    mockSendMail.mockRejectedValue(new Error("ECONNREFUSED"));

    const result = await sendEmail({
      to: ["admin@campusfix.edu"],
      subject: "Failing Alert",
      text: "Body",
      html: "<p>Body</p>",
      maxRetries: 2,
      retryDelayMs: 0,
    });

    expect(mockSendMail).toHaveBeenCalledTimes(3);
    expect(result.sent).toBe(false);
    expect(result.attempts).toBe(3);
    expect(result.error).toContain("ECONNREFUSED");
  });

  it("queries active ADMIN users and sends Critical ticket email alerts", async () => {
    env.SMTP_HOST = "smtp.campusfix.edu";
    mockSendMail.mockResolvedValueOnce({ messageId: "smtp-id-2" });
    (db.user.findMany as jest.Mock).mockResolvedValueOnce([
      { id: "admin-1", name: "Admin 1", email: "admin@campusfix.edu" },
      { id: "admin-2", name: "Admin 2", email: "ops@campusfix.edu" },
    ]);

    const result = await sendCriticalTicketAdminEmailAlert({
      id: "ticket-999",
      ticketNo: "CF-202612-0099",
      description: "Sparking power panel in Lab 101",
      isSafetyHazard: true,
      channel: "WEB",
      buildingCode: "ENG-A",
      roomName: "Lab 101",
      categoryName: "Electrical",
      reporterName: "Siti Nurhaliza",
      reporterEmail: "reporter1@campusfix.edu",
    });

    expect(db.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { role: "ADMIN", isActive: true },
      })
    );
    expect(result.sent).toBe(true);
    expect(result.recipients).toEqual(["admin@campusfix.edu", "ops@campusfix.edu"]);
  });
});
