import Razorpay from "razorpay";
import { IPayementData, IVerifyPayment } from "./payment.interface";
import { config } from "../../config/config";
import * as crypto from "crypto";
import { Types } from "mongoose";
import { ShowModel } from "../show/show.model";
import { calculateBookingFee } from "../show/show.service";
import createHttpError from "http-errors";
import redis from "../../config/redis";


export const createOrder = async (paymentData: IPayementData, userId: string) => {
    if (!Types.ObjectId.isValid(paymentData.showId)) {
        throw createHttpError(400, "Invalid show");
    }
    
    const show = await ShowModel.findById(paymentData.showId);
    if (!show) {
        throw createHttpError(404, "Show not found");
    }

    const bookingFee = calculateBookingFee(show, paymentData.seats);
    const lockOwners = await Promise.all(
        paymentData.seats.map((seatId) =>
            redis.get(`seat-lock:{${paymentData.showId}}:${seatId}`)
        )
    );
    if (lockOwners.some((owner) => owner !== userId)) {
        throw createHttpError(409, "Your seat reservation has expired or changed");
    }

    const razorpay = new Razorpay({
        key_id: config.razorpayKey,
        key_secret: config.razorpaySecret,
    });

    const seatsDigest = crypto
        .createHash("sha256")
        .update([...paymentData.seats].sort().join(","))
        .digest("hex");
    const option = {
        amount: Math.round(bookingFee.total * 100),
        currency: "INR",
        receipt: `bms-ticket_${Date.now()}`,
        notes: {
            userId,
            showId: paymentData.showId,
            seatsDigest,
        },
    };

    const order = await razorpay.orders.create(option);

    return { ...order, bookingFee };

}

export const verifyPayement = async (paymentData: IVerifyPayment, userId: string) => {
    const  { razorpay_order_id, 
     razorpay_payment_id, 
     razorpay_signature } = paymentData;

     if (![razorpay_order_id, razorpay_payment_id, razorpay_signature].every(
        (value) => typeof value === "string" && value.length > 0
     )) {
        return false;
     }

     const expectedSignature = crypto.createHmac("sha256", config.razorpaySecret)
     .update(razorpay_order_id + "|" + razorpay_payment_id)
     .digest("hex");

     const receivedSignature = Buffer.from(razorpay_signature, "hex");
     const expectedSignatureBuffer = Buffer.from(expectedSignature, "hex");
     if (
        receivedSignature.length !== expectedSignatureBuffer.length ||
        !crypto.timingSafeEqual(receivedSignature, expectedSignatureBuffer)
     ) {
        return false;
     }

     const razorpay = new Razorpay({
        key_id: config.razorpayKey,
        key_secret: config.razorpaySecret,
     });
     const [order, payment] = await Promise.all([
        razorpay.orders.fetch(razorpay_order_id),
        razorpay.payments.fetch(razorpay_payment_id),
     ]);
     return (
        order.notes?.userId === userId &&
        payment.order_id === razorpay_order_id &&
        payment.status === "captured" &&
        payment.currency === "INR" &&
        payment.amount === order.amount
     );

}