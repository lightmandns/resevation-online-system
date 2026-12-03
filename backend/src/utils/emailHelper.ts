import dns from 'dns/promises';
import { ServiceError } from './errors.js';

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'mailinator.com',
  'tempmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'guerrillamail.com',
  'guerrillamail.net',
  'sharklasers.com',
  'yopmail.com',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'dispostable.com',
  'fakeinbox.com',
  'maildrop.cc',
  'mintemail.com',
  'mohmal.com',
  'example.com',
  'test.com',
]);

const getBrevoConfig = () => ({
  apiKey: (process.env.BREVO_API_KEY || '').trim(),
  fromEmail: (process.env.MAIL_FROM_EMAIL || '').trim(),
  fromName: (process.env.MAIL_FROM_NAME || 'Restoran Mazaya').trim(),
});

export const isEmailServiceConfigured = (): boolean => {
  const { apiKey, fromEmail } = getBrevoConfig();
  return Boolean(apiKey && fromEmail);
};

/**
 * Validasi domain email profesional:
 * 1. Tolak domain email sementara (disposable/temp email).
 * 2. Verifikasi DNS MX Record domain email agar hanya domain aktif yang dapat menerima email.
 */
export const validateEmailDomain = async (email: string): Promise<void> => {
  const domain = email.split('@')[1]?.trim().toLowerCase();
  if (!domain || !domain.includes('.')) {
    throw new ServiceError(
      422,
      'ERR-VAL-01',
      'Masukkan alamat email dengan domain yang valid.',
      'email'
    );
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    throw new ServiceError(
      422,
      'ERR-VAL-01',
      'Email sementara (disposable) tidak diizinkan. Gunakan email aktif Anda.',
      'email'
    );
  }

  if (process.env.SKIP_EMAIL_MX_CHECK === 'true') {
    return;
  }

  try {
    const mxPromise = dns.resolveMx(domain);
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(Object.assign(new Error('DNS_TIMEOUT'), { code: 'ETIMEOUT' })), 3000)
    );
    const records = await Promise.race([mxPromise, timeoutPromise]);

    if (!Array.isArray(records) || records.length === 0) {
      throw new ServiceError(
        422,
        'ERR-VAL-01',
        'Domain email tidak valid atau tidak dapat menerima email.',
        'email'
      );
    }
  } catch (error: any) {
    if (error instanceof ServiceError) throw error;

    const code = String(error?.code || '');
    // Domain benar-benar tidak ada / tidak punya MX record
    if (code === 'ENOTFOUND' || code === 'ENODATA' || code === 'ESERVFAIL') {
      throw new ServiceError(
        422,
        'ERR-VAL-01',
        'Domain email tidak ditemukan atau tidak dapat menerima email.',
        'email'
      );
    }

    // Gangguan jaringan DNS sementara (offline/timeout): log peringatan agar dev lokal tidak terblokir
    console.warn(`[Email MX Check Warning] Gagal cek MX untuk '${domain}' (${code || error?.message})`);
  }
};

/**
 * Mengirim kode OTP 6 digit untuk reset password melalui Brevo REST API (HTTPS 443, gratis 300 email/hari).
 */
