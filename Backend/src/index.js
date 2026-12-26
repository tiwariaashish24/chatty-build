import express from "express";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";

import authRoutes from "./routes/auth.route.js";
import messageRoutes from "./routes/message.route.js";
import roomRoutes from "./routes/room.route.js";
import userRoutes from "./routes/user.route.js";
import uploadRoutes from "./routes/upload.route.js";
import { connectDB, getDbReadyState } from "./lib/db.js";
import { parseCookieHeader } from "./lib/util.js";
import User from "./models/user.model.js";
import Room from "./models/room.model.js";
import { registerCallHandlers } from "./socket/call.handler.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT;

const server = createServer(app);

// Socket.IO shares the /api namespace so a single Vercel Function (api/*)
// serves both REST and realtime traffic. Clients must use the websocket
// transport (HTTP long-polling cannot survive serverless invocations).
// NOTE: no dots in this path — Vercel's edge treats dotted last segments
// (e.g. /api/socket.io/) as static files and 404s before rewrites run.
const SOCKET_PATH = "/api/realtime";
const io = new Server(server, {
  path: SOCKET_PATH,
  cors: {
    origin: (process.env.FRONTEND_URL || "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    methods: ["GET", "POST"],
    credentials: true,
  },
});

app.set("trust proxy", 1);
app.use(express.json());
app.use(cookieParser());

// CORS + CSRF origin guard. Required when the frontend and backend are
// deployed to different origins (separate Vercel projects/domains).
// FRONTEND_URL may contain multiple comma-separated origins.
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isAllowedOrigin = Boolean(origin) && allowedOrigins.includes(origin);

  if (isAllowedOrigin) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
    res.set("Access-Control-Allow-Credentials", "true");
    res.set("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  // CSRF guard: browsers always attach an Origin header to cross-site
  // mutations. Reject state-changing requests from disallowed origins so
  // SameSite=None session cookies cannot be abused cross-site.
  if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && origin && !isAllowedOrigin) {
    return res.status(403).json({ message: "Forbidden origin" });
  }

  return next();
});

// Kick off the DB connection at module load so it overlaps with the first
// request on cold starts. connectDB() caches the promise across invocations.
const dbReady = connectDB();
dbReady.catch(() => {
  // Failure is surfaced per-request by the gate below; this only prevents
  // an unhandled rejection from crashing the process.
});

// Once per cold start, clear stale online flags left by ungraceful restarts.
dbReady
  .then(() => User.updateMany({ isOnline: true }, { isOnline: false, status: "offline" }))
  .catch(() => {});

app.get("/api/health", (req, res) => {
  res.status(200).json({
    status: "ok",
    service: "chatty-backend",
    db: getDbReadyState(),
  });
});

