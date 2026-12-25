import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { connectToDatabase } from "@/lib/db";
import { enqueueSms } from "@/lib/sms-queue";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";
import { forgotPasswordSchema } from "@/lib/validation";
import { consumeRateLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  await connectToDatabase();
  const body = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  const tenantHint = body.tenantSlug || req.headers.get("x-tenant-id");
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });

  if (!tenantHint) {
    return NextResponse.json({ error: "TENANT_CONTEXT_MISSING" }, { status: 400 });
  }

  const tenant = await Tenant.findOne({
    $or: [{ _id: tenantHint }, { slug: tenantHint.toLowerCase() }]
  });
  if (!tenant) {
    return NextResponse.json({ error: "TENANT_NOT_FOUND" }, { status: 404 });
  }

  const rateLimit = await consumeRateLimit(
    `forgot:${tenant._id}:${parsed.data.identifier}`,
    300,
    6
  );
  if (!rateLimit.allowed) {
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  }

  const identifier = parsed.data.identifier;
  const normalizedIdentifier = identifier.includes("@") ? identifier.toLowerCase() : identifier;
  const user = await User.findOne({
    tenantId: tenant._id,
    $or: [{ email: normalizedIdentifier }, { phone: identifier }]
  });

  if (!user) {
    // Always return success to avoid user enumeration.
    return NextResponse.json({ ok: true });
  }

  const deliveryWindow = await consumeRateLimit(`forgot-delivery:${tenant._id}:${user._id}`, 60, 1);
  if (!deliveryWindow.allowed) return NextResponse.json({ ok: true });

  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const resetAttemptId = crypto.randomUUID();

  user.passwordResetToken = tokenHash;
  user.passwordResetExpires = new Date(Date.now() + 1000 * 15 * 60);
  await user.save();

  if (user.phone) {
    await enqueueSms({
      tenantId: String(user.tenantId),
      recipient: user.phone,
      message: `کد بازنشانی گذرواژه: ${rawToken}`,
      idempotencyKey: `forgot-password:${user._id}:${resetAttemptId}`
    });
  }

  return NextResponse.json({ ok: true });
}
