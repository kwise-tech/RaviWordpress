import pino, { LoggerOptions } from 'pino';
import { env, isDevelopment } from './env';

const options: LoggerOptions = isDevelopment
  ? {
      level: env.logLevel,
      transport: {
        target: 'pino-pretty',
        options: {
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      },
    }
  : { level: env.logLevel };

export const logger = pino(options);

export default logger;
