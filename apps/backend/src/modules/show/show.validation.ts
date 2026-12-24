import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid object ID");
const earliestShowDate = Date.UTC(2026, 11, 26);
const validTime = (value: string) => {
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(value);
  if (!match || Number(match[2]) > 59) return false;
  const hours = Number(match[1]);
  return match[3]
    ? hours >= 1 && hours <= 12
    : hours >= 0 && hours <= 23;
};

export const ShowSchema = z.object({
  movie: objectId,
  theater: objectId,
  location: z.string().trim().min(1, "Location is required"),
  format: z.enum(["2D", "3D", "IMAX", "PVR PXL"]),
  audioType: z.string().trim().optional(),
  startTime: z
    .string()
    .trim()
    .regex(/^\d{1,2}:\d{2}(?:\s*(?:AM|PM))?$/i, "Use HH:mm or HH:mm AM/PM format")
    .refine(validTime, "Showtime is not valid"),
  date: z
    .string()
    .regex(/^\d{2}-\d{2}-\d{4}$/, "Date must use DD-MM-YYYY")
    .refine((value) => {
      const [day, month, year] = value.split("-").map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      return date.getUTCDate() === day && date.getUTCMonth() === month - 1;
    }, "Date is not valid")
    .refine((value) => {
      const [day, month, year] = value.split("-").map(Number);
      return Date.UTC(year, month - 1, day) >= earliestShowDate;
    }, "Show date must be after 25-12-2026"),
  priceMap: z.record(z.string(), z.number().min(0)).optional(),
});