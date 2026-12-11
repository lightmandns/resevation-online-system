import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  formatWhatsAppInput,
  getDefaultRouteForRole,
  normalizeWhatsAppSubmit,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';

const AuthShell: React.FC<{
  title: string;
  subtitle: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <PageTransition className="mx-auto flex min-h-[calc(100vh-140px)] max-w-6xl items-center justify-center px-4 py-10 sm:px-6">
    <div className="grid w-full overflow-hidden rounded-[2rem] border border-cream-300 bg-cream-50 shadow-card lg:grid-cols-12">
      <div className="relative isolate hidden flex-col justify-between overflow-hidden bg-sage-900 p-9 text-cream-50 lg:col-span-5 lg:flex">
        <img
          src="/img/background.png"
          alt="Mazaya Resto & Swimming Pool"
          className="pointer-events-none absolute inset-0 -z-20 h-full w-full scale-105 object-cover object-[center_48%] opacity-35 blur-[2px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-sage-900/90 via-sage-800/82 to-sage-800/75"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-sage-900/92 via-transparent to-sage-900/40"
        />

        <div className="relative z-10">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 font-serif text-2xl tracking-[0.14em] text-gold-300"
          >
            <img
              src="/img/logo-mazaya-gold.png"
              alt="Logo Kaligrafi Mazaya"
              className="h-9 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
            />
            <span>MAZAYA</span>
          </Link>
          <p className="mt-3 text-[10px] font-extrabold uppercase tracking-[0.24em] text-gold-200/85">
            Resto &amp; Swimming Pool
          </p>
        </div>

        <div className="relative z-10 space-y-2.5">
          <div className="h-[2px] w-12 rounded-full bg-gold-400/80" />
          <h2 className="font-serif text-lg leading-snug text-cream-50 xl:text-xl">
            Reservasi meja, pre-order menu, dan kelola kunjungan dalam satu akun.
          </h2>
          <p className="text-xs leading-relaxed text-cream-100/80">
            Dapatkan konfirmasi instan, pilihan denah blok meja visual, serta struk digital siap
            simpan.
          </p>
        </div>
      </div>

      <div className="p-6 sm:p-10 lg:col-span-7">
        <div className="mb-6">
          <h1 className="font-serif text-3xl text-sage-900">{title}</h1>
          <p className="mt-1.5 text-sm text-sage-600">{subtitle}</p>
        </div>
        {children}
      </div>
    </div>
  </PageTransition>
);

