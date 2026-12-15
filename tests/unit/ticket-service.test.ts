import { Priority, Role, TicketStatus } from "@prisma/client";
import {
  updateTicketPriority,
  assignTechnician,
  transitionTicketStatus,
  addTicketProgressNote,
} from "@/lib/ticket-service";
import { db } from "@/lib/db";

// Mock db
jest.mock("@/lib/db", () => ({
  db: {
    ticket: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    user: {
      findUnique: jest.fn(),
    },
    ticketAssignment: {
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    ticketStatusHistory: {
      create: jest.fn(),
    },
    ticketAttachment: {
      create: jest.fn(),
    },
    notification: {
      create: jest.fn(),
      createMany: jest.fn(),
    },
    $transaction: jest.fn((callback) => callback(db)),
  },
}));

describe("Ticket Service Workflow & Rules", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("updateTicketPriority", () => {
    it("throws error if non-admin attempts to update priority", async () => {
      await expect(
        updateTicketPriority({
          ticketId: "ticket-1",
          newPriority: Priority.HIGH,
          actor: { id: "tech-1", name: "Technician", role: Role.TECHNICIAN },
        })
      ).rejects.toThrow("Only administrators can update ticket priority.");
    });

    it("requires justification reason when departing from suggested priority", async () => {
      // Mock category Electrical -> default priority is MEDIUM
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        priority: Priority.MEDIUM,
        isSafetyHazard: false,
        category: { name: "Electrical" },
        reporter: { id: "user-1" },
      });

      await expect(
        updateTicketPriority({
          ticketId: "ticket-1",
          newPriority: Priority.CRITICAL, // departing from suggested MEDIUM
          reason: "", // missing reason
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/justification reason is required/i);
    });

    it("successfully updates priority when valid reason is supplied", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        priority: Priority.MEDIUM,
        isSafetyHazard: false,
        category: { name: "Electrical" },
        reporterId: "user-1",
      });
      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        priority: Priority.HIGH,
      });

      const updated = await updateTicketPriority({
        ticketId: "ticket-1",
        newPriority: Priority.HIGH,
        reason: "VIP laboratory room with sensitive research",
        actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
      });

      expect(updated.priority).toBe(Priority.HIGH);
      expect(db.ticketStatusHistory.create).toHaveBeenCalled();
    });

    it("throws error if ticket does not exist", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(
        updateTicketPriority({
          ticketId: "missing-ticket",
          newPriority: Priority.LOW,
          reason: "test",
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow("Ticket not found.");
    });

    it("confirms suggested priority without reason and notifies assignee if assigned", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202612-0001",
        status: TicketStatus.SUBMITTED,
        priority: Priority.MEDIUM,
        isSafetyHazard: false,
        category: { name: "Electrical" },
        reporterId: "user-1",
        assigneeId: "tech-1",
      });
      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        priority: Priority.MEDIUM,
      });

      const updated = await updateTicketPriority({
        ticketId: "ticket-1",
        newPriority: Priority.MEDIUM,
        actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
      });

      expect(updated.priority).toBe(Priority.MEDIUM);
      expect(db.notification.create).toHaveBeenCalledTimes(2);
    });
  });

  describe("assignTechnician", () => {
    it("throws error if selected user is not an active technician", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        reporterId: "user-1",
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "user-2",
        role: Role.REPORTER, // Not a technician
        isActive: true,
      });

      await expect(
        assignTechnician({
          ticketId: "ticket-1",
          technicianId: "user-2",
          targetDate: new Date(),
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/not an active technician/i);
    });

    it("rejects assignment by non-admin or when ticket is not found", async () => {
      await expect(
        assignTechnician({
          ticketId: "ticket-1",
          technicianId: "tech-1",
          targetDate: new Date(Date.now() + 86400000),
          actor: { id: "rep-1", name: "Rep", role: Role.REPORTER },
        })
      ).rejects.toThrow("Only administrators can assign technicians.");

      (db.ticket.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(
        assignTechnician({
          ticketId: "missing",
          technicianId: "tech-1",
          targetDate: new Date(Date.now() + 86400000),
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow("Ticket not found.");
    });

    it("preserves IN_PROGRESS status during reassignment with note", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202612-0002",
        status: TicketStatus.IN_PROGRESS,
        reporterId: "user-1",
        assigneeId: "old-tech",
        assignee: { name: "Old Tech" },
      });
      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "new-tech",
        name: "New Tech",
        role: Role.TECHNICIAN,
        isActive: true,
      });
      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "new-tech",
      });

      const res = await assignTechnician({
        ticketId: "ticket-1",
        technicianId: "new-tech",
        targetDate: new Date(Date.now() + 86400000),
        note: "Covering shift change",
        actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
      });

      expect(res.status).toBe(TicketStatus.IN_PROGRESS);
      expect(db.ticketStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            note: expect.stringContaining("Covering shift change"),
          }),
        })
      );
    });

    it("rejects target completion dates in the past", async () => {
      const yesterday = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

      await expect(
        assignTechnician({
          ticketId: "ticket-1",
          technicianId: "tech-1",
          targetDate: yesterday,
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/cannot be in the past/i);
    });

    it("rejects assignment for tickets in terminal status", async () => {
      const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.CLOSED,
        reporterId: "user-1",
      });

      await expect(
        assignTechnician({
          ticketId: "ticket-1",
          technicianId: "tech-1",
          targetDate: futureDate,
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow(/terminal status/i);
    });

    it("successfully assigns technician and logs reassignment if previous assignee exists", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.TRIAGED,
        reporterId: "user-1",
        assigneeId: "old-tech-id",
        assignee: { name: "Old Tech" },
      });

      (db.user.findUnique as jest.Mock).mockResolvedValue({
        id: "new-tech-id",
        name: "New Tech",
        role: Role.TECHNICIAN,
        isActive: true,
      });

      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.ASSIGNED,
        assigneeId: "new-tech-id",
      });

      const futureDate = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
      const res = await assignTechnician({
        ticketId: "ticket-1",
        technicianId: "new-tech-id",
        targetDate: futureDate,
        actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
      });

      expect(res.status).toBe(TicketStatus.ASSIGNED);
      expect(db.ticketAssignment.updateMany).toHaveBeenCalledWith({
        where: {
          ticketId: "ticket-1",
          technicianId: "old-tech-id",
          unassignedAt: null,
        },
        data: { unassignedAt: expect.any(Date) },
      });
      expect(db.ticketAssignment.create).toHaveBeenCalledWith({
        data: {
          ticketId: "ticket-1",
          technicianId: "new-tech-id",
          assignedById: "admin-1",
        },
      });
      expect(db.ticketStatusHistory.create).toHaveBeenCalled();
      expect(db.notification.create).toHaveBeenCalledTimes(2);
    });
  });

  describe("transitionTicketStatus", () => {
    it("disallows non-assignee technician from starting someone else's ticket", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.ASSIGNED,
        assigneeId: "assigned-tech-id",
      });

      await expect(
        transitionTicketStatus({
          ticketId: "ticket-1",
          toStatus: TicketStatus.IN_PROGRESS,
          actor: {
            id: "intruder-tech-id",
            name: "Other Tech",
            role: Role.TECHNICIAN,
          },
        })
      ).rejects.toThrow(/only update tickets assigned directly to you/i);
    });

    it("requires completion notes when technician marks job as RESOLVED", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "assigned-tech-id",
        reporterId: "user-1",
      });

      await expect(
        transitionTicketStatus({
          ticketId: "ticket-1",
          toStatus: TicketStatus.RESOLVED,
          note: "", // missing notes
          actor: {
            id: "assigned-tech-id",
            name: "Tech",
            role: Role.TECHNICIAN,
          },
        })
      ).rejects.toThrow(/completion notes are required/i);
    });

    it("requires reason when placing ticket ON_HOLD", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "assigned-tech-id",
      });

      await expect(
        transitionTicketStatus({
          ticketId: "ticket-1",
          toStatus: TicketStatus.ON_HOLD,
          reason: "", // missing reason
          actor: {
            id: "assigned-tech-id",
            name: "Tech",
            role: Role.TECHNICIAN,
          },
        })
      ).rejects.toThrow(/reason is required/i);
    });

    it("successfully marks ticket RESOLVED with notes and sets resolvedAt", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "tech-1",
        reporterId: "user-1",
      });

      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        resolvedAt: new Date(),
      });

      const res = await transitionTicketStatus({
        ticketId: "ticket-1",
        toStatus: TicketStatus.RESOLVED,
        note: "Replaced faulty switch and verified wiring.",
        actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
      });

      expect(res.status).toBe(TicketStatus.RESOLVED);
      expect(db.ticketStatusHistory.create).toHaveBeenCalled();
    });

    it("throws when ticket is missing or transition is invalid", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce(null);
      await expect(
        transitionTicketStatus({
          ticketId: "missing",
          toStatus: TicketStatus.TRIAGED,
          actor: { id: "admin-1", name: "Admin", role: Role.ADMIN },
        })
      ).rejects.toThrow("Ticket not found.");

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.SUBMITTED,
      });
      await expect(
        transitionTicketStatus({
          ticketId: "ticket-1",
          toStatus: TicketStatus.RESOLVED,
          actor: { id: "tech-1", name: "Tech", role: Role.TECHNICIAN },
        })
      ).rejects.toThrow(/not permitted/i);
    });

    it("saves AFTER attachment when afterPhotoUrl is supplied on RESOLVED (TC-012)", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "tech-1",
        reporterId: "user-1",
      });

      (db.ticket.update as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.RESOLVED,
        resolvedAt: new Date(),
      });

      await transitionTicketStatus({
        ticketId: "ticket-1",
        toStatus: TicketStatus.RESOLVED,
        note: "Installed new wall outlet and tested voltage.",
        afterPhotoUrl: "/uploads/after-fix.jpg",
        actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
      });

      expect(db.ticketAttachment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          ticketId: "ticket-1",
          uploadedById: "tech-1",
          fileUrl: "/uploads/after-fix.jpg",
          kind: "AFTER",
        }),
      });
    });

    it("stores holdReason on ON_HOLD and clears holdReason when resuming to IN_PROGRESS", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "tech-1",
        reporterId: "user-1",
      });
      (db.ticket.update as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.ON_HOLD,
        holdReason: "Waiting for spare part",
      });

      await transitionTicketStatus({
        ticketId: "ticket-1",
        toStatus: TicketStatus.ON_HOLD,
        reason: "Waiting for spare part",
        actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
      });

      expect(db.ticket.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: TicketStatus.ON_HOLD,
            holdReason: "Waiting for spare part",
          }),
        })
      );

      (db.ticket.findUnique as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.ON_HOLD,
        assigneeId: "tech-1",
        reporterId: "user-1",
      });
      (db.ticket.update as jest.Mock).mockResolvedValueOnce({
        id: "ticket-1",
        status: TicketStatus.IN_PROGRESS,
        holdReason: null,
      });

      await transitionTicketStatus({
        ticketId: "ticket-1",
        toStatus: TicketStatus.IN_PROGRESS,
        note: "Parts received, resuming repair",
        actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
      });

      expect(db.ticket.update).toHaveBeenLastCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: TicketStatus.IN_PROGRESS,
            holdReason: null,
          }),
        })
      );
    });

    it("rejects invalid transition from ASSIGNED directly to CLOSED (TC-014)", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        status: TicketStatus.ASSIGNED,
        assigneeId: "tech-1",
        reporterId: "user-1",
      });

      await expect(
        transitionTicketStatus({
          ticketId: "ticket-1",
          toStatus: TicketStatus.CLOSED,
          note: "Attempted direct close",
          actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
        })
      ).rejects.toThrow(/not permitted/i);
    });
  });

  describe("addTicketProgressNote", () => {
    it("rejects empty progress notes", async () => {
      await expect(
        addTicketProgressNote({
          ticketId: "ticket-1",
          note: "   ",
          actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
        })
      ).rejects.toThrow(/progress note message is required/i);
    });

    it("rejects technician adding notes to another technician's ticket", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "tech-owner",
        reporterId: "user-1",
      });

      await expect(
        addTicketProgressNote({
          ticketId: "ticket-1",
          note: "Checked circuit breaker",
          actor: { id: "other-tech", name: "Other Tech", role: Role.TECHNICIAN },
        })
      ).rejects.toThrow(/assigned directly to you/i);
    });

    it("appends progress note to status history and notifies reporter", async () => {
      (db.ticket.findUnique as jest.Mock).mockResolvedValue({
        id: "ticket-1",
        ticketNo: "CF-202611-0001",
        status: TicketStatus.IN_PROGRESS,
        assigneeId: "tech-1",
        reporterId: "reporter-1",
      });
      (db.ticketStatusHistory.create as jest.Mock).mockResolvedValue({
        id: "hist-1",
        fromStatus: TicketStatus.IN_PROGRESS,
        toStatus: TicketStatus.IN_PROGRESS,
        note: "Replaced blown 20A breaker, testing load.",
      });

      const entry = await addTicketProgressNote({
        ticketId: "ticket-1",
        note: "Replaced blown 20A breaker, testing load.",
        actor: { id: "tech-1", name: "Agus Pratama", role: Role.TECHNICIAN },
      });

      expect(entry.note).toBe("Replaced blown 20A breaker, testing load.");
      expect(db.ticketStatusHistory.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            ticketId: "ticket-1",
            fromStatus: TicketStatus.IN_PROGRESS,
            toStatus: TicketStatus.IN_PROGRESS,
            changedById: "tech-1",
            note: "Replaced blown 20A breaker, testing load.",
          }),
        })
      );
      expect(db.notification.create).toHaveBeenCalled();
    });
  });
});
