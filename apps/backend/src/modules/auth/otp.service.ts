import crypto from "crypto";
import { config } from "../../config/config";
import { Resend } from "resend";
import createHttpError from "http-errors";
import redis from "../../config/redis";

export type OtpEmailFailureReason =
  | "invalid_api_key"
  | "sender_not_verified"
  | "rate_limited"
  | "network_error"
  | "provider_error";

export class OtpEmailDeliveryError extends Error {
  constructor(
    readonly reason: OtpEmailFailureReason,
    readonly providerCode?: string,
    readonly statusCode?: number
  ) {
    super("OTP email delivery failed");
    this.name = "OtpEmailDeliveryError";
  }
}

const resend = new Resend(config.resendApiKey);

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
    console.warn("[OTP] Rate limit exceeded", { action });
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

const mapResendFailure = (
  providerCode: string | undefined,
  message: string | undefined,
  statusCode: number | undefined
) => {
  const normalizedMessage = message?.toLowerCase() || "";

  if (
    providerCode === "invalid_api_key" ||
    providerCode === "missing_api_key" ||
    providerCode === "restricted_api_key" ||
    statusCode === 401
  ) {
    return new OtpEmailDeliveryError("invalid_api_key", providerCode, statusCode);
  }

  if (
    providerCode === "invalid_from_address" ||
    ((normalizedMessage.includes("domain") || normalizedMessage.includes("sender")) &&
      normalizedMessage.includes("verif")) ||
    normalizedMessage.includes("only send testing emails")
  ) {
    return new OtpEmailDeliveryError("sender_not_verified", providerCode, statusCode);
  }

  if (
    providerCode === "application_error" &&
    (statusCode === undefined ||
      normalizedMessage.includes("unable to fetch data") ||
      normalizedMessage.includes("network"))
  ) {
    return new OtpEmailDeliveryError("network_error", providerCode, statusCode);
  }

  if (
    providerCode?.includes("rate_limit") ||
    providerCode?.includes("quota") ||
    statusCode === 429
  ) {
    return new OtpEmailDeliveryError("rate_limited", providerCode, statusCode);
  }

  return new OtpEmailDeliveryError("provider_error", providerCode, statusCode);
};

export const sendOTPtoEmail = async (email: string, otp: number) => {
  let result;
  try {
    result = await resend.emails.send({
      from: config.emailFrom,
      to: email,
      subject: "Your OTP for BookMyScreen",
      text: `Your BookMyScreen verification code is ${otp}. It expires in 2 minutes. If you did not request this code, you can ignore this email.`,
      html: `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#f4f4f5;font-family:Arial,sans-serif;color:#18181b">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 12px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:12px;padding:32px">
          <tr><td>
            <p style="margin:0 0 8px;color:#f84464;font-size:14px;font-weight:bold">BookMyScreen</p>
            <h1 style="margin:0 0 16px;font-size:24px">Your verification code</h1>
            <p style="margin:0 0 20px;color:#52525b">Enter this code to continue signing in:</p>
            <p style="margin:0 0 20px;padding:16px;background:#f4f4f5;border-radius:8px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px">${otp}</p>
            <p style="margin:0 0 12px;color:#52525b">This code expires in 2 minutes.</p>
            <p style="margin:0;color:#71717a;font-size:13px">If you did not request this code, you can safely ignore this email.</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`,
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new OtpEmailDeliveryError("network_error");
    }

    throw new OtpEmailDeliveryError("provider_error");
  }

  if (result.error) {
    const providerError = result.error;
    throw mapResendFailure(
      providerError.name,
      providerError.message,
      providerError.statusCode ?? undefined
    );
  }

  if (!result.data?.id) {
    throw new OtpEmailDeliveryError("provider_error");
  }

  return result.data.id;
};
