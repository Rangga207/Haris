import {
  hashPassword,
  comparePassword,
  signJWT,
  verifyJWT,
  shouldUseSecureCookie,
  setAuthCookie,
  clearAuthCookie,
  getSession,
  AUTH_COOKIE_NAME,
} from "@/lib/auth";
import { Role } from "@prisma/client";
import { cookies, headers } from "next/headers";

const mockCookieSet = jest.fn();
const mockCookieGet = jest.fn();
const mockHeadersGet = jest.fn();

jest.mock("next/headers", () => ({
  cookies: jest.fn(() => ({
    set: mockCookieSet,
    get: mockCookieGet,
  })),
  headers: jest.fn(() => ({
    get: mockHeadersGet,
  })),
}));

describe("Auth Logic (Hashing, JWT & Cookies)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.COOKIE_SECURE;
  });

  it("hashes password and verifies successfully with bcrypt", async () => {
    const rawPassword = "Password123!";
    const hash = await hashPassword(rawPassword);

    expect(hash).not.toBe(rawPassword);
    expect(hash).toMatch(/^\$2[aby]\$.+/);

    const isMatch = await comparePassword(rawPassword, hash);
    expect(isMatch).toBe(true);

    const isMismatch = await comparePassword("WrongPassword!", hash);
    expect(isMismatch).toBe(false);
  });

  it("signs and verifies JWT payload using jose", async () => {
    const payload = {
      userId: "user-uuid-1234",
      email: "test@campusfix.edu",
      name: "Test User",
      role: Role.REPORTER,
    };

    const token = await signJWT(payload);
    expect(typeof token).toBe("string");
    expect(token.split(".")).toHaveLength(3);

    const verified = await verifyJWT(token);
    expect(verified).not.toBeNull();
    expect(verified?.userId).toBe(payload.userId);
    expect(verified?.email).toBe(payload.email);
    expect(verified?.role).toBe(Role.REPORTER);
  });

  it("returns null when verifying an invalid or tampered JWT token", async () => {
    const invalid = await verifyJWT("not.a.valid.jwt.token");
    expect(invalid).toBeNull();
  });

  it("determines secure cookie flag based on HTTPS protocol or COOKIE_SECURE env", () => {
    mockHeadersGet.mockReturnValue(null);
    expect(shouldUseSecureCookie()).toBe(false);

    mockHeadersGet.mockImplementation((k: string) =>
      k === "x-forwarded-proto" ? "https" : null
    );
    expect(shouldUseSecureCookie()).toBe(true);

    mockHeadersGet.mockImplementation((k: string) =>
      k === "origin" ? "https://campusfix.edu" : null
    );
    expect(shouldUseSecureCookie()).toBe(true);

    process.env.COOKIE_SECURE = "false";
    expect(shouldUseSecureCookie()).toBe(false);

    process.env.COOKIE_SECURE = "true";
    expect(shouldUseSecureCookie()).toBe(true);
  });

  it("sets, clears, and reads session cookie via next/headers", async () => {
    mockHeadersGet.mockReturnValue(null);
    await setAuthCookie("jwt-token-abc");
    expect(cookies).toHaveBeenCalled();
    expect(headers).toHaveBeenCalled();
    expect(mockCookieSet).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      "jwt-token-abc",
      expect.objectContaining({
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
      })
    );

    await clearAuthCookie();
    expect(mockCookieSet).toHaveBeenCalledWith(
      AUTH_COOKIE_NAME,
      "",
      expect.objectContaining({ maxAge: 0 })
    );

    mockCookieGet.mockReturnValueOnce(undefined);
    expect(await getSession()).toBeNull();

    const validToken = await signJWT({
      userId: "u-1",
      email: "admin@campusfix.edu",
      name: "Admin",
      role: Role.ADMIN,
    });
    mockCookieGet.mockReturnValueOnce({ value: validToken });
    const session = await getSession();
    expect(session?.userId).toBe("u-1");
    expect(session?.role).toBe(Role.ADMIN);
  });
});
