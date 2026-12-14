import nodemailer from "nodemailer";
import { env } from "./env";

export interface SendEmailInput {
  to: string[];
  subject: string;
  text: string;
  html: string;
  maxRetries?: number;
  retryDelayMs?: number;
}

export interface EmailSendResult {
  sent: boolean;
  skipped?: boolean;
  provider: "resend" | "smtp" | "none";
  recipients: string[];
  attempts: number;
  messageId?: string;
  error?: string;
}

export interface CriticalTicketEmailContext {
  id: string;
  ticketNo: string;
  description: string;
  isSafetyHazard: boolean;
  channel: string;
  buildingCode?: string;
  buildingName?: string;
  roomName?: string;
  categoryName?: string;
  reporterName?: string;
  reporterEmail?: string;
  triggerReason?: "NEW_CRITICAL_TICKET" | "PRIORITY_ESCALATED_TO_CRITICAL";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getAppBaseUrl(): string {
  const configured = env.APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

async function sendViaResend(
  from: string,
  input: SendEmailInput,
  recipients: string[]
): Promise<{ messageId?: string }> {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: recipients,
      subject: input.subject,
      text: input.text,
      html: input.html,
    }),
  });

  const payload = (await response.json().catch(() => ({}))) as {
    id?: string;
    message?: string;
  };

  if (!response.ok) {
    throw new Error(
      `Resend API error (${response.status}): ${payload.message || response.statusText}`
    );
  }

  return { messageId: payload.id };
}

async function sendViaSmtp(
  from: string,
  input: SendEmailInput,
  recipients: string[]
): Promise<{ messageId?: string }> {
  const port = Number.parseInt(env.SMTP_PORT || "587", 10) || 587;
  const secure = env.SMTP_SECURE === "true" || port === 465;

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port,
    secure,
    auth:
      env.SMTP_USER && env.SMTP_PASS
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
  });

  const info = await transporter.sendMail({
    from,
    to: recipients.join(", "),
    subject: input.subject,
    text: input.text,
    html: input.html,
  });

  return { messageId: info.messageId };
}

/**
 * Sends an email via Resend API or Nodemailer SMTP with retry & graceful fallback.
 * Never throws on provider downtime or missing credentials so ticket workflows stay resilient.
 */
export async function sendEmail(input: SendEmailInput): Promise<EmailSendResult> {
  const recipients = Array.from(
    new Set(input.to.map((addr) => addr.trim()).filter((addr) => addr.includes("@")))
  );

  if (recipients.length === 0) {
    return {
      sent: false,
      skipped: true,
      provider: "none",
      recipients: [],
      attempts: 0,
      error: "No valid recipient email addresses",
    };
  }

  const provider: "resend" | "smtp" | "none" = env.RESEND_API_KEY
    ? "resend"
    : env.SMTP_HOST
      ? "smtp"
      : "none";

  if (provider === "none") {
    console.info(
      `[EMAIL_FALLBACK] Provider not configured; skipped email "${input.subject}" to [${recipients.join(", ")}]`
    );
    return {
      sent: false,
      skipped: true,
      provider: "none",
      recipients,
      attempts: 0,
      error: "Email provider not configured",
    };
  }

  const from = env.EMAIL_FROM || "CampusFix Alerts <no-reply@campusfix.edu>";
  const maxRetries = input.maxRetries ?? 2;
  const retryDelayMs = input.retryDelayMs ?? 300;
  let lastError = "Unknown email transport error";

  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      const result =
        provider === "resend"
          ? await sendViaResend(from, input, recipients)
          : await sendViaSmtp(from, input, recipients);

      return {
        sent: true,
        provider,
        recipients,
        attempts: attempt,
        messageId: result.messageId,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.warn(
        `[EMAIL_RETRY] Attempt ${attempt}/${maxRetries + 1} failed (${provider}): ${lastError}`
      );
      if (attempt <= maxRetries) {
        await delay(retryDelayMs * 2 ** (attempt - 1));
      }
    }
  }

  console.error(
    `[EMAIL_DELIVERY_FAILED] Exhausted ${maxRetries + 1} attempts via ${provider} for "${input.subject}": ${lastError}`
  );

  return {
    sent: false,
    provider,
    recipients,
    attempts: maxRetries + 1,
    error: lastError,
  };
}

