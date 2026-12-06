import { Prisma, Priority, Role } from "@prisma/client";
import {
  createBuildingSchema,
  updateBuildingSchema,
  createRoomSchema,
  updateRoomSchema,
  createCategorySchema,
  updateCategorySchema,
  createUserSchema,
  updateUserSchema,
} from "@/lib/validators";
import { validateAdminSelfMutation, handleAdminApiError } from "@/lib/admin-api";

describe("US-14 Master Data & User Management Validation", () => {
  it("normalizes building code to uppercase and validates length", () => {
    const valid = createBuildingSchema.safeParse({
      code: "eng-b",
      name: "Engineering Tower B",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.code).toBe("ENG-B");
      expect(valid.data.isActive).toBe(true);
    }

    const invalid = createBuildingSchema.safeParse({ code: "A", name: "X" });
    expect(invalid.success).toBe(false);

    const emptyUpdate = updateBuildingSchema.safeParse({});
    expect(emptyUpdate.success).toBe(false);
  });

  it("validates room creation and update payloads", () => {
    const validRoom = createRoomSchema.safeParse({
      buildingId: "4b7fc148-5c49-43a9-a9a5-7833ae8a0e82",
      name: "Lab 101",
      floor: "1st Floor",
    });
    expect(validRoom.success).toBe(true);

    const invalidUuid = createRoomSchema.safeParse({
      buildingId: "not-a-uuid",
      name: "Lab 101",
    });
    expect(invalidUuid.success).toBe(false);

    const emptyRoomUpdate = updateRoomSchema.safeParse({});
    expect(emptyRoomUpdate.success).toBe(false);
  });

  it("validates category creation and priority enum", () => {
    const validCat = createCategorySchema.safeParse({
      name: "Elevator & Access",
      defaultPriority: Priority.HIGH,
    });
    expect(validCat.success).toBe(true);

    const invalidCat = createCategorySchema.safeParse({
      name: "Elevator",
      defaultPriority: "URGENT",
    });
    expect(invalidCat.success).toBe(false);

    const emptyCatUpdate = updateCategorySchema.safeParse({});
    expect(emptyCatUpdate.success).toBe(false);
  });

  it("normalizes user email, enforces password length, and validates role", () => {
    const validUser = createUserSchema.safeParse({
      name: "Siti Rahma",
      email: "  SITI.RAHMA@CampusFix.EDU ",
      password: "Password123!",
      role: Role.TECHNICIAN,
      specialization: "electrical",
    });
    expect(validUser.success).toBe(true);
    if (validUser.success) {
      expect(validUser.data.email).toBe("siti.rahma@campusfix.edu");
    }

    const shortPass = createUserSchema.safeParse({
      name: "Siti",
      email: "siti@campusfix.edu",
      password: "123",
      role: Role.REPORTER,
    });
    expect(shortPass.success).toBe(false);

    const emptyUserUpdate = updateUserSchema.safeParse({});
    expect(emptyUserUpdate.success).toBe(false);
  });

  it("prevents admin self-deactivation and self-demotion", () => {
    expect(
      validateAdminSelfMutation("admin-1", "admin-1", { isActive: false })
    ).toContain("deactivate");

    expect(
      validateAdminSelfMutation("admin-1", "admin-1", { role: Role.REPORTER })
    ).toContain("role");

    expect(
      validateAdminSelfMutation("admin-1", "admin-1", { role: Role.ADMIN, isActive: true })
    ).toBeNull();

    expect(
      validateAdminSelfMutation("admin-1", "other-user", { isActive: false })
    ).toBeNull();
  });

  it("maps Prisma known errors to 409/404 status codes", async () => {
    const conflictErr = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
      code: "P2002",
      clientVersion: "5.22.0",
    });
    const res409 = handleAdminApiError(conflictErr, "fallback");
    expect(res409.status).toBe(409);

    const notFoundErr = new Prisma.PrismaClientKnownRequestError("Not found", {
      code: "P2025",
      clientVersion: "5.22.0",
    });
    const res404 = handleAdminApiError(notFoundErr, "fallback");
    expect(res404.status).toBe(404);

    const fkErr = new Prisma.PrismaClientKnownRequestError("FK constraint", {
      code: "P2003",
      clientVersion: "5.22.0",
    });
    const resFk = handleAdminApiError(fkErr, "fallback");
    expect(resFk.status).toBe(409);
  });
});
