import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { createRoomSchema, createErrorResponse } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const buildingId = new URL(request.url).searchParams.get("buildingId");

    const rooms = await db.room.findMany({
      where: buildingId ? { buildingId } : undefined,
      orderBy: [{ building: { code: "asc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        floor: true,
        buildingId: true,
        building: { select: { id: true, code: true, name: true } },
        _count: { select: { tickets: true } },
      },
    });

    return NextResponse.json({ rooms });
  } catch (error) {
    return handleAdminApiError(error, "Failed to retrieve rooms");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success || !parsed.data.buildingId) {
      return NextResponse.json(
        createErrorResponse(
          "VALIDATION_ERROR",
          "buildingId and room name are required",
          parsed.success ? undefined : parsed.error.format()
        ),
        { status: 400 }
      );
    }

    const building = await db.building.findUnique({
      where: { id: parsed.data.buildingId },
      select: { id: true },
    });

    if (!building) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Selected building not found"),
        { status: 404 }
      );
    }

    const room = await db.room.create({
      data: {
        buildingId: parsed.data.buildingId,
        name: parsed.data.name,
        floor: parsed.data.floor || null,
      },
      select: {
        id: true,
        name: true,
        floor: true,
        buildingId: true,
        building: { select: { id: true, code: true, name: true } },
        _count: { select: { tickets: true } },
      },
    });

    return NextResponse.json({ room }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error, "Failed to create room");
  }
}
