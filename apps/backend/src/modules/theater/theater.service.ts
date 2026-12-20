import { TheaterModel } from "./theater.model";
import { escapeRegExp } from "../../utils";

// 1. CreateTheater

import { IThreater } from "./theater.interface";

export const createTheater = async (data: IThreater): Promise<IThreater> => {
    return await TheaterModel.create(data);
}
// 2. GetAllTheaters
export const getAllTheaters = async (): Promise<IThreater[]> => {
    return await TheaterModel.find({ status: { $ne: "INACTIVE" } });
}
// 3. GetTheaterById
export const getTheaterById = async (id: string): Promise<IThreater | null> => {
    return await TheaterModel.findOne({ _id: id, status: { $ne: "INACTIVE" } });
}
// 4. GetTheaterByState
export const getTheaterByState = async (state: string): Promise<IThreater[]> => {
    return await TheaterModel.find({
        state: { $regex: escapeRegExp(state), $options: "i" },
        status: { $ne: "INACTIVE" },
    });
} 