export const LoginPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const initialEmail = searchParams.get('email') ?? '';
  const alreadyRegisteredNotice = searchParams.get('registered') === '1';

  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNeedsVerification(false);
    setSubmitting(true);
    try {
      const data = await login(email.trim(), password, rememberMe);
      toast.success(`Selamat datang kembali, ${data.user.nama}!`);
      navigate(getDefaultRouteForRole(data.user.role), { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ERR-AUTH-04') {
        setNeedsVerification(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk ke akun.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Masuk ke Akun Mazaya"
      subtitle="Gunakan email dan password terdaftar untuk melanjutkan reservasi atau mengelola operasional."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {alreadyRegisteredNotice && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
            Email ini sudah terdaftar dan terverifikasi. Silakan masukkan password Anda untuk masuk.
          </div>
        )}

        <div>
          <label className="label-field" htmlFor="login-email">
            Alamat Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="input-field pl-10"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label className="label-field mb-0" htmlFor="login-password">
              Password
            </label>
            <Link
              to="/forgot-password"
              className="text-xs font-semibold text-gold-700 hover:text-sage-900"
            >
              Lupa password?
            </Link>
          </div>
          <div className="relative mt-1.5">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
            <input
              id="login-password"
              type={showPass ? 'text' : 'password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password Anda"
              className="input-field pl-10 pr-10"
            />
            <button
              type="button"
              onClick={() => setShowPass((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-sage-500 hover:text-sage-800"
              aria-label="Tampilkan atau sembunyikan password"
            >
              {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-sage-700">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-cream-300 text-sage-700 focus:ring-gold-400"
          />
          Ingat sesi saya selama 30 hari
        </label>

        {errorMsg && (
          <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            <p>{errorMsg}</p>
            {needsVerification && email.trim() && (
              <Link
                to={`/register?verify=${encodeURIComponent(email.trim())}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-sage-800 px-3.5 py-1.5 text-[11px] font-bold text-cream-50 hover:bg-sage-900"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Masukkan Kode OTP Verifikasi
              </Link>
            )}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Memverifikasi...' : 'Masuk Sekarang'}
          {!submitting && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-sage-600">
        Belum memiliki akun pelanggan?{' '}
        <Link to="/register" className="font-bold text-sage-800 underline hover:text-gold-700">
          Daftar akun baru
        </Link>
      </p>
    </AuthShell>
  );
};

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const initialVerifyEmail = searchParams.get('verify') ?? '';

  const [step, setStep] = useState<'form' | 'otp'>(initialVerifyEmail ? 'otp' : 'form');
  const [isExistingUnverified, setIsExistingUnverified] = useState(Boolean(initialVerifyEmail));
  const [otpNotice, setOtpNotice] = useState<string>(
    initialVerifyEmail
      ? 'Akun Anda sudah terdaftar tetapi belum terverifikasi. Masukkan kode OTP yang masih berlaku atau klik Kirim Ulang Kode OTP.'
      : ''
  );
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState(initialVerifyEmail);
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!hasMinLen || !hasUpper || !hasDigit) {
      setErrorMsg('Password minimal 8 karakter dengan minimal 1 huruf kapital dan 1 angka.');
      return;
    }
    if (password !== konfirmasiPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    const normalizedWa = normalizeWhatsAppSubmit(noWhatsapp);
    if (!/^62\d{8,13}$/.test(normalizedWa)) {
      setErrorMsg('Masukkan nomor WhatsApp yang valid (10-15 digit, otomatis berawalan 62).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{
        account_status?: 'created' | 'unverified';
        has_active_otp?: boolean;
        resend_cooldown_seconds?: number;
      }>('/auth/register', {
        nama: nama.trim(),
        email: email.trim(),
        no_whatsapp: normalizedWa,
        password,
        konfirmasi_password: konfirmasiPassword,
      });

      if (res.data?.account_status === 'unverified') {
        const noticeMsg =
          res.message ||
          (res.data.has_active_otp
            ? 'Akun dengan email ini sudah terdaftar tetapi belum terverifikasi. Masukkan kode OTP sebelumnya atau kirim ulang OTP.'
            : 'Akun dengan email ini sudah terdaftar tetapi belum terverifikasi dan OTP sebelumnya sudah kedaluwarsa. Klik Kirim Ulang Kode OTP.');
        setIsExistingUnverified(true);
        setOtpNotice(noticeMsg);
        setResendCooldown(Math.max(0, Number(res.data.resend_cooldown_seconds ?? 0)));
        toast.info('Akun sudah terdaftar tetapi belum terverifikasi. Lanjutkan verifikasi OTP.');
        setStep('otp');
        return;
      }

      setIsExistingUnverified(false);
      setOtpNotice('');
      toast.success('Kode OTP verifikasi 6 digit telah dikirim ke email Anda.');
      setStep('otp');
      setResendCooldown(Math.max(0, Number(res.data?.resend_cooldown_seconds ?? 60)));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ERR-REG-EXISTS') {
        toast.info('Email sudah terdaftar dan terverifikasi. Silakan masuk dengan akun Anda.');
        navigate(`/login?email=${encodeURIComponent(email.trim())}&registered=1`, {
          replace: true,
        });
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mendaftarkan akun.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setErrorMsg('Masukkan kode OTP 6 digit angka yang dikirim ke email Anda.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/verify-email', {
        email: email.trim(),
        otp: cleanOtp,
      });

      if (!isExistingUnverified && password) {
        try {
          await login(email.trim(), password, false);
          toast.success(`Email terverifikasi! Selamat datang, ${nama.trim() || 'Pelanggan'}!`);
          navigate('/', { replace: true });
          return;
        } catch {
          // Fallback ke halaman login
        }
      }
      toast.success('Email berhasil diverifikasi! Silakan masuk dengan akun Anda.');
      navigate(`/login?email=${encodeURIComponent(email.trim())}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ERR-REG-EXISTS') {
        toast.info('Akun Anda sudah terverifikasi. Silakan langsung masuk.');
        navigate(`/login?email=${encodeURIComponent(email.trim())}&registered=1`, {
          replace: true,
        });
        return;
      }
      setErrorMsg(err instanceof Error ? err.message : 'Kode OTP tidak valid atau kedaluwarsa.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending || !email.trim()) return;
    setErrorMsg('');
    setResending(true);
    try {
      const res = await api.post<{ resend_cooldown_seconds?: number }>('/auth/resend-otp', {
        email: email.trim(),
      });
      setOtp('');
      setOtpNotice('Kode OTP baru telah dikirim ke email Anda. Kode OTP lama sudah tidak berlaku.');
      toast.success('Kode OTP baru telah dikirim ke email Anda.');
      setResendCooldown(Math.max(1, Number(res.data?.resend_cooldown_seconds ?? 60)));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ERR-REG-EXISTS') {
        toast.info('Akun Anda sudah terverifikasi. Silakan langsung masuk.');
        navigate(`/login?email=${encodeURIComponent(email.trim())}&registered=1`, {
          replace: true,
        });
        return;
      }
      if (err instanceof ApiError && err.code === 'ERR-OTP-COOLDOWN') {
        const match = err.message.match(/(\d+)\s*detik/i);
        if (match) {
          setResendCooldown(Number(match[1]));
        }
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim ulang kode OTP.');
    } finally {
      setResending(false);
    }
  };

  if (step === 'otp') {
    return (
      <AuthShell
        title="Verifikasi Email Anda"
        subtitle="Masukkan kode OTP 6 digit yang telah kami kirimkan ke kotak masuk email Anda (berlaku 10 menit)."
      >
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="rounded-2xl border border-sage-200 bg-white px-4 py-3.5 text-xs text-sage-700">
            Verifikasi untuk email: <strong className="text-sage-900">{email}</strong>
          </div>

          {otpNotice && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
              {otpNotice}
            </div>
          )}

          {!initialVerifyEmail ? null : (
            <div>
              <label className="label-field" htmlFor="verify-email-input">
                Alamat Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                <input
                  id="verify-email-input"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="input-field pl-10"
                />
              </div>
            </div>
          )}

          <div>
            <label className="label-field" htmlFor="reg-otp">
              Kode OTP (6 Digit)
            </label>
            <div className="relative">
              <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                id="reg-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="input-field pl-10 text-center font-mono text-lg tracking-[0.45em]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Memverifikasi OTP...' : 'Verifikasi & Aktifkan Akun'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || resending}
              className="inline-flex items-center gap-1.5 font-bold text-gold-700 hover:text-sage-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendCooldown > 0
                ? `Kirim ulang OTP (${resendCooldown}d)`
                : resending
                  ? 'Mengirim...'
                  : 'Kirim Ulang Kode OTP'}
            </button>
            <Link to="/login" className="font-semibold text-sage-700 hover:underline">
              Kembali ke Login
            </Link>
          </div>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Daftar Akun Pelanggan"
      subtitle="Buat akun untuk memesan blok meja, pre-order menu, dan memantau status reservasi Anda."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-field" htmlFor="reg-nama">
            Nama Lengkap
          </label>
          <div className="relative">
            <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
            <input
              id="reg-nama"
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Contoh: Budi Santoso"
              className="input-field pl-10"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field" htmlFor="reg-email">
              Email Aktif
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@gmail.com"
                className="input-field pl-10"
              />
            </div>
          </div>

          <div>
            <label className="label-field" htmlFor="reg-wa">
              Nomor WhatsApp
            </label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                id="reg-wa"
                type="tel"
                inputMode="numeric"
                required
                value={noWhatsapp}
                onChange={(e) => setNoWhatsapp(formatWhatsAppInput(e.target.value))}
                onBlur={() => setNoWhatsapp((prev) => normalizeWhatsAppSubmit(prev))}
                placeholder="0812xxxxxxxx atau 62812..."
                className="input-field pl-10"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field" htmlFor="reg-pass">
              Password
            </label>
            <input
              id="reg-pass"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field" htmlFor="reg-confirm">
              Konfirmasi Password
            </label>
            <input
              id="reg-confirm"
              type="password"
              required
              value={konfirmasiPassword}
              onChange={(e) => setKonfirmasiPassword(e.target.value)}
              placeholder="Ulangi password"
              className="input-field"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              hasMinLen ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-sage-600'
            }`}
          >
            {hasMinLen ? '✓' : '•'} Min. 8 karakter
          </span>
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              hasUpper ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-sage-600'
            }`}
          >
            {hasUpper ? '✓' : '•'} 1 Huruf Kapital
          </span>
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              hasDigit ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-sage-600'
            }`}
          >
            {hasDigit ? '✓' : '•'} 1 Angka
          </span>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Mendaftarkan & Mengirim OTP...' : 'Daftar & Kirim Kode OTP'}
        </button>
      </form>

      <p className="mt-6 text-center text-xs text-sage-600">
        Sudah punya akun?{' '}
        <Link to="/login" className="font-bold text-sage-800 underline hover:text-gold-700">
          Masuk di sini
        </Link>
      </p>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsVerification, setNeedsVerification] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNeedsVerification(false);
    setSubmitting(true);
    try {
      const res = await api.post<{ resend_cooldown_seconds?: number }>('/auth/password/forgot', {
        email: email.trim(),
      });
      const cooldown = Math.max(0, Number(res.data?.resend_cooldown_seconds ?? 60));
      toast.success('Kode OTP reset password telah dikirim ke email Anda.');
      navigate(
        `/reset-password?email=${encodeURIComponent(email.trim())}&cooldown=${cooldown}`,
        { replace: true }
      );
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ERR-AUTH-04') {
        setNeedsVerification(true);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim kode OTP reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Lupa Password"
      subtitle="Masukkan email akun terdaftar Anda untuk menerima kode OTP 6 digit pengaturan ulang password."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-field" htmlFor="forgot-email">
            Email Terdaftar
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
            <input
              id="forgot-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className="input-field pl-10"
            />
          </div>
        </div>

        {errorMsg && (
          <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            <p>{errorMsg}</p>
            {needsVerification && email.trim() && (
              <Link
                to={`/register?verify=${encodeURIComponent(email.trim())}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-sage-800 px-3.5 py-1.5 text-[11px] font-bold text-cream-50 hover:bg-sage-900"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Verifikasi Email Sekarang
              </Link>
            )}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Mengirim Kode OTP...' : 'Kirim Kode OTP ke Email'}
          {!submitting && <ArrowRight className="h-4 w-4" />}
        </button>

        <div className="pt-2 text-xs">
          <Link
            to="/login"
            className="inline-flex items-center gap-1 font-semibold text-sage-700 hover:text-sage-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Login
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const navigate = useNavigate();

  const email = (searchParams.get('email') ?? '').trim();
  const initialCooldown = Math.max(0, Number(searchParams.get('cooldown') ?? 0) || 0);

  const [step, setStep] = useState<'otp' | 'password'>('otp');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('');
  const [resendCooldown, setResendCooldown] = useState(initialCooldown);
  const [resending, setResending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!email) {
      navigate('/forgot-password', { replace: true });
    }
  }, [email, navigate]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const hasMinLen = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /[0-9]/.test(password);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanOtp = otp.replace(/\D/g, '').slice(0, 6);
    if (cleanOtp.length !== 6) {
      setErrorMsg('Masukkan kode OTP 6 digit angka yang dikirim ke email Anda.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/password/verify-otp', {
        email,
        otp: cleanOtp,
      });
      setOtp(cleanOtp);
      toast.success('Kode OTP valid! Silakan masukkan password baru Anda.');
      setStep('password');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Kode OTP tidak valid atau kedaluwarsa.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || resending || !email) return;
    setErrorMsg('');
    setResending(true);
    try {
      const res = await api.post<{ resend_cooldown_seconds?: number }>('/auth/password/forgot', {
        email,
      });
      setOtp('');
      toast.success('Kode OTP baru telah dikirim ke email Anda.');
      setResendCooldown(Math.max(1, Number(res.data?.resend_cooldown_seconds ?? 60)));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ERR-OTP-COOLDOWN') {
        const match = err.message.match(/(\d+)\s*detik/i);
        if (match) setResendCooldown(Number(match[1]));
      }
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim ulang kode OTP.');
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!hasMinLen || !hasUpper || !hasDigit) {
      setErrorMsg('Password minimal 8 karakter dengan minimal 1 huruf kapital dan 1 angka.');
      return;
    }
    if (password !== konfirmasiPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/password/reset', {
        email,
        otp: otp.trim(),
        password,
        konfirmasi_password: konfirmasiPassword,
      });
      toast.success('Password berhasil diperbarui. Silakan masuk dengan password baru Anda.');
      navigate(`/login?email=${encodeURIComponent(email)}`, { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui password.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!email) return null;

  if (step === 'otp') {
    return (
      <AuthShell
        title="Verifikasi Kode OTP"
        subtitle="Masukkan kode OTP 6 digit yang telah dikirimkan ke email Anda sebelum membuat password baru (berlaku 10 menit)."
      >
        <form onSubmit={handleVerifyOtp} className="space-y-4">
          <div className="rounded-2xl border border-sage-200 bg-white px-4 py-3.5 text-xs text-sage-700">
            Kode OTP reset password dikirim ke: <strong className="text-sage-900">{email}</strong>
          </div>

          <div>
            <label className="label-field" htmlFor="reset-otp">
              Kode OTP (6 Digit)
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                id="reset-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="input-field pl-10 text-center font-mono text-lg tracking-[0.45em]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Memverifikasi OTP...' : 'Verifikasi Kode OTP'}
            {!submitting && <ArrowRight className="h-4 w-4" />}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resendCooldown > 0 || resending}
              className="inline-flex items-center gap-1.5 font-bold text-gold-700 hover:text-sage-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendCooldown > 0
                ? `Kirim ulang OTP (${resendCooldown}d)`
                : resending
                  ? 'Mengirim...'
                  : 'Kirim Ulang Kode OTP'}
            </button>
            <Link to="/forgot-password" className="font-semibold text-sage-700 hover:underline">
              Ganti Email
            </Link>
          </div>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Buat Password Baru"
      subtitle="Kode OTP Anda telah terverifikasi. Silakan masukkan password baru untuk akun Anda."
    >
      <form onSubmit={handleResetPassword} className="space-y-4">
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
          <span>OTP terverifikasi untuk akun {email}</span>
        </div>

        <div>
          <label className="label-field" htmlFor="reset-pass">
            Password Baru
          </label>
          <input
            id="reset-pass"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 karakter, 1 huruf kapital, 1 angka"
            className="input-field"
          />
        </div>

        <div>
          <label className="label-field" htmlFor="reset-confirm">
            Konfirmasi Password Baru
          </label>
          <input
            id="reset-confirm"
            type="password"
            required
            value={konfirmasiPassword}
            onChange={(e) => setKonfirmasiPassword(e.target.value)}
            placeholder="Ulangi password baru"
            className="input-field"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-[11px]">
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              hasMinLen ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-sage-600'
            }`}
          >
            {hasMinLen ? '✓' : '•'} Min. 8 karakter
          </span>
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              hasUpper ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-sage-600'
            }`}
          >
            {hasUpper ? '✓' : '•'} 1 Huruf Kapital
          </span>
          <span
            className={`rounded-full px-2.5 py-1 font-semibold ${
              hasDigit ? 'bg-emerald-100 text-emerald-800' : 'bg-cream-200 text-sage-600'
            }`}
          >
            {hasDigit ? '✓' : '•'} 1 Angka
          </span>
        </div>

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
          {submitting ? 'Menyimpan Password...' : 'Simpan Password Baru'}
        </button>

        <div className="pt-2 text-center text-xs">
          <Link to="/login" className="font-semibold text-sage-700 hover:underline">
            Kembali ke halaman Masuk
          </Link>
        </div>
      </form>
    </AuthShell>
  );
};