// Gate all /api routes on an established MongoDB connection. Socket.IO
// handshakes are intercepted by engine.io before Express, so they are not
// affected; the socket auth middleware awaits connectDB() itself.
app.use("/api", async (req, res, next) => {
  try {
    await connectDB();
    return next();
  } catch {
    return res.status(503).json({ message: "Database unavailable" });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/message", messageRoutes);
app.use("/api/room", roomRoutes);
app.use("/api/user", userRoutes);
app.use("/api/upload", uploadRoutes);

app.set("io", io);

// Verify JWT cookie on every Socket.IO handshake so clients cannot spoof userId
io.use(async (socket, next) => {
  try {
    await connectDB();

    if (!process.env.JWT_SECRET) {
      return next(new Error("Server authentication is misconfigured"));
    }

    const cookies = parseCookieHeader(socket.handshake.headers?.cookie || "");
    const token = cookies.jwt;
    if (!token) {
      return next(new Error("Unauthorized - No token provided"));
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return next(new Error("Unauthorized - Invalid or expired token"));
    }

    if (!decoded?.userId) {
      return next(new Error("Unauthorized - Invalid token"));
    }

    const user = await User.findById(decoded.userId).select("_id passwordChangedAt").lean();
    if (!user) {
      return next(new Error("Unauthorized - User not found"));
    }

    if (
      user.passwordChangedAt &&
      typeof decoded.iat === "number" &&
      decoded.iat * 1000 < new Date(user.passwordChangedAt).getTime() - 1000
    ) {
      return next(new Error("Unauthorized - Please log in again"));
    }

    socket.userId = String(user._id);
    return next();
  } catch (error) {
    console.error("Socket authentication error:", error.message);
    return next(new Error("Unauthorized"));
  }
});

// Track active socket IDs per user so multi-tab sessions and late joiners stay in sync
const onlineUserSockets = new Map();
const getOnlineUserIds = () => Array.from(onlineUserSockets.keys());

const markSocketOnline = async (socket) => {
  const userId = socket.userId;
  if (!userId) return;

  socket.join(userId);

  let sockets = onlineUserSockets.get(userId);
  const wasOffline = !sockets || sockets.size === 0;
  if (!sockets) {
    sockets = new Set();
    onlineUserSockets.set(userId, sockets);
  }
  sockets.add(socket.id);

  // Always send the authoritative online list to the newly connected socket
  socket.emit("onlineUsers", getOnlineUserIds());

  if (wasOffline) {
    try {
      await User.findByIdAndUpdate(userId, {
        isOnline: true,
        status: "online",
        lastSeen: new Date(),
      });
    } catch (err) {
      console.error(`Failed to mark user ${userId} online:`, err.message);
    }

    io.emit("userOnline", { userId });
    console.log(`User ${userId} is now online`);
  }
};

io.on("connection", (socket) => {
  console.log("User connected:", socket.id, "user:", socket.userId);

  // Immediately register authenticated user presence on connection
  markSocketOnline(socket);

  // Keep compatibility with existing client emit, strictly ignoring untrusted payloads
  socket.on("userConnected", () => {
    markSocketOnline(socket);
  });

  socket.on("joinRoom", async (roomId) => {
    if (!roomId || !socket.userId) return;
    try {
      const room = await Room.findById(roomId).select("members").lean();
      if (!room) return;
      const isMember = room.members.some((memberId) => String(memberId) === socket.userId);
      if (!isMember) return;
      socket.join(String(roomId));
      console.log(`User ${socket.userId} joined room ${roomId}`);
    } catch (err) {
      console.error(`Failed to join room ${roomId}:`, err.message);
    }
  });

  socket.on("leaveRoom", (roomId) => {
    if (!roomId) return;
    socket.leave(String(roomId));
    console.log(`User ${socket.userId} left room ${roomId}`);
  });

  socket.on("typing", ({ roomId } = {}) => {
    if (!socket.userId) return;
    if (roomId) {
      socket.to(String(roomId)).emit("userTyping", { userId: socket.userId });
    } else {
      socket.broadcast.emit("userTyping", { userId: socket.userId });
    }
  });

  socket.on("stopTyping", ({ roomId } = {}) => {
    if (!socket.userId) return;
    if (roomId) {
      socket.to(String(roomId)).emit("userStoppedTyping", { userId: socket.userId });
    } else {
      socket.broadcast.emit("userStoppedTyping", { userId: socket.userId });
    }
  });

  socket.on("disconnect", async () => {
    const userId = socket.userId;
    if (userId) {
      const sockets = onlineUserSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUserSockets.delete(userId);
          try {
            await User.findByIdAndUpdate(userId, {
              isOnline: false,
              status: "offline",
              lastSeen: new Date(),
            });
          } catch (err) {
            console.error(`Failed to mark user ${userId} offline:`, err.message);
          }
          io.emit("userOffline", { userId });
          console.log(`User ${userId} is now offline`);
        }
      }
    }
    console.log("User disconnected:", socket.id);
  });
});

registerCallHandlers(io);

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    console.error("Server startup aborted. JWT_SECRET is not set in environment.");
    process.exitCode = 1;
    return;
  }

  try {
    await dbReady;
    server.listen(PORT || 8080, () => {
      console.log("server is running on PORT:" + (PORT || 8080));
    });
  } catch {
    console.error(
      "Server startup aborted. Check MONGODB_URL and allow this machine's IP in MongoDB Atlas Network Access.",
    );
    process.exitCode = 1;
  }
};

// Only bind a port when this file is executed directly (npm run dev / node).
// When imported by the Vercel Function (api/[...all].js) we must NOT listen —
// Vercel hands requests to the exported http.Server itself.
const invokedAsScript =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedAsScript) {
  startServer();
}

export { app, io, server, SOCKET_PATH };
export default server;
