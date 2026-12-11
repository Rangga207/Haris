import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { Role, TicketStatus, Priority, Channel, AttachmentKind } from "@prisma/client";
import { createErrorResponse } from "@/lib/validators";
import { calculateSuggestedPriority } from "@/lib/priority";
import { generateTicketNumber } from "@/lib/ticket-no";
import { parseOptionalPhotoUpload } from "@/lib/storage";
import { isOverdue } from "@/lib/overdue";
import { TERMINAL_STATUSES } from "@/lib/ticket-state";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        createErrorResponse("UNAUTHORIZED", "Authentication required"),
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") as TicketStatus | null;
    const priority = searchParams.get("priority") as Priority | null;
    const categoryId = searchParams.get("categoryId");
    const buildingId = searchParams.get("buildingId");
    const search = searchParams.get("search");
    const overdueOnly = searchParams.get("overdue") === "true";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "25", 10)));
    const skip = (page - 1) * limit;

    // Build Prisma query condition based on role scoping
    const where: any = {};

    if (session.role === Role.REPORTER) {
      where.reporterId = session.userId;
    } else if (session.role === Role.TECHNICIAN) {
      where.assigneeId = session.userId;
    }
    // Admin and Unit Head see all tickets

    // Apply filters
    if (status) {
      where.status = status;
    }
    if (priority) {
      where.priority = priority;
    }
    if (categoryId) {
      where.categoryId = categoryId;
    }
    if (buildingId) {
      where.buildingId = buildingId;
    }

    if (search && search.trim()) {
      const term = search.trim();
      where.OR = [
        { ticketNo: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { reporter: { name: { contains: term, mode: "insensitive" } } },
      ];
    }

    if (overdueOnly) {
      where.targetDate = { lt: new Date() };
      where.status = {
        notIn: [TicketStatus.RESOLVED, ...TERMINAL_STATUSES],
      };
    }

    const [total, tickets] = await Promise.all([
      db.ticket.count({ where }),
      db.ticket.findMany({
        where,
        skip,
        take: limit,
        orderBy:
          session.role === Role.ADMIN || session.role === Role.UNIT_HEAD
            ? [{ priority: "asc" }, { createdAt: "desc" }]
            : [{ createdAt: "desc" }],
        include: {
          reporter: { select: { id: true, name: true, email: true, phone: true } },
          assignee: { select: { id: true, name: true, specialization: true } },
          building: { select: { id: true, code: true, name: true } },
          room: { select: { id: true, name: true, floor: true } },
          category: { select: { id: true, name: true } },
          attachments: { select: { id: true, fileUrl: true, kind: true } },
          _count: { select: { statusHistory: true } },
        },
      }),
    ]);

    // Attach computed overdue flag
    const now = new Date();
    const enrichedTickets = tickets.map((t) => ({
      ...t,
      isOverdue: isOverdue(t.targetDate, t.status, now),
    }));

    return NextResponse.json({
      tickets: enrichedTickets,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("GET /api/tickets error:", error);
    return NextResponse.json(
      createErrorResponse("INTERNAL_ERROR", "Failed to fetch tickets"),
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        createErrorResponse("UNAUTHORIZED", "Authentication required to submit ticket"),
        { status: 401 }
      );
    }

    const formData = await request.formData();
    const buildingId = formData.get("buildingId") as string;
    const roomId = formData.get("roomId") as string;
    const categoryId = formData.get("categoryId") as string;
    const description = (formData.get("description") as string)?.trim();
    const isSafetyHazard = formData.get("isSafetyHazard") === "true";
    const channelInput = (formData.get("channel") as string) || Channel.WEB;
    const photoEntry = formData.get("photo");

    // Optional admin-on-behalf fields
    const reporterIdInput = (formData.get("reporterId") as string | null)?.trim() || null;
    const reporterNameInput = (formData.get("reporterName") as string | null)?.trim() || null;
    const reporterPhoneInput = (formData.get("reporterPhone") as string | null)?.trim() || null;

    if (!buildingId || !roomId || !categoryId || !description) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Missing required fields"),
        { status: 400 }
      );
    }

    if (description.length < 5) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Description must be at least 5 characters long"),
        { status: 400 }
      );
    }

    if (!Object.values(Channel).includes(channelInput as Channel)) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid intake channel"),
        { status: 400 }
      );
    }

    const resolvedChannel: Channel =
      session.role === Role.ADMIN ? (channelInput as Channel) : Channel.WEB;

    // Determine reporter ID & optional verbal reporter details
    let reporterId = session.userId;
    if (session.role === Role.ADMIN && reporterIdInput) {
      const targetReporter = await db.user.findUnique({
        where: { id: reporterIdInput },
        select: { id: true },
      });
      if (!targetReporter) {
        return NextResponse.json(
          createErrorResponse("NOT_FOUND", "Selected reporter user not found"),
          { status: 404 }
        );
      }
      reporterId = targetReporter.id;
    }

    if (session.role === Role.ADMIN && !reporterIdInput && reporterNameInput && reporterNameInput.length < 2) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Reporter name must be at least 2 characters"),
        { status: 400 }
      );
    }

    // Lookup Building, Room, Category
    const [building, room, category] = await Promise.all([
      db.building.findUnique({ where: { id: buildingId }, select: { id: true } }),
      db.room.findUnique({ where: { id: roomId }, select: { id: true, buildingId: true } }),
      db.category.findUnique({ where: { id: categoryId } }),
    ]);

    if (!building) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Selected building not found"),
        { status: 404 }
      );
    }

    if (!room || room.buildingId !== building.id) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Selected room does not belong to the chosen building"),
        { status: 400 }
      );
    }

    if (!category) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Selected category not found"),
        { status: 404 }
      );
    }

    const calculatedPriority = calculateSuggestedPriority(category.name, isSafetyHazard);

    const verbalSuffix =
      session.role === Role.ADMIN && !reporterIdInput && reporterNameInput
        ? `\n\n[Verbal Reporter: ${reporterNameInput}${reporterPhoneInput ? ` (${reporterPhoneInput})` : ""}]`
        : "";
    const finalDescription = `${description}${verbalSuffix}`;
    const historyNote = isSafetyHazard
      ? "Ticket submitted with URGENT safety hazard alert"
      : session.role === Role.ADMIN && resolvedChannel !== Channel.WEB
      ? `Ticket logged via ${resolvedChannel}${reporterNameInput ? ` on behalf of ${reporterNameInput}${reporterPhoneInput ? ` (${reporterPhoneInput})` : ""}` : ""}`
      : "Ticket submitted via portal";

    // If photo uploaded, validate and store
    let photoUploadResult: { url: string; size: number } | null = null;
    if (photoEntry) {
      try {
        photoUploadResult = await parseOptionalPhotoUpload(photoEntry);
      } catch (uploadError) {
        return NextResponse.json(
          createErrorResponse(
            "FILE_UPLOAD_ERROR",
            uploadError instanceof Error ? uploadError.message : "File upload failed"
          ),
          { status: 400 }
        );
      }
    }

    // Atomic transaction for ticket creation & numbering
    const newTicket = await db.$transaction(async (tx) => {
      const ticketNo = await generateTicketNumber(tx);

      const ticket = await tx.ticket.create({
        data: {
          ticketNo,
          reporterId,
          createdById: session.userId,
          channel: resolvedChannel,
          buildingId,
          roomId,
          categoryId,
          description: finalDescription,
          isSafetyHazard,
          priority: calculatedPriority,
          status: TicketStatus.SUBMITTED,
        },
      });

      // Save attachment if uploaded
      if (photoUploadResult) {
        await tx.ticketAttachment.create({
          data: {
            ticketId: ticket.id,
            uploadedById: session.userId,
            fileUrl: photoUploadResult.url,
            kind: AttachmentKind.BEFORE,
          },
        });
      }

      // Add status history entry
      await tx.ticketStatusHistory.create({
        data: {
          ticketId: ticket.id,
          fromStatus: null,
          toStatus: TicketStatus.SUBMITTED,
          changedById: session.userId,
          note: historyNote,
        },
      });

      // Notify admins if safety hazard
      if (isSafetyHazard) {
        const admins = await tx.user.findMany({
          where: { role: Role.ADMIN, isActive: true },
          select: { id: true },
        });

        for (const admin of admins) {
          await tx.notification.create({
            data: {
              userId: admin.id,
              ticketId: ticket.id,
              message: `⚠️ CRITICAL: Urgent safety hazard complaint filed: ${ticketNo}`,
            },
          });
        }
      }

      return tx.ticket.findUnique({
        where: { id: ticket.id },
        include: {
          attachments: {
            select: { id: true, fileUrl: true, kind: true, createdAt: true },
          },
        },
      });
    });

    return NextResponse.json({ ticket: newTicket }, { status: 201 });
  } catch (error) {
    console.error("POST /api/tickets error:", error);
    return NextResponse.json(
      createErrorResponse("INTERNAL_ERROR", "Failed to create ticket"),
      { status: 500 }
    );
  }
}
