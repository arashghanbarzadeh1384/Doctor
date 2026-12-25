import { Schema, model, models } from "mongoose";

const MedicalFileSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    patientId: { type: Schema.Types.ObjectId, ref: "Patient", required: true, index: true },
    emrId: { type: Schema.Types.ObjectId, ref: "EMR" },
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    originalName: { type: String, required: true },
    storageKey: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ["ACTIVE", "DELETED"], default: "ACTIVE" }
  },
  { timestamps: true }
);

MedicalFileSchema.index({ tenantId: 1, patientId: 1, createdAt: -1 });

export const MedicalFile = models.MedicalFile || model("MedicalFile", MedicalFileSchema);
