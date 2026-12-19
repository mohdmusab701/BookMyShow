import { Request, Response, NextFunction } from "express";
import * as TheaterService from "./theater.service";
import createHttpError from "http-errors";


export const createTheater = async (req : Request, res: Response, next: NextFunction) => {
    try {
        const theater = await TheaterService.createTheater(req.body);
        res.status(201).json({
            success: true,
            message: "Theater created successfully",
            data: theater,
        });
    } catch (error) {
        next(error);
    }
}

export const getTheaters = async (req : Request, res: Response, next: NextFunction) => {
    try {
        const { state } = req.query;
        let theaters;

        if (state !== undefined && typeof state !== "string") {
            return next(createHttpError(400, "State must be a single string"));
        }

        if(state){
            theaters = await TheaterService.getTheaterByState(state);
        }else{
            theaters = await TheaterService.getAllTheaters();
        }

        res.status(200).json(theaters);

    } catch (error) {
        next(error);
    }
}