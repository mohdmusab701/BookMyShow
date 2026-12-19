import crypto from "crypto";
import { config } from "../../config/config";
import nodemailer from "nodemailer";
import createHttpError from "http-errors";
import redis from "../../config/redis";

const OTP_RATE_LIMIT_SCRIPT = `
local email_count = redis.call("INCR", KEYS[1])
if email_count == 1 then redis.call("EXPIRE", KEYS[1], ARGV[1]) end
local ip_count = redis.call("INCR", KEYS[2])
if ip_count == 1 then redis.call("EXPIRE", KEYS[2], ARGV[1]) end
if email_count > tonumber(ARGV[2]) or ip_count > tonumber(ARGV[3]) then
  return 0
end
return 1
`;

export const enforceOtpRateLimit = async (
  action: "send" | "verify",
  email: string,
  ipAddress: string
) => {
  const emailHash = crypto.createHash("sha256").update(email.toLowerCase()).digest("hex");
  const ipHash = crypto.createHash("sha256").update(ipAddress).digest("hex");
  const emailLimit = action === "send" ? 3 : 10;
  const ipLimit = action === "send" ? 15 : 30;
  const allowed = await redis.eval(
    OTP_RATE_LIMIT_SCRIPT,
    2,
    `otp:${action}:email:${emailHash}`,
    `otp:${action}:ip:${ipHash}`,
    "600",
    String(emailLimit),
    String(ipLimit)
  );

  if (Number(allowed) !== 1) {
    throw createHttpError(429, "Too many verification attempts. Please try again later.");
  }
};

export const generateOTP = () => crypto.randomInt(1000, 10000);

export const hashOTP = (data: string) => {
  if (!config.hashingSecret) {
    throw new Error("Hashing secret is not defined");
  }
  return crypto
    .createHmac("sha256", config.hashingSecret)
    .update(data)
    .digest("hex");
};

export const verifyOTP = (hashedOTP: string, data: string) => {
  const newHashedOTP = hashOTP(data);
  const expected = Buffer.from(newHashedOTP, "hex");
  const received = Buffer.from(hashedOTP, "hex");
  return received.length === expected.length && crypto.timingSafeEqual(received, expected);
};

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: config.emailUsername,
    pass: config.emailPassword,
  },
});

export const sendOTPtoEmail = async (email: string, otp: number) => {
  const info = await transporter.sendMail({
    from: config.emailUsername,
    to: email,
    subject: "Your OTP for BookMyScreen",
    text: `Your BookMyScreen verification code is ${otp}. It expires in 2 minutes.`,
    html: `<p>Welcome to BookMyScreen.</p><p>Your verification code is <strong>${otp}</strong>.</p><p>It expires in 2 minutes. If you did not request this code, you can ignore this email.</p>`,
  });
  return info.messageId;
};
