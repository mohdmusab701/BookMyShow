import { z } from "zod";

const seatIds = z
  .array(z.string().regex(/^[A-Z][1-9]\d?$/))
  .min(1)
  .max(100)
  .refine((seats) => new Set(seats).size === seats.length, "Seats must be unique");

export const BookingSchema = z.object({
  showId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid show ID"),
  seats: seatIds,
  orderId: z.string().trim().min(1).max(100),
  paymentId: z.string().trim().min(1).max(100),
});
