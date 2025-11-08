import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const toInt = (value: string | undefined, fallback: number): number => {
  if (!value) {
    return fallback;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const resolveList = (value: string | undefined): string[] => {
  if (!value) {
    return [];
  }
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const defaultDbPath = path.resolve(__dirname, '../../storage/ravi_bigcommerce.sqlite');

export const env = {
  nodeEnv: (process.env.NODE_ENV ?? 'development').toLowerCase(),
  port: toInt(process.env.PORT, 3001),
  appUrl: process.env.APP_URL ?? '',
  clientId: process.env.CLIENT_ID ?? '',
  clientSecret: process.env.CLIENT_SECRET ?? '',
  appSecret: process.env.APP_SECRET ?? '',
  sessionSecret: process.env.SESSION_SECRET ?? '',
  dbPath: process.env.DB_PATH ?? defaultDbPath,
  authyoBaseUrl: process.env.AUTHYO_BASE_URL ?? 'https://app.authyo.io/api/v1',
  logLevel: process.env.LOG_LEVEL ?? 'info',
  defaultChannelId: toInt(process.env.DEFAULT_CHANNEL_ID, 1),
  allowOrigins: resolveList(process.env.ALLOW_ORIGINS),
};

export const isProduction = env.nodeEnv === 'production';
export const isTest = env.nodeEnv === 'test';
export const isDevelopment = env.nodeEnv === 'development';

if (!env.clientId || !env.clientSecret || !env.appSecret) {
  // eslint-disable-next-line no-console
  console.warn(
    '[env] CLIENT_ID, CLIENT_SECRET, and APP_SECRET should be configured via environment variables.',
  );
}
