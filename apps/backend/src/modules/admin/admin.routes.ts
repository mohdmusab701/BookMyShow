import { Router } from "express";
import { isAdmin, isVerifiedUser } from "../../middlewares/auth.middleware";
import { csrfProtection } from "../../middlewares/csrf.middleware";
import * as AdminController from "./admin.controller";
import { auditAdminMutation } from "./admin.middleware";

const router = Router();

router.use(isVerifiedUser, isAdmin, auditAdminMutation);

router.get("/overview", AdminController.overview);
router.get("/movies", AdminController.movies);
router.post("/movies", csrfProtection, AdminController.createMovie);
router.patch("/movies/:id", csrfProtection, AdminController.updateMovie);
router.patch("/movies/:id/status", csrfProtection, AdminController.setMovieStatus);

router.get("/theaters", AdminController.theaters);
router.post("/theaters", csrfProtection, AdminController.createTheater);
router.patch("/theaters/:id", csrfProtection, AdminController.updateTheater);
router.patch("/theaters/:id/status", csrfProtection, AdminController.setTheaterStatus);

router.get("/screens", AdminController.screens);
router.post("/screens", csrfProtection, AdminController.createScreen);
router.patch("/screens/:id", csrfProtection, AdminController.updateScreen);
router.patch("/screens/:id/status", csrfProtection, AdminController.setScreenStatus);

router.get("/shows", AdminController.shows);
router.post("/shows", csrfProtection, AdminController.createShow);
router.patch("/shows/:id", csrfProtection, AdminController.updateShow);
router.patch("/shows/:id/status", csrfProtection, AdminController.setShowStatus);
router.delete("/shows/:id", csrfProtection, AdminController.deleteShow);

router.get("/bookings", AdminController.bookings);
router.get("/payments", AdminController.payments);
router.get("/users", AdminController.users);
router.patch("/users/:id/status", csrfProtection, AdminController.setUserStatus);
router.get("/audit-logs", AdminController.auditLogs);

export default router;
