import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authRepository, AuthUserRow } from '../repositories/authRepository.js';
import { recordSecurityAudit } from '../utils/auditHelper.js';
import { blacklistToken } from '../utils/tokenBlacklist.js';
import { isValidUuid, ServiceError } from '../utils/errors.js';
import { getJwtSecret } from '../middleware/securityMiddleware.js';
import {
  sendPasswordResetOtpEmail,
  sendRegistrationOtpEmail,
  validateEmailDomain,
} from '../utils/emailHelper.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ\s]+$/;
const BCRYPT_COST = 12;

const OTP_EXPIRES_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_SENDS_PER_HOUR = 5;
const OTP_MAX_VERIFY_ATTEMPTS = 5;
const OTP_VERIFY_LOCK_WINDOW_MS = 15 * 60 * 1000;

const otpVerifyAttempts = new Map<string, { count: number; resetAt: number }>();

const checkOtpVerifyLimit = (email: string): void => {
  const key = email.toLowerCase();
  const entry = otpVerifyAttempts.get(key);
  const now = Date.now();
  if (!entry) return;
  if (now >= entry.resetAt) {
    otpVerifyAttempts.delete(key);
    return;
  }
  if (entry.count >= OTP_MAX_VERIFY_ATTEMPTS) {
    const remainingMinutes = Math.max(1, Math.ceil((entry.resetAt - now) / 60000));
    throw new ServiceError(
      429,
      'ERR-OTP-LOCKED',
      `Terlalu banyak percobaan verifikasi OTP yang gagal. Coba lagi dalam ${remainingMinutes} menit.`,
      'otp'
    );
  }
};

const recordFailedOtpVerify = (email: string): number => {
  const key = email.toLowerCase();
  const now = Date.now();
  const existing = otpVerifyAttempts.get(key);
  if (!existing || now >= existing.resetAt) {
    otpVerifyAttempts.set(key, { count: 1, resetAt: now + OTP_VERIFY_LOCK_WINDOW_MS });
    return OTP_MAX_VERIFY_ATTEMPTS - 1;
  }
  existing.count += 1;
  return Math.max(0, OTP_MAX_VERIFY_ATTEMPTS - existing.count);
};

const clearOtpVerifyAttempts = (email: string): void => {
  otpVerifyAttempts.delete(email.toLowerCase());
};

const getRemainingCooldownSeconds = (latestCreatedAt: Date | null): number => {
  if (!latestCreatedAt) return 0;
  const elapsedSec = Math.floor((Date.now() - new Date(latestCreatedAt).getTime()) / 1000);
  if (elapsedSec < 0) return OTP_RESEND_COOLDOWN_SECONDS;
  return Math.max(0, OTP_RESEND_COOLDOWN_SECONDS - elapsedSec);
};

const validatePasswordStrength = (password: string, field = 'password'): void => {
  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    throw new ServiceError(
      422,
      'ERR-VAL-02',
      'Password minimal 8 karakter dengan minimal 1 huruf kapital dan 1 angka.',
      field
    );
  }
};

const normalizeWhatsApp = (raw: unknown): string => {
  let normalized = String(raw ?? '').replace(/\D/g, '').trim();
  if (!normalized) {
    throw new ServiceError(
      422,
      'ERR-VAL-02',
      'Masukkan nomor WhatsApp yang valid.',
      'no_whatsapp'
    );
  }

  if (normalized.startsWith('0')) {
    normalized = `62${normalized.replace(/^0+/, '')}`;
  } else if (normalized.startsWith('620')) {
    normalized = `62${normalized.slice(2).replace(/^0+/, '')}`;
  } else if (normalized.startsWith('8')) {
    normalized = `62${normalized}`;
  }

  if (!/^62\d{8,13}$/.test(normalized)) {
    throw new ServiceError(
      422,
      'ERR-VAL-02',
      'Masukkan nomor WhatsApp yang valid (10-15 digit, diawali 62).',
      'no_whatsapp'
    );
  }

  return normalized;
};

