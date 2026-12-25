import mongoose, { ClientSession, mongo, Types } from "mongoose";
import { escapeRegExp, generateSeatLayout, groupShowsByTheatreAndMovie } from "../../utils";
import { IShow } from "./show.interface";
import { ShowModel } from "./show.model";
import createHttpError from "http-errors";
import { MovieModel } from "../movie/movie.model";
import { TheaterModel } from "../theater/theater.model";
import { ScreenModel } from "../screen/screen.model";
import { ScreenSeatType } from "../screen/screen.interface";
import BookingModel from "../booking/booking.model";

export interface BookingFee {
  ticketPrice: number;
  convenience: number;
  total: number;
}

const parseDurationMinutes = (duration: string): number | null => {
  const hours = /(\d+)\s*h/i.exec(duration);
  const minutes = /(\d+)\s*m/i.exec(duration);
  if (!hours && !minutes && /^\d+$/.test(duration.trim())) return Number(duration);
  const total = Number(hours?.[1] ?? 0) * 60 + Number(minutes?.[1] ?? 0);
  return total > 0 && total <= 24 * 60 ? total : null;
};

const parseStartTimeMinutes = (value: string): number | null => {
  const match = /^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i.exec(value.trim());
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (minutes > 59) return null;
  const meridiem = match[3]?.toUpperCase();
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = hours % 12 + (meridiem === "PM" ? 12 : 0);
  } else if (hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
};

const parseShowDateMinutes = (value: string): number | null => {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (!match) return null;
  const [, dayText, monthText, yearText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1 || date.getUTCFullYear() !== year) {
    return null;
  }
  return date.getTime() / 60000;
};

