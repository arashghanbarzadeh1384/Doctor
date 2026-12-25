import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { User } from "@/models/User";
import { hashPassword } from "@/lib/auth";
import { resetPasswordSchema } from "@/lib/validation";
import { consumeRateLimit } from "@/lib/rate-limit";
import crypto from "node:crypto";

export async function POST(req: NextRequest) {
  await connectToDatabase();
  const body = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
  }

  const rawToken = parsed.data.token;
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const limit = await consumeRateLimit(`reset:${tokenHash}`, 300, 20);
  if (!limit.allowed) {
    return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });
  }
  const passwordHash = await hashPassword(parsed.data.password);
  const updated = await User.updateOne(
    { passwordResetToken: tokenHash, passwordResetExpires: { $gt: new Date() } },
    {
      $set: { passwordHash },
      $unset: { passwordResetToken: 1, passwordResetExpires: 1 },
      $inc: { sessionVersion: 1 }
    }
  );
  if (updated.matchedCount !== 1) {
    return NextResponse.json({ error: "INVALID_OR_EXPIRED_TOKEN" }, { status: 400 });
  }

  const response = Response.json({ ok: true });
  response.headers.set("Cache-Control", "no-store, max-age=0, must-revalidate");
  response.headers.set("Pragma", "no-cache");
  response.headers.set("Expires", "0");
  return response;
}
