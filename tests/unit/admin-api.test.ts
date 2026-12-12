import { Prisma, Role } from "@prisma/client";
import {
  requireAdminSession,
  validateAdminSelfMutation,
  handleAdminApiError,
} from "@/lib/admin-api";
import { getSession } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({
  getSession: jest.fn(),
}));

describe("Admin API Helpers", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("requireAdminSession", () => {
    it("returns 401 when unauthenticated", async () => {
      (getSession as jest.Mock).mockResolvedValue(null);
      const res = await requireAdminSession();
      expect(res.errorResponse?.status).toBe(401);
    });

    it("returns 403 for non-admin users", async () => {
      (getSession as jest.Mock).mockResolvedValue({
        userId: "rep-1",
        email: "rep@campusfix.edu",
        name: "Reporter",
        role: Role.REPORTER,
      });
      const res = await requireAdminSession();
      expect(res.errorResponse?.status).toBe(403);
    });

    it("returns session for ADMIN users", async () => {
      const adminSession = {
        userId: "admin-1",
        email: "admin@campusfix.edu",
        name: "Admin",
        role: Role.ADMIN,
      };
      (getSession as jest.Mock).mockResolvedValue(adminSession);
      const res = await requireAdminSession();
      expect(res.errorResponse).toBeUndefined();
      expect(res.session).toEqual(adminSession);
    });
  });

  describe("validateAdminSelfMutation", () => {
    it("prevents admin self-deactivation or role downgrade", () => {
      expect(
        validateAdminSelfMutation("a1", "a2", { isActive: false })
      ).toBeNull();
      expect(
        validateAdminSelfMutation("a1", "a1", { isActive: false })
      ).toMatch(/deactivate/i);
      expect(
        validateAdminSelfMutation("a1", "a1", { role: Role.REPORTER })
      ).toMatch(/role/i);
      expect(
        validateAdminSelfMutation("a1", "a1", {
          role: Role.ADMIN,
          isActive: true,
        })
      ).toBeNull();
    });
  });

  describe("handleAdminApiError", () => {
    it("maps Prisma P2002, P2025, P2003 and unknown errors cleanly", () => {
      const makePrismaErr = (code: string) =>
        new Prisma.PrismaClientKnownRequestError("err", {
          code,
          clientVersion: "5.22.0",
        });

      expect(
        handleAdminApiError(makePrismaErr("P2002"), "fallback").status
      ).toBe(409);
      expect(
        handleAdminApiError(makePrismaErr("P2025"), "fallback").status
      ).toBe(404);
      expect(
        handleAdminApiError(makePrismaErr("P2003"), "fallback").status
      ).toBe(409);

      const spy = jest.spyOn(console, "error").mockImplementation(() => {});
      expect(handleAdminApiError(new Error("boom"), "fallback").status).toBe(
        500
      );
      spy.mockRestore();
    });
  });
});
