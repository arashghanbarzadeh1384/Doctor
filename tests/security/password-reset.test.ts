import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const doubles = vi.hoisted(() => ({
  connect: vi.fn(),
  tenantFindOne: vi.fn(),
  userFindOne: vi.fn(),
  userUpdateOne: vi.fn(),
  enqueueSms: vi.fn(),
  consumeRateLimit: vi.fn(),
  hashPassword: vi.fn(),
  userSave: vi.fn()
}));

vi.mock("@/lib/db", () => ({ connectToDatabase: doubles.connect }));
vi.mock("@/models/Tenant", () => ({ Tenant: { findOne: doubles.tenantFindOne } }));
vi.mock("@/models/User", () => ({
  User: {
    findOne: doubles.userFindOne,
    updateOne: doubles.userUpdateOne
  }
}));
vi.mock("@/lib/sms-queue", () => ({ enqueueSms: doubles.enqueueSms }));
vi.mock("@/lib/rate-limit", () => ({ consumeRateLimit: doubles.consumeRateLimit }));
vi.mock("@/lib/auth", () => ({ hashPassword: doubles.hashPassword }));

import { POST as requestPasswordReset } from "@/app/api/auth/forgot-password/route";
import { POST as submitPasswordReset } from "@/app/api/auth/reset-password/route";

const tenantId = "000000000000000000000002";
const tenant = { _id: tenantId, slug: "clinic" };
const user = {
  _id: "000000000000000000000001",
  tenantId,
  phone: "09120000000",
  passwordResetToken: undefined as string | undefined,
  passwordResetExpires: undefined as Date | undefined,
  save: doubles.userSave
};

function formRequest(url: string, entries: Record<string, string>) {
  const body = new FormData();
  for (const [key, value] of Object.entries(entries)) body.set(key, value);
  return new NextRequest(url, { method: "POST", body });
}

describe("password reset attempt lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    doubles.tenantFindOne.mockResolvedValue(tenant);
    doubles.userFindOne.mockResolvedValue(user);
    doubles.userSave.mockResolvedValue(user);
    doubles.enqueueSms.mockResolvedValue(undefined);
    doubles.consumeRateLimit.mockImplementation(async (key: string) => ({
      limit: 6,
      remaining: 5,
      resetAt: Date.now() + 60_000,
      allowed: key.startsWith("forgot-delivery:") ? true : true
    }));
    doubles.hashPassword.mockResolvedValue("hashed-new-password");
    doubles.userUpdateOne.mockResolvedValue({ matchedCount: 1 });
  });

  afterEach(() => vi.restoreAllMocks());

  it("uses a unique queue idempotency key for later allowed reset attempts", async () => {
    const deliveryDecisions = [true, false, true];
    doubles.consumeRateLimit.mockImplementation(async (key: string) => ({
      limit: key.startsWith("forgot-delivery:") ? 1 : 6,
      remaining: 0,
      resetAt: Date.now() + 60_000,
      allowed: key.startsWith("forgot-delivery:") ? deliveryDecisions.shift()! : true
    }));

    const first = await requestPasswordReset(formRequest("http://localhost/api/auth/forgot-password", {
      tenantSlug: "clinic",
      identifier: "person@example.com"
    }));
    const duplicate = await requestPasswordReset(formRequest("http://localhost/api/auth/forgot-password", {
      tenantSlug: "clinic",
      identifier: "person@example.com"
    }));
    const later = await requestPasswordReset(formRequest("http://localhost/api/auth/forgot-password", {
      tenantSlug: "clinic",
      identifier: "person@example.com"
    }));

    expect(first.status).toBe(200);
    expect(duplicate.status).toBe(200);
    expect(later.status).toBe(200);
    expect(doubles.enqueueSms).toHaveBeenCalledTimes(2);
    const keys = doubles.enqueueSms.mock.calls.map(([payload]) => payload.idempotencyKey);
    expect(keys[0]).toMatch(/^forgot-password:[^:]+:[0-9a-f-]{36}$/i);
    expect(keys[1]).toMatch(/^forgot-password:[^:]+:[0-9a-f-]{36}$/i);
    expect(keys[0]).not.toBe(keys[1]);
    expect(user.passwordResetToken).toBeTruthy();
  });

  it("atomically consumes an unexpired token once and invalidates previous sessions", async () => {
    const request = formRequest("http://localhost/api/auth/reset-password", {
      token: "a".repeat(64),
      password: "new-password-123"
    });
    const first = await submitPasswordReset(request);
    doubles.userUpdateOne.mockResolvedValueOnce({ matchedCount: 0 });
    const replay = await submitPasswordReset(formRequest("http://localhost/api/auth/reset-password", {
      token: "a".repeat(64),
      password: "another-password-123"
    }));

    expect(first.status).toBe(200);
    expect(doubles.userUpdateOne.mock.calls[0][0].passwordResetToken).toMatch(/^[a-f\d]{64}$/);
    expect(doubles.userUpdateOne.mock.calls[0][1].$unset).toEqual({ passwordResetToken: 1, passwordResetExpires: 1 });
    expect(doubles.userUpdateOne.mock.calls[0][1].$inc).toEqual({ sessionVersion: 1 });
    expect(replay.status).toBe(400);
    expect((await replay.json()).error).toBe("INVALID_OR_EXPIRED_TOKEN");
  });
});
