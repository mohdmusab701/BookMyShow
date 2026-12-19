import { Router } from "express";
import * as PaymentController from "./payment.controller";
import { isVerifiedUser } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate";
import { CreateOrderSchema, VerifyPaymentSchema } from "./payment.validation";
import { csrfProtection } from "../../middlewares/csrf.middleware";

const router = Router();


router.post("/create-order", isVerifiedUser, csrfProtection, validate(CreateOrderSchema), PaymentController.createOrder);
router.post("/verify-payment", isVerifiedUser, csrfProtection, validate(VerifyPaymentSchema), PaymentController.verifyPayment);


export default router;