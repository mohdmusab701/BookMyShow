import { Socket, Server } from "socket.io";
import redis from "../config/redis";
import { ShowModel } from "../modules/show/show.model";
import { calculateBookingFee, getShowById } from "../modules/show/show.service";

const SHOW_ID_PATTERN = /^[a-f\d]{24}$/i;
const SEAT_ID_PATTERN = /^[A-Z][1-9]\d{0,1}$/;
const SEAT_LOCK_TTL_SECONDS = 300;

const LOCK_SEATS_SCRIPT = `
local unavailable = {}
for index = 1, #KEYS - 1 do
  local owner = redis.call("GET", KEYS[index + 1])
  if owner and owner ~= ARGV[1] then
    table.insert(unavailable, ARGV[index + 2])
  end
end
if #unavailable > 0 then
  return unavailable
end
for index = 1, #KEYS - 1 do
  redis.call("SET", KEYS[index + 1], ARGV[1], "EX", ARGV[2])
  redis.call("SADD", KEYS[1], ARGV[index + 2])
end
return {}
`;

const UNLOCK_SEATS_SCRIPT = `
local unlocked = {}
for index = 1, #KEYS - 1 do
  local owner = redis.call("GET", KEYS[index + 1])
  if owner == ARGV[1] then
    redis.call("DEL", KEYS[index + 1])
    redis.call("SREM", KEYS[1], ARGV[index + 1])
    table.insert(unlocked, ARGV[index + 1])
  elseif not owner then
    redis.call("SREM", KEYS[1], ARGV[index + 1])
  end
end
return unlocked
`;

const isValidSeatRequest = (showId: unknown, seatIds: unknown): seatIds is string[] =>
  typeof showId === "string" &&
  SHOW_ID_PATTERN.test(showId) &&
  Array.isArray(seatIds) &&
  seatIds.length > 0 &&
  seatIds.every((seatId) => typeof seatId === "string" && SEAT_ID_PATTERN.test(seatId)) &&
  new Set(seatIds).size === seatIds.length;

export const registerSocketHandlers = (socket: Socket, io: Server) => {
  socket.on("join-show", async ({ showId } = {}, acknowledge) => {
    const respond = typeof acknowledge === "function" ? acknowledge : () => {};
    if (typeof showId !== "string" || !SHOW_ID_PATTERN.test(showId)) {
      respond({ success: false, message: "Invalid show" });
      return;
    }

    try {
      const showExists = await ShowModel.exists({
        _id: showId,
        status: { $ne: "CANCELLED" },
      });
      if (!showExists) {
        socket.emit("seat-lock-error", { message: "Show not found" });
        respond({ success: false, message: "Show not found" });
        return;
      }
      await getShowById(showId);

      const previousShowId = socket.data.showId;
      if (previousShowId && previousShowId !== showId) {
        socket.leave(previousShowId);
      }
      socket.join(showId);
      socket.data.showId = showId;

      const lockedSeatsKey = `locked-seats:{${showId}}`;
      const lockedSeats = await redis.smembers(lockedSeatsKey);
      const activeLockedSeats: string[] = [];

      for (const seatId of lockedSeats) {
        const exists = await redis.exists(`seat-lock:{${showId}}:${seatId}`);
        if (exists) {
          activeLockedSeats.push(seatId);
        } else {
          await redis.srem(lockedSeatsKey, seatId);
        }
      }

      socket.emit("locked-seats-initials", { seatIds: activeLockedSeats });
      respond({ success: true });
    } catch (error) {
      console.error("Could not load seat locks", error);
      socket.emit("seat-lock-error", { message: "Could not load seat availability" });
      respond({ success: false, message: "Could not load seat availability" });
    }
  });

  socket.on("leave-show", ({ showId } = {}) => {
    if (typeof showId !== "string" || !SHOW_ID_PATTERN.test(showId)) {
      return;
    }

    socket.leave(showId);
    if (socket.data.showId === showId) {
      delete socket.data.showId;
    }
  });

  socket.on("lock-seats", async (request = {}, acknowledge) => {
    const respond = typeof acknowledge === "function" ? acknowledge : () => {};
    const { showId, seatIds } = request;
    const userId = socket.data.userId;

    if (!userId) {
      respond({
        success: false,
        code: "AUTH_REQUIRED",
        message: "Please log in to reserve seats",
      });
      return;
    }

    if (!isValidSeatRequest(showId, seatIds) || !socket.rooms.has(showId)) {
      respond({ success: false, message: "Invalid seat lock request" });
      return;
    }

    try {
      const show = await ShowModel.findById(showId);
      if (!show || show.status === "CANCELLED") {
        respond({ success: false, message: "Show not found" });
        return;
      }
      await getShowById(showId);
      calculateBookingFee(show, seatIds);

      const result = await redis.eval(
        LOCK_SEATS_SCRIPT,
        1 + seatIds.length,
        `locked-seats:{${showId}}`,
        ...seatIds.map((seatId) => `seat-lock:{${showId}}:${seatId}`),
        userId,
        String(SEAT_LOCK_TTL_SECONDS),
        ...seatIds
      );
      const unavailable = Array.isArray(result) ? result as string[] : [];
      if (unavailable.length > 0) {
        respond({
          success: false,
          unavailable,
          message: `Seats already locked: ${unavailable.join(", ")}`,
        });
        return;
      }

      io.to(showId).emit("seat-locked", { showId, seatIds });
      respond({
        success: true,
        expiresAt: Date.now() + SEAT_LOCK_TTL_SECONDS * 1000,
      });
    } catch (error) {
      console.error("Could not lock seats", error);
      respond({ success: false, message: "Could not reserve these seats" });
    }
  });

  socket.on("unlock-seats", async ({ showId, seatIds } = {}) => {
    const userId = socket.data.userId;
    if (!userId || !isValidSeatRequest(showId, seatIds)) {
      return;
    }

    try {
      const result = await redis.eval(
        UNLOCK_SEATS_SCRIPT,
        1 + seatIds.length,
        `locked-seats:{${showId}}`,
        ...seatIds.map((seatId) => `seat-lock:{${showId}}:${seatId}`),
        userId,
        ...seatIds
      );
      const unlocked = Array.isArray(result) ? result as string[] : [];
      if (unlocked.length > 0) {
        io.to(showId).emit("seat-unlocked", { showId, seatIds: unlocked });
      }
    } catch (error) {
      console.error("Could not unlock seats", error);
      socket.emit("seat-lock-error", { message: "Could not release seat reservation" });
    }
  });
};
