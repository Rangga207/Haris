import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { createCategorySchema, createErrorResponse } from "@/lib/validators";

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

    const categories = await db.category.findMany({
      where: allowInactive ? undefined : { isActive: true },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        defaultPriority: true,
        isActive: true,
        _count: { select: { tickets: true } },
      },
    });

    return NextResponse.json({ categories });
  } catch (error) {
    return handleAdminApiError(error, "Failed to retrieve categories");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createCategorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid category payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const category = await db.category.create({
      data: parsed.data,
      select: {
        id: true,
        name: true,
        defaultPriority: true,
        isActive: true,
        _count: { select: { tickets: true } },
      },
    });

    return NextResponse.json({ category }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error, "Failed to create category");
  }
}
