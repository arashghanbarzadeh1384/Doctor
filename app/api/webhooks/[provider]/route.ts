import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { env } from "@/lib/env";
import { connectToDatabase, mongoose } from "@/lib/db";
import { Notification } from "@/models/Notification";
import { WebhookReceipt } from "@/models/WebhookReceipt";
import { toObjectId } from "@/lib/tenant-query";

export const runtime = "nodejs";

type Provider = "kavenegar" | "farazsms";
type Params = { params: Promise<{ provider: string }> };

const MAX_WEBHOOK_BYTES = 16 * 1024;
const MAX_TIMESTAMP_DRIFT_SECONDS = 300;

const payloadSchema = z.object({
  tenantId: z.string().regex(/^[a-f\d]{24}$/i),
  eventId: z.string().trim().min(1).max(160).regex(/^[a-zA-Z0-9_.:-]+$/).optional(),
  id: z.string().trim().min(1).max(160).regex(/^[a-zA-Z0-9_.:-]+$/).optional(),
  status: z.enum(["sent", "delivered", "success", "failed", "error", "rejected", "pending", "queued", "retrying"]),
  externalId: z.string().trim().min(1).max(200).optional(),
  providerMessageId: z.string().trim().min(1).max(200).optional(),
  error: z.string().max(500).optional(),
  reason: z.string().max(500).optional()
}).passthrough().refine((payload) => Boolean((payload.eventId || payload.id) && (payload.externalId || payload.providerMessageId)));

function providerFromPath(value: string): Provider | null {
  return value === "kavenegar" || value === "farazsms" ? value : null;
}

function providerSecret(provider: Provider) {
  return provider === "kavenegar" ? env.WEBHOOK_KAVE_SECRET : env.WEBHOOK_FARAZ_SECRET;
}

async function readBoundedBody(req: NextRequest) {
  const declaredLength = Number(req.headers.get("content-length") || 0);
  if (declaredLength > MAX_WEBHOOK_BYTES) throw new AppError("PAYLOAD_TOO_LARGE", 413);
  if (!req.body) return "";

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_WEBHOOK_BYTES) {
      await reader.cancel();
      throw new AppError("PAYLOAD_TOO_LARGE", 413);
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: true }).decode(body);
}

function hasValidSignature(provider: Provider, rawBody: string, timestamp: string | null, signature: string | null) {
  const secret = providerSecret(provider);
  if (!secret || !timestamp || !signature || !/^\d{10}$/.test(timestamp) || !/^[a-f\d]{64}$/i.test(signature)) {
    return false;
  }
  const timestampSeconds = Number(timestamp);
  if (Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds) > MAX_TIMESTAMP_DRIFT_SECONDS) return false;

  const expected = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest();
  const provided = Buffer.from(signature, "hex");
  return provided.length === expected.length && crypto.timingSafeEqual(expected, provided);
}

function statusFromProvider(status: z.infer<typeof payloadSchema>["status"]) {
  if (["failed", "error", "rejected"].includes(status)) return "FAILED" as const;
  if (["pending", "queued", "retrying"].includes(status)) return "RETRYING" as const;
  return "SENT" as const;
}

export async function POST(req: NextRequest, { params }: Params) {
  const provider = providerFromPath((await params).provider);
  if (!provider) return NextResponse.json({ error: "UNSUPPORTED_PROVIDER" }, { status: 400 });
  if (!providerSecret(provider)) {
    return NextResponse.json({ error: "WEBHOOK_NOT_CONFIGURED" }, { status: 503 });
  }

  try {
    const rawBody = await readBoundedBody(req);
    const timestamp = req.headers.get("x-webhook-timestamp");
    const signature = req.headers.get("x-webhook-signature") || req.headers.get("x-signature");
    if (!hasValidSignature(provider, rawBody, timestamp, signature)) {
      return NextResponse.json({ error: "INVALID_SIGNATURE" }, { status: 401 });
    }

    let decoded: unknown;
    try {
      decoded = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
    }
    const parsed = payloadSchema.safeParse(decoded);
    if (!parsed.success) return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });

    const payload = parsed.data;
    const tenantId = toObjectId(payload.tenantId);
    const messageId = payload.externalId || payload.providerMessageId!;
    const eventId = payload.eventId || payload.id!;
    const receivedAt = new Date(Number(timestamp) * 1000);
    await connectToDatabase();
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await WebhookReceipt.create([{ provider, eventId, tenantId, receivedAt }], { session });
        const result = await Notification.updateOne(
          { tenantId, channel: "SMS", $or: [{ idempotencyKey: messageId }, { externalId: messageId }] },
          {
            $set: {
              status: statusFromProvider(payload.status),
              ...(payload.providerMessageId ? { externalId: payload.providerMessageId } : {}),
              failureReason: payload.error || payload.reason || undefined,
              webhookReceivedAt: receivedAt
            }
          },
          { session }
        );
        if (result.matchedCount !== 1) throw new AppError("SMS_NOTIFICATION_NOT_FOUND", 404);
      });
    } finally {
      await session.endSession();
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json({ error: error.message }, { status: error.statusCode });
    }
    if (error instanceof z.ZodError || error instanceof TypeError) {
      return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
      return NextResponse.json({ error: "REPLAYED_EVENT" }, { status: 409 });
    }
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
