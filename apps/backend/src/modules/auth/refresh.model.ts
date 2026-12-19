import mongoose, { Schema } from "mongoose";
import { IRefreshTokenPayload } from "./auth.interface";


const refreshTokenSchema = new mongoose.Schema<IRefreshTokenPayload>({
    token: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true }
}, { timestamps: true });

export const RefreshTokenModel = mongoose.model<IRefreshTokenPayload>('RefreshTokenModel', refreshTokenSchema);