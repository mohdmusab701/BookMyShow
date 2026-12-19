import express from "express";
import * as TheaterController from "./theater.controller";
import { validate } from "../../middlewares/validate";
import { TheaterSchema } from "./theater.validation";
import { isAdmin, isVerifiedUser } from "../../middlewares/auth.middleware";

const router = express.Router();

router.post("/", isVerifiedUser, isAdmin, validate(TheaterSchema), TheaterController.createTheater);
router.get("/", TheaterController.getTheaters); 

export default router;