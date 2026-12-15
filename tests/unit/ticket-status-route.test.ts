import { NextRequest } from "next/server";
import { Role, TicketStatus } from "@prisma/client";
import { POST } from "@/app/api/tickets/[id]/status/route";
import { getSession } from "@/lib/auth";
import { transitionTicketStatus } from "@/lib/ticket-service";
import { parseOptionalPhotoUpload } from "@/lib/storage";

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("@/lib/auth", () => ({
  getSession: jest.fn(),
}));

jest.mock("@/lib/ticket-service", () => ({
  transitionTicketStatus: jest.fn(),
}));

jest.mock("@/lib/storage", () => ({
  parseOptionalPhotoUpload: jest.fn(),
}));

const mockedGetSession = getSession as jest.Mock;
const mockedTransition = transitionTicketStatus as jest.Mock;
const mockedParsePhoto = parseOptionalPhotoUpload as jest.Mock;

describe("POST /api/tickets/[id]/status — Technician Hold & Resolve", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedGetSession.mockResolvedValue({
      userId: "tech-1",
      name: "Agus Pratama",
      email: "tech.electrical@campusfix.edu",
      role: Role.TECHNICIAN,
    });
  });

  test("transitions ticket to ON_HOLD cleanly and returns updated ticket JSON", async () => {
    mockedTransition.mockResolvedValue({
      id: "ticket-1",
      ticketNo: "CF-202611-0005",
      status: TicketStatus.ON_HOLD,
      holdReason: "Waiting for 40W ballast",
    });

    const req = new NextRequest("http://localhost:3000/api/tickets/ticket-1/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: TicketStatus.ON_HOLD,
        reason: "Waiting for 40W ballast",
      }),
    });

    const res = await POST(req, { params: { id: "ticket-1" } });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.ticket.status).toBe(TicketStatus.ON_HOLD);
    expect(mockedTransition).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketId: "ticket-1",
        toStatus: TicketStatus.ON_HOLD,
        reason: "Waiting for 40W ballast",
      })
    );
  });

  test("uploads after-photo to tickets/after and marks ticket RESOLVED", async () => {
    mockedParsePhoto.mockResolvedValue({
      url: "https://mockproj.supabase.co/storage/v1/object/public/campusfix-attachments/tickets/after/fix.png",
      size: 120,
    });
    mockedTransition.mockResolvedValue({
      id: "ticket-1",
      ticketNo: "CF-202611-0005",
      status: TicketStatus.RESOLVED,
    });

    const formData = new FormData();
    formData.append("status", TicketStatus.RESOLVED);
    formData.append("note", "Replaced faulty MCB and verified voltage.");
    const pngFile = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])], "after.png", {
      type: "image/png",
    });
    formData.append("photo", pngFile);

    const req = new NextRequest("http://localhost:3000/api/tickets/ticket-1/status", {
      method: "POST",
      body: formData,
    });

    const res = await POST(req, { params: { id: "ticket-1" } });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.ticket.status).toBe(TicketStatus.RESOLVED);
    expect(mockedParsePhoto).toHaveBeenCalledWith(expect.anything(), "tickets/after");
    expect(mockedTransition).toHaveBeenCalledWith(
      expect.objectContaining({
        ticketId: "ticket-1",
        toStatus: TicketStatus.RESOLVED,
        afterPhotoUrl:
          "https://mockproj.supabase.co/storage/v1/object/public/campusfix-attachments/tickets/after/fix.png",
      })
    );
  });
});
