import crypto from "crypto";
import { config } from "../../config/config";
import nodemailer from "nodemailer";

export const generateOTP = () => crypto.randomInt(1000, 9999);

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
  return newHashedOTP === hashedOTP;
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
