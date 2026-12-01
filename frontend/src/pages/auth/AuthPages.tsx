import React, { useState } from 'react';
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
  User as UserIcon,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getDefaultRouteForRole } from '../../utils/format';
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
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const data = await login(email.trim(), password, rememberMe);
      toast.success(`Selamat datang kembali, ${data.user.nama}!`);
      navigate(getDefaultRouteForRole(data.user.role), { replace: true });
    } catch (err) {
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
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {errorMsg}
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
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [password, setPassword] = useState('');
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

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

    setSubmitting(true);
    try {
      await api.post('/auth/register', {
        nama: nama.trim(),
        email: email.trim(),
        no_whatsapp: noWhatsapp.trim(),
        password,
        konfirmasi_password: konfirmasiPassword,
      });
      // Automatically sign in the newly registered customer and return to Home (/)
      try {
        await login(email.trim(), password, false);
        toast.success(`Selamat datang, ${nama.trim()}! Akun Anda siap digunakan.`);
      } catch {
        toast.success('Registrasi berhasil! Silakan masuk dengan akun Anda.');
      }
      navigate('/', { replace: true });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mendaftarkan akun.');
    } finally {
      setSubmitting(false);
    }
  };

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
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="budi@email.com"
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
                required
                value={noWhatsapp}
                onChange={(e) => setNoWhatsapp(e.target.value)}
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
          {submitting ? 'Mendaftarkan Akun...' : 'Buat Akun Sekarang'}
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
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      await api.post('/auth/password/forgot', { email: email.trim() });
      setSubmitted(true);
      toast.success('Permintaan reset password telah dikirim.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengirim permintaan reset password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Lupa Password"
      subtitle="Masukkan email akun Anda untuk menerima token pengaturan ulang password."
    >
      {submitted ? (
        <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-bold">
            <CheckCircle2 className="h-5 w-5 text-emerald-700" />
            Permintaan Reset Terkirim
          </div>
          <p className="text-xs leading-relaxed text-emerald-800">
            Jika email <strong>{email}</strong> terdaftar dan aktif, token reset telah dibuat
            (berlaku 24 jam). Pada lingkungan pengembangan, Anda dapat melihat token di log konsol
            backend lalu memasukkannya di halaman Reset Password.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/reset-password" className="btn-primary text-xs">
              Masukkan Token Reset
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link to="/login" className="btn-outline text-xs">
              Kembali ke Login
            </Link>
          </div>
        </div>
      ) : (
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
                placeholder="nama@email.com"
                className="input-field pl-10"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {errorMsg}
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? 'Mengirim...' : 'Kirim Permintaan Reset'}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs">
            <Link
              to="/login"
              className="inline-flex items-center gap-1 font-semibold text-sage-700 hover:text-sage-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Login
            </Link>
            <Link to="/reset-password" className="font-semibold text-gold-700 hover:underline">
              Sudah punya token?
            </Link>
          </div>
        </form>
      )}
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const toast = useToast();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get('token') ?? '');
  const [password, setPassword] = useState('');
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (password !== konfirmasiPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/auth/password/reset', {
        token: token.trim(),
        password,
        konfirmasi_password: konfirmasiPassword,
      });
      toast.success('Password berhasil diperbarui. Silakan masuk kembali.');
      navigate('/login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Atur Ulang Password"
      subtitle="Masukkan token reset yang diterima beserta password baru Anda."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-field" htmlFor="reset-token">
            Token Reset Password
          </label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
            <input
              id="reset-token"
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Tempel token reset di sini"
              className="input-field pl-10 font-mono text-xs"
            />
          </div>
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
