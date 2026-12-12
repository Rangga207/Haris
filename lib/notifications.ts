import { db } from "./db";
import { Role } from "@prisma/client";
import { EMAIL_NOTIFY_STATUSES, sendTicketStatusEmail } from "./email";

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
 * Dispatches contextual notifications based on ticket events.
 */
export async function dispatchTicketNotifications({
  ticketNo,
  ticketId,
  fromStatus,
  toStatus,
  reporterId,
  reporterEmail,
  reporterName,
  assigneeId,
  actorName,
  note,
}: {
  ticketNo: string;
  ticketId: string;
  fromStatus?: string | null;
  toStatus: string;
  reporterId: string;
  reporterEmail?: string | null;
  reporterName?: string | null;
  assigneeId?: string | null;
  actorName: string;
  note?: string;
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

  for (const n of notifications) {
    await createNotification(n);
  }

  // 5. Optional email notification to reporter (never blocks status transitions)
  if (EMAIL_NOTIFY_STATUSES.has(toStatus)) {
    try {
      let toEmail = reporterEmail || null;
      let toName = reporterName || undefined;

      if (!toEmail && typeof db.user?.findUnique === "function") {
        const reporter = await db.user.findUnique({
          where: { id: reporterId },
          select: { email: true, name: true },
        });
        toEmail = reporter?.email || null;
        toName = toName || reporter?.name || undefined;
      }

      if (toEmail) {
        await sendTicketStatusEmail({
          to: toEmail,
          reporterName: toName,
          ticketId,
          ticketNo,
          newStatus: toStatus,
          note,
        });
      }
    } catch (emailErr) {
      console.error("Unexpected email dispatch failure:", emailErr);
    }
  }
}
