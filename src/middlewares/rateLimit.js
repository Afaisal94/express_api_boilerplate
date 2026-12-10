import config from '../config/index.js';
import logger from '../utils/logger.js';
import { TooManyRequests } from '../utils/response.js';

const TOO_MANY_REQUESTS_MESSAGE = 'Too many requests. Please slow down.';

/**
 * Token bucket padanan golang.org/x/time/rate.Limiter.
 * rps = laju sustain (token per detik), burst = kapasitas maksimum token.
 */
export class TokenBucket {
  constructor(rps, burst, now = Date.now()) {
    this.rps = rps;
    this.burst = burst;
    this.tokens = burst;
    this.lastRefill = now;
  }

  refill(now) {
    const elapsedSeconds = Math.max(0, now - this.lastRefill) / 1000;
    if (elapsedSeconds > 0) {
      this.tokens = Math.min(this.burst, this.tokens + elapsedSeconds * this.rps);
      this.lastRefill = now;
    }
  }

  allow(now = Date.now()) {
    this.refill(now);
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  /**
   * Detik sampai bucket kembali penuh — dipakai untuk membersihkan IP yang idle.
   */
  fullRefillSeconds() {
    if (this.rps <= 0) return Number.POSITIVE_INFINITY;
    return this.burst / this.rps;
  }
}

/**
 * Rate limiter per IP (token bucket) dengan pembersihan berkala entri IP idle.
 */
export function createRateLimiter({
  rps = config.rateLimit.rps,
  burst = config.rateLimit.burst,
  cleanupIntervalMs = 60_000,
  idleMultiplier = 4,
  now = Date.now,
  clientIp = (req) => req.ip ?? req.socket?.remoteAddress ?? 'unknown',
} = {}) {
  const buckets = new Map();
  const probe = new TokenBucket(rps, burst, now());
  const idleTtlMs = Math.min(
    Math.max(probe.fullRefillSeconds() * idleMultiplier * 1000, cleanupIntervalMs),
    24 * 60 * 60 * 1000,
  );

  function sweep(timestamp) {
    for (const [ip, bucket] of buckets) {
      if (timestamp - bucket.lastRefill > idleTtlMs) buckets.delete(ip);
    }
  }

  const timer = setInterval(() => sweep(now()), cleanupIntervalMs);
  if (typeof timer.unref === 'function') timer.unref();

  function get(ip, timestamp) {
    let bucket = buckets.get(ip);
    if (!bucket) {
      bucket = new TokenBucket(rps, burst, timestamp);
      buckets.set(ip, bucket);
    }
    return bucket;
  }

  function middleware(req, res, next) {
    const ip = clientIp(req);

    if (!get(ip, now()).allow(now())) {
      logger.warn({ ip, path: req.originalUrl ?? req.url }, 'rate limit: request ditolak');
      TooManyRequests(res, TOO_MANY_REQUESTS_MESSAGE);
      return;
    }

    next();
  }

  middleware.buckets = buckets;
  middleware.sweep = sweep;
  middleware.close = () => clearInterval(timer);

  return middleware;
}

export default createRateLimiter;
