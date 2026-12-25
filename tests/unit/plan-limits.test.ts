import { describe, expect, it } from "vitest";
import { assertQuota, limitFor, PLAN_LIMITS } from "@/lib/plan-limits";

describe("plan limits", () => {
  it("defines finite limits for every marketed plan", () => {
    for (const plan of Object.keys(PLAN_LIMITS) as Array<keyof typeof PLAN_LIMITS>) {
      expect(limitFor(plan, "patients")).toBeGreaterThan(0);
      expect(limitFor(plan, "users")).toBeGreaterThan(0);
      expect(limitFor(plan, "storageBytes")).toBeGreaterThan(0);
      expect(limitFor(plan, "smsMonthly")).toBeGreaterThan(0);
    }
  });

  it("rejects the next write at the inclusive patient and storage limit", () => {
    expect(() => assertQuota("BASIC", "patients", limitFor("BASIC", "patients"))).toThrow("PLAN_PATIENTS_LIMIT_REACHED");
    expect(() => assertQuota("BASIC", "storageBytes", limitFor("BASIC", "storageBytes") - 10, 11)).toThrow("PLAN_STORAGE_LIMIT_REACHED");
  });

  it("allows a write while capacity remains", () => {
    expect(assertQuota("PRO", "users", 5)).toMatchObject({ plan: "PRO", quota: "users", remaining: 5 });
  });
});
