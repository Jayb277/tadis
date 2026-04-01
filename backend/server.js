require("dotenv").config();

const http = require("http");
const path = require("path");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");

const { connectMongo } = require("./config/db");

// routes
const authRoutes = require("./src/routes/authRoutes");
const sensorRoutes = require("./src/routes/sensorRoutes");
const alertRoutes = require("./src/routes/alertRoutes");
const citizenRoutes = require("./src/routes/citizenRoutes");
const commissionerRoutes = require("./src/routes/commissionerRoutes");
const dashboardRoutes = require("./src/routes/dashboardRoutes");

const { startEscalationJob } = require("./src/services/escalationService");

const app = express();
const httpServer = http.createServer(app);

// Supports either wildcard or comma-separated allowed origins.
const CORS_ORIGINS = (process.env.CORS_ORIGINS || "*")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin: CORS_ORIGINS.includes("*") ? "*" : CORS_ORIGINS,
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "2mb" }));

app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    service: "Drainage Dashboard Backend",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", authRoutes);
app.use("/api", sensorRoutes);
app.use("/api", alertRoutes);
app.use("/api", citizenRoutes);
app.use("/api", commissionerRoutes);
app.use("/api", dashboardRoutes);

// Serve frontend in production mode.
if (process.env.NODE_ENV === "production") {
  const frontendDistPath = path.resolve(__dirname, "..", "frontend", "dist");
  app.use(express.static(frontendDistPath));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path === "/health") {
      return next();
    }
    return res.sendFile(path.join(frontendDistPath, "index.html"));
  });
}

app.use((req, _res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
});

app.use((err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal server error";

  if (statusCode >= 500) {
    console.error("[UNHANDLED_ERROR]", err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.details ? { details: err.details } : {}),
    ...(process.env.NODE_ENV !== "production" ? { stack: err.stack } : {}),
  });
});

// Socket server shares the same HTTP server/port as Express.
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGINS.includes("*") ? "*" : CORS_ORIGINS,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  },
});

io.on("connection", (socket) => {
  console.log(`[SOCKET] client connected: ${socket.id}`);

  socket.on("join:ward", (wardNumber) => {
    if (wardNumber !== undefined && wardNumber !== null) {
      socket.join(`ward:${wardNumber}`);
    }
  });

  socket.on("leave:ward", (wardNumber) => {
    if (wardNumber !== undefined && wardNumber !== null) {
      socket.leave(`ward:${wardNumber}`);
    }
  });

  socket.on("join:commissioner", () => {
    socket.join("commissioner");
  });

  socket.on("disconnect", () => {
    console.log(`[SOCKET] client disconnected: ${socket.id}`);
  });
});

app.set("io", io);

startEscalationJob({ io });

const MONGO_URI = process.env.MONGO_URI;
const PORT = Number(process.env.PORT || 5000);

let shuttingDown = false;

const connectDbAndStartServer = async () => {
  try {
    await connectMongo(MONGO_URI);
    console.log("[DB] Connected to MongoDB");

    httpServer.listen(PORT, () => {
      console.log(`[SERVER] backend listening on port ${PORT}`);
    });
  } catch (error) {
    console.error("[STARTUP_ERROR] Failed to initialize server", error);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  console.log(`[SHUTDOWN] Received ${signal}. Closing resources...`);

  const forceTimeout = setTimeout(() => {
    console.error("[SHUTDOWN] Force exit timeout reached");
    process.exit(1);
  }, 10000);
  forceTimeout.unref();

  try {
    await new Promise((resolve, reject) => {
      httpServer.close((error) => (error ? reject(error) : resolve()));
    });
    console.log("[SHUTDOWN] HTTP server closed");

    const mongoose = require("mongoose");
    await mongoose.connection.close(false);
    console.log("[SHUTDOWN] MongoDB connection closed");

    process.exit(0);
  } catch (error) {
    console.error("[SHUTDOWN_ERROR]", error);
    process.exit(1);
  }
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

process.on("unhandledRejection", (reason) => {
  console.error("[UNHANDLED_REJECTION]", reason);
  shutdown("UNHANDLED_REJECTION");
});

process.on("uncaughtException", (error) => {
  console.error("[UNCAUGHT_EXCEPTION]", error);
  shutdown("UNCAUGHT_EXCEPTION");
});

connectDbAndStartServer();

