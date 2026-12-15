import { db } from "./db";
import { Role } from "@prisma/client";
import {
  buildCriticalTicketAlertEmail,
  CriticalTicketEmailContext,
  EmailSendResult,
  sendEmail,
} from "./email";

export interface CreateNotificationParams {
  userId: string;
  ticketId?: string;
  message: string;
}

/**
 * Creates an in-app notification for a user.
 */
export async function createNotification(params: CreateNotificationParams) {
  try {
    return await db.notification.create({
      data: {
        userId: params.userId,
        ticketId: params.ticketId,
        message: params.message,
      },
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
}

/**
 * Sends notification to all active administrators.
 */
export async function notifyAdmins(message: string, ticketId?: string) {
  try {
    const admins = await db.user.findMany({
      where: { role: Role.ADMIN, isActive: true },
      select: { id: true },
    });

    if (!Array.isArray(admins) || admins.length === 0) {
      return;
    }

    const notifications = admins.map((admin) => ({
      userId: admin.id,
      ticketId,
      message,
    }));

    if (notifications.length > 0) {
      await db.notification.createMany({
        data: notifications,
      });
    }
  } catch (error) {
    console.error("Failed to notify admins:", error);
  }
}

/**
 * US-22 / CR-01: Sends an email alert to all active administrators for CRITICAL tickets.
 * Handles missing provider config, retries transient errors, and never throws to callers.
 */
export async function sendCriticalTicketAdminEmailAlert(
  ticket: CriticalTicketEmailContext
): Promise<EmailSendResult> {
  try {
    const admins = await db.user.findMany({
      where: { role: Role.ADMIN, isActive: true },
      select: { id: true, name: true, email: true },
    });

    const recipientEmails = Array.isArray(admins)
      ? admins.map((a) => a.email).filter((email): email is string => Boolean(email))
      : [];

    if (recipientEmails.length === 0) {
      return {
        sent: false,
        skipped: true,
        provider: "none",
        recipients: [],
        attempts: 0,
        error: "No active administrator email addresses found",
      };
    }

    const emailPayload = buildCriticalTicketAlertEmail(ticket);
    return await sendEmail({
      to: recipientEmails,
      subject: emailPayload.subject,
      text: emailPayload.text,
      html: emailPayload.html,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Failed to dispatch critical ticket admin email alert:", error);
    return {
      sent: false,
      provider: "none",
      recipients: [],
      attempts: 0,
      error: message,
    };
  }
}

/**
 * Dispatches contextual notifications based on ticket events.
 */
export async function dispatchTicketNotifications({
  ticketNo,
  ticketId,
  fromStatus,
  toStatus,
  reporterId,
  assigneeId,
  actorName,
}: {
  ticketNo: string;
  ticketId: string;
  fromStatus?: string | null;
  toStatus: string;
  reporterId: string;
  assigneeId?: string | null;
  actorName: string;
}) {
  const notifications: { userId: string; message: string; ticketId: string }[] = [];

  // 1. Notify reporter on status change
  notifications.push({
    userId: reporterId,
    ticketId,
    message: `Ticket ${ticketNo} status updated to ${toStatus} by ${actorName}.`,
  });

  // 2. Notify assignee if different from actor
  if (assigneeId) {
    notifications.push({
      userId: assigneeId,
      ticketId,
      message: `Job ${ticketNo} has been updated to ${toStatus}.`,
    });
  }

  // 3. Special event: NEEDS_INFO specifically alerts reporter
  if (toStatus === "NEEDS_INFO") {
    notifications.push({
      userId: reporterId,
      ticketId,
      message: `Action Required: Facilities admin requested more information regarding ticket ${ticketNo}.`,
    });
  }

  // 4. Special event: RESOLVED alerts reporter
  if (toStatus === "RESOLVED") {
    notifications.push({
      userId: reporterId,
      ticketId,
      message: `Ticket ${ticketNo} has been marked as RESOLVED. Please review and confirm closure.`,
    });
  }

  if (notifications.length > 0) {
    try {
      await db.notification.createMany({ data: notifications });
    } catch (error) {
      console.error("Failed to batch create notifications:", error);
    }
  }
}
