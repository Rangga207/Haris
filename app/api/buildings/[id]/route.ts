import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { updateBuildingSchema, createErrorResponse } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = updateBuildingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid building update payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const building = await db.building.update({
      where: { id: params.id },
      data: parsed.data,
      select: {
        id: true,
        code: true,
        name: true,
        isActive: true,
        _count: { select: { rooms: true, tickets: true } },
      },
    });

    return NextResponse.json({ building });
  } catch (error) {
    return handleAdminApiError(error, "Failed to update building");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const existing = await db.building.findUnique({
      where: { id: params.id },
      include: { _count: { select: { rooms: true, tickets: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Building not found"),
        { status: 404 }
      );
    }

    if (existing._count.tickets > 0 || existing._count.rooms > 0) {
      return NextResponse.json(
        createErrorResponse(
          "CONFLICT",
          "Building has linked rooms or tickets. Remove rooms first or deactivate the building instead."
        ),
        { status: 409 }
      );
    }

    await db.building.delete({ where: { id: params.id } });
    return NextResponse.json({ deleted: true, id: params.id });
  } catch (error) {
    return handleAdminApiError(error, "Failed to delete building");
  }
}
