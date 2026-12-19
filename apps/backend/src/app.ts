import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import router from "./routes";
import { globalErrorHandler } from "./middlewares/error.middleware";
import { config } from "./config/config";

const app = express();

if (config.nodeEnv === "production") {
  app.set("trust proxy", 1);
}

app.use(
  cors({
    credentials: true,
    origin: config.frontendOrigins,
  })
);
app.use(cookieParser());
app.use(express.json());

app.get("/healthz", (_, res) => {
  res.status(200).json({ status: "ok" });
});

app.get("/", (_, res) => {
  res.json({
    message: "Welcome to BookMyScreen API",
  });
});

// ALL ROUTES
app.use("/api/v1/", router);

// Global error handler (MUST be after all routes)
app.use(globalErrorHandler);

export default app;