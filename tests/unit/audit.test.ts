import { beforeEach, describe, expect, it, vi } from "vitest";

const createAuditLog = vi.hoisted(() => vi.fn());

vi.mock("@/models/AuditLog", () => ({
  AuditLog: { create: createAuditLog }
}));

import { AuditLog } from "@/models/AuditLog";
import { logAuditEvent } from "@/lib/audit";

describe("audit actor identity", () => {
  beforeEach(() => vi.clearAllMocks());

  it("records unauthenticated events as anonymous without fabricating a user id", async () => {
    await logAuditEvent({ tenantId: "000000000000000000000001", action: "AUTH_FAILED" });

    const payload = vi.mocked(AuditLog.create).mock.calls[0][0][0] as Record<string, unknown>;
    expect(payload.actorType).toBe("ANONYMOUS");
    expect(payload).not.toHaveProperty("actorUserId");
  });

  it("records authenticated actor ids as user events", async () => {
    await logAuditEvent({
      tenantId: "000000000000000000000001",
      actorUserId: "000000000000000000000002",
      action: "PATIENT_UPDATED"
    });

    const payload = vi.mocked(AuditLog.create).mock.calls[0][0][0] as Record<string, unknown>;
    expect(payload.actorType).toBe("USER");
    expect(payload.actorUserId).toBe("000000000000000000000002");
  });
});
