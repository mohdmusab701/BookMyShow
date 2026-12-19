import * as BookingService from "./booking.service";
import { Request, Response, NextFunction } from "express";
import { IBookingRequest } from "./booking.interface";

export const createBookingHandler = async (req: Request, res: Response, next: NextFunction) => {

    try{

        const booking = await BookingService.createBooking(
            req.body as IBookingRequest,
            req.user._id.toString()
        );
        res.status(201).json({
            success : true,
            message : "Booking successful!",
            booking
        });

    }catch(error){
        next(error);
    }

}

export const getUserBookingsHandler = async (req: Request, res: Response, next: NextFunction) => {

    try{    
        const bookings = await BookingService.getAllBookings(req.user._id);
        res.status(200).json({
            success : true,
            message : "User bookings fetched successfully!",
            bookings
        });
    }catch(error){
        next(error);
    }       
}