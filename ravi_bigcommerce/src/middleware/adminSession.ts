import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env';
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_TTL_SECONDS } from '../config/constants';

export interface AdminSession {
  storeHash: string;
  userId: number;
  userEmail: string;
  issuedAt: number;
}

const jwtSecret = env.sessionSecret || env.appSecret;

if (!jwtSecret) {
  throw new Error('SESSION_SECRET or APP_SECRET must be configured');
}

export const createAdminSession = (
  res: Response,
  session: Omit<AdminSession, 'issuedAt'>,
): void => {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload: AdminSession = {
    ...session,
    issuedAt,
  };

  const token = jwt.sign(payload, jwtSecret, {
    expiresIn: ADMIN_SESSION_TTL_SECONDS,
  });

  res.cookie(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    maxAge: ADMIN_SESSION_TTL_SECONDS * 1000,
  });
};

export const clearAdminSession = (res: Response): void => {
  res.clearCookie(ADMIN_SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
  });
};

export const authenticateAdmin = (req: Request, res: Response, next: NextFunction): void => {
  const token = req.cookies?.[ADMIN_SESSION_COOKIE];
  if (!token) {
    res.status(401).json({ success: false, message: 'Unauthorized' });
    return;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret) as AdminSession;
    req.adminSession = decoded;
    next();
  } catch (error) {
    clearAdminSession(res);
    res.status(401).json({ success: false, message: 'Session expired. Please reload the app.' });
  }
};
