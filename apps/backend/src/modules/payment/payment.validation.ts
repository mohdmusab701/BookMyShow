import { z } from "zod";

const seatIds = z
  .array(z.string().regex(/^[A-Z][1-9]\d?$/))
  .min(1)
  .max(100)
  .refine((seats) => new Set(seats).size === seats.length, "Seats must be unique");

export const CreateOrderSchema = z.object({
  showId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid show ID"),
  seats: seatIds,
});

export const VerifyPaymentSchema = z.object({
  razorpay_order_id: z.string().trim().min(1).max(100),
  razorpay_payment_id: z.string().trim().min(1).max(100),
  razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i, "Invalid payment signature"),
});
