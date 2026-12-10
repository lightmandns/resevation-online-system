import { Router } from 'express';
import {
  register,
  verifyEmail,
  resendOtp,
  login,
  logout,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  getProfile,
  updateProfile,
} from '../controllers/authController.js';
import { authenticateJwt } from '../middleware/v1AuthMiddleware.js';
import { createRateLimiter } from '../middleware/securityMiddleware.js';

const router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 30,
  message: 'Terlalu banyak percobaan autentikasi. Silakan coba lagi dalam beberapa menit.',
});

// Public auth routes (E01, E02, E04, E05 + Verifikasi Email OTP)
router.post('/register', authRateLimiter, register);
router.post('/verify-email', authRateLimiter, verifyEmail);
router.post('/resend-otp', authRateLimiter, resendOtp);
router.post('/login', authRateLimiter, login);
router.post('/password/forgot', authRateLimiter, forgotPassword);
router.post('/password/verify-otp', authRateLimiter, verifyResetOtp);
router.post('/password/reset', authRateLimiter, resetPassword);

// Protected auth routes (E03 + profil sendiri)
router.post('/logout', authenticateJwt, logout);
router.get('/me', authenticateJwt, getProfile);
router.put('/profile', authenticateJwt, updateProfile);

export default router;
