import { changeOwnPasswordSchema, purchaseProvisionSchema, purchaseRequestSchema } from "@/lib/validation";

describe("purchase request and account provisioning validation", () => {
  const validRequest = {
    clinicName: "مطب نمونه",
    applicantName: "پزشک نمونه",
    email: "doctor@example.com",
    phone: "09120000000",
    city: "تهران",
    address: "خیابان نمونه، پلاک ۱",
    specialty: "داخلی",
    notes: "",
    planId: "PRO",
    billingCycle: "YEARLY"
  };

  it("accepts purchase details without any client-selected credentials", () => {
    expect(purchaseRequestSchema.safeParse(validRequest).success).toBe(true);
    expect(purchaseRequestSchema.safeParse({ ...validRequest, password: "not-allowed-password" }).success).toBe(false);
  });

  it("requires a restricted panel identifier and a strong initial password", () => {
    const valid = { action: "provision", requestId: "507f1f77bcf86cd799439011", panelId: "clinic-7", initialPassword: "a-strong-initial-password", amount: 1500000 };
    expect(purchaseProvisionSchema.safeParse(valid).success).toBe(true);
    expect(purchaseProvisionSchema.safeParse({ ...valid, panelId: "../another-tenant" }).success).toBe(false);
    expect(purchaseProvisionSchema.safeParse({ ...valid, initialPassword: "short" }).success).toBe(false);
  });

  it("only accepts a self-service password change with a different strong password", () => {
    expect(changeOwnPasswordSchema.safeParse({ currentPassword: "old-password", newPassword: "a-new-strong-password" }).success).toBe(true);
    expect(changeOwnPasswordSchema.safeParse({ currentPassword: "same-password", newPassword: "same-password" }).success).toBe(false);
    expect(changeOwnPasswordSchema.safeParse({ currentPassword: "old-password", newPassword: "a-new-strong-password", userId: "other-user" }).success).toBe(false);
  });
});
