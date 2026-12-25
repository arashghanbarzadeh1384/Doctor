import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Types } from "mongoose";
import { createInvoiceTransaction } from "@/lib/invoices";
import { AuditLog } from "@/models/AuditLog";
import { Invoice } from "@/models/Invoice";
import { Subscription } from "@/models/Subscription";
import { openTestDatabase, clearTestDatabase, closeTestDatabase } from "./database";

beforeAll(async () => openTestDatabase([AuditLog, Invoice, Subscription]), 60_000);
beforeEach(clearTestDatabase);
afterAll(closeTestDatabase);

async function createSubscription(tenantId: Types.ObjectId) {
  return Subscription.create({
    tenantId,
    planId: "BASIC",
    amount: 100,
    billingCycle: "MONTHLY",
    currentPeriodStart: new Date("2026-09-01T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-10-01T00:00:00.000Z")
  });
}

describe("real MongoDB invoice association transactions", () => {
  it("commits invoice, subscription association, and audit event together", async () => {
    const tenantId = new Types.ObjectId();
    const actorUserId = new Types.ObjectId();
    const subscription = await createSubscription(tenantId);

    const invoice = await createInvoiceTransaction(String(tenantId), String(actorUserId), {
      amount: 100,
      currency: "IRR",
      status: "UNPAID",
      items: [{ name: "Clinic subscription", price: 100 }],
      subscriptionId: String(subscription._id)
    });

    const updatedSubscription = await Subscription.findById(subscription._id).lean<{ invoices: Types.ObjectId[] } | null>();
    expect(updatedSubscription?.invoices.map(String)).toContain(String(invoice._id));
    expect(await AuditLog.exists({ targetId: String(invoice._id), action: "INVOICE_CREATED", actorUserId })).toBeTruthy();
  });

  it("rolls back the invoice if its subscription does not belong to the tenant", async () => {
    const tenantId = new Types.ObjectId();
    const otherTenantId = new Types.ObjectId();
    const subscription = await createSubscription(otherTenantId);

    await expect(createInvoiceTransaction(String(tenantId), String(new Types.ObjectId()), {
      amount: 100,
      currency: "IRR",
      status: "UNPAID",
      items: [],
      subscriptionId: String(subscription._id)
    })).rejects.toMatchObject({ statusCode: 404, message: "SUBSCRIPTION_NOT_FOUND" });

    expect(await Invoice.countDocuments({ tenantId })).toBe(0);
    const unchangedSubscription = await Subscription.findById(subscription._id).lean<{ invoices: Types.ObjectId[] } | null>();
    expect(unchangedSubscription?.invoices).toHaveLength(0);
    expect(await AuditLog.countDocuments({ action: "INVOICE_CREATED" })).toBe(0);
  });
});
