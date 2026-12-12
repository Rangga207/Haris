import { Role, TicketStatus, Priority } from "@prisma/client";
import { GET as getSummary } from "@/app/api/dashboard/summary/route";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

jest.mock("@/lib/auth", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/db", () => ({
  db: {
    ticket: {
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    building: {
      findMany: jest.fn(),
    },
    feedback: {
      aggregate: jest.fn(),
    },
  },
}));

describe("CF-73 Dashboard Summary Endpoint", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns 401 when unauthenticated and 403 for REPORTER", async () => {
    (getSession as jest.Mock).mockResolvedValueOnce(null);
    expect((await getSummary()).status).toBe(401);

    (getSession as jest.Mock).mockResolvedValueOnce({
      userId: "rep-1",
      role: Role.REPORTER,
    });
    expect((await getSummary()).status).toBe(403);
  });

  it("returns KPI metrics matching database aggregations for UNIT_HEAD", async () => {
    (getSession as jest.Mock).mockResolvedValueOnce({
      userId: "head-1",
      role: Role.UNIT_HEAD,
    });

    // totalTickets=10, open=6, overdue=2, criticalOpen=1
    (db.ticket.count as jest.Mock)
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1);

    (db.ticket.groupBy as jest.Mock)
      .mockResolvedValueOnce([
        { status: TicketStatus.SUBMITTED, _count: { _all: 3 } },
        { status: TicketStatus.ASSIGNED, _count: { _all: 3 } },
        { status: TicketStatus.CLOSED, _count: { _all: 4 } },
      ])
      .mockResolvedValueOnce([
        { priority: Priority.CRITICAL, _count: { _all: 1 } },
        { priority: Priority.MEDIUM, _count: { _all: 9 } },
      ]);

    (db.building.findMany as jest.Mock).mockResolvedValueOnce([
      { id: "b1", code: "ENG-A", name: "Engineering", _count: { tickets: 6 } },
      { id: "b2", code: "SCI-B", name: "Science", _count: { tickets: 4 } },
    ]);

    (db.feedback.aggregate as jest.Mock).mockResolvedValueOnce({
      _avg: { rating: 4.5 },
      _count: { _all: 2 },
    });

    const res = await getSummary();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.summary).toEqual({
      totalTickets: 10,
      totalOpen: 6,
      overdueCount: 2,
      criticalOpenCount: 1,
      averageRating: 4.5,
      totalFeedbacks: 2,
    });
    expect(body.statusDistribution).toEqual({
      SUBMITTED: 3,
      ASSIGNED: 3,
      CLOSED: 4,
    });
    expect(body.buildingDistribution).toHaveLength(2);
  });
});
