import { NextFunction, Response, Request } from "express";
import * as UserService from './user.service';
import createHttpError from "http-errors";

export const createUser = async (req:Request, res: Response, next: NextFunction) => {
    try {
        const user = await UserService.createUser(req.body);
        res.status(201).json(user);
    } catch (error) {
        next(error);
    }
}

export const getAllUsers = async (req:Request, res: Response, next: NextFunction) => {
    try {
        const users = await UserService.getAllUsers();
        res.status(200).json(users);
    }  catch (error) {
        next(error);
    }       
}

export const getUserById = async (req:Request, res: Response, next: NextFunction) => {
    try {
        const user = await UserService.getUserById(req.user?._id);      
        if(!user){
            res.status(404).json({ message: 'User not found' });
            return;
        }
        res.status(200).json(user);
    }  catch (error) {  
        next(error);
    }
}

export const activateUser = async (req:Request, res: Response, next: NextFunction) => {
    try {
        const userId = req.params.id;
        if (req.user?._id?.toString() !== userId) {
            return next(createHttpError(403, "You can only activate your own account"));
        }

        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        const phone = Number(req.body.phone);
        if (!name || !Number.isSafeInteger(phone) || phone <= 0) {
            return next(createHttpError(400, "A name and valid phone number are required"));
        }

        const updatedUser = await UserService.activateUser(userId, {
            name,
            phone,
            activateUser: true,
        });
        res.status(200).json(updatedUser);

    }  catch (error) {
        next(error);
    }
}