import { Schema, model, models } from "mongoose";

const AppointmentSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    date: { type: Date, required: true },
    slotDate: { type: String, required: true },
    slotKeys: [{ type: String, required: true }],
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    status: {
      type: String,
      enum: ["SCHEDULED", "COMPLETED", "CANCELLED", "NO_SHOW"],
      default: "SCHEDULED"
    },
    type: { type: String, required: true },
    notes: String,
    paymentStatus: {
      type: String,
      enum: ["UNPAID", "PAID", "PARTIAL"],
      default: "UNPAID"
    }
  },
  { timestamps: true }
);

AppointmentSchema.index({ tenantId: 1, doctorId: 1, date: 1, startTime: 1, endTime: 1 });
AppointmentSchema.index({ tenantId: 1, doctorId: 1, slotDate: 1, slotKeys: 1 }, { unique: true });
AppointmentSchema.index({ tenantId: 1, date: 1, status: 1 });

export const Appointment = models.Appointment || model("Appointment", AppointmentSchema);
