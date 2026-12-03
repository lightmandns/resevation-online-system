import { Request, Response, NextFunction } from 'express';
import { sendError } from '../utils/apiResponse.js';
import { getClientIp } from '../utils/errors.js';

const PLACEHOLDER_SECRETS = new Set([
  'default_secret_key',
  'super_secret_jwt_key_please_change_in_production_12345',
  'changeme',
  'secret',
]);

const PLACEHOLDER_DB_PASSWORDS = new Set(['Mazaya2026', 'password', '123456', 'changeme']);

let warnedDevFallback = false;

/**
 * Validasi konfigurasi wajib saat NODE_ENV=production (fail-fast).
 * Catatan: Midtrans tetap diizinkan dalam mode Sandbox (MIDTRANS_IS_PRODUCTION=false).
 */
export const validateProductionEnv = (): void => {
  if (process.env.NODE_ENV !== 'production') return;

  const errors: string[] = [];

  // 1. JWT Secret
  const secret = (process.env.JWT_SECRET || '').trim();
  if (!secret || secret.length < 32 || PLACEHOLDER_SECRETS.has(secret)) {
    errors.push('JWT_SECRET wajib diisi minimal 32 karakter acak yang kuat.');
  }

  // 2. Frontend URL (CORS)
  const frontendUrl = (process.env.FRONTEND_URL || '').trim();
  if (!frontendUrl) {
    errors.push('FRONTEND_URL wajib diisi (contoh: https://domain-anda.vercel.app).');
  } else if (/localhost|127\.0\.0\.1/i.test(frontendUrl)) {
    errors.push('FRONTEND_URL di production tidak boleh mengarah ke localhost.');
  }

  // 3. Database Credentials
  const dbUser = (process.env.DB_USER || '').trim();
  const dbPassword = (process.env.DB_PASSWORD || '').trim();
  if (!dbUser || !dbPassword) {
    errors.push('DB_USER dan DB_PASSWORD wajib diisi di environment production.');
  } else if (PLACEHOLDER_DB_PASSWORDS.has(dbPassword)) {
    errors.push('DB_PASSWORD masih menggunakan password default development. Wajib diganti.');
  }

  // 4. Supabase Storage (wajib agar upload tidak fallback ke disk lokal)
  const supabaseUrl = (process.env.SUPABASE_URL || '').trim();
  const supabaseKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!supabaseUrl || !supabaseKey || supabaseUrl.includes('xxxxxxxx')) {
    errors.push('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi dengan nilai valid.');
  }

  // 5. Midtrans Server Key (mendukung Sandbox maupun Production)
  const midtransKey = (process.env.MIDTRANS_SERVER_KEY || '').trim();
  if (!midtransKey || midtransKey.includes('xxxx')) {
    errors.push('MIDTRANS_SERVER_KEY wajib diisi (gunakan key Sandbox jika mode sandbox).');
  }

  if (errors.length > 0) {
    console.error('[FATAL] Konfigurasi environment production belum lengkap/valid:');
    for (const err of errors) {
      console.error(`  - ${err}`);
    }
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
