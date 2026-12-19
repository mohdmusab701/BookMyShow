import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import createHttpError from "http-errors";
import { config } from "../config/config";

const csrfCookieOptions = {
  httpOnly: true,
  sameSite: config.cookieSameSite,
  secure: config.cookieSecure,
  path: "/",
  maxAge: 1000 * 60 * 60 * 24 * 7,
};

export const issueCsrfToken = (req: Request, res: Response): string => {
  const currentToken = req.cookies?.csrfToken;
  const token =
    typeof currentToken === "string" && /^[a-f\d]{64}$/i.test(currentToken)
      ? currentToken
      : crypto.randomBytes(32).toString("hex");

  res.cookie("csrfToken", token, csrfCookieOptions);
  return token;
};

export const clearCsrfToken = (res: Response) => {
  res.clearCookie("csrfToken", {
    httpOnly: true,
    sameSite: config.cookieSameSite,
    secure: config.cookieSecure,
    path: "/",
  });
};

export const csrfProtection = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const cookieToken = req.cookies?.csrfToken;
  const headerToken = req.get("x-csrf-token");

  if (
    typeof cookieToken !== "string" ||
    typeof headerToken !== "string" ||
    !/^[a-f\d]{64}$/i.test(cookieToken) ||
    !/^[a-f\d]{64}$/i.test(headerToken)
  ) {
    return next(createHttpError(403, "CSRF token is missing or invalid"));
  }

  const cookieBuffer = Buffer.from(cookieToken, "hex");
  const headerBuffer = Buffer.from(headerToken, "hex");
  if (
    cookieBuffer.length !== headerBuffer.length ||
    !crypto.timingSafeEqual(cookieBuffer, headerBuffer)
  ) {
    return next(createHttpError(403, "CSRF token is missing or invalid"));
  }

  next();
};
