import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { env } from "@/lib/env";

const doubles = vi.hoisted(() => ({
  connect: vi.fn(),
  receiptCreate: vi.fn(),
  notificationUpdate: vi.fn(),
  transaction: vi.fn(),
  endSession: vi.fn()
}));

vi.mock("@/lib/db", () => ({
  connectToDatabase: doubles.connect,
  mongoose: {
    startSession: vi.fn(async () => ({
      withTransaction: doubles.transaction,
      endSession: doubles.endSession
    }))
  }
}));
vi.mock("@/models/WebhookReceipt", () => ({ WebhookReceipt: { create: doubles.receiptCreate } }));
vi.mock("@/models/Notification", () => ({ Notification: { updateOne: doubles.notificationUpdate } }));

import { POST } from "@/app/api/webhooks/[provider]/route";

const originalKaveSecret = env.WEBHOOK_KAVE_SECRET;
const originalFarazSecret = env.WEBHOOK_FARAZ_SECRET;
const tenantId = "000000000000000000000002";

function requestFor(
  provider: string,
  rawBody: string,
  options: { secret?: string; timestamp?: string; signature?: string; includeSignature?: boolean } = {}
) {
  const timestamp = options.timestamp ?? String(Math.floor(Date.now() / 1000));
  const signature = options.signature ?? crypto.createHmac("sha256", options.secret ?? "kave-secret")
    .update(`${timestamp}.${rawBody}`).digest("hex");
  const headers = new Headers({ "x-webhook-timestamp": timestamp });
  if (options.includeSignature !== false) headers.set("x-webhook-signature", signature);
  return new NextRequest(`http://localhost/api/webhooks/${provider}`, {
    method: "POST",
    headers,
    body: rawBody
  });
}

const routeContext = (provider: string) => ({ params: Promise.resolve({ provider }) });

describe("SMS webhook authentication and replay control", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.WEBHOOK_KAVE_SECRET = "kave-secret";
    env.WEBHOOK_FARAZ_SECRET = "faraz-secret";
    doubles.transaction.mockImplementation(async (callback: () => Promise<void>) => callback());
    doubles.receiptCreate.mockResolvedValue([]);
    doubles.notificationUpdate.mockResolvedValue({ matchedCount: 1 });
  });

  afterEach(() => {
    env.WEBHOOK_KAVE_SECRET = originalKaveSecret;
    env.WEBHOOK_FARAZ_SECRET = originalFarazSecret;
  });

  it("accepts a valid signed provider event and updates an existing SMS record", async () => {
    const body = JSON.stringify({
      tenantId,
      eventId: "evt-001",
      status: "delivered",
      providerMessageId: "sms-001"
    });
    const response = await POST(requestFor("kavenegar", body), routeContext("kavenegar"));

    expect(response.status).toBe(200);
    expect(doubles.receiptCreate).toHaveBeenCalledOnce();
    expect(doubles.notificationUpdate).toHaveBeenCalledOnce();
    expect(String(doubles.notificationUpdate.mock.calls[0][0].tenantId)).toBe(tenantId);
    expect(doubles.notificationUpdate.mock.calls[0][0].channel).toBe("SMS");
  });

  it("rejects an invalid signature", async () => {
    const body = JSON.stringify({ tenantId, eventId: "evt-002", status: "delivered", externalId: "sms-002" });
    const response = await POST(requestFor("kavenegar", body, { signature: "0".repeat(64) }), routeContext("kavenegar"));
    expect(response.status).toBe(401);
    expect(doubles.receiptCreate).not.toHaveBeenCalled();
  });

  it("rejects a missing signature", async () => {
    const body = JSON.stringify({ tenantId, eventId: "evt-003", status: "delivered", externalId: "sms-003" });
    const response = await POST(requestFor("kavenegar", body, { includeSignature: false }), routeContext("kavenegar"));
    expect(response.status).toBe(401);
  });

  it("rejects an expired timestamp", async () => {
    const body = JSON.stringify({ tenantId, eventId: "evt-004", status: "delivered", externalId: "sms-004" });
    const oldTimestamp = String(Math.floor(Date.now() / 1000) - 301);
    const response = await POST(requestFor("kavenegar", body, { timestamp: oldTimestamp }), routeContext("kavenegar"));
    expect(response.status).toBe(401);
  });

  it("rejects a signature made with another provider's secret", async () => {
    const body = JSON.stringify({ tenantId, eventId: "evt-005", status: "delivered", externalId: "sms-005" });
    const response = await POST(requestFor("kavenegar", body, { secret: "faraz-secret" }), routeContext("kavenegar"));
    expect(response.status).toBe(401);
  });

  it("rejects replayed event identifiers", async () => {
    doubles.receiptCreate.mockRejectedValueOnce(Object.assign(new Error("duplicate"), { code: 11000 }));
    const body = JSON.stringify({ tenantId, eventId: "evt-replay", status: "delivered", externalId: "sms-006" });
    const response = await POST(requestFor("kavenegar", body), routeContext("kavenegar"));
    expect(response.status).toBe(409);
    expect((await response.json()).error).toBe("REPLAYED_EVENT");
    expect(doubles.notificationUpdate).not.toHaveBeenCalled();
  });

  it("rejects unknown providers and malformed payloads", async () => {
    const unknown = await POST(requestFor("unknown", "{}"), routeContext("unknown"));
    expect(unknown.status).toBe(400);

    const malformed = await POST(requestFor("kavenegar", "{"), routeContext("kavenegar"));
    expect(malformed.status).toBe(400);
  });
});
