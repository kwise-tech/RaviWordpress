import http from 'http';
import app from './app';
import { env } from './config/env';
import logger from './config/logger';

const server = http.createServer(app);

server.listen(env.port, () => {
  logger.info({ port: env.port }, 'Authyo BigCommerce app listening');
});

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Received shutdown signal');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
