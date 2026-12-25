import crypto from "node:crypto";
import mongoose, { type Model } from "mongoose";

let isolatedDatabase: string | undefined;

export async function openTestDatabase(models: Model<unknown>[]) {
  const configuredUri = process.env.TEST_MONGODB_URI;
  if (!configuredUri) {
    throw new Error("TEST_MONGODB_URI is required. Start docker-compose.test.yml and use its replica-set URI.");
  }
  if (configuredUri && process.env.MONGODB_URI && configuredUri === process.env.MONGODB_URI) {
    throw new Error("TEST_MONGODB_URI must not equal MONGODB_URI.");
  }

  isolatedDatabase = `clinic_test_${crypto.randomUUID().replaceAll("-", "")}`;
  try {
    await mongoose.connect(configuredUri, { dbName: isolatedDatabase, serverSelectionTimeoutMS: 30_000 });
    const hello = await mongoose.connection.db!.admin().command({ hello: 1 });
    if (!hello.setName || !hello.isWritablePrimary) {
      throw new Error("Integration tests require a writable MongoDB replica set primary.");
    }
    await Promise.all(models.map((model) => model.createIndexes()));
  } catch (error) {
    await mongoose.disconnect();
    isolatedDatabase = undefined;
    throw error;
  }
}

export async function clearTestDatabase() {
  if (mongoose.connection.readyState !== 1 || mongoose.connection.name !== isolatedDatabase) return;
  await Promise.all(Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({})));
}

export async function closeTestDatabase() {
  if (mongoose.connection.readyState === 1 && mongoose.connection.name === isolatedDatabase && isolatedDatabase?.startsWith("clinic_test_")) {
    await mongoose.connection.dropDatabase();
  }
  await mongoose.disconnect();
  isolatedDatabase = undefined;
}
