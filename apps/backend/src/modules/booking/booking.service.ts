import mongoose, { Types } from "mongoose";
import * as crypto from "crypto";
import Razorpay from "razorpay";
import { generateBookingReference } from "../../utils";
import { config } from "../../config/config";
import BookingModel from "./booking.model";
import { IBookingRequest } from "./booking.interface";
import { ShowModel } from "../show/show.model";
import { calculateBookingFee, getShowById, updateSeatStatus } from "../show/show.service";
import createHttpError from "http-errors";
import redis from "../../config/redis";

export const createBooking = async (bookingData: IBookingRequest, userId: string) => {
  const { showId, seats, orderId, paymentId } = bookingData;
  if (
    !Types.ObjectId.isValid(showId) ||
    !Array.isArray(seats) ||
    seats.length === 0 ||
    !orderId ||
    !paymentId
  ) {
    throw createHttpError(400, "Invalid booking data");
  }

  const sortedSeats = [...seats].sort();
  const existingBooking = await BookingModel.findOne({ paymentId });
  if (existingBooking) {
    const sameSeats =
      existingBooking.seats.length === sortedSeats.length &&
      existingBooking.seats.every((seat, index) => seat === sortedSeats[index]);
    if (
      existingBooking.userId.toString() === userId &&
      existingBooking.showId.toString() === showId &&
      existingBooking.orderId === orderId &&
      sameSeats
    ) {
      return existingBooking;
    }
    throw createHttpError(409, "This payment has already been used for another booking");
  }

  const show = await ShowModel.findOne({
    _id: showId,
    status: { $ne: "CANCELLED" },
  });
  if (!show) {
    throw createHttpError(404, "Show not found");
  }
  await getShowById(showId);

  const bookingFee = calculateBookingFee(show, seats);
  const lockOwners = await Promise.all(
    seats.map((seatId) => redis.get(`seat-lock:{${showId}}:${seatId}`))
  );
  if (lockOwners.some((owner) => owner !== userId)) {
    throw createHttpError(409, "Your seat reservation has expired or changed");
  }

  const razorpay = new Razorpay({
    key_id: config.razorpayKey,
    key_secret: config.razorpaySecret,
  });
  const [payment, order] = await Promise.all([
    razorpay.payments.fetch(paymentId),
    razorpay.orders.fetch(orderId),
  ]);
  const expectedSeatsDigest = crypto
    .createHash("sha256")
    .update(sortedSeats.join(","))
    .digest("hex");
  const expectedAmount = Math.round(bookingFee.total * 100);

  if (
    payment.status !== "captured" ||
    payment.order_id !== orderId ||
    payment.currency !== "INR" ||
    payment.amount !== expectedAmount ||
    order.amount !== expectedAmount ||
    order.currency !== "INR" ||
    order.notes?.userId !== userId ||
    order.notes?.showId !== showId ||
    order.notes?.seatsDigest !== expectedSeatsDigest
  ) {
    throw createHttpError(400, "Payment does not match this booking");
  }

  const session = await mongoose.startSession();
  let booking;
  try {
    await session.withTransaction(async () => {
      await updateSeatStatus(
        new Types.ObjectId(showId),
        seats,
        "BOOKED",
        session
      );

      const [createdBooking] = await BookingModel.create(
        [
          {
            bookingRef: generateBookingReference(),
            userId,
            showId,
            seats: sortedSeats,
            status: "CONFIRMED",
            orderId,
            paymentId,
            paymentMethod: payment.method,
            bookingFee,
          },
        ],
        { session }
      );
      booking = createdBooking;
    });
  } finally {
    await session.endSession();
  }

  if (!booking) {
    throw new Error("Booking transaction did not complete");
  }
  return booking;
};

export const getAllBookings = async (userId: string) => {
  return await BookingModel.find({ userId })
    .populate({
      path: "showId",
      select: "startTime date audioType",
      populate: [
        {
          path: "movie",
          select: "title posterUrl duration format",
        },
        {
          path: "theater",
          select: "name location city state",
        },
      ],
    })
    .sort({ createdAt: -1 });
};
