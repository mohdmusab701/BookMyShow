import { z } from "zod";

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());

export const SendOtpSchema = z.object({
  email,
});

export const VerifyOtpSchema = z.object({
  email,
  otp: z.union([
    z.string().regex(/^\d{4}$/, "OTP must contain four digits"),
    z.number().int().min(1000).max(9999),
  ]).transform(String),
  hash: z.string().regex(/^[a-f\d]{64}\.\d+$/i, "Invalid OTP verification token"),
});
