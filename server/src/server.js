import { env } from './config/env.js';
import app from './app.js';
import { prisma } from './config/database.js';

const MAX_PORT_RETRIES = 10;
let activeServer = null;
let isShuttingDown = false;

function startServer(port, attempt = 0) {
  const server = app.listen(port);
  activeServer = server;

  server.once('listening', () => {
    const address = server.address();
    const listeningPort = typeof address === 'object' && address ? address.port : port;
    console.log(`DevFlow API listening on http://localhost:${listeningPort}`);
  });

  server.once('error', async (error) => {
    if (
      error.code === 'EADDRINUSE' &&
      env.nodeEnv !== 'production' &&
      attempt < MAX_PORT_RETRIES &&
      port < 65535
    ) {
      const nextPort = port + 1;
      console.warn(`Port ${port} is already in use; retrying on port ${nextPort}...`);
      startServer(nextPort, attempt + 1);
      return;
    }

    console.error(`Failed to start DevFlow API on port ${port}: ${error.message}`);
    await prisma.$disconnect();
    process.exit(1);
  });
}

startServer(env.port);

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`${signal} received. Shutting down gracefully...`);
  if (!activeServer || !activeServer.listening) {
    await prisma.$disconnect();
    process.exit(0);
    return;
  }
  activeServer.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
