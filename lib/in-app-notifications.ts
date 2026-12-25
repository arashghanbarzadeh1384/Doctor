import { toObjectId } from "@/lib/tenant-query";
import { Notification } from "@/models/Notification";

export async function createInAppNotification(input: {
  tenantId: string;
  userId: string;
  key: string;
  title: string;
  body: string;
  href: string;
}) {
  const tenantId = toObjectId(input.tenantId);
  const userId = toObjectId(input.userId);
  await Notification.updateOne(
    { tenantId, idempotencyKey: input.key },
    {
      $setOnInsert: {
        tenantId,
        userId,
        channel: "IN_APP",
        recipient: String(userId),
        template: "IN_APP_EVENT",
        payload: { title: input.title, body: input.body, href: input.href },
        status: "SENT",
        sentAt: new Date(),
        idempotencyKey: input.key
      }
    },
    { upsert: true }
  );
}