const formatShowDate = (minute: number) => {
  const date = new Date(minute * 60000);
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}-${month}-${date.getUTCFullYear()}`;
};

export const showtimeIntervalsOverlap = (
  startA: number,
  durationA: number,
  startB: number,
  durationB: number,
  changeoverMinutes = 20,
) =>
  startA < startB + durationB + changeoverMinutes &&
  startB < startA + durationA + changeoverMinutes;

const createScreenSeatLayout = (
  rows: { row: string; type: ScreenSeatType; seats: number }[],
  prices: Record<string, number> | Map<string, number> = {},
): IShow["seatLayout"] => rows.map(({ row, type, seats }) => {
  const price = prices instanceof Map ? prices.get(type) : prices[type];
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0) {
    throw createHttpError(400, `A valid ${type.toLowerCase()} price is required`);
  }
  return {
    row,
    type,
    price,
    seats: Array.from({ length: seats }, (_, index) => ({
      number: index + 1,
      status: "AVAILABLE" as const,
    })),
  };
});

const assertNoScreenConflict = async (
  data: Pick<IShow, "theater" | "screen" | "date" | "startTime">,
  movieDuration: string,
  excludeShowId?: string,
  session?: mongoose.ClientSession,
) => {
  if (!data.screen) return;
  const requestedStart = parseStartTimeMinutes(data.startTime);
  const requestedDuration = parseDurationMinutes(movieDuration);
  const requestedDay = parseShowDateMinutes(data.date);
  if (requestedStart === null) {
    throw createHttpError(400, "Showtime must use HH:mm, HH:mm AM, or HH:mm PM format");
  }
  if (requestedDuration === null) {
    throw createHttpError(400, "Movie duration must use a supported format before scheduling");
  }
  if (requestedDay === null) throw createHttpError(400, "Show date is not valid");
  const requestedStartAt = requestedDay + requestedStart;

  const filter: Record<string, unknown> = {
    theater: data.theater,
    screen: data.screen,
    date: {
      $in: [-2880, -1440, 0, 1440, 2880].map((offset) =>
        formatShowDate(requestedDay + offset),
      ),
    },
    status: { $ne: "CANCELLED" },
  };
  if (excludeShowId) filter._id = { $ne: excludeShowId };
  const existingShowQuery = ShowModel.find(filter).select("movie startTime");
  if (session) existingShowQuery.session(session);
  const existingShows = await existingShowQuery;
  const movieIds = [...new Set(existingShows.map((show) => show.movie.toString()))];
  const existingMovieQuery = MovieModel.find({ _id: { $in: movieIds } }).select("duration");
  if (session) existingMovieQuery.session(session);
  const existingMovies = await existingMovieQuery;
  const durations = new Map(existingMovies.map((movie) => [movie._id.toString(), movie.duration]));

  for (const existing of existingShows) {
    const existingStart = parseStartTimeMinutes(existing.startTime);
    const existingDay = parseShowDateMinutes(existing.date);
    const existingDuration = parseDurationMinutes(durations.get(existing.movie.toString()) ?? "");
    if (existingStart === null || existingDay === null || existingDuration === null) {
      throw createHttpError(409, "Existing showtime data must be corrected before scheduling this screen");
    }
    if (
      showtimeIntervalsOverlap(
        requestedStartAt,
        requestedDuration,
        existingDay + existingStart,
        existingDuration,
      )
    ) {
      throw createHttpError(409, "This screen already has an overlapping showtime");
    }
  }
};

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
export const createShow = async (showData: Omit<IShow, "seatLayout"> & { screenId?: string }) => {
  const [movie, theater] = await Promise.all([
    MovieModel.findOne({ _id: String(showData.movie), status: { $ne: "INACTIVE" } }),
    TheaterModel.findOne({ _id: String(showData.theater), status: { $ne: "INACTIVE" } }),
  ]);
  if (!movie) {
    throw createHttpError(404, "Movie not found");
  }
  if (!theater) {
    throw createHttpError(404, "Theater not found");
  }

  const screen = showData.screenId
    ? await ScreenModel.findOne({
        _id: showData.screenId,
        theater: theater._id,
        status: { $ne: "INACTIVE" },
      })
    : null;
  if (showData.screenId && !screen) {
    throw createHttpError(404, "Active screen not found for this theatre");
  }

  const showToSave = {
    ...showData,
    theater: new Types.ObjectId(theater._id),
    location: theater.location,
    screen: screen ? new Types.ObjectId(screen._id) : undefined,
    status: "SCHEDULED" as const,
  };
  const seatLayout = screen
    ? createScreenSeatLayout(screen.rows, showData.priceMap)
    : generateSeatLayout(showData.priceMap);
  const showToCreate = { ...showToSave, seatLayout };

  if (screen) {
    const session = await mongoose.startSession();
    let createdShow: IShow | undefined;
    try {
      await session.withTransaction(async () => {
        const screenWrite = await ScreenModel.updateOne(
          { _id: screen._id, status: { $ne: "INACTIVE" } },
          { $inc: { scheduleRevision: 1 } },
          { session },
        );
        if (screenWrite.matchedCount !== 1) {
          throw createHttpError(409, "The selected screen is no longer active");
        }
        await assertNoScreenConflict(showToSave, movie.duration, undefined, session);
        const [created] = await ShowModel.create([showToCreate], { session });
        createdShow = created;
      });
    } finally {
      await session.endSession();
    }
    if (!createdShow) throw new Error("Show scheduling transaction did not complete");
    return createdShow;
  }

  return await ShowModel.create(showToCreate);
};

export const updateShow = async (
  showId: string,
  patch: Partial<IShow> & { screenId?: string },
) => {
  if (!Types.ObjectId.isValid(showId)) throw createHttpError(400, "Invalid show");
  const show = await ShowModel.findById(showId);
  if (!show) throw createHttpError(404, "Show not found");
  if (await BookingModel.exists({ showId: show._id })) {
    throw createHttpError(409, "A show referenced by a booking cannot be edited");
  }

  const { screenId: requestedScreenId, ...showPatch } = patch;
  const movieId = patch.movie?.toString() ?? show.movie.toString();
  const theaterId = patch.theater?.toString() ?? show.theater.toString();
  const [movie, theater] = await Promise.all([
    MovieModel.findOne({ _id: movieId, status: { $ne: "INACTIVE" } }),
    TheaterModel.findOne({ _id: theaterId, status: { $ne: "INACTIVE" } }),
  ]);
  if (!movie || !theater) {
    throw createHttpError(404, "Active movie and theatre are required");
  }

  const screenId = requestedScreenId ?? patch.screen?.toString() ?? show.screen?.toString();
  const screen = screenId
    ? await ScreenModel.findOne({
        _id: screenId,
        theater: theater._id,
        status: { $ne: "INACTIVE" },
      })
    : null;
  if (screenId && !screen) {
    throw createHttpError(404, "Active screen not found for this theatre");
  }

  const updated = {
    ...show.toObject(),
    ...showPatch,
    movie: new Types.ObjectId(movie._id),
    theater: new Types.ObjectId(theater._id),
    location: theater.location,
    screen: screen ? new Types.ObjectId(screen._id) : undefined,
    startTime: patch.startTime ?? show.startTime,
    date: patch.date ?? show.date,
  };
  if (screen && screen._id.toString() !== show.screen?.toString()) {
    const hasReservedSeats = show.seatLayout.some((row) =>
      row.seats.some((seat) => seat.status !== "AVAILABLE"),
    );
    if (hasReservedSeats) {
      throw createHttpError(409, "A screen cannot be changed after seats are reserved");
    }
    updated.seatLayout = createScreenSeatLayout(screen.rows, patch.priceMap ?? show.priceMap);
  } else if (patch.priceMap) {
    updated.seatLayout = show.seatLayout.map((row) => {
      const price = patch.priceMap?.[row.type];
      return typeof price === "number" ? { ...row, price } : row;
    });
  }

  Object.assign(show, updated);
  if (screen) {
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const screenWrite = await ScreenModel.updateOne(
          { _id: screen._id, status: { $ne: "INACTIVE" } },
          { $inc: { scheduleRevision: 1 } },
          { session },
        );
        if (screenWrite.matchedCount !== 1) {
          throw createHttpError(409, "The selected screen is no longer active");
        }
        await assertNoScreenConflict(updated, movie.duration, showId, session);
        await show.save({ session });
      });
    } finally {
      await session.endSession();
    }
  } else {
    await show.save();
  }
  return show;
};

export const deleteShow = async (showId: string) => {
  if (!Types.ObjectId.isValid(showId)) throw createHttpError(400, "Invalid show");
  const show = await ShowModel.findById(showId);
  if (!show) throw createHttpError(404, "Show not found");
  if (await BookingModel.exists({ showId: show._id })) {
    throw createHttpError(409, "A show referenced by a booking cannot be deleted");
  }
  await show.deleteOne();
};

export const setShowStatus = async (
  showId: string,
  status: "SCHEDULED" | "CANCELLED",
) => {
  if (!Types.ObjectId.isValid(showId)) throw createHttpError(400, "Invalid show");
  const show = await ShowModel.findById(showId);
  if (!show) throw createHttpError(404, "Show not found");
  if (await BookingModel.exists({ showId: show._id })) {
    throw createHttpError(409, "A show referenced by a booking cannot be cancelled or rescheduled");
  }
  if (status === "SCHEDULED") {
    if (!show.screen) throw createHttpError(409, "Assign an active screen before rescheduling this show");
    const [movie, theater, screen] = await Promise.all([
      MovieModel.findOne({ _id: show.movie.toString(), status: { $ne: "INACTIVE" } }),
      TheaterModel.findOne({ _id: show.theater.toString(), status: { $ne: "INACTIVE" } }),
      ScreenModel.findOne({ _id: show.screen.toString(), status: { $ne: "INACTIVE" } }),
    ]);
    if (!movie || !theater || !screen) {
      throw createHttpError(409, "Active movie, theatre, and screen are required to reschedule");
    }
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const screenWrite = await ScreenModel.updateOne(
          { _id: screen._id, status: { $ne: "INACTIVE" } },
          { $inc: { scheduleRevision: 1 } },
          { session },
        );
        if (screenWrite.matchedCount !== 1) {
          throw createHttpError(409, "The selected screen is no longer active");
        }
        if (await BookingModel.exists({ showId: show._id }).session(session)) {
          throw createHttpError(409, "A show referenced by a booking cannot be rescheduled");
        }
        await assertNoScreenConflict(show, movie.duration, showId, session);
        show.status = status;
        await show.save({ session });
      });
    } finally {
      await session.endSession();
    }
    return show;
  }
  show.status = status;
  await show.save();
  return show;
};

export const updateScreenStatus = async (screenId: string, status: "ACTIVE" | "INACTIVE") => {
  if (!Types.ObjectId.isValid(screenId)) throw createHttpError(400, "Invalid screen");
  const screen = await ScreenModel.findById(screenId);
  if (!screen) throw createHttpError(404, "Screen not found");
  if (status === "INACTIVE") {
    const scheduledShows = await ShowModel.find({
      screen: screen._id,
      status: { $ne: "CANCELLED" },
    }).select("date");
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const hasFutureShow = scheduledShows.some((show) => {
      const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(show.date);
      if (!match) return true;
      const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
      const showDate = new Date(Date.UTC(year, month - 1, day));
      if (showDate.getUTCDate() !== day || showDate.getUTCMonth() !== month - 1) return true;
      return showDate >= today;
    });
    if (hasFutureShow) {
      throw createHttpError(409, "A screen with scheduled shows cannot be deactivated");
    }
  }
  screen.status = status;
  await screen.save();
  return screen;
};
//2. get shows by movie date and location
export const getShowsByMovieDateLocation = async (
  movieId: string,
  date: string,
  state: string
) => {
  if (!Types.ObjectId.isValid(movieId)) {
    throw createHttpError(400, "Invalid movie");
  }
  if (!state.trim()) {
    throw createHttpError(400, "State is required");
  }

  const query: any = {
    movie: new Types.ObjectId(movieId),
    status: { $ne: "CANCELLED" },
  };

  if (date) {
    query.date = date;
  }

  const [movie, activeTheaters] = await Promise.all([
    MovieModel.findOne({ _id: movieId, status: { $ne: "INACTIVE" } }),
    TheaterModel.find({
      state: { $regex: new RegExp(escapeRegExp(state.trim()), "i") },
      status: { $ne: "INACTIVE" },
    }).select("_id"),
  ]);
  if (!movie) throw createHttpError(404, "Movie not found");
  query.theater = { $in: activeTheaters.map((theater) => theater._id) };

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

  const show = await ShowModel.findById(showId);
  if (!show || show.status === "CANCELLED") {
    throw createHttpError(404, "Show not found");
  }
  const [movie, theater] = await Promise.all([
    MovieModel.findOne({ _id: show.movie.toString(), status: { $ne: "INACTIVE" } }),
    TheaterModel.findOne({ _id: show.theater.toString(), status: { $ne: "INACTIVE" } }),
  ]);
  if (!movie || !theater) throw createHttpError(404, "Show not found");
  return show.populate("movie theater");
};

//4. update seat status
export const updateSeatStatus = async (
  showId: mongoose.Types.ObjectId,
  seats: string[],
  status: "AVAILABLE" | "BOOKED" | "BLOCKED",
  session: ClientSession
) => {
  
  const show = await ShowModel.findById(showId).session(session);
  if(!show || show.status === "CANCELLED") {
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


