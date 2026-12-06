/**
 * Process entry point: validate config → connect database → listen → handle shutdown.
 * This is the only file that starts a server, connects to MongoDB or calls process.exit().
 */
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { ConfigError, loadConfig } from './config/env.js';

let config;
try {
  config = loadConfig();
} catch (error) {
  if (error instanceof ConfigError) {
    console.error(error.message);
    console.error('\nCheck server/.env (copy it from .env.example) or your Render environment settings.');
    process.exit(1);
  }
  throw error;
}

try {
  await connectDatabase(config.mongoUri);
  console.log('Connected to MongoDB');
} catch (error) {
  // Never log the connection string: it contains the database password.
  console.error(`Could not connect to MongoDB: ${error.message}`);
  console.error('Check MONGODB_URI and, for Atlas, that your IP address is allowed under Network Access.');
  process.exit(1);
}

const app = createApp(config);

const server = app.listen(config.port, () => {
  console.log(`FreelanceFlow API listening on http://localhost:${config.port} (${config.nodeEnv})`);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${config.port} is already in use. Stop the other process or change PORT in .env.`);
  } else {
    console.error('Server failed to start:', error);
  }
  process.exit(1);
});

/**
 * Graceful shutdown. Render sends SIGTERM before replacing an instance (every
 * deploy); Ctrl+C sends SIGINT. We stop accepting new connections, let
 * in-flight requests finish, close the database connection, then exit. If that
 * takes longer than 10 s, we force the exit.
 */
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received, shutting down gracefully`);

  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
