
import express from 'express';
import * as AuthController from './auth.controller';
import { isVerifiedUser } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate';
import { SendOtpSchema, VerifyOtpSchema } from './auth.validation';
import { csrfProtection } from '../../middlewares/csrf.middleware';

const router = express.Router();

router.post('/send-otp', validate(SendOtpSchema), AuthController.sendOtp);
router.get('/csrf-token', AuthController.getCsrfToken);
router.post('/verify-otp', csrfProtection, validate(VerifyOtpSchema), AuthController.verifyOTP);
router.post('/refresh-token', csrfProtection, AuthController.refreshToken);
router.post('/logout', isVerifiedUser, csrfProtection, AuthController.logout);

export default router;