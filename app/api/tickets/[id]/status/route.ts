import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { TicketStatus } from "@prisma/client";
import { createErrorResponse } from "@/lib/validators";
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

    let toStatus: TicketStatus | undefined;
    let note: string | undefined;
    let reason: string | undefined;
    let afterPhotoUrl: string | undefined;

    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      toStatus = formData.get("status") as TicketStatus;
      note = (formData.get("note") as string) || undefined;
      reason = (formData.get("reason") as string) || undefined;
      const photoEntry = formData.get("photo");

      if (photoEntry) {
        try {
          const uploadResult = await parseOptionalPhotoUpload(photoEntry, "tickets/after");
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
      toStatus = body.status as TicketStatus;
      note = typeof body.note === "string" ? body.note : undefined;
      reason = typeof body.reason === "string" ? body.reason : undefined;
    }

    if (!toStatus || !Object.values(TicketStatus).includes(toStatus)) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "A valid target status is required"),
        { status: 400 }
      );
    }

    const updated = await transitionTicketStatus({
      ticketId: params.id,
      toStatus,
      note,
      reason,
      afterPhotoUrl,
      actor: {
        id: session.userId,
        name: session.name,
        role: session.role,
      },
    });

    revalidatePath("/jobs");
    revalidatePath(`/jobs/${params.id}`);
    revalidatePath("/inbox");
    revalidatePath(`/tickets/${params.id}`);
    revalidatePath("/requests");
    revalidatePath(`/requests/${params.id}`);
    revalidatePath("/dashboard");

    return NextResponse.json({ ticket: updated });
  } catch (error) {
    console.error("POST /api/tickets/[id]/status error:", error);
    const message = error instanceof Error ? error.message : "Transition failed";
    let status = 400;
    if (message.includes("not found")) {
      status = 404;
    } else if (message.includes("only update tickets assigned") || message.includes("not authorized")) {
      status = 403;
    } else if (message.includes("not permitted") || message.includes("terminal")) {
      status = 409;
    }
    return NextResponse.json(
      createErrorResponse("TRANSITION_ERROR", message),
      { status }
    );
  }
}
