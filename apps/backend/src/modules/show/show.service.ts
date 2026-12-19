import mongoose, { ClientSession, mongo, Types } from "mongoose";
import { escapeRegExp, generateSeatLayout, groupShowsByTheatreAndMovie } from "../../utils";
import { IShow } from "./show.interface";
import { ShowModel } from "./show.model";
import createHttpError from "http-errors";
import { MovieModel } from "../movie/movie.model";
import { TheaterModel } from "../theater/theater.model";

export interface BookingFee {
  ticketPrice: number;
  convenience: number;
  total: number;
}

export const calculateBookingFee = (show: IShow, seats: string[]): BookingFee => {
  if (!Array.isArray(seats) || seats.length === 0 || new Set(seats).size !== seats.length) {
    throw createHttpError(400, "Select one or more unique seats");
  }

  const ticketPrice = seats.reduce((total, seatId) => {
    const match = /^([A-Z])([1-9]\d*)$/.exec(seatId);
    if (!match) {
      throw createHttpError(400, `Invalid seat: ${seatId}`);
    }

    const row = show.seatLayout.find((seatRow) => seatRow.row === match[1]);
    const seat = row?.seats.find((item) => item.number === Number(match[2]));
    if (!row || !seat) {
      throw createHttpError(400, `Seat ${seatId} does not exist for this show`);
    }
    if (seat.status !== "AVAILABLE") {
      throw createHttpError(409, `Seat ${seatId} is not available`);
    }
    if (!Number.isFinite(row.price) || row.price < 0) {
      throw new Error(`Seat price is not configured for row ${row.row}`);
    }

    return total + row.price;
  }, 0);

  const convenience = Number((ticketPrice * 0.05).toFixed(2));
  return {
    ticketPrice,
    convenience,
    total: Number((ticketPrice + convenience).toFixed(2)),
  };
};

//1. Create a show
export const createShow = async (showData: IShow) => {
  const [movie, theater] = await Promise.all([
    MovieModel.exists({ _id: String(showData.movie) }),
    TheaterModel.exists({ _id: String(showData.theater) }),
  ]);
  if (!movie) {
    throw createHttpError(404, "Movie not found");
  }
  if (!theater) {
    throw createHttpError(404, "Theater not found");
  }

  const seatLayout = generateSeatLayout(showData.priceMap);
  const showToCreate = { ...showData, seatLayout };

  return await ShowModel.create(showToCreate);
};
//2. get shows by movie date and location
export const getShowsByMovieDateLocation = async (
  movieId: string,
  date: string,
  location: string
) => {
  if (!Types.ObjectId.isValid(movieId)) {
    throw createHttpError(400, "Invalid movie");
  }
  if (!location.trim()) {
    throw createHttpError(400, "Location is required");
  }

  const query: any = {
    movie: new Types.ObjectId(movieId),
    location: { $regex: new RegExp(escapeRegExp(location), "i") },
  };

  if (date) {
    query.date = date;
  }

  const shows = await ShowModel.find(query)
    .populate("movie theater")
    .sort({ startTime: 1 });

  const groupedShows = groupShowsByTheatreAndMovie(shows);

  return groupedShows;
};
//3. get show by id
export const getShowById = async (showId: string) => {
  if (!Types.ObjectId.isValid(showId)) {
    throw createHttpError(400, "Invalid show");
  }

  const show = await ShowModel.findById(showId).populate("movie theater");
  if (!show) {
    throw createHttpError(404, "Show not found");
  }
  return show;
};

//4. update seat status
export const updateSeatStatus = async (
  showId: mongoose.Types.ObjectId,
  seats: string[],
  status: "AVAILABLE" | "BOOKED" | "BLOCKED",
  session: ClientSession
) => {
  
  const show = await ShowModel.findById(showId).session(session);
  if(!show) {
    throw new Error(`Show not found!`)
  }

  // Parse each seat string like "A1" into row and number
  const parsedSeats = seats.map((seat) => {
    const row = seat.charAt(0);
    const number = parseInt(seat.slice(1));
    return { row, number };
  });


  // Update the seat layout based on the parsed seats

  for(const parsedSeat of parsedSeats) {

    // Search the seatLayout array for a row whose "row" field matches e.g. "A1"
    // seatLayout = [{ row: "A", seats: [...] }, { row: "B", seats: [...] }]
    const row = show.seatLayout.find((r) => r.row === parsedSeat.row);

    if(!row) {
      throw new Error(`Invalid seat row: ${parsedSeat.row}`);
    }

    // Inside the found row, search the seats array for matching seat number
    // row.seats = [{ number: 1, status: "AVAILABLE" }, { number: 2, status: "AVAILABLE" }]
    const seat = row.seats.find((s) => s.number === parsedSeat.number);

    if(!seat) {
      throw new Error(`Invalid seat number: ${parsedSeat.number} in row ${parsedSeat.row}`);
    }

    // Guard: prevent double booking — if already BOOKED, reject the whole transaction
    if(seat.status !== "AVAILABLE") {
      throw createHttpError(409, `Seat ${parsedSeat.row}${parsedSeat.number} is not available!`);
    }

    seat.status = status; // Update the seat status to BOOKED or BLOCKED

  }

  show.markModified("seatLayout"); // Inform Mongoose that seatLayout has been modified

  await show.save({ session }); // Save the updated show document within the transaction session

}


