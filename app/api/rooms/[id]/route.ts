import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { updateRoomSchema, createErrorResponse } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = updateRoomSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid room update payload", parsed.error.format()),
        { status: 400 }
      );
    }

    if (parsed.data.buildingId) {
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
    }

    const room = await db.room.update({
      where: { id: params.id },
      data: {
        ...(parsed.data.buildingId !== undefined ? { buildingId: parsed.data.buildingId } : {}),
        ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
        ...(parsed.data.floor !== undefined ? { floor: parsed.data.floor || null } : {}),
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

    return NextResponse.json({ room });
  } catch (error) {
    return handleAdminApiError(error, "Failed to update room");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const existing = await db.room.findUnique({
      where: { id: params.id },
      include: { _count: { select: { tickets: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Room not found"),
        { status: 404 }
      );
    }

    if (existing._count.tickets > 0) {
      return NextResponse.json(
        createErrorResponse(
          "CONFLICT",
          "Room cannot be deleted because it has linked tickets."
        ),
        { status: 409 }
      );
    }

    await db.room.delete({ where: { id: params.id } });
    return NextResponse.json({ deleted: true, id: params.id });
  } catch (error) {
    return handleAdminApiError(error, "Failed to delete room");
  }
}
