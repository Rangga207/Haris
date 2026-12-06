import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { createBuildingSchema, createErrorResponse } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const includeInactive =
      new URL(request.url).searchParams.get("includeInactive") === "true";

    let allowInactive = false;
    if (includeInactive) {
      const session = await getSession();
      allowInactive = session?.role === Role.ADMIN;
    }

    const buildings = await db.building.findMany({
      where: allowInactive ? undefined : { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        _count: { select: { rooms: true, tickets: true } },
      },
    });

    return NextResponse.json({ buildings });
  } catch (error) {
    return handleAdminApiError(error, "Failed to retrieve buildings");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createBuildingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid building payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const building = await db.building.create({
      data: parsed.data,
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        _count: { select: { rooms: true, tickets: true } },
      },
    });

    return NextResponse.json({ building }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error, "Failed to create building");
  }
}
