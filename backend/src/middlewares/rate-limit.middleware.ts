import type { NextFunction, Request, Response } from 'express';
import { HttpError } from '../utils/http-error.util.js';

/**
 * Einfaches In-Memory-Rate-Limit (pro IP) – ausreichend für eine einzelne
 * Dashboard-Instanz, um Brute-Force-Angriffe auf den Login zu bremsen.
 */
export function rateLimit({ windowMs, max }: { windowMs: number; max: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.resetAt <= now) hits.delete(key);
  }, windowMs).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip ?? 'unknown';
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    entry.count += 1;
    if (entry.count > max) {
      res.setHeader('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      return next(new HttpError(429, 'Zu viele Anmeldeversuche – bitte später erneut versuchen'));
    }
    next();
  };
}
