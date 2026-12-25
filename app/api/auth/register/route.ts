import { NextRequest, NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";
import { PurchaseRequest } from "@/models/PurchaseRequest";
import { purchaseRequestSchema } from "@/lib/validation";
import { consumeRateLimit } from "@/lib/rate-limit";
import { resolveClientIp } from "@/lib/client-ip";

export async function POST(req: NextRequest) {
  const body = Object.fromEntries((await req.formData()).entries()) as Record<string, string>;
  const parsed = purchaseRequestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "INVALID_PAYLOAD" }, { status: 400 });

  const ipLimit = await consumeRateLimit(`purchase-request:${resolveClientIp(req.headers)}`, 3600, 5);
  if (!ipLimit.allowed) return NextResponse.json({ error: "RATE_LIMIT_EXCEEDED" }, { status: 429 });

  await connectToDatabase();
  const duplicate = await PurchaseRequest.exists({ email: parsed.data.email, status: "PENDING" });
  if (duplicate) return NextResponse.json({ error: "PURCHASE_REQUEST_EXISTS" }, { status: 409 });

  try {
    await PurchaseRequest.create(parsed.data);
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      return NextResponse.json({ error: "PURCHASE_REQUEST_EXISTS" }, { status: 409 });
    }
    throw error;
  }
  return NextResponse.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
