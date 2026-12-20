import { IMovie } from "./movie.interface";
import { MovieModel } from "./movie.model";
import { Types } from "mongoose";
import createHttpError from "http-errors";


// 1. createMovie
export const createMovie = async (movie: IMovie) => {
    return await MovieModel.create(movie);
}
const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 2. getAllMovies
export const getAllMovies = async (search?: string) => {
    const normalizedSearch = search?.trim();
    const filter: Record<string, unknown> = { status: { $ne: "INACTIVE" } };
    if (normalizedSearch) {
        filter.title = { $regex: escapeRegex(normalizedSearch), $options: "i" };
    }
    return await MovieModel.find(filter).sort({ releaseDate: -1});
}
// 3. getMovieById
export const getMovieById = async (id: string) => {
    if (!Types.ObjectId.isValid(id)) {
        throw createHttpError(400, "Invalid movie");
    }

    const movie = await MovieModel.findOne({ _id: id, status: { $ne: "INACTIVE" } });
    if (!movie) {
        throw createHttpError(404, "Movie not found");
    }
    return movie;
}
// 4. getTopMovieByVotes
export const getTopMovieByVotes = async (limit: number) => {
    return await MovieModel.find({ status: { $ne: "INACTIVE" } }).sort({ votes: -1}).limit(limit);
}