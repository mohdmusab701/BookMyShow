import express from "express";
import * as TheaterController from "./theater.controller";
import { validate } from "../../middlewares/validate";
import { TheaterSchema } from "./theater.validation";
import { isAdmin, isVerifiedUser } from "../../middlewares/auth.middleware";
import { csrfProtection } from "../../middlewares/csrf.middleware";
import { auditAdminMutation } from "../admin/admin.middleware";

const router = express.Router();

router.post("/", isVerifiedUser, isAdmin, auditAdminMutation, csrfProtection, validate(TheaterSchema), TheaterController.createTheater);
router.get("/", TheaterController.getTheaters); 

export default router;