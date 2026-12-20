import { NextFunction, Request, Response } from "express";
import { Types } from "mongoose";
import { AdminAuditLogModel } from "./admin-audit.model";

export const auditAdminMutation = (
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
    next();
    return;
  }

  res.on("finish", () => {
    if (res.statusCode < 200 || res.statusCode >= 300 || !req.user?._id) return;
    void AdminAuditLogModel.create({
      actorId: new Types.ObjectId(req.user._id),
      actorEmail: req.user.email,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      ip: req.ip,
      userAgent: req.get("user-agent")?.slice(0, 512),
    }).catch((error: unknown) => {
      console.error("Could not write administrator audit log", error);
    });
  });

  next();
};
