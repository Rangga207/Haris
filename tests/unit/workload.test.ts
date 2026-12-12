import { TicketStatus } from "@prisma/client";
import { aggregateTechnicianWorkload } from "@/lib/workload";

describe("CF-75 Technician Workload Aggregation", () => {
  const now = new Date("2026-12-12T10:00:00.000Z");

  it("computes ASSIGNED, IN_PROGRESS, ON_HOLD, overdue, totalOpen, and nearestTargetDate per technician", () => {
    const result = aggregateTechnicianWorkload(
      [
        {
          id: "tech-1",
          name: "Agus Pratama",
          email: "tech.electrical@campusfix.edu",
          phone: "+62 813-1122-3344",
          specialization: "electrical",
          assignedTickets: [
            {
              id: "t1",
              status: TicketStatus.ASSIGNED,
              targetDate: new Date("2026-12-10T16:00:00.000Z"), // overdue
            },
            {
              id: "t2",
              status: TicketStatus.IN_PROGRESS,
              targetDate: new Date("2026-12-15T16:00:00.000Z"),
            },
            {
              id: "t3",
              status: TicketStatus.ON_HOLD,
              targetDate: new Date("2026-12-13T16:00:00.000Z"),
            },
            {
              id: "t4",
              status: TicketStatus.RESOLVED, // ignored if ever passed
              targetDate: new Date("2026-12-01T16:00:00.000Z"),
            },
          ],
        },
        {
          id: "tech-2",
          name: "Dedi Kusuma",
          email: "tech.hvac@campusfix.edu",
          phone: null,
          specialization: null,
          assignedTickets: [
            {
              id: "t5",
              status: TicketStatus.ASSIGNED,
              targetDate: null,
            },
          ],
        },
      ],
      now
    );

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({
      id: "tech-1",
      name: "Agus Pratama",
      email: "tech.electrical@campusfix.edu",
      phone: "+62 813-1122-3344",
      specialization: "electrical",
      assignedCount: 1,
      inProgressCount: 1,
      onHoldCount: 1,
      overdueCount: 1,
      totalOpen: 3,
      nearestTargetDate: "2026-12-10T16:00:00.000Z",
    });

    expect(result[1]).toEqual({
      id: "tech-2",
      name: "Dedi Kusuma",
      email: "tech.hvac@campusfix.edu",
      phone: null,
      specialization: "general",
      assignedCount: 1,
      inProgressCount: 0,
      onHoldCount: 0,
      overdueCount: 0,
      totalOpen: 1,
      nearestTargetDate: null,
    });
  });

  it("handles empty technician lists cleanly", () => {
    expect(aggregateTechnicianWorkload([], now)).toEqual([]);
  });
});
