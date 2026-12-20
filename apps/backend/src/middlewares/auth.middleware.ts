import { Request, Response, NextFunction } from "express";
import createHttpError from "http-errors";
import * as TokenService from "../modules/auth/token.service";
import * as UserService from "../modules/user/user.service";


// Extend express Request interface to include user property
declare global {
    namespace Express {
        interface Request{
            user? : any;
        }
    }
}

export const isVerifiedUser = async (req: Request, res: Response, next: NextFunction) => {
    const { accessToken } = req.cookies || {};
    if (!accessToken) {
        return next(createHttpError(401, "Access token is missing"));
    }

    let decodedToken: ReturnType<typeof TokenService.verifyAccessToken>;
    try {
        decodedToken = TokenService.verifyAccessToken(accessToken);
    } catch {
        return next(createHttpError(401, "Invalid or expired token"));
    }

    if (
        typeof decodedToken !== "object" ||
        decodedToken === null ||
        typeof decodedToken._id !== "string"
    ) {
        return next(createHttpError(401, "Invalid or expired token"));
    }

    try {
        const user = await UserService.getUserById(decodedToken._id);
        if (!user) {
            return next(createHttpError(401, "User not found"));
        }
        if (user.status === "SUSPENDED") {
            return next(createHttpError(403, "This account has been suspended"));
        }

        req.user = user;
        next();
    } catch (error) {
        next(error);
    }
}

export const isAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (req.user?.role !== "admin") {
        return next(createHttpError(403, "Administrator access is required"));
    }
    next();
};