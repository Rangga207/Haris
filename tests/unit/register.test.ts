import { Role } from "@prisma/client";
import { NextRequest } from "next/server";
import { registerSchema } from "@/lib/validators";
import { db } from "@/lib/db";
import * as authLib from "@/lib/auth";
import { POST } from "@/app/api/auth/register/route";

jest.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  },
}));

jest.mock("@/lib/auth", () => ({
  hashPassword: jest.fn().mockResolvedValue("$2b$10$hashedpassword"),
  signJWT: jest.fn().mockResolvedValue("mock-jwt-token"),
  setAuthCookie: jest.fn().mockResolvedValue(undefined),
}));

const mockedDb = db as unknown as {
  user: {
    findUnique: jest.Mock;
    create: jest.Mock;
  };
};

describe("Self-Registration validation & API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("registerSchema rejects weak passwords and mismatched confirmation", () => {
    const weak = registerSchema.safeParse({
      name: "Nadia Putri",
      email: "nadia@campusfix.edu",
      password: "password",
      confirmPassword: "password",
    });
    expect(weak.success).toBe(false);

    const mismatch = registerSchema.safeParse({
      name: "Nadia Putri",
      email: "nadia@campusfix.edu",
      password: "Password123",
      confirmPassword: "Password456",
    });
    expect(mismatch.success).toBe(false);
  });

  test("registerSchema normalizes email and accepts valid input", () => {
    const parsed = registerSchema.safeParse({
      name: "  Nadia Putri  ",
      email: "  Nadia.Putri@CampusFix.EDU ",
      phone: "+62 812-0000-1111",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Nadia Putri");
      expect(parsed.data.email).toBe("nadia.putri@campusfix.edu");
    }
  });

  test("POST /api/auth/register returns 409 when email already exists", async () => {
    mockedDb.user.findUnique.mockResolvedValue({ id: "existing-id" });

    const req = new NextRequest("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Siti Nurhaliza",
        email: "reporter1@campusfix.edu",
        password: "Password123!",
        confirmPassword: "Password123!",
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(409);
    expect(json.code).toBe("EMAIL_ALREADY_EXISTS");
    expect(mockedDb.user.create).not.toHaveBeenCalled();
  });

  test("POST /api/auth/register creates REPORTER account, ignores client role override, and sets cookie", async () => {
    mockedDb.user.findUnique.mockResolvedValue(null);
    mockedDb.user.create.mockResolvedValue({
      id: "new-user-1",
      name: "Nadia Putri",
      email: "nadia@campusfix.edu",
      phone: "+62 812-0000-1111",
      role: Role.REPORTER,
      specialization: null,
    });

    const req = new NextRequest("http://localhost:3000/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Nadia Putri",
        email: "NADIA@campusfix.edu",
        phone: "+62 812-0000-1111",
        role: "ADMIN", // attempted privilege escalation must be ignored
        password: "Password123!",
        confirmPassword: "Password123!",
      }),
    });

    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(mockedDb.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: "nadia@campusfix.edu",
          role: Role.REPORTER,
          isActive: true,
        }),
      })
    );
    expect(authLib.setAuthCookie).toHaveBeenCalledWith("mock-jwt-token");
    expect(json.user.role).toBe(Role.REPORTER);
    expect(json.user.passwordHash).toBeUndefined();
  });
});
