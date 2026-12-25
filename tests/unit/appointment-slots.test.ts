import { describe, expect, it } from "vitest";
import { appointmentSlotReservation } from "@/lib/appointment-slots";

describe("appointment slot reservations", () => {
  it("creates deterministic minute-level keys for an appointment range", () => {
    const reservation = appointmentSlotReservation(
      new Date("2026-09-21T00:00:00.000Z"),
      "09:00",
      "09:03"
    );

    expect(reservation.slotDate).toBe("2026-09-21");
    expect(reservation.slotKeys).toEqual(["09:00", "09:01", "09:02"]);
  });
});
