import { Schema, model, models } from "mongoose";

const EMRSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true },
    doctorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    appointmentId: { type: Schema.Types.ObjectId, ref: "Appointment", required: true },
    chiefComplaint: { type: String, required: true },
    diagnosis: {
      icd10: String,
      description: String
    },
    vitals: {
      bp: String,
      hr: Number,
      temp: Number,
      weight: Number
    },
    prescriptions: [
      {
        medication: String,
        dosage: String,
        frequency: String
      }
    ],
    attachments: [{ type: String }],
    createdAt: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

EMRSchema.index({ tenantId: 1, patientId: 1, createdAt: -1 });

export const EMR = models.EMR || model("EMR", EMRSchema);