const getRedirectByRole = (role: string): string => {
  switch (role.toLowerCase()) {
    case 'admin':
      return '/admin/dashboard';
    case 'manajer':
      return '/manajer/dashboard';
    case 'petugas inventaris':
      return '/inventaris/stok';
    default:
      return '/';
  }
};

const formatUser = (user: AuthUserRow) => ({
  id: user.user_id,
  nama: user.full_name,
  email: user.email,
  no_whatsapp: user.phone_number,
  role: user.role_name,
  is_active: Boolean(user.is_active),
  last_login_at: user.last_login_at,
  created_at: user.created_at,
});

export const authService = {
  /**
   * E01 — POST /api/v1/auth/register
   */
  async register(body: Record<string, unknown>) {
    const nama = String(body.nama ?? body.fullName ?? '').trim();
    if (nama.length < 2 || nama.length > 100 || !NAME_REGEX.test(nama)) {
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        'Nama wajib diisi (2-100 karakter, hanya huruf dan spasi).',
        'nama'
      );
    }

    const email = String(body.email ?? '').trim().toLowerCase();
    if (!email || email.length > 100 || !EMAIL_REGEX.test(email)) {
      throw new ServiceError(
        422,
        'ERR-VAL-01',
        'Masukkan alamat email yang valid.',
        'email'
      );
    }

    await validateEmailDomain(email);

    const phoneNumber = normalizeWhatsApp(body.no_whatsapp ?? body.phoneNumber);

    const password = String(body.password ?? '');
    validatePasswordStrength(password, 'password');

    const konfirmasi = body.konfirmasi_password ?? body.confirmPassword;
    if (konfirmasi !== undefined && String(konfirmasi) !== password) {
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        'Password tidak cocok.',
        'konfirmasi_password'
      );
    }

    const existing = await authRepository.findUserByEmail(email);
    if (existing) {
      const isUnverifiedAccount = !existing.is_active && !existing.last_login_at;
      if (isUnverifiedAccount) {
        const stats = await authRepository.getVerificationOtpStats(existing.user_id, 60);
        const cooldownRemaining = getRemainingCooldownSeconds(stats.latestCreatedAt);
        return {
          id: existing.user_id,
          nama: existing.full_name,
          email: existing.email,
          role: existing.role_name,
          account_status: 'unverified' as const,
          requires_verification: true,
          otp_sent: false,
          has_active_otp: stats.hasActiveToken,
          otp_expires_in_minutes: OTP_EXPIRES_MINUTES,
          resend_cooldown_seconds: cooldownRemaining,
        };
      }

      throw new ServiceError(
        409,
        'ERR-REG-EXISTS',
        'Email ini sudah terdaftar dan terverifikasi. Silakan masuk menggunakan akun Anda.',
        'email'
      );
    }

    const customerRoleId = await authRepository.findRoleIdByName('Customer');
    if (!customerRoleId) {
      throw new Error('Role Customer belum tersedia di tabel dbo.roles.');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    const created = await authRepository.createCustomer({
      role_id: customerRoleId,
      full_name: nama,
      email,
      phone_number: phoneNumber,
      password_hash: passwordHash,
      is_active: false,
    });

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const tokenHash = crypto
      .createHash('sha256')
      .update(`verify:${created.email.toLowerCase()}:${otpCode}`)
      .digest('hex');
    const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);

    await authRepository.invalidateUnusedResetTokens(created.user_id);
    await authRepository.createPasswordResetToken(created.user_id, tokenHash, expiresAt);

    await sendRegistrationOtpEmail({
      toEmail: created.email,
      toName: created.full_name,
      otpCode,
      expiresMinutes: OTP_EXPIRES_MINUTES,
    });

    return {
      id: created.user_id,
      nama: created.full_name,
      email: created.email,
      role: created.role_name,
      account_status: 'created' as const,
      requires_verification: true,
      otp_sent: true,
      has_active_otp: true,
      otp_expires_in_minutes: OTP_EXPIRES_MINUTES,
      resend_cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
    };
  },

  /**
   * Verifikasi OTP 6 digit registrasi email (aktifkan akun Customer)
   */
  async verifyEmail(body: Record<string, unknown>) {
    const email = String(body.email ?? '').trim().toLowerCase();
    const otp = String(body.otp ?? '').trim();

    if (!email || !EMAIL_REGEX.test(email)) {
      throw new ServiceError(422, 'ERR-VAL-01', 'Masukkan alamat email yang valid.', 'email');
    }
    if (!/^\d{6}$/.test(otp)) {
      throw new ServiceError(422, 'ERR-VAL-02', 'Kode OTP harus berupa 6 digit angka.', 'otp');
    }

    checkOtpVerifyLimit(email);

    const existingUser = await authRepository.findUserByEmail(email);
    if (existingUser && (existingUser.is_active || existingUser.last_login_at)) {
      throw new ServiceError(
        409,
        'ERR-REG-EXISTS',
        'Akun dengan email ini sudah terverifikasi. Silakan langsung masuk.',
        'email'
      );
    }

    const tokenHash = crypto
      .createHash('sha256')
      .update(`verify:${email}:${otp}`)
      .digest('hex');
    const tokenRecord = await authRepository.findTokenByHash(tokenHash);

    if (!tokenRecord || !existingUser || tokenRecord.user_id !== existingUser.user_id) {
      const remaining = recordFailedOtpVerify(email);
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        remaining > 0
          ? `Kode OTP verifikasi tidak valid. Sisa percobaan: ${remaining} kali.`
          : 'Kode OTP tidak valid. Batas percobaan tercapai, coba lagi dalam 15 menit.',
        'otp'
      );
    }

    if (tokenRecord.used_at !== null) {
      const remaining = recordFailedOtpVerify(email);
      throw new ServiceError(
        422,
        'ERR-OTP-REPLACED',
        remaining > 0
          ? `Kode OTP lama sudah tidak berlaku karena telah diganti dengan OTP baru atau sudah digunakan. Sisa percobaan: ${remaining} kali.`
          : 'Kode OTP lama sudah tidak berlaku. Batas percobaan tercapai, coba lagi dalam 15 menit.',
        'otp'
      );
    }

    if (new Date(tokenRecord.expires_at).getTime() <= Date.now()) {
      const remaining = recordFailedOtpVerify(email);
      throw new ServiceError(
        422,
        'ERR-OTP-EXPIRED',
        remaining > 0
          ? `Kode OTP sudah kedaluwarsa. Silakan klik Kirim Ulang Kode OTP. (Sisa percobaan: ${remaining} kali)`
          : 'Kode OTP sudah kedaluwarsa dan batas percobaan tercapai. Coba lagi dalam 15 menit.',
        'otp'
      );
    }

    await authRepository.consumeVerificationTokenAndActivateUser(
      tokenRecord.token_id,
      tokenRecord.user_id
    );
    clearOtpVerifyAttempts(email);

    const activated = await authRepository.findUserById(tokenRecord.user_id);
    if (!activated) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Data akun tidak ditemukan.');
    }

    return {
      verified: true,
      user: formatUser(activated),
    };
  },

  /**
   * Kirim ulang kode OTP verifikasi email untuk akun yang belum diverifikasi
   */
  async resendVerificationOtp(body: Record<string, unknown>) {
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new ServiceError(422, 'ERR-VAL-01', 'Masukkan alamat email yang valid.', 'email');
    }

    await validateEmailDomain(email);

    const user = await authRepository.findUserByEmail(email);
    if (!user) {
      return {
        resend_cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
      };
    }

    if (user.is_active || user.last_login_at) {
      throw new ServiceError(
        409,
        'ERR-REG-EXISTS',
        'Akun dengan email ini sudah terverifikasi. Silakan langsung masuk.',
        'email'
      );
    }

    const stats = await authRepository.getVerificationOtpStats(user.user_id, 60);
    const cooldownRemaining = getRemainingCooldownSeconds(stats.latestCreatedAt);
    if (cooldownRemaining > 0) {
      throw new ServiceError(
        429,
        'ERR-OTP-COOLDOWN',
        `Tunggu ${cooldownRemaining} detik sebelum mengirim ulang kode OTP.`,
        'otp'
      );
    }

    if (stats.sentInWindow >= OTP_MAX_SENDS_PER_HOUR) {
      throw new ServiceError(
        429,
        'ERR-OTP-LIMIT',
        `Batas pengiriman ulang OTP tercapai (maksimal ${OTP_MAX_SENDS_PER_HOUR} kali dalam 1 jam). Silakan coba lagi nanti.`,
        'email'
      );
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const tokenHash = crypto
      .createHash('sha256')
      .update(`verify:${user.email.toLowerCase()}:${otpCode}`)
      .digest('hex');
    const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);

    // Nonaktifkan semua OTP lama agar tidak bisa dipakai lagi setelah OTP baru terbit
    await authRepository.invalidateUnusedResetTokens(user.user_id);
    await authRepository.createPasswordResetToken(user.user_id, tokenHash, expiresAt);

    await sendRegistrationOtpEmail({
      toEmail: user.email,
      toName: user.full_name,
      otpCode,
      expiresMinutes: OTP_EXPIRES_MINUTES,
    });

    return {
      resend_cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
      remaining_resends: Math.max(0, OTP_MAX_SENDS_PER_HOUR - (stats.sentInWindow + 1)),
    };
  },

  /**
   * E02 — POST /api/v1/auth/login
   */
  async login(body: Record<string, unknown>, ipAddress: string) {
    const email = String(body.email ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');
    const rememberMe = Boolean(body.remember_me ?? body.rememberMe ?? false);

    if (!email || email.length > 100 || !EMAIL_REGEX.test(email)) {
      throw new ServiceError(
        422,
        'ERR-VAL-01',
        'Masukkan alamat email yang valid.',
        'email'
      );
    }

    if (!password) {
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        'Email dan password wajib diisi.',
        'password'
      );
    }

    // Cek lockout (3x gagal dalam 15 menit)
    const failedCount = await authRepository.countRecentFailedLogins(email, 15);
    if (failedCount >= 3) {
      void recordSecurityAudit({
        actor: { userEmail: email, ipAddress },
        actionType: 'LOGIN_FAILED',
        resourceType: 'users',
        newValues: { reason: 'ACCOUNT_LOCKED_15M' },
      });
      throw new ServiceError(
        423,
        'ERR-LOCK-01',
        'Terlalu banyak percobaan. Coba lagi dalam 15 menit.'
      );
    }

    const user = await authRepository.findUserByEmail(email);
    if (!user) {
      await authRepository.recordFailedLogin(email, ipAddress);
      void recordSecurityAudit({
        actor: { userEmail: email, ipAddress },
        actionType: 'LOGIN_FAILED',
        resourceType: 'users',
      });
      throw new ServiceError(401, 'ERR-AUTH-02', 'Email atau password tidak valid.');
    }

    if (!user.is_active) {
      if (!user.last_login_at) {
        throw new ServiceError(
          403,
          'ERR-AUTH-04',
          'Akun belum diverifikasi. Silakan masukkan kode OTP yang dikirim ke email Anda.'
        );
      }

      void recordSecurityAudit({
        actor: { userId: user.user_id, userEmail: user.email, ipAddress },
        actionType: 'LOGIN_FAILED',
        resourceType: 'users',
        resourceId: user.user_id,
        newValues: { reason: 'ACCOUNT_INACTIVE' },
      });
      throw new ServiceError(
        403,
        'ERR-LOCK-01',
        'Akun tidak dapat digunakan. Hubungi admin restoran.'
      );
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      await authRepository.recordFailedLogin(email, ipAddress);
      void recordSecurityAudit({
        actor: { userId: user.user_id, userEmail: user.email, ipAddress },
        actionType: 'LOGIN_FAILED',
        resourceType: 'users',
        resourceId: user.user_id,
      });
      throw new ServiceError(401, 'ERR-AUTH-02', 'Email atau password tidak valid.');
    }

    await authRepository.clearFailedLogins(email);
    await authRepository.updateLastLogin(user.user_id);

    const expiresInSeconds = rememberMe ? 30 * 24 * 60 * 60 : 24 * 60 * 60;
    const token = jwt.sign(
      {
        user_id: user.user_id,
        email: user.email,
        full_name: user.full_name,
        role: user.role_name,
      },
      getJwtSecret(),
      { expiresIn: expiresInSeconds }
    );

    void recordSecurityAudit({
      actor: { userId: user.user_id, userEmail: user.email, ipAddress },
      actionType: 'LOGIN_SUCCESS',
      resourceType: 'users',
      resourceId: user.user_id,
      newValues: { role: user.role_name, remember_me: rememberMe },
    });

    return {
      token,
      expires_in: expiresInSeconds,
      user: {
        id: user.user_id,
        nama: user.full_name,
        email: user.email,
        role: user.role_name,
      },
      redirect: getRedirectByRole(user.role_name),
    };
  },

  /**
   * E03 — POST /api/v1/auth/logout
   */
  async logout(
    token: string,
    actor: { userId: string; userEmail: string; ipAddress: string; exp?: number }
  ) {
    blacklistToken(token, actor.exp);

    void recordSecurityAudit({
      actor: {
        userId: actor.userId,
        userEmail: actor.userEmail,
        ipAddress: actor.ipAddress,
      },
      actionType: 'LOGOUT',
      resourceType: 'users',
      resourceId: actor.userId,
    });
  },

   /**
   * E04 — POST /api/v1/auth/password/forgot
   * Mengirim kode OTP 6 digit ke email pengguna terdaftar & aktif (berlaku 10 menit).
   */
  async forgotPassword(body: Record<string, unknown>) {
    const email = String(body.email ?? '').trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
      throw new ServiceError(
        422,
        'ERR-VAL-01',
        'Masukkan alamat email yang valid.',
        'email'
      );
    }

    await validateEmailDomain(email);

    const user = await authRepository.findUserByEmail(email);
    if (!user) {
      throw new ServiceError(
        404,
        'ERR-DATA-01',
        'Email tidak terdaftar. Silakan periksa kembali email Anda atau daftar akun baru.',
        'email'
      );
    }

    if (!user.is_active) {
      if (!user.last_login_at) {
        throw new ServiceError(
          403,
          'ERR-AUTH-04',
          'Akun dengan email ini belum diverifikasi. Silakan verifikasi email Anda terlebih dahulu.',
          'email'
        );
      }
      throw new ServiceError(
        403,
        'ERR-LOCK-01',
        'Akun tidak dapat digunakan. Hubungi admin restoran.',
        'email'
      );
    }

    const stats = await authRepository.getVerificationOtpStats(user.user_id, 60);
    const cooldownRemaining = getRemainingCooldownSeconds(stats.latestCreatedAt);
    if (cooldownRemaining > 0) {
      throw new ServiceError(
        429,
        'ERR-OTP-COOLDOWN',
        `Tunggu ${cooldownRemaining} detik sebelum mengirim ulang kode OTP reset password.`,
        'email'
      );
    }

    if (stats.sentInWindow >= OTP_MAX_SENDS_PER_HOUR) {
      throw new ServiceError(
        429,
        'ERR-OTP-LIMIT',
        `Batas pengiriman OTP tercapai (maksimal ${OTP_MAX_SENDS_PER_HOUR} kali dalam 1 jam). Silakan coba lagi nanti.`,
        'email'
      );
    }

    const otpCode = String(crypto.randomInt(100000, 1000000));
    const tokenHash = crypto
      .createHash('sha256')
      .update(`${user.email.toLowerCase()}:${otpCode}`)
      .digest('hex');
    const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);

    await authRepository.invalidateUnusedResetTokens(user.user_id);
    await authRepository.createPasswordResetToken(user.user_id, tokenHash, expiresAt);

    await sendPasswordResetOtpEmail({
      toEmail: user.email,
      toName: user.full_name,
      otpCode,
      expiresMinutes: OTP_EXPIRES_MINUTES,
    });

    return {
      email: user.email,
      otp_expires_in_minutes: OTP_EXPIRES_MINUTES,
      resend_cooldown_seconds: OTP_RESEND_COOLDOWN_SECONDS,
    };
  },

  /**
   * POST /api/v1/auth/password/verify-otp
   * Verifikasi OTP 6 digit reset password sebelum menampilkan form password baru.
   */
  async verifyResetOtp(body: Record<string, unknown>) {
    const email = String(body.email ?? '').trim().toLowerCase();
    const otp = String(body.otp ?? '').trim();

    if (!email || !EMAIL_REGEX.test(email)) {
      throw new ServiceError(422, 'ERR-VAL-01', 'Masukkan alamat email yang valid.', 'email');
    }
    if (!/^\d{6}$/.test(otp)) {
      throw new ServiceError(422, 'ERR-VAL-02', 'Kode OTP harus berupa 6 digit angka.', 'otp');
    }

    const limitKey = `reset:${email}`;
    checkOtpVerifyLimit(limitKey);

    const user = await authRepository.findUserByEmail(email);
    if (!user || !user.is_active) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Akun tidak ditemukan atau tidak aktif.', 'email');
    }

    const tokenHash = crypto.createHash('sha256').update(`${email}:${otp}`).digest('hex');
    const tokenRecord = await authRepository.findTokenByHash(tokenHash);

    if (!tokenRecord || tokenRecord.user_id !== user.user_id) {
      const remaining = recordFailedOtpVerify(limitKey);
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        remaining > 0
          ? `Kode OTP tidak valid. Sisa percobaan: ${remaining} kali.`
          : 'Kode OTP tidak valid. Batas percobaan tercapai, coba lagi dalam 15 menit.',
        'otp'
      );
    }

    if (tokenRecord.used_at !== null) {
      const remaining = recordFailedOtpVerify(limitKey);
      throw new ServiceError(
        422,
        'ERR-OTP-REPLACED',
        remaining > 0
          ? `Kode OTP lama sudah tidak berlaku karena telah diganti atau digunakan. Sisa percobaan: ${remaining} kali.`
          : 'Kode OTP lama sudah tidak berlaku. Batas percobaan tercapai, coba lagi dalam 15 menit.',
        'otp'
      );
    }

    if (new Date(tokenRecord.expires_at).getTime() <= Date.now()) {
      const remaining = recordFailedOtpVerify(limitKey);
      throw new ServiceError(
        422,
        'ERR-OTP-EXPIRED',
        remaining > 0
          ? `Kode OTP sudah kedaluwarsa. Silakan kirim ulang kode OTP. (Sisa percobaan: ${remaining} kali)`
          : 'Kode OTP sudah kedaluwarsa dan batas percobaan tercapai. Coba lagi dalam 15 menit.',
        'otp'
      );
    }

    return { valid: true };
  },

  /**
   * E05 — POST /api/v1/auth/password/reset
   * Memverifikasi kode OTP 6 digit (+ email) dan memperbarui kata sandi.
   */
  async resetPassword(body: Record<string, unknown>) {
    const rawCode = String(body.otp ?? body.token ?? '').trim();
    if (!rawCode) {
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        'Kode OTP reset password wajib diisi.',
        'otp'
      );
    }

    const email = String(body.email ?? '').trim().toLowerCase();
    const isSixDigitOtp = /^\d{6}$/.test(rawCode);
    if (isSixDigitOtp && (!email || !EMAIL_REGEX.test(email))) {
      throw new ServiceError(
        422,
        'ERR-VAL-01',
        'Masukkan alamat email yang valid.',
        'email'
      );
    }

    const limitKey = email ? `reset:${email}` : 'reset:token';
    checkOtpVerifyLimit(limitKey);

    const password = String(body.password ?? body.password_baru ?? '');
    validatePasswordStrength(password, 'password');

    const konfirmasi = String(
      body.konfirmasi_password ?? body.confirmPassword ?? ''
    );
    if (konfirmasi !== password) {
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        'Password tidak cocok.',
        'konfirmasi_password'
      );
    }

    const hashPayload = isSixDigitOtp ? `${email}:${rawCode}` : rawCode;
    const tokenHash = crypto.createHash('sha256').update(hashPayload).digest('hex');
    const tokenRecord = await authRepository.findValidResetToken(tokenHash);
    if (!tokenRecord) {
      const remaining = recordFailedOtpVerify(limitKey);
      throw new ServiceError(
        422,
        'ERR-VAL-02',
        remaining > 0
          ? `Kode OTP tidak valid atau sudah kedaluwarsa. Sisa percobaan: ${remaining} kali.`
          : 'Kode OTP tidak valid dan batas percobaan tercapai. Coba lagi dalam 15 menit.',
        isSixDigitOtp ? 'otp' : 'token'
      );
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    await authRepository.consumeResetTokenAndUpdatePassword(
      tokenRecord.token_id,
      tokenRecord.user_id,
      passwordHash
    );
    clearOtpVerifyAttempts(limitKey);

    if (email) {
      await authRepository.clearFailedLogins(email);
    }
  },
  
  async getProfile(userId: string) {
    if (!isValidUuid(userId)) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
    }

    const user = await authRepository.findUserById(userId);
    if (!user) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
    }

    return formatUser(user);
  },

  async updateProfile(userId: string, body: Record<string, unknown>) {
    if (!isValidUuid(userId)) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
    }

    const existing = await authRepository.findUserById(userId);
    if (!existing) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
    }

    let fullName = existing.full_name;
    if (body.nama !== undefined || body.fullName !== undefined) {
      fullName = String(body.nama ?? body.fullName ?? '').trim();
      if (fullName.length < 2 || fullName.length > 100 || !NAME_REGEX.test(fullName)) {
        throw new ServiceError(
          422,
          'ERR-VAL-02',
          'Nama wajib diisi (2-100 karakter, hanya huruf dan spasi).',
          'nama'
        );
      }
    }

    let phoneNumber = existing.phone_number;
    if (body.no_whatsapp !== undefined || body.phoneNumber !== undefined) {
      phoneNumber = normalizeWhatsApp(body.no_whatsapp ?? body.phoneNumber);
    }

    let passwordHash: string | undefined;
    if (body.password !== undefined && String(body.password) !== '') {
      const currentPassword = String(body.current_password ?? body.currentPassword ?? '');
      if (!currentPassword) {
        throw new ServiceError(
          422,
          'ERR-VAL-02',
          'Password saat ini wajib diisi untuk mengganti password.',
          'current_password'
        );
      }
      const isMatch = await bcrypt.compare(currentPassword, existing.password_hash);
      if (!isMatch) {
        throw new ServiceError(
          422,
          'ERR-VAL-02',
          'Password saat ini tidak sesuai.',
          'current_password'
        );
      }
      const newPassword = String(body.password);
      validatePasswordStrength(newPassword, 'password');
      passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST);
    }

    const updated = await authRepository.updateProfile(userId, {
      full_name: fullName,
      phone_number: phoneNumber,
      password_hash: passwordHash,
    });

    if (!updated) {
      throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
    }

    return formatUser(updated);
  },
};