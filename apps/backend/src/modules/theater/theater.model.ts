import mongoose from "mongoose";
import { IThreater } from "./theater.interface";


const theaterSchema = new mongoose.Schema<IThreater>({
    name: { type: String, required: true },
    location: { type: String, required: true },
    logo: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
}, { timestamps: true });

theaterSchema.index({ state: 1, city: 1 });

export const TheaterModel = mongoose.model<IThreater>("Theater", theaterSchema);