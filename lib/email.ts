export const EMAIL_NOTIFY_STATUSES = new Set([
  "ASSIGNED",
  "IN_PROGRESS",
  "ON_HOLD",
  "NEEDS_INFO",
  "RESOLVED",
  "REJECTED",
]);

export interface TicketStatusEmailParams {
  to: string;
  reporterName?: string;
  ticketId: string;
  ticketNo: string;
  newStatus: string;
  note?: string;
}

export interface EmailSendResult {
  sent: boolean;
  reason?: string;
}

export function buildTicketStatusEmailContent(params: TicketStatusEmailParams): {
  subject: string;
  text: string;
} {
  const baseUrl = (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/+$/, "");
  const ticketUrl = `${baseUrl}/requests/${params.ticketId}`;
  const greeting = params.reporterName ? `Hello ${params.reporterName},` : "Hello,";

  const lines = [
    greeting,
    "",
    `Your facility request (${params.ticketNo}) has been updated.`,
    `New Status: ${params.newStatus}`,
  ];

  if (params.note && params.note.trim()) {
    lines.push(`Note: ${params.note.trim()}`);
  }

  lines.push("", `View your ticket details: ${ticketUrl}`, "", "— CampusFix Facilities Unit");

  return {
    subject: `[CampusFix] Ticket ${params.ticketNo} status updated to ${params.newStatus}`,
    text: lines.join("\n"),
  };
}

/**
 * Sends a plain-text status update email to the reporter via SMTP.
 * Skips gracefully when SMTP_HOST is unconfigured and never throws on transport failures.
 */
export async function sendTicketStatusEmail(
  params: TicketStatusEmailParams
): Promise<EmailSendResult> {
  if (!EMAIL_NOTIFY_STATUSES.has(params.newStatus)) {
    return { sent: false, reason: "status-not-emailed" };
  }

  const host = process.env.SMTP_HOST?.trim();
  if (!host) {
    console.info("email disabled: SMTP_HOST is not configured");
    return { sent: false, reason: "disabled" };
  }

  const port = Number.parseInt(process.env.SMTP_PORT || "587", 10) || 587;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.EMAIL_FROM?.trim() || "CampusFix <no-reply@campusfix.edu>";

  try {
    const nodemailer = (await import("nodemailer")).default;
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user && pass ? { user, pass } : undefined,
    });

    const { subject, text } = buildTicketStatusEmailContent(params);

    await transporter.sendMail({
      from,
      to: params.to,
      subject,
      text,
    });

    return { sent: true };
  } catch (error) {
    console.error("Failed to send ticket status email:", error);
    return { sent: false, reason: "error" };
  }
}
