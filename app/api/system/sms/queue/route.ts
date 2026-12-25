import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { AppError } from "@/lib/errors";
import { withPermission } from "@/lib/api";
import { enqueueSms } from "@/lib/sms-queue";
import { smsQueueSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  return withPermission(req, "billing:manage", async (ctx) => {
    const tenantId = ctx.tenantId;
    if (!tenantId) {
      throw new AppError("TENANT_CONTEXT_MISSING", 400);
    }

    const body = await req.json();
    const parsed = smsQueueSchema.safeParse(body);
    if (!parsed.success) return Response.json({ error: "INVALID_PAYLOAD" }, { status: 400 });

    const idempotencyKey =
      parsed.data.idempotencyKey || `${tenantId}:${parsed.data.recipient}:${crypto.createHash("sha256").update(`${tenantId}:${parsed.data.recipient}:${parsed.data.message}`).digest("hex")}`;

    await enqueueSms({
      tenantId,
      recipient: parsed.data.recipient,
      message: parsed.data.message,
      metadata: parsed.data.metadata,
      idempotencyKey,
      provider: parsed.data.provider
    });

    return Response.json({ ok: true, idempotencyKey });
  });
}