/**
 * Builds the subject, plain-text, and HTML body for US-22 Critical ticket admin email alerts.
 */
export function buildCriticalTicketAlertEmail(ticket: CriticalTicketEmailContext): {
  subject: string;
  text: string;
  html: string;
} {
  const locationLabel =
    [ticket.buildingCode || ticket.buildingName, ticket.roomName].filter(Boolean).join(" — ") ||
    "Campus Facility";
  const categoryLabel = ticket.categoryName || "General Facility";
  const reporterLabel = ticket.reporterName
    ? ticket.reporterEmail
      ? `${ticket.reporterName} (${ticket.reporterEmail})`
      : ticket.reporterName
    : "Campus Reporter";
  const ticketUrl = `${getAppBaseUrl()}/tickets/${ticket.id}`;
  const triggerText =
    ticket.triggerReason === "PRIORITY_ESCALATED_TO_CRITICAL"
      ? "Ticket priority was escalated to CRITICAL."
      : "A new CRITICAL facility ticket requires immediate triage.";

  const subject = `[CRITICAL ALERT] ${ticket.ticketNo} — ${categoryLabel} (${locationLabel})`;

  const text = [
    `CampusFix CRITICAL Ticket Alert`,
    `${triggerText}`,
    ``,
    `Ticket No    : ${ticket.ticketNo}`,
    `Priority     : CRITICAL (SLA: 30 min response / 1 working day resolution)`,
    `Safety Hazard: ${ticket.isSafetyHazard ? "YES (Life/Property Safety Flagged)" : "No"}`,
    `Location     : ${locationLabel}`,
    `Category     : ${categoryLabel}`,
    `Channel      : ${ticket.channel}`,
    `Reported By  : ${reporterLabel}`,
    ``,
    `Description:`,
    ticket.description,
    ``,
    `Review & Assign Technician: ${ticketUrl}`,
  ].join("\n");

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; color: #1e293b;">
      <div style="background-color: #b91c1c; color: #ffffff; padding: 16px 20px;">
        <h2 style="margin: 0; font-size: 18px;">CRITICAL Facility Ticket Alert — ${escapeHtml(ticket.ticketNo)}</h2>
        <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.95;">${escapeHtml(triggerText)}</p>
      </div>
      <div style="padding: 20px; background-color: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
          <tr><td style="padding: 6px 0; color: #64748b; width: 140px;"><strong>Ticket No</strong></td><td style="padding: 6px 0;"><strong>${escapeHtml(ticket.ticketNo)}</strong></td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>SLA Target</strong></td><td style="padding: 6px 0; color: #b91c1c;"><strong>30 minutes response / 1 working day resolution</strong></td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>Safety Hazard</strong></td><td style="padding: 6px 0;">${ticket.isSafetyHazard ? "<strong style='color:#b91c1c;'>YES — Urgent Safety Flag</strong>" : "No"}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>Location</strong></td><td style="padding: 6px 0;">${escapeHtml(locationLabel)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>Category</strong></td><td style="padding: 6px 0;">${escapeHtml(categoryLabel)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>Channel</strong></td><td style="padding: 6px 0;">${escapeHtml(ticket.channel)}</td></tr>
          <tr><td style="padding: 6px 0; color: #64748b;"><strong>Reported By</strong></td><td style="padding: 6px 0;">${escapeHtml(reporterLabel)}</td></tr>
        </table>
        <div style="margin-top: 16px; padding: 12px; background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px;">
          <div style="font-size: 12px; font-weight: bold; color: #475569; margin-bottom: 4px;">Issue Description</div>
          <div style="font-size: 13px; white-space: pre-wrap;">${escapeHtml(ticket.description)}</div>
        </div>
        <div style="margin-top: 20px;">
          <a href="${escapeHtml(ticketUrl)}" style="display: inline-block; background-color: #1e3a5f; color: #ffffff; text-decoration: none; padding: 10px 16px; border-radius: 6px; font-size: 13px; font-weight: bold;">Open Ticket in CampusFix</a>
        </div>
      </div>
    </div>
  `.trim();

  return { subject, text, html };
}
