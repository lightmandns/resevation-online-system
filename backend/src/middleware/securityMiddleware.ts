import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/apiResponse.js';
import { getClientIp } from '../utils/errors.js';

const PLACEHOLDER_SECRETS = new Set([
  'default_secret_key',
  'super_secret_jwt_key_please_change_in_production_12345',
  'changeme',
  'secret',
]);

let warnedDevFallback = false;

/**
 * Validasi konfigurasi wajib saat NODE_ENV=production (fail-fast).
 */
export const validateProductionEnv = (): void => {
  if (process.env.NODE_ENV !== 'production') return;

  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret || secret.length < 32 || PLACEHOLDER_SECRETS.has(secret)) {
    console.error(
      '[FATAL] JWT_SECRET wajib diisi minimal 32 karakter acak yang kuat saat NODE_ENV=production.'
    );
    process.exit(1);
  }
};

/**
 * Mengambil JWT_SECRET secara aman:
 * - Di production: wajib terkonfigurasi (tidak ada fallback).
 * - Di development: tetap mengizinkan fallback lokal dengan peringatan satu kali.
 */
export const getJwtSecret = (): string => {
  const secret = (process.env.JWT_SECRET || '').trim();
  if (secret) return secret;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET tidak dikonfigurasi pada environment production.');
  }

  if (!warnedDevFallback) {
    warnedDevFallback = true;
    console.warn('[Security Warning] JWT_SECRET belum diset; menggunakan kunci fallback development.');
  }
  return 'dev_only_fallback_secret_key_change_me';
};

/**
 * Middleware security headers ringan (pengganti Helmet tanpa dependency tambahan).
 */
export const securityHeadersMiddleware = (
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  next();
};

/**
 * Rate limiter in-memory per IP untuk endpoint autentikasi sensitif.
 */
export const createRateLimiter = (options: {
  windowMs: number;
  max: number;
  message?: string;
}) => {
  const hits = new Map<string, { count: number; resetAt: number }>();

  // Pembersihan berkala agar memori tidak menumpuk
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (now >= entry.resetAt) {
        hits.delete(key);
      }
    }
  }, options.windowMs);
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = getClientIp(req);
    const now = Date.now();
    const existing = hits.get(ip);

    if (!existing || now >= existing.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.max) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      sendError(
        res,
        429,
        options.message ||
          'Terlalu banyak permintaan dari alamat IP Anda. Silakan coba lagi beberapa menit lagi.',
        [{ code: 'ERR-SYS-02' }]
      );
      return;
    }

    next();
  };
};
