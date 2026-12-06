import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { createRoomSchema, createErrorResponse } from "@/lib/validators";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const rooms = await db.room.findMany({
      where: { buildingId: params.id },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        floor: true,
        buildingId: true,
      },
    });

    return NextResponse.json({ rooms });
  } catch (error) {
    return handleAdminApiError(error, "Failed to retrieve rooms");
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const building = await db.building.findUnique({
      where: { id: params.id },
      select: { id: true },
    });

    if (!building) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Building not found"),
        { status: 404 }
      );
    }

    const body = await request.json();
    const parsed = createRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid room payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const room = await db.room.create({
      data: {
        buildingId: params.id,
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