export const sendPasswordResetOtpEmail = async (params: {
  toEmail: string;
  toName: string;
  otpCode: string;
  expiresMinutes: number;
}): Promise<void> => {
  const { apiKey, fromEmail, fromName } = getBrevoConfig();

  if (!apiKey || !fromEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new ServiceError(
        503,
        'ERR-SYS-01',
        'Layanan pengiriman email belum dikonfigurasi. Hubungi administrator.'
      );
    }
    console.log(
      `[Password Reset OTP Dev] Email: ${params.toEmail} | OTP: ${params.otpCode} (berlaku ${params.expiresMinutes} menit)`
    );
    return;
  }

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #1f2937;">
      <h2 style="margin: 0 0 12px; color: #1e3a5f;">Kode OTP Reset Password</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
        Halo <strong>${params.toName}</strong>,<br/>
        Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda di <strong>Restoran Mazaya</strong>.
        Gunakan kode OTP berikut untuk melanjutkan:
      </p>
      <div style="text-align: center; margin: 24px 0; padding: 16px; background-color: #f8fafc; border: 1px dashed #94a3b8; border-radius: 10px;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1e3a5f;">${params.otpCode}</span>
      </div>
      <p style="margin: 0 0 12px; font-size: 13px; color: #4b5563;">
        Kode ini hanya berlaku selama <strong>${params.expiresMinutes} menit</strong> dan hanya dapat digunakan satu kali.
      </p>
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        Jika Anda tidak merasa meminta reset password, abaikan email ini dan jangan bagikan kode OTP kepada siapa pun.
      </p>
    </div>
  `;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: params.toEmail, name: params.toName }],
        subject: `Kode OTP Reset Password (${params.otpCode}) - Restoran Mazaya`,
        htmlContent,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error('[Brevo Email Failed]', response.status, errBody);
      throw new ServiceError(
        503,
        'ERR-SYS-01',
        'Gagal mengirim kode OTP ke email. Silakan coba kembali beberapa saat lagi.'
      );
    }
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    console.error('[Brevo Network Error]', error);
    throw new ServiceError(
      503,
      'ERR-SYS-01',
      'Gagal terhubung ke layanan pengiriman email. Silakan coba kembali.'
    );
  } finally {
    clearTimeout(timeout);
  }
};

/**
 * Mengirim kode OTP 6 digit untuk verifikasi email saat registrasi akun baru via Brevo REST API.
 */
export const sendRegistrationOtpEmail = async (params: {
  toEmail: string;
  toName: string;
  otpCode: string;
  expiresMinutes: number;
}): Promise<void> => {
  const { apiKey, fromEmail, fromName } = getBrevoConfig();

  if (!apiKey || !fromEmail) {
    if (process.env.NODE_ENV === 'production') {
      throw new ServiceError(
        503,
        'ERR-SYS-01',
        'Layanan pengiriman email belum dikonfigurasi. Hubungi administrator.'
      );
    }
    console.log(
      `[Register Verify OTP Dev] Email: ${params.toEmail} | OTP: ${params.otpCode} (berlaku ${params.expiresMinutes} menit)`
    );
    return;
  }

  const htmlContent = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; color: #1f2937;">
      <h2 style="margin: 0 0 12px; color: #1e3a5f;">Verifikasi Email Akun Mazaya</h2>
      <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.6;">
        Halo <strong>${params.toName}</strong>,<br/>
        Terima kasih telah mendaftar di <strong>Restoran Mazaya</strong>.
        Masukkan kode OTP berikut untuk mengaktifkan akun Anda:
      </p>
      <div style="text-align: center; margin: 24px 0; padding: 16px; background-color: #f8fafc; border: 1px dashed #94a3b8; border-radius: 10px;">
        <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1e3a5f;">${params.otpCode}</span>
      </div>
      <p style="margin: 0 0 12px; font-size: 13px; color: #4b5563;">
        Kode ini berlaku selama <strong>${params.expiresMinutes} menit</strong> dan hanya dapat digunakan satu kali.
      </p>
      <p style="margin: 0; font-size: 12px; color: #6b7280;">
        Jika Anda tidak merasa mendaftar di Restoran Mazaya, abaikan email ini.
      </p>
    </div>
  `;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: params.toEmail, name: params.toName }],
        subject: `Kode Verifikasi Akun (${params.otpCode}) - Restoran Mazaya`,
        htmlContent,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error('[Brevo Register OTP Failed]', response.status, errBody);
      throw new ServiceError(
        503,
        'ERR-SYS-01',
        'Gagal mengirim kode verifikasi ke email. Silakan coba kembali beberapa saat lagi.'
      );
    }
  } catch (error) {
    if (error instanceof ServiceError) throw error;
    console.error('[Brevo Network Error]', error);
    throw new ServiceError(
      503,
      'ERR-SYS-01',
      'Gagal terhubung ke layanan pengiriman email. Silakan coba kembali.'
    );
  } finally {
    clearTimeout(timeout);
  }
};
