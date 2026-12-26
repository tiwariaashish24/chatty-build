import mongoose from "mongoose";

let connectionPromise = null;

const sanitizeErrorMessage = (error) =>
  String(error?.message || error).replace(
    /mongodb(?:\+srv)?:\/\/[^@\s]+@/gi,
    "mongodb://[redacted]@",
  );

/**
 * Returns a shared connection promise so concurrent requests and repeated
 * cold starts reuse a single mongoose.connect() call. The promise is reset
 * on failure so the next request can retry (useful on serverless where a
 * cold start may hit a transient network/DNS error).
 */
export const connectDB = () => {
  if (!process.env.MONGODB_URL) {
    return Promise.reject(new Error("MONGODB_URL is not configured"));
  }

  if (mongoose.connection.readyState === 1) {
    return Promise.resolve(mongoose.connection);
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGODB_URL, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
      })
      .then((connection) => {
        console.log("MongoDB Connected");
        return connection;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error("MongoDB connection failed:", sanitizeErrorMessage(error));
        throw error;
      });
  }

  return connectionPromise;
};

export const getDbReadyState = () => mongoose.connection.readyState;
