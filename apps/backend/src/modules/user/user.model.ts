import moongoose, { Schema } from "mongoose";
import { IUser } from "./user.interface";


const userSchema = new Schema<IUser>({
    name: { type: String },
    email: { type: String, required: true, unique: true },
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    status: { type: String, enum: ['ACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
    phone: { type: Number },
    activateUser: { type: Boolean, default: false },
}, {
    timestamps: true,   
});

export const UserModel = moongoose.model<IUser>('User', userSchema);