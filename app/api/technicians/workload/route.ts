import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { createErrorResponse } from "@/lib/validators";
import { aggregateTechnicianWorkload, OPEN_WORKLOAD_STATUSES } from "@/lib/workload";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json(
        createErrorResponse("UNAUTHORIZED", "Authentication required"),
        { status: 401 }
      );
    }

    if (session.role !== Role.ADMIN && session.role !== Role.UNIT_HEAD) {
      return NextResponse.json(
        createErrorResponse("FORBIDDEN", "Only administrators and unit heads can view technician workload"),
        { status: 403 }
      );
    }

    const technicians = await db.user.findMany({
      where: { role: Role.TECHNICIAN, isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        specialization: true,
        assignedTickets: {
          where: {
            status: {
              in: OPEN_WORKLOAD_STATUSES,
            },
          },
          select: {
            id: true,
            status: true,
            targetDate: true,
          },
        },
      },
      orderBy: { name: "asc" },
    });

    const now = new Date();
    const workload = aggregateTechnicianWorkload(technicians, now);

    return NextResponse.json({
      technicians: workload,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    console.error("GET /api/technicians/workload error:", error);
    return NextResponse.json(
      createErrorResponse("INTERNAL_ERROR", "Failed to retrieve technician workload"),
      { status: 500 }
    );
  }
}
