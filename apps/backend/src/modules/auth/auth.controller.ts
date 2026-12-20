import { Request, Response, NextFunction } from "express";
import * as OtpService from "./otp.service";
import * as UserService from "../user/user.service";
import * as TokenService from "./token.service";
import createHttpError from "http-errors";
import { isValidEmail } from "../../utils";
import { ITokenPayload } from "./auth.interface";
import { JwtPayload } from "jsonwebtoken";
import { config } from "../../config/config";
import { clearCsrfToken, issueCsrfToken } from "../../middlewares/csrf.middleware";
import { OtpEmailDeliveryError } from "./otp.service";

export const getCsrfToken = (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.status(200).json({ csrfToken: issueCsrfToken(req, res) });
};

export const sendOtp = async (req: Request, res: Response, next: NextFunction) => {
    try {
        
        const { email } = req.body;

        if(!email){
            const err = new createHttpError.BadRequest("Email is required");
            return next(err);
        }

        if(!isValidEmail(email)){
            const err = new createHttpError.BadRequest("Invalid email format");
            return next(err);
        }

        await OtpService.enforceOtpRateLimit("send", email, req.ip || "unknown");

        // 1. Create OTP;
        const otp = OtpService.generateOTP();

        // 2. Hash OTP with email;
        const ttl = 1000 * 60 * 2; // 2 mins;
        const expires = Date.now() + ttl;
        const data = `${email}.${otp}.${expires}`;
        const hashedOTP = OtpService.hashOTP(data);

        // 3. Send OTP to user's email;
        try {
            await OtpService.sendOTPtoEmail(email, otp);
        } catch (error) {
            const deliveryError = error instanceof OtpEmailDeliveryError ? error : undefined;
            console.error("[OTP] Resend delivery failed", {
                reason: deliveryError?.reason || "unknown",
                providerCode: deliveryError?.providerCode,
                statusCode: deliveryError?.statusCode,
            });
            const deliveryUnavailable = createHttpError.ServiceUnavailable(
                "Email delivery is temporarily unavailable. Please try again later."
            );
            deliveryUnavailable.expose = true;
            return next(deliveryUnavailable);
        }

        // 4. Respond to the client;
        res.json({
            hash: `${hashedOTP}.${expires}`,
            email, msg: "OTP sent to email successfully ✅"
        })

    } catch (error) {
        next(error);
    }
}

export const verifyOTP = async (req: Request, res: Response, next: NextFunction) => {
    const { email, otp, hash } = req.body;

    if(!email || !otp || !hash){
        const err = new createHttpError.BadRequest("All fields are required");
        return next(err);
    }

    await OtpService.enforceOtpRateLimit("verify", email, req.ip || "unknown");

    // 1. OTP Verification;
    const [hashedOTP, expires] = hash.split(".");
    if(Date.now() > +expires){
        const err = new createHttpError.Unauthorized("OTP Expired");
        return next(err);
    }

    const data = `${email}.${otp}.${expires}`;
    const isValid = OtpService.verifyOTP(hashedOTP, data);

    if(!isValid){
        const err = new createHttpError.Unauthorized("Invalid OTP");
        return next(err);
    }

    // 2. Find or Create a new user;
    let user;
    try {
        user = await UserService.getUserByEmail(email);
        if(!user){
            user = await UserService.createUser({email});
        }
    } catch (error) {
        return next(error);
    }

    if (user.status === "SUSPENDED") {
        return next(new createHttpError.Forbidden("This account has been suspended"));
    }

    // 3. Generate JWT;
    const { accessToken, refreshToken } = TokenService.generateToken(
        { _id: user._id, email: user.email }
    );

    // 4. Store refresh token in DB;
    await TokenService.storeRefreshToken(user._id as string, refreshToken);

    // 5 sending token in cookie
    res.cookie('accessToken', accessToken, {
        maxAge: 1000 * 60 * 60, // 1 hour
        httpOnly: true,
        sameSite: config.cookieSameSite,
        secure: config.cookieSecure,
    })

    res.cookie('refreshToken', refreshToken, {
        maxAge: 1000 * 60 * 60 * 24 * 7,
        httpOnly: true,
        sameSite: config.cookieSameSite,
        secure: config.cookieSecure,
    })

    res.json({auth: true, user, csrfToken: issueCsrfToken(req, res)});

}

export const logout = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { refreshToken } = req.cookies;

        // delete refresh token from db
        if (refreshToken) {
            await TokenService.deleteRefreshToken(refreshToken);
        }

        const cookieOptions = {
            httpOnly: true,
            sameSite: config.cookieSameSite,
            secure: config.cookieSecure,
        };
        res.clearCookie('accessToken', cookieOptions);
        res.clearCookie('refreshToken', cookieOptions);
        clearCsrfToken(res);

        res.status(200).json({msg: "Logged out successfully"});

    } catch (error) {
        next(error);
    }
}

export const refreshToken = async (req: Request, res: Response, next: NextFunction) => {
    // 1. Get refresh token from cookie;
    const { refreshToken: refreshTokenFromCookies } = req.cookies;
    
    if(!refreshTokenFromCookies){
        const err = new createHttpError.Unauthorized("Refresh token not found, please login again");
        return next(err);
    }

    // 2. Verify refresh token;
    let decodedToken: ITokenPayload | JwtPayload | string;
    try {
        decodedToken = TokenService.verifyRefreshToken(refreshTokenFromCookies) as ITokenPayload;
    }catch (error) {
        const err = new createHttpError.Unauthorized("Invalid refresh token, please login again");
        return next(err);
    }

    // 3. Check if refresh token is in DB;
    if (
        typeof decodedToken !== "object" ||
        decodedToken === null ||
        typeof decodedToken._id !== "string"
    ) {
        return next(createHttpError.Unauthorized("Invalid refresh token, please login again"));
    }

    try {
        const token = await TokenService.findRefreshToken(decodedToken._id, refreshTokenFromCookies);
        if(!token){
            const err = new createHttpError.Unauthorized("Refresh token not found in database, please login again");
            return next(err);
        }
        
    }catch (error) {
        return next(error);
    }

    // 4. Generate new tokens;
    const { accessToken, refreshToken } = TokenService.generateToken(
        { _id: decodedToken._id }
    );

    // 5. Update refresh token in DB;
    try {
        const updated = await TokenService.updateRefreshToken(
            decodedToken._id,
            refreshTokenFromCookies,
            refreshToken
        );
        if (!updated) {
            return next(createHttpError.Unauthorized("Refresh token has already been used"));
        }
    } catch (error) {
        return next(error);
    }

    // 6. Send new tokens to client in cookie;
    res.cookie('accessToken', accessToken, {
        maxAge: 1000 * 60 * 60,
        httpOnly: true,
        sameSite: config.cookieSameSite,
        secure: config.cookieSecure,
    });

    res.cookie('refreshToken', refreshToken, {
        maxAge: 1000 * 60 * 60 * 24 * 7,
        httpOnly: true,
        sameSite: config.cookieSameSite,
        secure: config.cookieSecure,
    });

    res.status(200).json({auth: true, csrfToken: issueCsrfToken(req, res)});

}