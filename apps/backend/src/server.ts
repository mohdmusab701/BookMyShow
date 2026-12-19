import { Server } from "socket.io";
import app from "./app";
import { config } from "./config/config";
import connectDB from "./config/db";
import "./config/redis";
import http from "http";
import { registerSocketHandlers } from "./socket/sockethandlers";
import * as TokenService from "./modules/auth/token.service";

const startServer = async () => {
  const port = config.port;

  // Connet to database
  await connectDB();

  // Create HTTP server from Express app
  const httpServer = http.createServer(app);

  // Create socket.io server
  const io = new Server(httpServer, {
    cors: {
      origin: config.frontendOrigins,
      methods: ["GET", "POST"],
      credentials: true,
    },
    allowRequest: (request, callback) => {
      const origin = request.headers.origin;
      callback(null, typeof origin === "string" && config.frontendOrigins.includes(origin));
    },
  });

  io.use((socket, next) => {
    const cookieHeader = socket.handshake.headers.cookie || "";
    const accessToken = cookieHeader
      .split(";")
      .map((cookie) => cookie.trim())
      .find((cookie) => cookie.startsWith("accessToken="))
      ?.slice("accessToken=".length);

    if (!accessToken) {
      return next(new Error("Authentication required"));
    }

    try {
      const decoded = TokenService.verifyAccessToken(accessToken);
      const userId =
        typeof decoded === "string" ? undefined : decoded["_id"];
      if (typeof userId !== "string" || !userId) {
        return next(new Error("Authentication required"));
      }

      socket.data.userId = userId;
      next();
    } catch {
      next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    console.log("✅ User connected: ", socket.id);
    registerSocketHandlers(socket, io);

    socket.on("disconnect", (reason) => {
      console.log("❌ User disconnected: ", socket.id, "Reason", reason);
    });

  });

  httpServer.listen(port, () => {
    console.log(`Listening on port: ${port}`);
  });
};

startServer();