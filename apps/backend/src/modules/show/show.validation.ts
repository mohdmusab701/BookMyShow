import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid object ID");

export const ShowSchema = z.object({
  movie: objectId,
  theater: objectId,
  location: z.string().trim().min(1, "Location is required"),
  format: z.enum(["2D", "3D", "IMAX", "PVR PXL"]),
  audioType: z.string().trim().optional(),
  startTime: z.string().trim().min(1, "Start time is required"),
  date: z.string().regex(/^\d{2}-\d{2}-\d{4}$/, "Date must use DD-MM-YYYY"),
  priceMap: z.record(z.string(), z.number().min(0)).optional(),
});