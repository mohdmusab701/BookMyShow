import mongoose, { Schema } from "mongoose";
import { IShow } from "./show.interface";

const seatSchema = new Schema(
    {
        number: { type: Number, required: true, min: 1 },
        status: {
            type: String,
            enum: ["AVAILABLE", "BOOKED", "BLOCKED"],
            required: true,
            default: "AVAILABLE",
        },
    },
    { _id: false }
);

const seatRowSchema = new Schema(
    {
        row: { type: String, required: true, match: /^[A-Z]$/ },
        type: {
            type: String,
            enum: ["PREMIUM", "EXECUTIVE", "NORMAL"],
            required: true,
        },
        price: { type: Number, required: true, min: 0 },
        seats: { type: [seatSchema], required: true },
    },
    { _id: false }
);

const showSchema = new Schema<IShow>({
    movie: { type: Schema.Types.ObjectId, ref: "Movie", required: true },
    theater: { type: Schema.Types.ObjectId, ref: "Theater", required: true },
    screen: { type: Schema.Types.ObjectId, ref: "Screen" },
    status: {
        type: String,
        enum: ["SCHEDULED", "CANCELLED"],
        default: "SCHEDULED",
    },
    location: { type: String, required: true },
    format : {
        type: String,
        enum: ["2D", "3D", "IMAX", "PVR PXL"],
        required: true
    },
    audioType: { type: String, default: "Dolby Atmos" },
    startTime: { type: String, required: true },
    date: { type: String, required: true },
    priceMap: { type: Map, of: { type: Number, min: 0 }, required: true, default: {} },
    seatLayout: { type: [seatRowSchema], required: true, default: [] }
}, { timestamps: true });

showSchema.index({ movie: 1, location: 1, date: 1, startTime: 1 });
showSchema.index({ theater: 1, date: 1 });
showSchema.index(
    { theater: 1, screen: 1, date: 1, startTime: 1 },
    {
        unique: true,
        partialFilterExpression: { screen: { $exists: true }, status: "SCHEDULED" },
    },
);

export const ShowModel = mongoose.model<IShow>("Show", showSchema);