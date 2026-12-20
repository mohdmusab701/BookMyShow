import { NextFunction, Request, Response } from "express";
import { z } from "zod";
import * as AdminService from "./admin.service";
import { MovieSchema } from "../movie/movie.validation";
import { TheaterSchema } from "../theater/theater.validation";
import { ShowSchema } from "../show/show.validation";
import { ScreenSchema, ScreenStatusSchema } from "../screen/screen.validation";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid object ID");

const validAdminDate = (value: string) => {
  const parts = value.split("-").map(Number);
  const [year, month, day] = parts[0] > 31 ? parts : [parts[2], parts[1], parts[0]];
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day;
};

const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z
    .enum(["ACTIVE", "INACTIVE", "SCHEDULED", "CANCELLED", "CONFIRMED", "FAILED", "SUSPENDED"])
    .optional(),
  date: z
    .string()
    .regex(/^(?:\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4})$/)
    .refine(validAdminDate, "Date is not valid")
    .optional(),
  movieId: objectId.optional(),
  theaterId: objectId.optional(),
});

const overviewQuerySchema = z.object({
  days: z.coerce.number().int().min(7).max(90).default(30),
});

const movieUpdateSchema = MovieSchema.partial().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");
const theaterUpdateSchema = TheaterSchema.partial().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");
const screenUpdateSchema = ScreenSchema.partial().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");
const showCreateSchema = ShowSchema.extend({ screenId: objectId });
const showUpdateSchema = ShowSchema.partial()
  .extend({ screenId: objectId.optional() })
  .refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");
const statusSchema = z.object({ status: z.enum(["ACTIVE", "INACTIVE"]) });
const userStatusSchema = z.object({ status: z.enum(["ACTIVE", "SUSPENDED"]) });
const showStatusSchema = z.object({ status: z.enum(["SCHEDULED", "CANCELLED"]) });

const handler = (
  operation: (req: Request, res: Response) => Promise<unknown>,
  successStatus = 200,
) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await operation(req, res);
    if (!res.headersSent) res.status(successStatus).json(result);
  } catch (error) {
    next(error);
  }
};

const parseQuery = <T>(schema: z.ZodType<T>, req: Request) =>
  schema.parse(req.query);

export const overview = handler((req) =>
  AdminService.getOverview(parseQuery(overviewQuerySchema, req).days),
);

export const movies = handler((req) =>
  AdminService.listMovies(parseQuery(pageQuerySchema, req)),
);
export const createMovie = handler((req) =>
  AdminService.createMovie(MovieSchema.parse(req.body)),
  201,
);
export const updateMovie = handler((req) =>
  AdminService.updateMovie(String(req.params.id), movieUpdateSchema.parse(req.body)),
);
export const setMovieStatus = handler((req) =>
  AdminService.setMovieStatus(
    String(req.params.id),
    statusSchema.parse(req.body).status,
  ),
);

export const theaters = handler((req) =>
  AdminService.listTheaters(parseQuery(pageQuerySchema, req)),
);
export const createTheater = handler((req) =>
  AdminService.createTheater(TheaterSchema.parse(req.body)),
  201,
);
export const updateTheater = handler((req) =>
  AdminService.updateTheater(String(req.params.id), theaterUpdateSchema.parse(req.body)),
);
export const setTheaterStatus = handler((req) =>
  AdminService.setTheaterStatus(
    String(req.params.id),
    statusSchema.parse(req.body).status,
  ),
);

export const screens = handler((req) =>
  AdminService.listScreens(parseQuery(pageQuerySchema, req)),
);
export const createScreen = handler((req) =>
  AdminService.createScreen(ScreenSchema.parse(req.body)),
  201,
);
export const updateScreen = handler((req) =>
  AdminService.updateScreen(String(req.params.id), screenUpdateSchema.parse(req.body)),
);
export const setScreenStatus = handler((req) =>
  AdminService.setScreenStatus(
    String(req.params.id),
    ScreenStatusSchema.parse(req.body).status,
  ),
);

export const shows = handler((req) =>
  AdminService.listShows(parseQuery(pageQuerySchema, req)),
);
export const createShow = handler((req) =>
  AdminService.createShow(showCreateSchema.parse(req.body)),
  201,
);
export const updateShow = handler((req) =>
  AdminService.updateShow(
    String(req.params.id),
    showUpdateSchema.parse(req.body),
  ),
);
export const deleteShow = handler((req) =>
  AdminService.deleteShow(String(req.params.id)),
  200,
);
export const setShowStatus = handler((req) =>
  AdminService.setShowStatus(
    String(req.params.id),
    showStatusSchema.parse(req.body).status,
  ),
);

export const bookings = handler((req) =>
  AdminService.listBookings(parseQuery(pageQuerySchema, req)),
);
export const payments = handler((req) =>
  AdminService.listPayments(parseQuery(pageQuerySchema, req)),
);
export const users = handler((req) =>
  AdminService.listUsers(parseQuery(pageQuerySchema, req)),
);
export const setUserStatus = handler((req) =>
  AdminService.setUserStatus(
    String(req.params.id),
    userStatusSchema.parse(req.body).status,
    String(req.user?._id),
  ),
);
export const auditLogs = handler((req) =>
  AdminService.listAuditLogs(parseQuery(pageQuerySchema, req)),
);
