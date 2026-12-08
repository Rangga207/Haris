import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import {
  requireAdminSession,
  validateAdminSelfMutation,
  handleAdminApiError,
} from "@/lib/admin-api";
import { updateUserSchema, createErrorResponse } from "@/lib/validators";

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

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", "Invalid user update payload", parsed.error.format()),
        { status: 400 }
      );
    }

    const selfGuardError = validateAdminSelfMutation(session.userId, params.id, {
      isActive: parsed.data.isActive,
      role: parsed.data.role,
    });
    if (selfGuardError) {
      return NextResponse.json(
        createErrorResponse("INVALID_SELF_ACTION", selfGuardError),
        { status: 400 }
      );
    }

    const existing = await db.user.findUnique({
      where: { id: params.id },
      select: { id: true, role: true },
    });

    if (!existing) {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "User not found"),
        { status: 404 }
      );
    }

    const effectiveRole = parsed.data.role ?? existing.role;
    const updateData: Record<string, unknown> = {};

    if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
    if (parsed.data.email !== undefined) updateData.email = parsed.data.email;
    if (parsed.data.role !== undefined) updateData.role = parsed.data.role;
    if (parsed.data.phone !== undefined) updateData.phone = parsed.data.phone || null;
    if (parsed.data.isActive !== undefined) updateData.isActive = parsed.data.isActive;
    if (parsed.data.password !== undefined) {
      updateData.passwordHash = await hashPassword(parsed.data.password);
    }

    if (effectiveRole !== Role.TECHNICIAN) {
      updateData.specialization = null;
    } else if (parsed.data.specialization !== undefined) {
      updateData.specialization = parsed.data.specialization?.trim() || "general";
    }

    const user = await db.user.update({
      where: { id: params.id },
      data: updateData,
      select: USER_SAFE_SELECT,
    });

    return NextResponse.json({ user });
  } catch (error) {
    return handleAdminApiError(error, "Failed to update user");
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { session, errorResponse } = await requireAdminSession();
    if (errorResponse) return errorResponse;

    const selfGuardError = validateAdminSelfMutation(session.userId, params.id, {
      isActive: false,
    });
    if (selfGuardError) {
      return NextResponse.json(
        createErrorResponse("INVALID_SELF_ACTION", selfGuardError),
        { status: 400 }
      );
    }

    // BR-09: Deactivated users cannot log in, while preserving their ticket history.
    const user = await db.user.update({
      where: { id: params.id },
      data: { isActive: false },
      select: USER_SAFE_SELECT,
    });

    return NextResponse.json({ user });
  } catch (error) {
    return handleAdminApiError(error, "Failed to deactivate user");
  }
}
