import {
  createNotification,
  notifyAdmins,
  dispatchTicketNotifications,
} from "@/lib/notifications";
import { sendTicketStatusEmail } from "@/lib/email";
import { db } from "@/lib/db";

jest.mock("@/lib/email", () => {
  const actual = jest.requireActual("@/lib/email");
  return {
    ...actual,
    sendTicketStatusEmail: jest.fn().mockResolvedValue({ sent: false, reason: "disabled" }),
  };
});

jest.mock("@/lib/db", () => ({
  db: {
    notification: {
      create: jest.fn(),
      createMany: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  },
}));

describe("Notification Service", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("createNotification", () => {
    it("creates a notification record and handles db errors gracefully", async () => {
      (db.notification.create as jest.Mock).mockResolvedValueOnce({
        id: "notif-1",
      });
      const created = await createNotification({
        userId: "user-1",
        ticketId: "ticket-1",
        message: "Test notification",
      });
      expect(created).toEqual({ id: "notif-1" });

      const spy = jest.spyOn(console, "error").mockImplementation(() => {});
      (db.notification.create as jest.Mock).mockRejectedValueOnce(
        new Error("DB offline")
      );
      await expect(
        createNotification({ userId: "user-1", message: "Fail safely" })
      ).resolves.toBeUndefined();
      spy.mockRestore();
    });
  });

  describe("notifyAdmins", () => {
    it("creates batch notifications for all active admins", async () => {
      (db.user.findMany as jest.Mock).mockResolvedValue([
        { id: "admin-1" },
        { id: "admin-2" },
      ]);
      await notifyAdmins("Critical safety hazard", "ticket-99");

      expect(db.notification.createMany).toHaveBeenCalledWith({
        data: [
          {
            userId: "admin-1",
            ticketId: "ticket-99",
            message: "Critical safety hazard",
          },
          {
            userId: "admin-2",
            ticketId: "ticket-99",
            message: "Critical safety hazard",
          },
        ],
      });
    });

    it("skips createMany when no active admins exist and catches query errors", async () => {
      (db.user.findMany as jest.Mock).mockResolvedValueOnce([]);
      await notifyAdmins("No admins");
      expect(db.notification.createMany).not.toHaveBeenCalled();

      const spy = jest.spyOn(console, "error").mockImplementation(() => {});
      (db.user.findMany as jest.Mock).mockRejectedValueOnce(
        new Error("DB error")
      );
      await expect(notifyAdmins("Err")).resolves.toBeUndefined();
      spy.mockRestore();
    });
  });

  describe("dispatchTicketNotifications", () => {
    it("notifies reporter and assignee on standard status change", async () => {
      await dispatchTicketNotifications({
        ticketNo: "CF-202612-0001",
        ticketId: "t-1",
        fromStatus: "ASSIGNED",
        toStatus: "IN_PROGRESS",
        reporterId: "rep-1",
        assigneeId: "tech-1",
        actorName: "Agus Pratama",
      });

      expect(db.notification.create).toHaveBeenCalledTimes(2);
    });

    it("sends NEEDS_INFO and RESOLVED follow-up alerts to reporter", async () => {
      await dispatchTicketNotifications({
        ticketNo: "CF-202612-0002",
        ticketId: "t-2",
        toStatus: "NEEDS_INFO",
        reporterId: "rep-1",
        assigneeId: null,
        actorName: "Admin",
      });
      expect(db.notification.create).toHaveBeenCalledTimes(2);

      jest.clearAllMocks();

      await dispatchTicketNotifications({
        ticketNo: "CF-202612-0003",
        ticketId: "t-3",
        toStatus: "RESOLVED",
        reporterId: "rep-1",
        reporterEmail: "reporter1@campusfix.edu",
        reporterName: "Siti",
        assigneeId: "tech-1",
        actorName: "Tech",
        note: "Fixed valve",
      });
      expect(db.notification.create).toHaveBeenCalledTimes(3);
      expect(sendTicketStatusEmail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: "reporter1@campusfix.edu",
          ticketId: "t-3",
          newStatus: "RESOLVED",
          note: "Fixed valve",
        })
      );
    });

    it("looks up reporter email from db and catches email failures safely", async () => {
      (db.user.findUnique as jest.Mock).mockResolvedValueOnce({
        email: "reporter2@campusfix.edu",
        name: "Ahmad",
      });
      (sendTicketStatusEmail as jest.Mock).mockRejectedValueOnce(new Error("Transport crash"));
      const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});

      await expect(
        dispatchTicketNotifications({
          ticketNo: "CF-202612-0004",
          ticketId: "t-4",
          toStatus: "REJECTED",
          reporterId: "rep-2",
          actorName: "Admin",
          note: "Out of scope",
        })
      ).resolves.toBeUndefined();

      expect(db.user.findUnique).toHaveBeenCalled();
      expect(sendTicketStatusEmail).toHaveBeenCalled();
      errSpy.mockRestore();
    });
  });
});
