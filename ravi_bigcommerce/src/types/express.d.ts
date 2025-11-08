import type { AdminSession } from '../middleware/adminSession';

declare global {
  namespace Express {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
    interface Request {
      adminSession?: AdminSession;
    }
  }
}

export {};
