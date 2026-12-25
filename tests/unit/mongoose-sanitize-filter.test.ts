import mongoose, { Schema, trusted } from "mongoose";
import { afterAll, describe, expect, it } from "vitest";

describe("trusted server-side Mongoose filters", () => {
  const modelName = "SanitizeFilterRegression";
  const Model = mongoose.models[modelName] || mongoose.model(modelName, new Schema({ createdAt: Date, readAt: Date, firstName: String, lastName: String }));
  const previousSetting = mongoose.get("sanitizeFilter");

  afterAll(() => {
    mongoose.set("sanitizeFilter", previousSetting);
  });

  it("casts trusted date ranges and existence filters with sanitizeFilter enabled", () => {
    mongoose.set("sanitizeFilter", true);
    const start = new Date("2026-09-29T00:00:00.000Z");
    const end = new Date("2026-09-30T00:00:00.000Z");
    const rangeQuery = Model.countDocuments({ createdAt: trusted({ $gte: start, $lt: end }) });
    const existsQuery = Model.countDocuments({ readAt: trusted({ $exists: false }) });

    expect(() => rangeQuery.cast()).not.toThrow();
    expect(() => existsQuery.cast()).not.toThrow();
    expect(rangeQuery.getFilter().createdAt).toMatchObject({ $gte: start, $lt: end });
    expect(existsQuery.getFilter().readAt).toMatchObject({ $exists: false });
  });

  it("casts escaped patient-search regex filters with sanitizeFilter enabled", () => {
    mongoose.set("sanitizeFilter", true);
    const query = Model.find({
      $or: [
        { firstName: trusted({ $regex: "^مح", $options: "i" }) },
        { lastName: trusted({ $regex: "^مح", $options: "i" }) }
      ]
    });

    expect(() => query.cast()).not.toThrow();
    expect(query.getFilter().$or).toMatchObject([
      { firstName: { $regex: "^مح", $options: "i" } },
      { lastName: { $regex: "^مح", $options: "i" } }
    ]);
  });
});
