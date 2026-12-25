import { AppError } from "@/lib/errors";

function toMinutes(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function toSlotKey(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function appointmentSlotReservation(date: Date, startTime: string, endTime: string) {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || start >= end) {
    throw new AppError("INVALID_TIME_RANGE", 400);
  }

  const slotKeys: string[] = [];
  for (let minute = start; minute < end; minute += 1) {
    slotKeys.push(toSlotKey(minute));
  }

  return {
    slotDate: date.toISOString().slice(0, 10),
    slotKeys,
  };
}
