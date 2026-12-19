import { Router } from "express";
import * as BookingController from "./booking.controller";
import { isVerifiedUser } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate";
import { BookingSchema } from "./booking.validation";
import { csrfProtection } from "../../middlewares/csrf.middleware";


const router = Router();

router.post("/", isVerifiedUser, csrfProtection, validate(BookingSchema), BookingController.createBookingHandler);
router.get("/", isVerifiedUser , BookingController.getUserBookingsHandler);

export default router;