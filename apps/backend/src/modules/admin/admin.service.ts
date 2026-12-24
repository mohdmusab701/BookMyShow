import { Types } from "mongoose";
import createHttpError from "http-errors";
import { escapeRegExp } from "../../utils";
import { MovieModel } from "../movie/movie.model";
import { TheaterModel } from "../theater/theater.model";
import { ShowModel } from "../show/show.model";
import { ScreenModel } from "../screen/screen.model";
import { UserModel } from "../user/user.model";
import BookingModel from "../booking/booking.model";
import { AdminAuditLogModel } from "./admin-audit.model";
import { IScreen } from "../screen/screen.interface";
import { IShow } from "../show/show.interface";
import * as ShowService from "../show/show.service";
import { MovieInput } from "../movie/movie.validation";
import { TheaterInput } from "../theater/theater.validation";

export interface AdminPageQuery {
  page: number;
  limit: number;
  search?: string;
  status?: string;
  date?: string;
  movieId?: string;
  theaterId?: string;
}

const pageResult = <T>(items: T[], total: number, page: number, limit: number) => ({
  items,
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

const searchRegex = (search?: string) =>
  search ? new RegExp(escapeRegExp(search.trim()), "i") : undefined;

export const getEntityStatusFilter = (status?: string): Record<string, unknown> => {
  if (status === "ACTIVE") return { status: { $ne: "INACTIVE" } };
  if (status === "INACTIVE") return { status: "INACTIVE" };
  return {};
};

const hasUpcomingShows = async (filter: { movie?: string; theater?: string }) => {
  const shows = await ShowModel.find({
    ...filter,
    status: { $ne: "CANCELLED" },
  }).select("date");
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return shows.some((show) => {
    const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(show.date);
    if (!match) return true;
    const [day, month, year] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1) return true;
    return date >= today;
  });
};

export const getOverview = async (days: number) => {
  const end = new Date();
  end.setUTCHours(23, 59, 59, 999);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - days + 1);
  start.setUTCHours(0, 0, 0, 0);

  const [
    movies,
    theaters,
    screens,
    shows,
    users,
    bookings,
    confirmedBookings,
    dailyBookings,
    popularMovies,
    popularTheaters,
  ] = await Promise.all([
    MovieModel.countDocuments({ status: { $ne: "INACTIVE" } }),
    TheaterModel.countDocuments({ status: { $ne: "INACTIVE" } }),
    ScreenModel.countDocuments({ status: { $ne: "INACTIVE" } }),
    ShowModel.countDocuments({ status: { $ne: "CANCELLED" }, date: { $ne: "" } }),
    UserModel.countDocuments(),
    BookingModel.countDocuments({ bookingDateTime: { $gte: start, $lte: end } }),
    BookingModel.aggregate([
      { $match: { status: "CONFIRMED", bookingDateTime: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: { $sum: "$bookingFee.total" },
        },
      },
    ]),
    BookingModel.aggregate([
      { $match: { bookingDateTime: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$bookingDateTime", timezone: "UTC" } },
          bookings: { $sum: 1 },
          confirmed: { $sum: { $cond: [{ $eq: ["$status", "CONFIRMED"] }, 1, 0] } },
          revenue: {
            $sum: {
              $cond: [{ $eq: ["$status", "CONFIRMED"] }, "$bookingFee.total", 0],
            },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    BookingModel.aggregate([
      { $match: { status: "CONFIRMED", bookingDateTime: { $gte: start, $lte: end } } },
      {
        $lookup: {
          from: "shows",
          localField: "showId",
          foreignField: "_id",
          as: "show",
        },
      },
      { $unwind: "$show" },
      {
        $group: {
          _id: "$show.movie",
          bookings: { $sum: 1 },
          revenue: { $sum: "$bookingFee.total" },
        },
      },
      { $sort: { bookings: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "movies",
          localField: "_id",
          foreignField: "_id",
          as: "movie",
        },
      },
      { $unwind: "$movie" },
      {
        $project: {
          _id: 0,
          movieId: "$_id",
          title: "$movie.title",
          posterUrl: "$movie.posterUrl",
          bookings: 1,
          revenue: 1,
        },
      },
    ]),
    BookingModel.aggregate([
      { $match: { status: "CONFIRMED", bookingDateTime: { $gte: start, $lte: end } } },
      {
        $lookup: {
          from: "shows",
          localField: "showId",
          foreignField: "_id",
          as: "show",
        },
      },
      { $unwind: "$show" },
      {
        $group: {
          _id: "$show.theater",
          bookings: { $sum: 1 },
          revenue: { $sum: "$bookingFee.total" },
        },
      },
      { $sort: { bookings: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "theaters",
          localField: "_id",
          foreignField: "_id",
          as: "theater",
        },
      },
      { $unwind: "$theater" },
      {
        $project: {
          _id: 0,
          theaterId: "$_id",
          name: "$theater.name",
          city: "$theater.city",
          bookings: 1,
          revenue: 1,
        },
      },
    ]),
  ]);

  const byDay = new Map(
    dailyBookings.map((item: { _id: string }) => [item._id, item]),
  );
  const trend = Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(start.getUTCDate() + index);
    const key = date.toISOString().slice(0, 10);
    return byDay.get(key) ?? { _id: key, bookings: 0, confirmed: 0, revenue: 0 };
  });
  const paymentTotals = confirmedBookings[0] ?? { count: 0, revenue: 0 };

  return {
    period: { start, end, days },
    counts: { movies, theaters, screens, shows, users, bookings },
    capturedPayments: {
      count: paymentTotals.count,
      revenue: paymentTotals.revenue,
    },
    bookingTrend: trend,
    popularMovies,
    popularTheaters,
  };
};

export const listMovies = async (query: AdminPageQuery) => {
  const filter: Record<string, unknown> = {};
  const regex = searchRegex(query.search);
  if (regex) filter.title = regex;
  Object.assign(filter, getEntityStatusFilter(query.status));
  const [items, total] = await Promise.all([
    MovieModel.find(filter).sort({ updatedAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    MovieModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const createMovie = async (data: MovieInput) => MovieModel.create(data);

export const updateMovie = async (
  movieId: string,
  patch: Partial<MovieInput>,
) => {
  if (!Types.ObjectId.isValid(movieId)) throw createHttpError(400, "Invalid movie");
  if (!await MovieModel.exists({ _id: movieId })) throw createHttpError(404, "Movie not found");
  if (patch.duration && (await MovieModel.findById(movieId))?.duration !== patch.duration) {
    if (await hasUpcomingShows({ movie: movieId })) {
      throw createHttpError(409, "A movie duration cannot change while it has scheduled shows");
    }
  }
  const movie = await MovieModel.findByIdAndUpdate(movieId, patch, {
    new: true,
    runValidators: true,
  });
  if (!movie) throw createHttpError(404, "Movie not found");
  return movie;
};

export const setMovieStatus = async (movieId: string, status: "ACTIVE" | "INACTIVE") => {
  if (!Types.ObjectId.isValid(movieId)) throw createHttpError(400, "Invalid movie");
  if (status === "INACTIVE" && await hasUpcomingShows({ movie: movieId })) {
    throw createHttpError(409, "A movie with scheduled shows cannot be archived");
  }
  const movie = await MovieModel.findByIdAndUpdate(movieId, { status }, { new: true });
  if (!movie) throw createHttpError(404, "Movie not found");
  return movie;
};

export const listTheaters = async (query: AdminPageQuery) => {
  const regex = searchRegex(query.search);
  const filter: Record<string, unknown> = {};
  if (regex) filter.$or = [{ name: regex }, { city: regex }, { state: regex }, { location: regex }];
  Object.assign(filter, getEntityStatusFilter(query.status));
  const [items, total] = await Promise.all([
    TheaterModel.find(filter).sort({ updatedAt: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    TheaterModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const createTheater = async (data: TheaterInput) => TheaterModel.create(data);

export const updateTheater = async (
  theaterId: string,
  patch: Partial<TheaterInput>,
) => {
  if (!Types.ObjectId.isValid(theaterId)) throw createHttpError(400, "Invalid theatre");
  const previous = await TheaterModel.findById(theaterId);
  if (!previous) throw createHttpError(404, "Theatre not found");
  const theater = await TheaterModel.findByIdAndUpdate(theaterId, patch, {
    new: true,
    runValidators: true,
  });
  if (!theater) throw createHttpError(404, "Theatre not found");
  if (patch.location && patch.location !== previous.location) {
    await ShowModel.updateMany({ theater: previous._id }, { location: patch.location });
  }
  return theater;
};

export const setTheaterStatus = async (
  theaterId: string,
  status: "ACTIVE" | "INACTIVE",
) => {
  if (!Types.ObjectId.isValid(theaterId)) throw createHttpError(400, "Invalid theatre");
  if (status === "INACTIVE" && await hasUpcomingShows({ theater: theaterId })) {
    throw createHttpError(409, "A theatre with scheduled shows cannot be deactivated");
  }
  const theater = await TheaterModel.findByIdAndUpdate(theaterId, { status }, { new: true });
  if (!theater) throw createHttpError(404, "Theatre not found");
  return theater;
};

export const listScreens = async (query: AdminPageQuery) => {
  const filter: Record<string, unknown> = {};
  const regex = searchRegex(query.search);
  if (regex) filter.name = regex;
  if (query.theaterId && Types.ObjectId.isValid(query.theaterId)) {
    filter.theater = new Types.ObjectId(query.theaterId);
  } else if (query.theaterId) {
    throw createHttpError(400, "Invalid theatre");
  }
  Object.assign(filter, getEntityStatusFilter(query.status));
  const [items, total] = await Promise.all([
    ScreenModel.find(filter)
      .populate("theater", "name city state")
      .sort({ updatedAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ScreenModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const createScreen = async (screen: Omit<IScreen, "theater"> & { theater: string }) => {
  const theater = await TheaterModel.findOne({
    _id: screen.theater,
    status: { $ne: "INACTIVE" },
  });
  if (!theater) throw createHttpError(404, "Active theatre not found");
  return ScreenModel.create({ ...screen, theater: theater._id });
};

export const setScreenStatus = async (
  screenId: string,
  status: "ACTIVE" | "INACTIVE",
) => {
  return ShowService.updateScreenStatus(screenId, status);
};

export const updateScreen = async (
  screenId: string,
  patch: Omit<Partial<IScreen>, "theater"> & { theater?: string },
) => {
  if (!Types.ObjectId.isValid(screenId)) throw createHttpError(400, "Invalid screen");
  const screen = await ScreenModel.findById(screenId);
  if (!screen) throw createHttpError(404, "Screen not found");
  const theaterId = patch.theater?.toString() ?? screen.theater.toString();
  const theater = await TheaterModel.findOne({
    _id: theaterId,
    status: { $ne: "INACTIVE" },
  });
  if (!theater) throw createHttpError(404, "Active theatre not found");
  if (patch.theater && patch.theater !== screen.theater.toString()) {
    if (await ShowModel.exists({ screen: screen._id })) {
      throw createHttpError(409, "A screen assigned to shows cannot be moved to another theatre");
    }
  }
  Object.assign(screen, patch, { theater: theater._id });
  await screen.save();
  return screen;
};

export const listShows = async (query: AdminPageQuery) => {
  const filter: Record<string, unknown> = {};
  if (query.date) filter.date = query.date;
  if (query.status === "SCHEDULED" || query.status === "CANCELLED") filter.status = query.status;
  const regex = searchRegex(query.search);
  if (regex) {
    const searchValue = query.search ?? "";
    const [movies, theaters] = await Promise.all([
      MovieModel.find({ title: regex }).select("_id").limit(100).lean(),
      TheaterModel.find({
        $or: [{ name: regex }, { city: regex }, { state: regex }],
      }).select("_id").limit(100).lean(),
    ]);
    filter.$or = [
      { movie: { $in: movies.map((movie) => movie._id) } },
      { theater: { $in: theaters.map((theater) => theater._id) } },
      { startTime: regex },
      { format: regex },
      ...(Types.ObjectId.isValid(searchValue)
        ? [{ _id: new Types.ObjectId(searchValue) }]
        : []),
    ];
  }
  for (const [field, value] of Object.entries({
    movie: query.movieId,
    theater: query.theaterId,
  })) {
    if (value) {
      if (!Types.ObjectId.isValid(value)) throw createHttpError(400, `Invalid ${field}`);
      filter[field] = new Types.ObjectId(value);
    }
  }
  const [items, total] = await Promise.all([
    ShowModel.find(filter)
      .populate("movie", "title posterUrl duration")
      .populate("theater", "name city state location")
      .populate("screen", "name")
      .sort({ date: 1, startTime: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ShowModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const createShow = async (data: {
  movie: string;
  theater: string;
  location: string;
  format: IShow["format"];
  audioType?: string;
  startTime: string;
  date: string;
  priceMap?: Record<string, number>;
  screenId: string;
}) => ShowService.createShow({
  ...data,
  movie: new Types.ObjectId(data.movie),
  theater: new Types.ObjectId(data.theater),
  priceMap: data.priceMap ?? {},
});

export const updateShow = async (
  showId: string,
  patch: {
    movie?: string;
    theater?: string;
    screenId?: string;
    location?: string;
    format?: IShow["format"];
    audioType?: string;
    startTime?: string;
    date?: string;
    priceMap?: Record<string, number>;
  },
) => {
  const { movie, theater, screenId, ...rest } = patch;
  return ShowService.updateShow(showId, {
    ...rest,
    ...(movie ? { movie: new Types.ObjectId(movie) } : {}),
    ...(theater ? { theater: new Types.ObjectId(theater) } : {}),
    ...(screenId ? { screenId } : {}),
  });
};

export const deleteShow = async (showId: string) => ShowService.deleteShow(showId);

export const setShowStatus = async (
  showId: string,
  status: "SCHEDULED" | "CANCELLED",
) => ShowService.setShowStatus(showId, status);

const getBookingFilter = async (query: AdminPageQuery) => {
  const filter: Record<string, unknown> = {};
  if (query.status && ["CONFIRMED", "FAILED", "CANCELLED"].includes(query.status)) {
    filter.status = query.status;
  }
  if (query.date) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(query.date)) {
      throw createHttpError(400, "Booking date must use YYYY-MM-DD");
    }
    const start = new Date(`${query.date}T00:00:00.000Z`);
    const end = new Date(`${query.date}T23:59:59.999Z`);
    if (Number.isNaN(start.getTime())) throw createHttpError(400, "Invalid date");
    filter.bookingDateTime = { $gte: start, $lte: end };
  }
  const regex = searchRegex(query.search);
  if (regex) {
    const matchingUsers = await UserModel.find({ $or: [{ email: regex }, { name: regex }] })
      .select("_id")
      .limit(100)
      .lean();
    filter.$or = [
      { bookingRef: regex },
      { paymentId: regex },
      { orderId: regex },
      { userId: { $in: matchingUsers.map((user) => user._id) } },
    ];
  }
  return filter;
};

export const listBookings = async (query: AdminPageQuery) => {
  const filter = await getBookingFilter(query);
  const [items, total] = await Promise.all([
    BookingModel.find(filter)
      .populate("userId", "name email")
      .populate({
        path: "showId",
        select: "date startTime format movie theater screen",
        populate: [
          { path: "movie", select: "title posterUrl" },
          { path: "theater", select: "name city state" },
          { path: "screen", select: "name" },
        ],
      })
      .sort({ bookingDateTime: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const listPayments = async (query: AdminPageQuery) => {
  const filter = await getBookingFilter({ ...query, status: "CONFIRMED" });
  const [items, total] = await Promise.all([
    BookingModel.find(filter)
      .select("bookingRef userId showId paymentId orderId paymentMethod bookingFee bookingDateTime")
      .populate("userId", "name email")
      .populate({
        path: "showId",
        select: "date startTime movie theater",
        populate: [
          { path: "movie", select: "title" },
          { path: "theater", select: "name city" },
        ],
      })
      .sort({ bookingDateTime: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    BookingModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const listUsers = async (query: AdminPageQuery) => {
  const filter: Record<string, unknown> = {};
  const regex = searchRegex(query.search);
  if (regex) filter.$or = [{ name: regex }, { email: regex }];
  if (query.status === "ACTIVE" || query.status === "SUSPENDED") filter.status = query.status;
  const [items, total] = await Promise.all([
    UserModel.find(filter)
      .select("name email phone role status activateUser createdAt")
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};

export const setUserStatus = async (
  userId: string,
  status: "ACTIVE" | "SUSPENDED",
  actorId: string,
) => {
  if (!Types.ObjectId.isValid(userId)) throw createHttpError(400, "Invalid user");
  if (userId === actorId) throw createHttpError(409, "You cannot suspend your own account");
  const user = await UserModel.findById(userId);
  if (!user) throw createHttpError(404, "User not found");
  if (user.role === "admin") throw createHttpError(403, "Administrator accounts cannot be suspended here");
  user.status = status;
  await user.save();
  return user;
};

export const listAuditLogs = async (query: AdminPageQuery) => {
  const regex = searchRegex(query.search);
  const filter = regex
    ? { $or: [{ actorEmail: regex }, { method: regex }, { path: regex }] }
    : {};
  const [items, total] = await Promise.all([
    AdminAuditLogModel.find(filter)
      .populate("actorId", "name email")
      .sort({ createdAt: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    AdminAuditLogModel.countDocuments(filter),
  ]);
  return pageResult(items, total, query.page, query.limit);
};
