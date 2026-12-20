import mongoose, { Schema } from "mongoose";
import { IScreen } from "./screen.interface";

const screenRowSchema = new Schema(
  {
    row: { type: String, required: true, match: /^[A-Z]$/ },
    type: {
      type: String,
      enum: ["PREMIUM", "EXECUTIVE", "NORMAL"],
      required: true,
    },
    seats: { type: Number, required: true, min: 1, max: 30 },
  },
  { _id: false },
);

const screenSchema = new Schema<IScreen>(
  {
    theater: {
      type: Schema.Types.ObjectId,
      ref: "Theater",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    rows: { type: [screenRowSchema], required: true },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
    scheduleRevision: { type: Number, default: 0 },
  },
  { timestamps: true },
);

screenSchema.index({ theater: 1, name: 1 }, { unique: true });

export const ScreenModel = mongoose.model<IScreen>("Screen", screenSchema);
