import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { createErrorResponse, feedbackSchema } from "@/lib/validators";
import { submitTicketFeedback } from "@/lib/closure-service";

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

    const body = await request.json();
    const parsed = feedbackSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid feedback payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const feedback = await submitTicketFeedback({
      ticketId: params.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      actor: {
        id: session.userId,
        role: session.role,
      },
    });

    return NextResponse.json({ feedback, message: "Feedback submitted successfully" });
  } catch (error) {
    console.error("POST /api/tickets/[id]/feedback error:", error);
    const message = error instanceof Error ? error.message : "Failed to submit feedback";
    const status = message.includes("not found")
      ? 404
      : message.includes("Only the ticket reporter")
      ? 403
      : message.includes("already been submitted") || message.includes("RESOLVED or CLOSED")
      ? 409
      : 400;
    return NextResponse.json(
      createErrorResponse("FEEDBACK_ERROR", message),
      { status }
    );
  }
}
