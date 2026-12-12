import { TicketStatus, Role } from "@prisma/client";
import {
  isWithinReopenWindow,
  confirmTicketResolution,
  reopenTicket,
  submitTicketFeedback,
  findDuplicateTickets,
  mergeDuplicateTicket,
  autoCloseResolvedTickets,
} from "@/lib/closure-service";
import { db } from "@/lib/db";

// Mock db
jest.mock("@/lib/db", () => ({
  db: {
    ticket: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    feedback: {
      findUnique: jest.fn(),
      create: jest.fn(),
      upsert: jest.fn(),
    },
    ticketStatusHistory: {
      create: jest.fn(),
    },
    notification: {
      create: jest.fn(),
    },
    $transaction: jest.fn((callback) => callback(db)),
  },
}));

describe("Closure & Post-Resolution Logic", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("isWithinReopenWindow", () => {
    const now = new Date("2026-11-24T12:00:00Z");

    it("returns true for tickets resolved 1 day ago (24 hours)", () => {
      const resolvedAt = new Date("2026-11-23T12:00:00Z");
      expect(isWithinReopenWindow(resolvedAt, now)).toBe(true);
    });

    it("returns true for tickets resolved exactly 72 hours ago", () => {
      const resolvedAt = new Date("2026-11-21T12:00:00Z");
      expect(isWithinReopenWindow(resolvedAt, now)).toBe(true);
    });

    it("returns false for tickets resolved more than 72 hours ago", () => {
      const resolvedAt = new Date("2026-11-20T12:00:00Z"); // 96 hours
      expect(isWithinReopenWindow(resolvedAt, now)).toBe(false);
    });

    it("returns false if resolvedAt is null or undefined", () => {
      expect(isWithinReopenWindow(null, now)).toBe(false);
      expect(isWithinReopenWindow(undefined, now)).toBe(false);
    });
  });

  describe("confirmTicketResolution", () => {
    it("transitions RESOLVED ticket to CLOSED and stores rating", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.RESOLVED,
        reporterId: "reporter-1",
        assigneeId: "tech-1",
      });

      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.CLOSED,
      });

      const res = await confirmTicketResolution({
        ticketId: "ticket-1",
        rating: 5,
        comment: "Excellent repair speed!",
        actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
      });

      expect(res.status).toBe(TicketStatus.CLOSED);
      expect(db.ticketStatusHistory.create).toHaveBeenCalled();
      expect(db.feedback.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ticketId: "ticket-1" },
          create: expect.objectContaining({
            rating: 5,
            comment: "Excellent repair speed!",
          }),
        })
      );
    });

    it("throws error if ticket is not in RESOLVED status", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.IN_PROGRESS,
        reporterId: "reporter-1",
      });

      await expect(
        confirmTicketResolution({
          ticketId: "ticket-1",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow(/must be in resolved status/i);
    });

    it("rejects confirmation by non-reporter/non-admin or wrong reporter", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        reporterId: "reporter-1",
      });
      await expect(
        confirmTicketResolution({
          ticketId: "ticket-1",
          actor: { id: "tech-1", name: "Tech", role: Role.TECHNICIAN },
        })
      ).rejects.toThrow(/reporter or an administrator/i);

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce(null);
      await expect(
        confirmTicketResolution({
          ticketId: "missing",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow("Ticket not found.");

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        reporterId: "other-reporter",
      });
      await expect(
        confirmTicketResolution({
          ticketId: "ticket-1",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow(/only confirm resolution of your own tickets/i);
    });
  });

  describe("reopenTicket", () => {
    it("throws error if reason is missing", async () => {
      await expect(
        reopenTicket({
          ticketId: "ticket-1",
          reason: "",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow(/reason is required/i);
    });

    it("throws error if 3-day reopen window has expired", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        resolvedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        reporterId: "reporter-1",
      });

      await expect(
        reopenTicket({
          ticketId: "ticket-1",
          reason: "Light stopped working again",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow(/reopen window has expired/i);
    });

    it("successfully reopens ticket when within 3-day window", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.RESOLVED,
        resolvedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        reporterId: "reporter-1",
      });

      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.REOPENED,
      });

      (db.user.findMany as jest.Mock).mockResolvedValue([{ id: "admin-1" }]);

      const res = await reopenTicket({
        ticketId: "ticket-1",
        reason: "Flickering resumed after 2 hours",
        actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
      });

      expect(res.status).toBe(TicketStatus.REOPENED);
      expect(db.ticketStatusHistory.create).toHaveBeenCalled();
    });

    it("rejects reopen by non-reporter role", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        reporterId: "reporter-1",
      });
      await expect(
        reopenTicket({
          ticketId: "ticket-1",
          reason: "Reopen attempt",
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/only the ticket reporter/i);
    });

    it("rejects reopen when ticket missing, owned by another reporter, or not RESOLVED", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce(null);
      await expect(
        reopenTicket({
          ticketId: "missing",
          reason: "Still broken",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow("Ticket not found.");

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        reporterId: "other",
      });
      await expect(
        reopenTicket({
          ticketId: "ticket-1",
          reason: "Still broken",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow(/only reopen your own tickets/i);

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.IN_PROGRESS,
        reporterId: "reporter-1",
      });
      await expect(
        reopenTicket({
          ticketId: "ticket-1",
          reason: "Still broken",
          actor: { id: "reporter-1", name: "Siti", role: Role.REPORTER },
        })
      ).rejects.toThrow(/only resolved tickets can be reopened/i);
    });
  });

  describe("submitTicketFeedback & findDuplicateTickets", () => {
    it("validates rating range, reporter ownership, status, and single feedback per ticket", async () => {
      await expect(
        submitTicketFeedback({
          ticketId: "t1",
          rating: 6,
          actor: { id: "rep-1", role: Role.REPORTER },
        })
      ).rejects.toThrow(/between 1 and 5/i);

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce(null);
      await expect(
        submitTicketFeedback({
          ticketId: "missing",
          rating: 4,
          actor: { id: "rep-1", role: Role.REPORTER },
        })
      ).rejects.toThrow("Ticket not found.");

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "t1",
        status: TicketStatus.RESOLVED,
        reporterId: "other-rep",
      });
      await expect(
        submitTicketFeedback({
          ticketId: "t1",
          rating: 4,
          actor: { id: "rep-1", role: Role.REPORTER },
        })
      ).rejects.toThrow(/only the ticket reporter/i);

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "t1",
        status: TicketStatus.IN_PROGRESS,
        reporterId: "rep-1",
      });
      await expect(
        submitTicketFeedback({
          ticketId: "t1",
          rating: 4,
          actor: { id: "rep-1", role: Role.REPORTER },
        })
      ).rejects.toThrow(/RESOLVED or CLOSED/i);

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "t1",
        status: TicketStatus.CLOSED,
        reporterId: "rep-1",
      });
      (db.feedback.findUnique as jest.Mock).mockResolvedValueOnce({ id: "fb-existing" });
      await expect(
        submitTicketFeedback({
          ticketId: "t1",
          rating: 4,
          actor: { id: "rep-1", role: Role.REPORTER },
        })
      ).rejects.toThrow(/already been submitted/i);

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "t1",
        status: TicketStatus.RESOLVED,
        reporterId: "rep-1",
      });
      (db.feedback.findUnique as jest.Mock).mockResolvedValueOnce(null);
      (db.feedback.create as jest.Mock).mockResolvedValueOnce({
        id: "fb-1",
        rating: 4,
      });
      const fb = await submitTicketFeedback({
        ticketId: "t1",
        rating: 4,
        comment: "Good job",
        actor: { id: "rep-1", role: Role.REPORTER },
      });
      expect(fb.rating).toBe(4);
      expect(db.feedback.create).toHaveBeenCalled();
    });

    it("queries potential duplicate tickets in the same room and category", async () => {
      (db.ticket.findMany as jest.Mock).mockResolvedValueOnce([
        { id: "dup-1" },
      ]);
      const dups = await findDuplicateTickets({
        ticketId: "t-main",
        roomId: "room-1",
        categoryId: "cat-1",
      });
      expect(dups).toHaveLength(1);
    });
  });

  describe("mergeDuplicateTicket", () => {
    it("merges secondary SUBMITTED ticket into primary ticket", async () => {
      (db.ticket.findUnique as jest.Mock)
        .mockResolvedValueOnce({
          id: "ticket-secondary",
          ticketNo: "CF-202611-0002",
          status: TicketStatus.SUBMITTED,
          reporterId: "user-2",
        })
        .mockResolvedValueOnce({
          id: "ticket-primary",
          ticketNo: "CF-202611-0001",
          status: TicketStatus.ASSIGNED,
        });

      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-secondary",
        status: TicketStatus.MERGED,
        parentTicketId: "ticket-primary",
      });

      const res = await mergeDuplicateTicket({
        ticketId: "ticket-secondary",
        primaryTicketId: "ticket-primary",
        reason: "Duplicate report",
        actor: { id: "admin-1", name: "Budi", role: Role.ADMIN },
      });

      expect(res.status).toBe(TicketStatus.MERGED);
      expect(db.ticketStatusHistory.create).toHaveBeenCalled();
      expect(db.notification.create).toHaveBeenCalled();
    });

    it("disallows non-admin from merging tickets", async () => {
      await expect(
        mergeDuplicateTicket({
          ticketId: "ticket-2",
          primaryTicketId: "ticket-1",
          actor: { id: "user-1", name: "User", role: Role.REPORTER },
        })
      ).rejects.toThrow(/only administrators/i);
    });

    it("rejects self-merge, missing tickets, and non-SUBMITTED secondary tickets", async () => {
      await expect(
        mergeDuplicateTicket({
          ticketId: "t-1",
          primaryTicketId: "t-1",
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/into itself/i);

      (db.ticket.findUnique as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: "t-primary" });
      await expect(
        mergeDuplicateTicket({
          ticketId: "missing",
          primaryTicketId: "t-primary",
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow("Secondary ticket not found.");

      (db.ticket.findUnique as jest.Mock)
        .mockResolvedValueOnce({
          id: "t-sec",
          status: TicketStatus.IN_PROGRESS,
        })
        .mockResolvedValueOnce({ id: "t-primary" });
      await expect(
        mergeDuplicateTicket({
          ticketId: "t-sec",
          primaryTicketId: "t-primary",
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/Only SUBMITTED tickets can be merged/i);
    });
  });

  describe("autoCloseResolvedTickets", () => {
    it("auto-closes eligible tickets resolved more than 3 days ago", async () => {
      (db.ticket.findMany as jest.Mock).mockResolvedValue([
        {
          id: "ticket-10",
          ticketNo: "CF-202611-0010",
          reporterId: "reporter-1",
        },
        {
          id: "ticket-11",
          ticketNo: "CF-202611-0011",
          reporterId: "reporter-2",
        },
      ]);

      (db.ticket.update as jest.Mock).mockResolvedValue({});

      const result = await autoCloseResolvedTickets("system-admin-id");

      expect(result.closedCount).toBe(2);
      expect(result.closedTicketIds).toEqual(["ticket-10", "ticket-11"]);
      expect(db.ticketStatusHistory.create).toHaveBeenCalledTimes(2);
    });
  });
});
