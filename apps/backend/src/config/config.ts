import { config as conf } from 'dotenv';
conf();

const requiredEnvironmentVariables = [
    "MONGO_REPLICA_STRING",
    "ACCESS_TOKEN_SECRET",
    "REFRESH_TOKEN_SECRET",
    "HASH_SECRET",
    "RESEND_API_KEY",
    "EMAIL_FROM",
    "RAZORPAY_API_KEY",
    "RAZORPAY_SECRET_KEY",
];

const normalizeRedisUrl = (value?: string) => {
    let url = value?.trim();
    if (!url) {
        return undefined;
    }

    url = url.replace(/^REDIS_URL\s*=/i, "").trim();

    if (url.startsWith("%22") && url.endsWith("%22")) {
        url = url.slice(3, -3).trim();
    } else if (
        (url.startsWith('"') && url.endsWith('"')) ||
        (url.startsWith("'") && url.endsWith("'"))
    ) {
        url = url.slice(1, -1).trim();
    } else if (
        (url.startsWith('\\"') && url.endsWith('\\"')) ||
        (url.startsWith("\\'") && url.endsWith("\\'"))
    ) {
        url = url.slice(2, -2).trim();
    }

    return url;
};

const redisUrl = normalizeRedisUrl(process.env.REDIS_URL);
if (redisUrl) {
    let parsedRedisUrl: URL;
    try {
        parsedRedisUrl = new URL(redisUrl);
    } catch {
        throw new Error("REDIS_URL must be a valid redis:// or rediss:// URL");
    }

    if (
        (parsedRedisUrl.protocol !== "redis:" && parsedRedisUrl.protocol !== "rediss:") ||
        !parsedRedisUrl.hostname
    ) {
        throw new Error("REDIS_URL must be a valid redis:// or rediss:// URL");
    }
}

const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
    (name) => !process.env[name]?.trim()
);

if (missingEnvironmentVariables.length > 0) {
    throw new Error(
        `Missing required environment variables: ${missingEnvironmentVariables.join(", ")}`
    );
}

const emailFrom = process.env.EMAIL_FROM!.trim();
const senderAddress = emailFrom.match(/<([^<>]+)>$/)?.[1] || emailFrom;
if (
    /[\r\n]/.test(emailFrom) ||
    !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(senderAddress)
) {
    throw new Error("EMAIL_FROM must be a valid email address, optionally with a display name");
}

const port = Number(process.env.PORT || 9000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
}

const frontendOrigins = (process.env.FRONTEND_URL ||
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173"))
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

if (frontendOrigins.length === 0) {
    throw new Error("FRONTEND_URL must contain at least one allowed frontend origin");
}

if (!redisUrl && !process.env.REDIS_HOST) {
    throw new Error("Set REDIS_URL or REDIS_HOST");
}

const cookieSecure = process.env.COOKIE_SECURE
    ? process.env.COOKIE_SECURE.toLowerCase() === "true"
    : process.env.NODE_ENV === "production";
const cookieSameSite = process.env.COOKIE_SAME_SITE ||
    (cookieSecure ? "none" : "lax");
if (cookieSameSite !== "none" && cookieSameSite !== "lax" && cookieSameSite !== "strict") {
    throw new Error("COOKIE_SAME_SITE must be none, lax, or strict");
}
if (cookieSameSite === "none" && !cookieSecure) {
    throw new Error("COOKIE_SECURE must be true when COOKIE_SAME_SITE is none");
}

const _config = {
    port,
    nodeEnv: process.env.NODE_ENV || "development",
    databaseReplicaSet: process.env.MONGO_REPLICA_STRING!,
    accessTokenSecret: process.env.ACCESS_TOKEN_SECRET!,
    refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET!,
    hashingSecret: process.env.HASH_SECRET!,
    resendApiKey: process.env.RESEND_API_KEY!.trim(),
    emailFrom,
    redisUrl,
    redisHost: process.env.REDIS_HOST || "127.0.0.1",
    redisPort: Number(process.env.REDIS_PORT || 6379),
    razorpayKey: process.env.RAZORPAY_API_KEY!,
    razorpaySecret: process.env.RAZORPAY_SECRET_KEY!,
    frontendOrigins,
    cookieSecure,
    cookieSameSite: cookieSameSite as "none" | "lax" | "strict",
}

export const config = Object.freeze(_config);