import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { requireAdminSession, handleAdminApiError } from "@/lib/admin-api";
import { createUserSchema, createErrorResponse } from "@/lib/validators";

export const dynamic = "force-dynamic";

const USER_SAFE_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  phone: true,
  specialization: true,
  isActive: true,
  createdAt: true,
  _count: {
    select: {
      reportedTickets: true,
      assignedTickets: true,
    },
  },
} as const;

export async function GET(request: NextRequest) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const includeInactive =
      new URL(request.url).searchParams.get("includeInactive") === "true";

    const users = await db.user.findMany({
      where: includeInactive ? undefined : { isActive: true },
      select: USER_SAFE_SELECT,
      orderBy: [{ role: "asc" }, { name: "asc" }],
    });

    return NextResponse.json({ users });
  } catch (error) {
    return handleAdminApiError(error, "Failed to retrieve users");
  }
}

export async function POST(request: NextRequest) {
  try {
    const { errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid user payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const specialization =
      parsed.data.role === Role.TECHNICIAN
        ? parsed.data.specialization?.trim() || "general"
        : null;

    const user = await db.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: parsed.data.role,
        phone: parsed.data.phone || null,
        specialization,
        isActive: parsed.data.isActive,
      },
      select: USER_SAFE_SELECT,
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleAdminApiError(error, "Failed to create user");
  }
}
