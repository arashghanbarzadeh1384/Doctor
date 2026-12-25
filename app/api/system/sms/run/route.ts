import { NextRequest } from "next/server";
import { withSuperAdmin } from "@/lib/api-admin";
import { runQueueBatch } from "@/lib/sms-queue";
import { smsRunSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  return withSuperAdmin(req, async () => {
    const body = await req.json().catch(() => ({}));
    const parsed = smsRunSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "INVALID_PAYLOAD" }, { status: 400 });
    }
    const processed = await runQueueBatch(parsed.data.limit);
    return Response.json({ ok: true, processed });
  });
}
