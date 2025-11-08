type RateRecord = {
  attempts: number;
  expiresAt: number;
};

export class SlidingWindowRateLimiter {
  private readonly windowSizeMs: number;

  private readonly maxAttempts: number;

  private readonly storage = new Map<string, RateRecord>();

  constructor({ windowInSeconds, maxAttempts }: { windowInSeconds: number; maxAttempts: number }) {
    this.windowSizeMs = windowInSeconds * 1000;
    this.maxAttempts = maxAttempts;
  }

  public isAllowed(key: string): boolean {
    const now = Date.now();
    const record = this.storage.get(key);

    if (!record || record.expiresAt <= now) {
      this.storage.set(key, { attempts: 1, expiresAt: now + this.windowSizeMs });
      return true;
    }

    if (record.attempts >= this.maxAttempts) {
      return false;
    }

    record.attempts += 1;
    return true;
  }

  public getTimeUntilReset(key: string): number {
    const record = this.storage.get(key);
    if (!record) {
      return 0;
    }
    const diff = record.expiresAt - Date.now();
    return diff > 0 ? Math.ceil(diff / 1000) : 0;
  }
}

export default SlidingWindowRateLimiter;
