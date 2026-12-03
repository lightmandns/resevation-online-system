import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';
import swaggerDocument from './docs/swagger-output.json' with { type: 'json' };
import {
  securityHeadersMiddleware,
  validateProductionEnv,
} from './middleware/securityMiddleware.js';
import { isSupabaseStorageConfigured } from './utils/supabaseStorage.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import restaurantRoutes from './routes/restaurantRoutes.js';
import menuRoutes from './routes/menuRoutes.js';
import promosiRoutes from './routes/promosiRoutes.js';
import blokMejaRoutes from './routes/blokMejaRoutes.js';
import stokRoutes from './routes/stokRoutes.js';
import reservasiRoutes from './routes/reservasiRoutes.js';
import pembayaranRoutes from './routes/pembayaranRoutes.js';
import pesananRoutes from './routes/pesananRoutes.js';
import ulasanRoutes from './routes/ulasanRoutes.js';
import auditLogRoutes from './routes/auditLogRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import notifikasiRoutes from './routes/notifikasiRoutes.js';
import settingRoutes from './routes/settingRoutes.js';
import { startReservationJobs } from './jobs/reservationJobs.js';
import { getPool } from './config/db.js';
import { sendError, wibJsonReplacer } from './utils/apiResponse.js';

dotenv.config();
validateProductionEnv();

const app = express();
const PORT = process.env.PORT || 5000;
const isProduction = process.env.NODE_ENV === 'production';

// Hardening dasar & dukungan reverse proxy (Nginx / Cloudflare) agar IP klien akurat
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Format seluruh objek Date pada JSON response ke ISO 8601 WIB (+07:00) sesuai TSD 3.1
app.set('json replacer', wibJsonReplacer);

const envOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const allowedOrigins = Array.from(
  new Set([
    ...envOrigins,
    ...(isProduction
      ? []
      : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173']),
  ])
);

app.use(securityHeadersMiddleware);
app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin) || !isProduction) {
      return callback(null, true);
    }
    return callback(new Error('CORS policy: Origin ini tidak diizinkan.'));
  },
  credentials: true,
}));

app.use(morgan(isProduction ? 'combined' : 'dev'));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Fallback serving file lokal hanya saat Supabase Storage belum dikonfigurasi (development)
if (!isSupabaseStorageConfigured()) {
  app.use('/storage', express.static(path.resolve(process.cwd(), 'storage')));
}

// Dokumentasi Interaktif Swagger UI (dinonaktifkan otomatis di production kecuali ENABLE_SWAGGER=true)
const swaggerEnabled = !isProduction || process.env.ENABLE_SWAGGER === 'true';
if (swaggerEnabled) {
  app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));
}

// Health Check & Database Status
app.get('/api/health', async (req: Request, res: Response) => {
  let dbStatus: 'connected' | 'disconnected' = 'disconnected';
  let dbError: string | null = null;

  try {
    const pool = await getPool();
    if (pool && pool.connected) {
      dbStatus = 'connected';
    }
  } catch (err: any) {
    dbError = isProduction ? 'Database tidak dapat dijangkau.' : err.message;
  }

  const isHealthy = dbStatus === 'connected';
  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'online' : 'degraded',
    timestamp: new Date().toISOString(),
    database: {
      status: dbStatus,
      ...(dbError ? { error: dbError } : {}),
    },
    version: '1.0.0 (TypeScript)',
  });
});

// Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1', restaurantRoutes);
app.use('/api/v1', menuRoutes);
app.use('/api/v1', promosiRoutes);
app.use('/api/v1', blokMejaRoutes);
app.use('/api/v1', stokRoutes);
app.use('/api/v1', reservasiRoutes);
app.use('/api/v1', pembayaranRoutes);
app.use('/api/v1', pesananRoutes);
app.use('/api/v1', ulasanRoutes);
app.use('/api/v1', auditLogRoutes);
app.use('/api/v1', dashboardRoutes);
app.use('/api/v1', notifikasiRoutes);
app.use('/api/v1', settingRoutes);

// 404 Route Handler (Envelope standar TSD AC-03)
app.use((req: Request, res: Response) => {
  sendError(res, 404, `Rute '${req.originalUrl}' tidak ditemukan.`, [
    { code: 'ERR-DATA-01' },
  ]);
});

// Global Error Handler (Envelope standar TSD AC-03, tanpa detail teknis)
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError && 'body' in err) {
    sendError(res, 422, 'Format JSON pada body permintaan tidak valid.', [
      { code: 'ERR-VAL-02' },
    ]);
    return;
  }

  if (err instanceof Error && err.message.startsWith('CORS policy:')) {
    sendError(res, 403, 'Akses ditolak oleh kebijakan CORS server.', [
      { code: 'ERR-AUTH-03' },
    ]);
    return;
  }

  console.error('[Internal Server Error]', err);
  sendError(res, 500, 'Layanan sedang mengalami gangguan. Silakan coba kembali.', [
    { code: 'ERR-SYS-01' },
  ]);
});

// Start Express Server
app.listen(PORT, async () => {
  console.log(`=======================================================`);
  console.log(`Backend Express (TypeScript) di: http://localhost:${PORT}`);
  if (swaggerEnabled) {
    console.log(`GUI Pengujian Swagger UI: http://localhost:${PORT}/docs`);
  }
  console.log(`Health Check: http://localhost:${PORT}/api/health`);
  console.log(`=======================================================`);

  try {
    await getPool();
    startReservationJobs();
  } catch (err) {
    console.warn('[Pemberitahuan] SQL Server belum terhubung saat startup.');
    console.warn('Periksa file backend/.env dan jalankan "npm run db:init" jika database belum dibuat.');
  }
});
