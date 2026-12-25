import { Schema, model, models } from "mongoose";

const PatientSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    nationalId: { type: String, trim: true, required: true },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    phone: { type: String, required: true, trim: true },
    gender: {
      type: String,
      enum: ["MALE", "FEMALE", "OTHER"]
    },
    birthDate: { type: Date },
    medicalHistory: {
      allergies: [{ type: String }],
      chronicDiseases: [{ type: String }],
      surgeries: [{ type: String }],
      medications: [{ type: String }],
      familyHistory: [{ type: String }],
      notes: { type: String, trim: true, maxlength: 4000 }
    },
    emergencyContact: {
      name: String,
      phone: String,
      relationship: String
    }
  },
  { timestamps: true }
);

PatientSchema.index({ tenantId: 1, nationalId: 1 }, { unique: true });

export const Patient = models.Patient || model("Patient", PatientSchema);
