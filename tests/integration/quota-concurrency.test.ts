import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { withTenantQuotaTransaction, PLAN_LIMITS } from "@/lib/plan-limits";
import { enqueueSms, recoverStuckSmsJobs } from "@/lib/sms-queue";
import { MedicalFile } from "@/models/MedicalFile";
import { Notification } from "@/models/Notification";
import { Tenant } from "@/models/Tenant";
import { openTestDatabase, clearTestDatabase, closeTestDatabase } from "./database";

beforeAll(async () => openTestDatabase([Tenant, MedicalFile, Notification]), 60_000);
beforeEach(clearTestDatabase);
afterAll(closeTestDatabase);

describe("real MongoDB plan quota concurrency", () => {
  it("keeps concurrent medical-file uploads within storage bytes", async () => {
    const tenant = await Tenant.create({ name: "Storage Quota", slug: "storage-quota" });
    const storageLimit = PLAN_LIMITS.BASIC.quotas.storageBytes;
    await MedicalFile.create({
      tenantId: tenant._id,
      patientId: new Types.ObjectId(),
      uploadedBy: new Types.ObjectId(),
      originalName: "existing.pdf",
      storageKey: `${tenant._id}/00000000-0000-4000-8000-000000000001.pdf`,
      mimeType: "application/pdf",
      size: storageLimit - 10
    });

    const attempts = Array.from({ length: 10 }, (_, index) => withTenantQuotaTransaction(
      String(tenant._id),
      "storageBytes",
      6,
      async (session) => {
        const [usage] = await MedicalFile.aggregate<{ total: number }>([
          { $match: { tenantId: tenant._id, status: "ACTIVE" } },
          { $group: { _id: null, total: { $sum: "$size" } } }
        ]).session(session);
        return usage?.total || 0;
      },
      async (session) => MedicalFile.create([{
        tenantId: tenant._id,
        patientId: new Types.ObjectId(),
        uploadedBy: new Types.ObjectId(),
        originalName: `concurrent-${index}.pdf`,
        storageKey: `${tenant._id}/00000000-0000-4000-8000-${String(index + 10).padStart(12, "0")}.pdf`,
        mimeType: "application/pdf",
        size: 6
      }], { session })
    ));

    const results = await Promise.allSettled(attempts);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const [usage] = await MedicalFile.aggregate<{ total: number }>([
      { $match: { tenantId: tenant._id, status: "ACTIVE" } },
      { $group: { _id: null, total: { $sum: "$size" } } }
    ]);
    expect(usage.total).toBeLessThanOrEqual(storageLimit);
  }, 60_000);

  it("keeps concurrent monthly SMS enqueueing within quota", async () => {
    const tenant = await Tenant.create({ name: "SMS Quota", slug: "sms-quota" });
    await Notification.insertMany(Array.from({ length: 99 }, (_, index) => ({
      tenantId: tenant._id,
      recipient: "09120000000",
      channel: "SMS",
      idempotencyKey: `seed-${index}`,
      status: "PENDING",
      payload: { message: "seed" }
    })));

    const attempts = Array.from({ length: 10 }, (_, index) => enqueueSms({
      tenantId: String(tenant._id),
      recipient: "09121111111",
      message: `quota ${index}`,
      idempotencyKey: `parallel-${index}`
    }));
    const results = await Promise.allSettled(attempts);
    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    expect(await Notification.countDocuments({ tenantId: tenant._id, channel: "SMS" })).toBe(100);
  }, 60_000);

  it("preserves idempotency for simultaneous SMS enqueue retries", async () => {
    const tenant = await Tenant.create({ name: "Idempotent SMS", slug: "idempotent-sms" });
    const item = {
      tenantId: String(tenant._id),
      recipient: "09122222222",
      message: "one logical message",
      idempotencyKey: "same-request"
    };

    await Promise.all([enqueueSms(item), enqueueSms(item)]);
    expect(await Notification.countDocuments({ tenantId: tenant._id, channel: "SMS", idempotencyKey: item.idempotencyKey })).toBe(1);
  }, 60_000);

  it("recovers expired SMS processing leases without re-sending uncertain messages", async () => {
    const tenant = await Tenant.create({ name: "Worker Lease", slug: "worker-lease" });
    const now = new Date();
    await Notification.create([
      {
        tenantId: tenant._id,
        recipient: "09120000000",
        channel: "SMS",
        idempotencyKey: "expired-processing",
        status: "PROCESSING",
        processingStartedAt: new Date(now.getTime() - 11 * 60 * 1000),
        payload: { message: "uncertain delivery" }
      },
      {
        tenantId: tenant._id,
        recipient: "09120000000",
        channel: "SMS",
        idempotencyKey: "active-processing",
        status: "PROCESSING",
        processingStartedAt: new Date(now.getTime() - 60_000),
        payload: { message: "active delivery" }
      }
    ]);

    const result = await recoverStuckSmsJobs(now);
    expect(result.modifiedCount).toBe(1);
    expect(await Notification.findOne({ idempotencyKey: "expired-processing" })).toMatchObject({
      status: "FAILED",
      failureReason: "PROCESSING_LEASE_EXPIRED"
    });
    expect(await Notification.findOne({ idempotencyKey: "active-processing" })).toMatchObject({ status: "PROCESSING" });
  });
});
