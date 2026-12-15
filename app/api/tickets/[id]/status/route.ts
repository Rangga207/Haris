import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { TicketStatus } from "@prisma/client";
import { createErrorResponse, updateStatusSchema } from "@/lib/validators";
import { transitionTicketStatus } from "@/lib/ticket-service";
import { parseOptionalPhotoUpload } from "@/lib/storage";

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

    let rawStatus: unknown;
    let rawNote: unknown;
    let rawReason: unknown;
    let afterPhotoUrl: string | undefined;

    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawStatus = formData.get("status");
      rawNote = formData.get("note") || undefined;
      rawReason = formData.get("reason") || undefined;
      const photoEntry = formData.get("photo");

      if (photoEntry) {
        try {
          const uploadResult = await parseOptionalPhotoUpload(photoEntry);
          afterPhotoUrl = uploadResult?.url;
        } catch (uploadErr) {
          return NextResponse.json(
            createErrorResponse(
              "FILE_UPLOAD_ERROR",
              uploadErr instanceof Error ? uploadErr.message : "Failed to upload photo"
            ),
            { status: 400 }
          );
        }
      }
    } else {
      let body: Record<string, unknown>;
      try {
        body = await request.json();
      } catch {
        return NextResponse.json(
          createErrorResponse("VALIDATION_ERROR", "Invalid JSON payload"),
          { status: 400 }
        );
      }
      rawStatus = body?.status;
      rawNote = typeof body?.note === "string" ? body.note : undefined;
      rawReason = typeof body?.reason === "string" ? body.reason : undefined;
    }

    const parsed = updateStatusSchema.safeParse({
      status: rawStatus,
      note: rawNote,
      reason: rawReason,
    });

    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse(
          "VALIDATION_ERROR",
          parsed.error.errors[0]?.message || "Invalid status transition payload",
          parsed.error.format()
        ),
        { status: 400 }
      );
    }

    const updated = await transitionTicketStatus({
      ticketId: params.id,
      toStatus: parsed.data.status as TicketStatus,
      note: parsed.data.note,
      reason: parsed.data.reason,
      afterPhotoUrl,
      actor: {
        id: session.userId,
        name: session.name,
        role: session.role,
      },
    });

    return NextResponse.json({ ticket: updated });
  } catch (error) {
    console.error("POST /api/tickets/[id]/status error:", error);
    const message = error instanceof Error ? error.message : "Transition failed";
    const status = message.includes("not found")
      ? 404
      : message.includes("own tickets") ||
        message.includes("assigned directly to you") ||
        message.includes("only update tickets assigned") ||
        message.includes("not authorized")
      ? 403
      : message.includes("not permitted") || message.includes("terminal")
      ? 409
      : 400;
    return NextResponse.json(
      createErrorResponse("TRANSITION_ERROR", message),
      { status }
    );
  }
}
