import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { User } from "@/models/User";
import { Tenant } from "@/models/Tenant";
import { registerClinicAccount } from "@/lib/registration";
import { openTestDatabase, clearTestDatabase, closeTestDatabase } from "./database";

beforeAll(async () => openTestDatabase([Tenant, User]), 60_000);
beforeEach(clearTestDatabase);
afterAll(closeTestDatabase);

const input = {
  tenantName: "Clinic",
  tenantSlug: "clinic-registration",
  name: "Owner",
  email: "owner@example.test",
  phone: "09120000000",
  passwordHash: "test-hash"
};

describe("real MongoDB registration transactions", () => {
  it("commits the doctor account and owned workspace together", async () => {
    const { tenant, user } = await registerClinicAccount(input);
    expect(String(user.tenantId)).toBe(String(tenant._id));
    expect(user.role).toBe("DOCTOR");
    expect(await Tenant.countDocuments({ slug: input.tenantSlug })).toBe(1);
    expect(await User.countDocuments({ tenantId: tenant._id, role: "DOCTOR" })).toBe(1);
    const savedOwnerId = await Tenant.findById(tenant._id).select("ownerId").then((workspace) => workspace?.get("ownerId"));
    expect(String(savedOwnerId)).toBe(String(user._id));
  });

  it("rolls back the tenant if user creation fails", async () => {
    await expect(registerClinicAccount({ ...input, passwordHash: "" })).rejects.toThrow();
    expect(await Tenant.countDocuments({ slug: input.tenantSlug })).toBe(0);
    expect(await User.countDocuments({})).toBe(0);
  });

  it("rejects duplicate tenant slugs without creating another owner", async () => {
    await registerClinicAccount(input);
    await expect(registerClinicAccount({ ...input, email: "second@example.test", phone: "09120000001" })).rejects.toMatchObject({ code: 11000 });
    expect(await Tenant.countDocuments({ slug: input.tenantSlug })).toBe(1);
    expect(await User.countDocuments({ tenantId: { $exists: true } })).toBe(1);
  });
});
