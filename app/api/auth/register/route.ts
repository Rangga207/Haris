import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword, signJWT, setAuthCookie } from "@/lib/auth";
import { registerSchema, createErrorResponse } from "@/lib/validators";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parseResult = registerSchema.safeParse(body);

    if (!parseResult.success) {
      const firstIssue = parseResult.error.issues[0]?.message || "Invalid registration details.";
      return NextResponse.json(
        createErrorResponse("VALIDATION_ERROR", firstIssue, parseResult.error.format()),
        { status: 400 }
      );
    }

    const { name, email, phone, password } = parseResult.data;

    const existingUser = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        createErrorResponse(
          "EMAIL_ALREADY_EXISTS",
          "An account with this email address already exists."
        ),
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    // Self-registration strictly provisions Role.REPORTER accounts
    const user = await db.user.create({
      data: {
        name,
        email,
        phone: phone?.trim() || null,
        passwordHash,
        role: Role.REPORTER,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        specialization: true,
      },
    });

    const token = await signJWT({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      specialization: user.specialization,
    });

    await setAuthCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Register API error:", error);
    return NextResponse.json(
      createErrorResponse("INTERNAL_ERROR", "An unexpected error occurred during registration."),
      { status: 500 }
    );
  }
}
