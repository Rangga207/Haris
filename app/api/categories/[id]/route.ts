import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { updateCategorySchema, createErrorResponse } from "@/lib/validators";

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = updateCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid category update payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const category = await db.category.update({
      where: { id: params.id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        defaultPriority: true,
        isActive: true,
        _count: { select: { tickets: true } },
      },
    });

    return NextResponse.json({ category });
  } catch (error) {
    return handleAdminApiError(error, "Failed to update category");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const existing = await db.category.findUnique({
      where: { id: params.id },
      include: { _count: { select: { tickets: true } } },
    });

    if (!existing) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Category not found"),
        { status: 404 }
      );
    }

    if (existing._count.tickets > 0) {
      return NextResponse.json(
        createErrorResponse(
          "CONFLICT",
          "Category has linked tickets. Deactivate the category instead."
        ),
        { status: 409 }
      );
    }

    await db.category.delete({ where: { id: params.id } });
    return NextResponse.json({ deleted: true, id: params.id });
  } catch (error) {
    return handleAdminApiError(error, "Failed to delete category");
  }
}
