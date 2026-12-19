import { Request, Response, NextFunction } from "express";
import * as ShowService from "./show.service";
import createHttpError from "http-errors";
import { Types } from "mongoose";
import { IShow } from "./show.interface";

export const createShow = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const show = await ShowService.createShow(req.body as IShow);
        res.status(201).json(show);
    } catch (error) {
        next(error);
    }
}

export const getShowsByMovieDateLocation = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { movieId, state, date } = req.query;
        if (
            typeof movieId !== "string" ||
            !Types.ObjectId.isValid(movieId) ||
            typeof state !== "string" ||
            !state.trim() ||
            (date !== undefined &&
                (typeof date !== "string" ||
                    (date !== "" && !/^\d{2}-\d{2}-\d{4}$/.test(date))))
        ) {
            return next(createHttpError(400, "A valid movieId, state, and date are required"));
        }

        const shows = await ShowService.getShowsByMovieDateLocation(
            movieId,
            typeof date === "string" ? date : "",
            state
        )

        res.status(200).json(shows);

    } catch (error) {
        next(error);
    }
}

export const getShowById = async (req:Request, res:Response, next: NextFunction) => {
    try {
        const show = await ShowService.getShowById(req.params.id);
        res.status(200).json(show);
    } catch (error) {
        next(error);
    }
}
