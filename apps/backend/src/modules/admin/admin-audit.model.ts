import mongoose, { Schema, Types } from "mongoose";

export interface IAdminAuditLog {
  actorId: Types.ObjectId;
  actorEmail: string;
  method: string;
  path: string;
  statusCode: number;
  ip?: string;
  userAgent?: string;
  createdAt?: Date;
}

const adminAuditLogSchema = new Schema<IAdminAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorEmail: { type: String, required: true },
    method: { type: String, required: true },
    path: { type: String, required: true },
    statusCode: { type: Number, required: true },
    ip: { type: String },
    userAgent: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

adminAuditLogSchema.index({ createdAt: -1 });
export const AdminAuditLogModel = mongoose.model<IAdminAuditLog>(
  "AdminAuditLog",
  adminAuditLogSchema,
);
