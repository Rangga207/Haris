import nodemailer from "nodemailer";
import { buildTicketStatusEmailContent, sendTicketStatusEmail } from "@/lib/email";

jest.mock("nodemailer", () => ({
  __esModule: true,
  default: {
    createTransport: jest.fn(),
  },
}));

describe("CF-76 Email Notification Service", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
    delete process.env.EMAIL_FROM;
    delete process.env.APP_BASE_URL;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it("skips sending and logs 'email disabled' when SMTP_HOST is not configured", async () => {
    const infoSpy = jest.spyOn(console, "info").mockImplementation(() => {});

    const res = await sendTicketStatusEmail({
      to: "reporter1@campusfix.edu",
      reporterName: "Siti",
      ticketId: "t-123",
      ticketNo: "CF-202612-0001",
      newStatus: "ASSIGNED",
    });

    expect(res).toEqual({ sent: false, reason: "disabled" });
    expect(infoSpy).toHaveBeenCalledWith(expect.stringContaining("email disabled"));
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
    infoSpy.mockRestore();
  });

  it("builds readable plain-text email with ticket no, status, note, and /requests/[id] link", () => {
    process.env.APP_BASE_URL = "https://campusfix.example.edu/";
    const { subject, text } = buildTicketStatusEmailContent({
      to: "reporter1@campusfix.edu",
      reporterName: "Siti",
      ticketId: "ticket-uuid-99",
      ticketNo: "CF-202612-0099",
      newStatus: "NEEDS_INFO",
      note: "Please confirm the room number.",
    });

    expect(subject).toContain("CF-202612-0099");
    expect(subject).toContain("NEEDS_INFO");
    expect(text).toContain("Hello Siti,");
    expect(text).toContain("New Status: NEEDS_INFO");
    expect(text).toContain("Note: Please confirm the room number.");
    expect(text).toContain("https://campusfix.example.edu/requests/ticket-uuid-99");
  });

  it("sends email via mocked nodemailer transport when SMTP is configured", async () => {
    process.env.SMTP_HOST = "smtp.campusfix.edu";
    process.env.SMTP_PORT = "587";
    process.env.SMTP_USER = "mailer";
    process.env.SMTP_PASS = "secret-pass";
    process.env.EMAIL_FROM = "CampusFix <noreply@campusfix.edu>";
    process.env.APP_BASE_URL = "http://localhost:3000";

    const sendMailMock = jest.fn().mockResolvedValue({ messageId: "msg-1" });
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: sendMailMock,
    });

    const res = await sendTicketStatusEmail({
      to: "reporter1@campusfix.edu",
      ticketId: "t-1",
      ticketNo: "CF-202612-0001",
      newStatus: "RESOLVED",
      note: "Fixed broken tap.",
    });

    expect(res).toEqual({ sent: true });
    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: "smtp.campusfix.edu",
      port: 587,
      secure: false,
      auth: { user: "mailer", pass: "secret-pass" },
    });
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "CampusFix <noreply@campusfix.edu>",
        to: "reporter1@campusfix.edu",
        subject: expect.stringContaining("CF-202612-0001"),
        text: expect.stringContaining("/requests/t-1"),
      })
    );
  });

  it("catches and logs transport errors without throwing", async () => {
    process.env.SMTP_HOST = "smtp.campusfix.edu";
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const sendMailMock = jest.fn().mockRejectedValue(new Error("SMTP connection refused"));
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: sendMailMock,
    });

    const res = await sendTicketStatusEmail({
      to: "reporter1@campusfix.edu",
      ticketId: "t-2",
      ticketNo: "CF-202612-0002",
      newStatus: "ON_HOLD",
      note: "Waiting for valve part",
    });

    expect(res).toEqual({ sent: false, reason: "error" });
    expect(errSpy).toHaveBeenCalled();
    errSpy.mockRestore();
  });

  it("ignores statuses outside the reporter email trigger list", async () => {
    process.env.SMTP_HOST = "smtp.campusfix.edu";
    const res = await sendTicketStatusEmail({
      to: "reporter1@campusfix.edu",
      ticketId: "t-3",
      ticketNo: "CF-202612-0003",
      newStatus: "TRIAGED",
    });
    expect(res).toEqual({ sent: false, reason: "status-not-emailed" });
    expect(nodemailer.createTransport).not.toHaveBeenCalled();
  });
});
