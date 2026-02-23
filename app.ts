import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/user.route.ts";
import iamgeRoutes from "./routes/image.route.ts";
import { connectDb } from "./db/connect.ts";
const app = express();
dotenv.config();

if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:3000",
    credentials: true,
  }),
);

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());
// app.use(express.urlencoded({ extended: true }));

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

app.use("/auth", authRoutes);
app.use("/images", iamgeRoutes);
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: `Route ${req.method} ${req.path} not found.`,
  });
});

async function start() {
  await connectDb(); // connect ONCE on startup
  app.listen(process.env.PORT || 3000, () => {
    console.log(
      `Server is running on http://localhost:${process.env.PORT || 3000}`,
    );
  });
}

start();

export default app;
