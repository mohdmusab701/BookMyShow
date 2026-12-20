import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid object ID");

export const ScreenSchema = z.object({
  theater: objectId,
  name: z.string().trim().min(1).max(100),
  rows: z
    .array(
      z.object({
        row: z.string().regex(/^[A-Z]$/),
        type: z.enum(["PREMIUM", "EXECUTIVE", "NORMAL"]),
        seats: z.number().int().min(1).max(30),
      }),
    )
    .min(1)
    .max(26)
    .refine((rows) => new Set(rows.map(({ row }) => row)).size === rows.length, {
      message: "Seat row labels must be unique",
    }),
});

export const ScreenUpdateSchema = ScreenSchema.partial();

export const ScreenStatusSchema = z.object({
  status: z.enum(["ACTIVE", "INACTIVE"]),
});
