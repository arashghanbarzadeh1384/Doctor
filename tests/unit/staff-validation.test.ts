import { describe, expect, it } from "vitest";
import { staffCreateSchema, staffUpdateSchema, superAdminBootstrapSchema } from "@/lib/validation";

const baseStaff = {
  name: "پزشک نمونه",
  email: "DOCTOR@EXAMPLE.TEST",
  phone: "09120000000",
  password: "a-secure-password",
  role: "RECEPTIONIST",
  workingHours: [{ day: 1, startTime: "09:00", endTime: "17:00", enabled: true }]
};

describe("staff validation", () => {
  it("normalizes email and accepts a valid canonical staff role", () => {
    const result = staffCreateSchema.safeParse(baseStaff);
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.email).toBe("doctor@example.test");
  });

  it.each([
    [{ ...baseStaff, workingHours: [{ day: 1, startTime: "17:00", endTime: "09:00", enabled: true }] }],
    [{ ...baseStaff, workingHours: [{ day: 1, startTime: "09:00", endTime: "17:00", enabled: true }, { day: 1, startTime: "18:00", endTime: "19:00", enabled: true }] }],
    [{ ...baseStaff, role: "CLINIC_OWNER" }],
    [{ ...baseStaff, role: "DOCTOR" }],
    [{ ...baseStaff, role: "ACCOUNTANT" }],
    [{ ...baseStaff, unexpected: true }],
    [{ ...baseStaff, password: "x".repeat(73) }]
  ])("rejects an unsafe or invalid staff payload", (payload) => {
    expect(staffCreateSchema.safeParse(payload).success).toBe(false);
  });

  it("does not accept an empty update or unknown permission field", () => {
    expect(staffUpdateSchema.safeParse({}).success).toBe(false);
    expect(staffUpdateSchema.safeParse({ permissions: ["finance:write"] }).success).toBe(false);
  });

  it("requires a valid identity and strong password for first super-admin bootstrap", () => {
    const valid = superAdminBootstrapSchema.safeParse({ name: "مدیر سامانه", email: "ADMIN@example.test", phone: "09120000000", password: "secure-platform-password" });
    expect(valid.success).toBe(true);
    if (valid.success) expect(valid.data.email).toBe("admin@example.test");
    expect(superAdminBootstrapSchema.safeParse({ name: "Admin", email: "admin@example.test", phone: "09120000000", password: "short" }).success).toBe(false);
    expect(superAdminBootstrapSchema.safeParse({ name: "Admin", email: "admin@example.test", phone: "09120000000", password: "x".repeat(73) }).success).toBe(false);
  });
});
