import { Role } from "@prisma/client";
import {
  canAccessPath,
  getDefaultRedirectForRole,
  enforceRole,
} from "@/lib/rbac";

describe("RBAC Helper & Access Permissions", () => {
  describe("getDefaultRedirectForRole", () => {
    it("redirects each role to their designated default home route", () => {
      expect(getDefaultRedirectForRole(Role.REPORTER)).toBe("/requests");
      expect(getDefaultRedirectForRole(Role.ADMIN)).toBe("/inbox");
      expect(getDefaultRedirectForRole(Role.TECHNICIAN)).toBe("/jobs");
      expect(getDefaultRedirectForRole(Role.UNIT_HEAD)).toBe("/dashboard");
      expect(getDefaultRedirectForRole("UNKNOWN" as Role)).toBe("/login");
    });
  });

  describe("canAccessPath", () => {
    it("allows public routes for any role", () => {
      expect(canAccessPath(Role.REPORTER, "/login")).toBe(true);
      expect(canAccessPath(Role.TECHNICIAN, "/login")).toBe(true);
      expect(canAccessPath(Role.REPORTER, "/health")).toBe(true);
      expect(canAccessPath(Role.REPORTER, "/api/health")).toBe(true);
      expect(canAccessPath(Role.REPORTER, "/uploads/photo.jpg")).toBe(true);
    });

    it("restricts reporter from accessing admin inbox or master data", () => {
      expect(canAccessPath(Role.REPORTER, "/inbox")).toBe(false);
      expect(canAccessPath(Role.REPORTER, "/admin/master-data")).toBe(false);
      expect(canAccessPath(Role.REPORTER, "/admin/users")).toBe(false);
    });

    it("restricts technician from accessing admin inbox and reporter requests", () => {
      expect(canAccessPath(Role.TECHNICIAN, "/inbox")).toBe(false);
      expect(canAccessPath(Role.TECHNICIAN, "/requests")).toBe(false);
      expect(canAccessPath(Role.TECHNICIAN, "/admin/users")).toBe(false);
    });

    it("allows technician to access /jobs and /jobs/[id]", () => {
      expect(canAccessPath(Role.TECHNICIAN, "/jobs")).toBe(true);
      expect(canAccessPath(Role.TECHNICIAN, "/jobs/ticket-123")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/jobs/ticket-123")).toBe(false);
    });

    it("allows admin to access /inbox, /admin/master-data, /admin/users, and /tickets/new", () => {
      expect(canAccessPath(Role.ADMIN, "/inbox")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/admin/master-data")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/admin/users")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/dashboard")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/tickets/new")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/tickets/123")).toBe(true);
      expect(canAccessPath(Role.ADMIN, "/admin/workload")).toBe(true);
    });

    it("allows unit head to access /dashboard, /inbox, /admin/workload, and /tickets/[id] but not /admin/users or /tickets/new", () => {
      expect(canAccessPath(Role.UNIT_HEAD, "/dashboard")).toBe(true);
      expect(canAccessPath(Role.UNIT_HEAD, "/inbox")).toBe(true);
      expect(canAccessPath(Role.UNIT_HEAD, "/admin/workload")).toBe(true);
      expect(canAccessPath(Role.UNIT_HEAD, "/tickets/123")).toBe(true);
      expect(canAccessPath(Role.UNIT_HEAD, "/tickets/new")).toBe(false);
      expect(canAccessPath(Role.UNIT_HEAD, "/admin/users")).toBe(false);
      expect(canAccessPath(Role.REPORTER, "/admin/workload")).toBe(false);
      expect(canAccessPath(Role.TECHNICIAN, "/admin/workload")).toBe(false);
    });

    it("allows authenticated roles on /notifications and fallback routes", () => {
      expect(canAccessPath(Role.REPORTER, "/notifications")).toBe(true);
      expect(canAccessPath(Role.TECHNICIAN, "/notifications")).toBe(true);
      expect(canAccessPath(Role.REPORTER, "/requests/123")).toBe(true);
      expect(canAccessPath(Role.REPORTER, "/other")).toBe(true);
    });
  });

  describe("enforceRole", () => {
    it("validates role arrays correctly", () => {
      expect(enforceRole(Role.ADMIN, [Role.ADMIN, Role.UNIT_HEAD])).toBe(true);
      expect(enforceRole(Role.REPORTER, [Role.ADMIN])).toBe(false);
    });
  });
});
