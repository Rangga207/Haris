import { NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { getSession, JWTPayload } from "./auth";
import { createErrorResponse } from "./validators";

/**
 * Verifies that the caller is authenticated and holds the ADMIN role.
 * Returns either { session } or { errorResponse } with 401/403 status.
 */
export async function requireAdminSession(): Promise<
  | { session: JWTPayload; errorResponse?: never }
  | { session?: never; errorResponse: NextResponse }
> {
  const session = await getSession();
  if (!session) {
    return {
      errorResponse: NextResponse.json(
        createErrorResponse("UNAUTHORIZED", "Authentication required"),
        { status: 401 }
      ),
    };
  }

  if (session.role !== Role.ADMIN) {
    return {
      errorResponse: NextResponse.json(
        createErrorResponse("FORBIDDEN", "Only administrators can perform this action"),
        { status: 403 }
      ),
    };
  }

  return { session };
}

/**
 * Validates whether an Admin update/deactivation on a user target is safe
 * (prevents an admin from locking themselves out).
 */
export function validateAdminSelfMutation(
  actorUserId: string,
  targetUserId: string,
  updates: { isActive?: boolean; role?: Role }
): string | null {
  if (actorUserId !== targetUserId) {
    return null;
  }
  if (updates.isActive === false) {
    return "You cannot deactivate your own administrator account.";
  }
  if (updates.role && updates.role !== Role.ADMIN) {
    return "You cannot change your own administrator role.";
  }
  return null;
}

/**
 * Maps common Prisma errors (unique conflict, record not found, FK constraint)
 * into standardized JSON API responses.
 */
export function handleAdminApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2002") {
      return NextResponse.json(
        createErrorResponse("CONFLICT", "A record with this unique value already exists."),
        { status: 409 }
      );
    }
    if (error.code === "P2025") {
      return NextResponse.json(
        createErrorResponse("NOT_FOUND", "Requested record was not found."),
        { status: 404 }
      );
    }
    if (error.code === "P2003") {
      return NextResponse.json(
        createErrorResponse(
          "CONFLICT",
          "Record cannot be deleted because it is referenced by existing tickets or rooms. Deactivate it instead."
        ),
        { status: 409 }
      );
    }
  }

  console.error(fallbackMessage, error);
  return NextResponse.json(
    createErrorResponse("INTERNAL_ERROR", fallbackMessage),
    { status: 500 }
  );
}
