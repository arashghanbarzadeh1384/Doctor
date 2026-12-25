import mongoose from "mongoose";
import { Tenant } from "@/models/Tenant";
import { User } from "@/models/User";

type RegisterClinicInput = {
  tenantName: string;
  tenantSlug: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
};

export async function registerClinicAccount(input: RegisterClinicInput) {
  const session = await mongoose.startSession();
  let result: { tenant: InstanceType<typeof Tenant>; user: InstanceType<typeof User> } | undefined;
  try {
    await session.withTransaction(async () => {
      const [tenant] = await Tenant.create([{ name: input.tenantName, slug: input.tenantSlug }], { session });
      const [user] = await User.create([{
        tenantId: tenant._id,
        name: input.name,
        email: input.email,
        phone: input.phone,
        passwordHash: input.passwordHash,
        role: "DOCTOR",
        workspaceOwner: true,
        permissions: []
      }], { session });
      await Tenant.updateOne({ _id: tenant._id }, { $set: { ownerId: user._id } }, { session });
      result = { tenant, user };
    });
    if (!result) throw new Error("REGISTRATION_TRANSACTION_FAILED");
    return result;
  } finally {
    await session.endSession();
  }
}
