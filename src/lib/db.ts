import mongoose from "mongoose";
import "@/models/User";
import "@/models/Community";
import "@/models/Membership";
import "@/models/Post";
import "@/models/Comment";
import "@/models/Vote";
import "@/models/ChatMessage";
import "@/models/AuditLog";
import "@/models/ModerationConfig";
import "@/models/ChatReport";
import "@/models/CustomEmoji";
import "@/models/DirectMessage";
import "@/models/NameChangeRequest";
import "@/models/SiteConfig";
import "@/models/Notification";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.mongooseCache ?? {
  conn: null,
  promise: null,
};

globalThis.mongooseCache = cached;

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error(
      "MONGODB_URI is not defined. Please add it to your .env.local or Vercel environment variables."
    );
  }

  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise || mongoose.connection.readyState === 0) {
    cached.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 8000,
      })
      .then((m) => m);
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    cached.conn = null;
    throw err;
  }

  return cached.conn;
}
