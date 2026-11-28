import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";

import urlRoutes from "./routes/url.js";
import userRoutes from "./routes/user.route.js";
import connectDB from "./connection.js";

dotenv.config();

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is not defined in environment variables");
  process.exit(1);
}

const app = express();

try {
  await connectDB();
} catch {
  process.exit(1);
}

app.use(express.json());
app.use(cookieParser());

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      if (
        process.env.NODE_ENV !== "production" &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

app.use("/url", urlRoutes);
app.use("/user", userRoutes);

app.get("/health", (req, res) => {
  res.json({ success: true, message: "server is running" });
});

const PORT = process.env.PORT || 8800;
app.listen(PORT, () => {
  console.log("server running at", PORT);
});
