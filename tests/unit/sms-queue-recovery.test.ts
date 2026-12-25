import { beforeEach, describe, expect, it, vi } from "vitest";

const doubles = vi.hoisted(() => ({ updateMany: vi.fn() }));
vi.mock("@/models/Notification", () => ({ Notification: { updateMany: doubles.updateMany } }));
vi.mock("@/lib/plan-limits", () => ({ withTenantQuotaTransaction: vi.fn() }));

import { recoverStuckSmsJobs } from "@/lib/sms-queue";

beforeEach(() => {
  vi.resetAllMocks();
  doubles.updateMany.mockResolvedValue({ modifiedCount: 1 });
});

describe("SMS worker processing lease recovery", () => {
  it("marks only processing jobs older than the ten-minute lease as failed", async () => {
    const now = new Date("2026-09-27T12:00:00.000Z");
    const result = await recoverStuckSmsJobs(now);

    expect(result.modifiedCount).toBe(1);
    const [filter, update] = doubles.updateMany.mock.calls[0];
    expect(filter.status).toBe("PROCESSING");
    expect(filter.$or).toHaveLength(2);
    expect(filter.$or[0].processingStartedAt.$lte).toEqual(new Date("2026-09-27T11:50:00.000Z"));
    expect(filter.$or[1].processingStartedAt.$exists).toBe(false);
    expect(filter.$or[1].updatedAt.$lte).toEqual(new Date("2026-09-27T11:50:00.000Z"));
    expect(update.$set).toEqual({ status: "FAILED", failureReason: "PROCESSING_LEASE_EXPIRED" });
    expect(update.$unset).toEqual({ processingStartedAt: 1 });
  });
});
