import { describe, expect, it } from "vitest";
import { appointmentCreateSchema, appointmentUpdateSchema } from "@/lib/validation";

describe("appointment physician assignment", () => {
  it("does not accept a client-selected physician for a new appointment", () => {
    const result = appointmentCreateSchema.safeParse({
      patientId: "patient-id",
      doctorId: "untrusted-doctor-id",
      date: "2026-10-01T00:00:00.000Z",
      startTime: "09:00",
      endTime: "09:30",
      type: "ویزیت"
    });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data).not.toHaveProperty("doctorId");
  });

  it("does not permit reassignment through appointment updates", () => {
    const result = appointmentUpdateSchema.safeParse({ doctorId: "untrusted-doctor-id" });

    expect(result.success).toBe(true);
    if (result.success) expect(result.data).not.toHaveProperty("doctorId");
  });
});
