

import { Router } from "express";
import * as ShowController from "./show.controller";
import { isAdmin, isVerifiedUser } from "../../middlewares/auth.middleware";
import { validate } from "../../middlewares/validate";
import { ShowSchema } from "./show.validation";
import { csrfProtection } from "../../middlewares/csrf.middleware";
import { auditAdminMutation } from "../admin/admin.middleware";

const router = Router();

router.post("/", isVerifiedUser, isAdmin, auditAdminMutation, csrfProtection, validate(ShowSchema), ShowController.createShow);
router.get("/", ShowController.getShowsByMovieDateLocation);
router.get("/:id", ShowController.getShowById);

export default router;