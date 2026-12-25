import { toObjectId } from "@/lib/tenant-query";
import { Notification } from "@/models/Notification";
import { normalizeProvider, selectAdapter, SmsPayload } from "@/lib/sms-provider";
import { withTenantQuotaTransaction } from "@/lib/plan-limits";
import { trusted } from "mongoose";

type QueueRequest = SmsPayload & {
  provider?: "kavenegar" | "farazsms";
};

const MAX_ATTEMPTS = 5;
const PROCESSING_LEASE_MS = 10 * 60 * 1000;
const baseDelay = [15, 60, 180, 600, 1800];

export async function enqueueSms(item: QueueRequest) {
  const provider = normalizeProvider(item.provider);
  const tenantId = toObjectId(item.tenantId);
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  await withTenantQuotaTransaction(
    item.tenantId,
    "smsMonthly",
    1,
    (session) => Notification.countDocuments({ tenantId, channel: "SMS", createdAt: trusted({ $gte: monthStart }) }).session(session),
    (session) => Notification.findOneAndUpdate(
      { tenantId, idempotencyKey: item.idempotencyKey },
      {
        $setOnInsert: {
          tenantId,
          recipient: item.recipient,
          channel: "SMS",
          provider: provider === "farazsms" ? "FARAZSMS" : "KAVE_NEGAR",
          idempotencyKey: item.idempotencyKey,
          status: "PENDING",
          payload: item,
          attempts: 0,
          maxAttempts: MAX_ATTEMPTS
        }
      },
      { upsert: true, new: true, session }
    ),
    async (session) => Boolean(await Notification.exists({ tenantId, idempotencyKey: item.idempotencyKey }).session(session))
  );
}

export async function runQueueBatch(limit = 100): Promise<number> {
  const now = new Date();
  await recoverStuckSmsJobs(now);
  const items = await Notification.find({
    status: { $in: ["PENDING", "RETRYING"] },
    $or: [{ nextAttemptAt: { $exists: false } }, { nextAttemptAt: { $lte: now } }]
  })
    .sort({ createdAt: 1 })
    .limit(limit)
    .lean();

  let processed = 0;

  for (const item of items) {
    const claimed = await Notification.findOneAndUpdate(
      {
        _id: item._id,
        status: { $in: ["PENDING", "RETRYING"] },
        $or: [{ nextAttemptAt: { $exists: false } }, { nextAttemptAt: { $lte: now } }]
      },
      { $set: { status: "PROCESSING", processingStartedAt: now } },
      { new: true }
    );
    if (!claimed) {
      continue;
    }

    const provider = item.provider === "FARAZSMS" ? "farazsms" : "kavenegar";
    const adapter = selectAdapter(provider);
    const payload = claimed.payload as SmsPayload;

    const previousAttempts = claimed.attempts || 0;
    const newAttempts = previousAttempts + 1;

    try {
      const result = await adapter.send(payload);
      if (result.success) {
        await Notification.updateOne(
          { _id: item._id },
          {
            $set: {
              status: "SENT",
              sentAt: new Date(),
              externalId: result.externalId
            },
            $unset: { processingStartedAt: 1, failureReason: 1, nextAttemptAt: 1 },
            $inc: { attempts: 1 }
          }
        );
      } else {
        const shouldRetry = newAttempts < MAX_ATTEMPTS;
        await Notification.updateOne(
          { _id: item._id },
          {
            $set: {
              attempts: newAttempts,
              status: shouldRetry ? "RETRYING" : "FAILED",
              failureReason: result.error || "SEND_FAILED",
              ...(shouldRetry ? {
                nextAttemptAt: new Date(Date.now() + baseDelay[Math.min(baseDelay.length - 1, newAttempts - 1)] * 1000)
              } : {})
            },
            $unset: {
              processingStartedAt: 1,
              ...(!shouldRetry ? { nextAttemptAt: 1 } : {})
            }
          }
        );
      }

      processed += 1;
    } catch {
      const shouldRetry = newAttempts < MAX_ATTEMPTS;
      await Notification.updateOne(
        { _id: item._id },
        {
          $set: {
            attempts: newAttempts,
            status: shouldRetry ? "RETRYING" : "FAILED",
            failureReason: "UNEXPECTED_ERROR",
            ...(shouldRetry ? {
              nextAttemptAt: new Date(Date.now() + baseDelay[Math.min(baseDelay.length - 1, newAttempts - 1)] * 1000)
            } : {})
          },
          $unset: {
            processingStartedAt: 1,
            ...(!shouldRetry ? { nextAttemptAt: 1 } : {})
          }
        }
      );
      processed += 1;
    }
  }

  return processed;
}

export async function recoverStuckSmsJobs(now = new Date()) {
  const leaseExpiredAt = new Date(now.getTime() - PROCESSING_LEASE_MS);
  return Notification.updateMany(
    {
      status: "PROCESSING",
      $or: [
        { processingStartedAt: trusted({ $lte: leaseExpiredAt }) },
        { processingStartedAt: trusted({ $exists: false }), updatedAt: trusted({ $lte: leaseExpiredAt }) }
      ]
    },
    {
      $set: { status: "FAILED", failureReason: "PROCESSING_LEASE_EXPIRED" },
      $unset: { processingStartedAt: 1 }
    }
  );
}

export function clearQueuesForTests() {
  return Notification.deleteMany({
    status: { $in: ["PENDING", "RETRYING"] }
  });
}
