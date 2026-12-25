import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  connectToDatabase: vi.fn(),
  findOne: vi.fn(),
  hashPassword: vi.fn(),
  verifyPassword: vi.fn(),
  signSession: vi.fn(),
  createCsrfToken: vi.fn(),
  consumeRateLimit: vi.fn(),
  resolveClientIp: vi.fn()
}));

vi.mock("@/lib/db", () => ({ connectToDatabase: mocks.connectToDatabase }));
vi.mock("@/models/User", () => ({ User: { findOne: mocks.findOne } }));
vi.mock("@/lib/auth", () => ({ hashPassword: mocks.hashPassword, verifyPassword: mocks.verifyPassword, signSession: mocks.signSession }));
vi.mock("@/lib/security", () => ({ createCsrfToken: mocks.createCsrfToken }));
vi.mock("@/lib/rate-limit", () => ({ consumeRateLimit: mocks.consumeRateLimit }));
vi.mock("@/lib/client-ip", () => ({ resolveClientIp: mocks.resolveClientIp }));
vi.mock("@/lib/env", () => ({ env: { SESSION_COOKIE_SECURE: false, SESSION_TTL_DAYS: 7 } }));
vi.mock("@/lib/tenant", () => ({ rolePermissions: { SUPER_ADMIN: ["read:all", "write:all"] } }));

import { POST } from "@/app/api/admin/auth/login/route";

function request(payload: unknown) {
  return new NextRequest("http://localhost/api/admin/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
}

describe("platform super-admin login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.consumeRateLimit.mockResolvedValue({ allowed: true, limit: 8, remaining: 7, resetAt: 1 });
    mocks.resolveClientIp.mockReturnValue("127.0.0.1");
    mocks.hashPassword.mockResolvedValue("dummy-hash");
    mocks.verifyPassword.mockResolvedValue(true);
    mocks.signSession.mockReturnValue("signed-session");
    mocks.createCsrfToken.mockReturnValue("csrf-value");
  });

  it("authenticates only an active SUPER_ADMIN without a tenant slug", async () => {
    const user = { _id: "000000000000000000000001", role: "SUPER_ADMIN", tenantId: null, permissions: [], sessionVersion: 3, passwordHash: "stored-hash" };
    mocks.findOne.mockReturnValue({ select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(user) }) });

    const response = await POST(request({ email: "OWNER@example.test", password: "correct-password" }));
    expect(response.status).toBe(200);
    expect(mocks.findOne).toHaveBeenCalledWith({ email: "owner@example.test", role: "SUPER_ADMIN", status: "ACTIVE" });
    expect(mocks.verifyPassword).toHaveBeenCalledWith("correct-password", "stored-hash");
    expect(mocks.signSession).toHaveBeenCalledWith(expect.objectContaining({ userId: user._id, tenantId: null, role: "SUPER_ADMIN", tokenVersion: 3 }));
    expect(response.cookies.get("session_token")?.value).toBe("signed-session");
    expect(response.cookies.get("csrf_token")?.value).toBe("csrf-value");
  });

  it("returns the same generic credential error for an unknown account", async () => {
    mocks.findOne.mockReturnValue({ select: vi.fn().mockReturnValue({ lean: vi.fn().mockResolvedValue(null) }) });
    const response = await POST(request({ email: "nobody@example.test", password: "some-password" }));
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "INVALID_CREDENTIALS" });
    expect(mocks.hashPassword).toHaveBeenCalledWith("some-password");
  });

  it("fails closed when the rate-limit service is unavailable", async () => {
    mocks.consumeRateLimit.mockRejectedValue(new Error("backend unavailable"));
    const response = await POST(request({ email: "admin@example.test", password: "some-password" }));
    expect(response.status).toBe(503);
    expect(mocks.findOne).not.toHaveBeenCalled();
  });
});
