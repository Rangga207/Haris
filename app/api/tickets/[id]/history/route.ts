import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role } from "@prisma/client";
import { createErrorResponse } from "@/lib/validators";
import { addTicketProgressNote } from "@/lib/ticket-service";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        createErrorResponse("UNAUTHORIZED", "Authentication required"),
        { status: 401 }
      );
    }

    const ticket = await db.ticket.findUnique({
      where: { id: params.id },
      select: { reporterId: true, assigneeId: true },
    });

    if (!ticket) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Ticket not found"),
        { status: 404 }
      );
    }

    // Check permissions
    if (session.role === Role.REPORTER && ticket.reporterId !== session.userId) {
      return NextResponse.json(
        createErrorResponse("FORBIDDEN", "Access denied"),
        { status: 403 }
      );
    }

    if (session.role === Role.TECHNICIAN && ticket.assigneeId !== session.userId) {
      return NextResponse.json(
        createErrorResponse("FORBIDDEN", "Access denied"),
        { status: 403 }
      );
    }

    const history = await db.ticketStatusHistory.findMany({
      where: { ticketId: params.id },
      include: {
        changedBy: { select: { id: true, name: true, role: true } },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ history });
  } catch (error) {
    console.error("GET /api/tickets/[id]/history error:", error);
    return NextResponse.json(
      createErrorResponse("INTERNAL_ERROR", "Failed to retrieve status history"),
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        createErrorResponse("UNAUTHORIZED", "Authentication required"),
        { status: 401 }
      );
    }

    let body: { note?: unknown };
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid JSON payload"),
        { status: 400 }
      );
    }

    const note = typeof body.note === "string" ? body.note : "";
    if (!note.trim()) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "A progress note message is required."),
        { status: 400 }
      );
    }

    const historyEntry = await addTicketProgressNote({
      ticketId: params.id,
      note,
      actor: {
        id: session.userId,
        name: session.name,
        role: session.role,
      },
    });

    revalidatePath(`/jobs/${params.id}`);
    revalidatePath(`/tickets/${params.id}`);
    revalidatePath(`/requests/${params.id}`);

    return NextResponse.json({ historyEntry }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tickets/[id]/history error:", error);
    const message = error instanceof Error ? error.message : "Failed to add progress note";
    let status = 400;
    if (message.includes("not found")) {
      status = 404;
    } else if (message.includes("Only technicians") || message.includes("only add notes")) {
      status = 403;
    } else if (message.includes("terminal")) {
      status = 409;
    }
    return NextResponse.json(createErrorResponse("NOTE_ERROR", message), { status });
  }
}
