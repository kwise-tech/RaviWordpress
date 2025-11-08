import path from 'path';
import express, { Request, Response, NextFunction } from 'express';
import compression from 'compression';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import nunjucks from 'nunjucks';
import { env, isDevelopment } from './config/env';
import logger from './config/logger';
import authRoutes from './routes/auth';
import adminRoutes from './routes/admin';
import storefrontRoutes from './routes/storefront';
import { STORE_SCRIPT_PATH } from './config/constants';

const app = express();

// View engine
nunjucks.configure(path.resolve(__dirname, 'views'), {
  autoescape: true,
  express: app,
  watch: isDevelopment,
});
app.set('view engine', 'njk');

// Global middleware
app.use(
  helmet({
    contentSecurityPolicy: false,
  }),
);
app.use(compression());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Static assets
const publicDir = path.resolve(__dirname, '../public');
app.use('/public', express.static(publicDir));

// Serve storefront script with cache headers
app.get(STORE_SCRIPT_PATH, (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.sendFile(path.join(publicDir, 'storefront', 'bundle.js'));
});

// Routes without CORS restrictions
app.use(authRoutes);

// Admin API (requires session)
app.use('/api/admin', adminRoutes);

// Storefront API with CORS
app.use(
  '/api/storefront',
  cors({
    origin: env.allowOrigins.length > 0 ? env.allowOrigins : true,
    credentials: true,
  }),
  storefrontRoutes,
);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', version: process.env.npm_package_version ?? 'dev' });
});

// Error handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
  logger.error({ error }, '[app] unhandled error');
  res.status(500).json({ success: false, message: 'Internal server error' });
});

export default app;
