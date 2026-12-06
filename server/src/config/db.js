import mongoose from 'mongoose';

// Only fields defined in a schema can be used in query filters; anything else
// is silently dropped. Together with strict zod validation of every request,
// this keeps user input from shaping queries in unexpected ways.
mongoose.set('strictQuery', true);

const STATES = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

/** Connects to MongoDB. Throws if the server can't be reached within 10 s. */
export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  return mongoose.connection;
}

export function disconnectDatabase() {
  return mongoose.disconnect();
}

/** Human-readable connection state, reported by GET /api/health. */
export function databaseStatus() {
  return STATES[mongoose.connection.readyState] ?? 'unknown';
}
