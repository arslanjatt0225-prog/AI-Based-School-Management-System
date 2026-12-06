/**
 * Serverless-safe Mongoose connection singleton for Next.js App Router.
 * Caches the connection promise on globalThis to prevent socket exhaustion
 * across hot reloads and serverless function invocations (Netlify / Vercel / Cloud Run).
 */
import mongoose from 'mongoose';
import { getMongoDbName, isMongoConfigured } from './config';

mongoose.set('strictQuery', true);
mongoose.set('sanitizeFilter', true);

const globalCache = globalThis.__schoolproMongoose || {
  conn: null,
  promise: null,
};

if (!globalThis.__schoolproMongoose) {
  globalThis.__schoolproMongoose = globalCache;
}

export async function connectMongo() {
  if (!isMongoConfigured()) {
    throw new Error(
      'MongoDB Atlas is not configured yet. Set MONGODB_URI (and optionally MONGODB_DB_NAME) in server environment variables.'
    );
  }

  if (globalCache.conn && mongoose.connection.readyState === 1) {
    return globalCache.conn;
  }

  if (!globalCache.promise) {
    const uri = String(process.env.MONGODB_URI).trim();
    const dbName = getMongoDbName();

    globalCache.promise = mongoose
      .connect(uri, {
        dbName,
        bufferCommands: false,
        maxPoolSize: 10,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 8000,
        socketTimeoutMS: 30000,
        family: 4,
      })
      .then((instance) => instance)
      .catch((err) => {
        globalCache.promise = null;
        throw err;
      });
  }

  globalCache.conn = await globalCache.promise;
  return globalCache.conn;
}

export async function pingMongo() {
  if (!isMongoConfigured()) {
    return { connected: false, configured: false, latencyMs: null };
  }
  const start = Date.now();
  try {
    const conn = await connectMongo();
    await conn.connection.db.admin().command({ ping: 1 });
    return {
      connected: true,
      configured: true,
      dbName: conn.connection.name,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      connected: false,
      configured: true,
      latencyMs: Date.now() - start,
      error: err?.message || 'MongoDB ping failed',
    };
  }
}

export async function disconnectMongo() {
  if (globalCache.conn) {
    await mongoose.disconnect();
    globalCache.conn = null;
    globalCache.promise = null;
  }
}
