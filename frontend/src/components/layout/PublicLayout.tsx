import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Phone,
  Clock,
  User as UserIcon,
  Wallet,
  X,
  Mail,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRestaurant } from '../../context/RestaurantContext';
import { SocialIcon } from '../ui/SocialIcon';
import { useToast } from '../../context/ToastContext';
import { getDefaultRouteForRole, isStaffRole } from '../../utils/format';

export const PublicLayout: React.FC = () => {
  const { user, unreadCount, logout } = useAuth();
  const { info } = useRestaurant();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleScrollToSection = (sectionId: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Anda telah keluar dari akun.');
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-3.5 py-2 text-xs font-semibold tracking-wide transition-colors ${
      isActive
        ? 'bg-white/15 text-gold-200'
        : 'text-cream-100/85 hover:bg-white/10 hover:text-gold-100'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-cream-100 text-sage-900">
      <header className="no-print sticky top-0 z-40 border-b border-gold-400/25 bg-sage-700/95 shadow-soft backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Link
            to="/"
            onClick={() => setMobileOpen(false)}
            className="group flex items-center gap-2.5 font-serif text-2xl tracking-[0.14em] text-gold-300 transition-opacity hover:opacity-95"
          >
            <img
              src="/img/logo-mazaya-gold.png"
              alt="Logo Kaligrafi Mazaya"
              className="h-9 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-300 group-hover:scale-105"
            />
            <span className="drop-shadow-sm">MAZAYA</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            <NavLink to="/" end className={navLinkClass}>
              Beranda
            </NavLink>
            <button
              type="button"
              onClick={() => handleScrollToSection('menu-section')}
              className="rounded-full px-3.5 py-2 text-xs font-semibold tracking-wide text-cream-100/85 transition-colors hover:bg-white/10 hover:text-gold-100"
            >
              Menu
            </button>
            <NavLink to="/pool" className={navLinkClass}>
              Swimming Pool
            </NavLink>
            <NavLink to="/moments" className={navLinkClass}>
              Acara & Momen
            </NavLink>
            {user && (
              <NavLink to="/reservasi" className={navLinkClass}>
                Reservasi Saya
              </NavLink>
            )}
            {user && isStaffRole(user.role) && (
              <Link
                to={getDefaultRouteForRole(user.role)}
                className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-gold-400/40 bg-gold-400/15 px-3.5 py-1.5 text-xs font-bold text-gold-200 transition-colors hover:bg-gold-400/25"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Panel Staf
              </Link>
            )}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {user ? (
              <>
                <Link
                  to="/notifikasi"
                  className="relative rounded-full p-2 text-cream-100/85 transition-colors hover:bg-white/10 hover:text-gold-200"
                  title="Notifikasi"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold-400 px-1 text-[10px] font-extrabold text-sage-900">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <Link
                  to="/profil"
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-cream-100 transition-colors hover:bg-white/15"
                >
                  <UserIcon className="h-3.5 w-3.5 text-gold-300" />
                  <span className="max-w-[130px] truncate">{user.nama}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-full p-2 text-cream-100/75 transition-colors hover:bg-red-500/20 hover:text-red-200"
                  title="Keluar"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-full px-4 py-2 text-xs font-semibold text-cream-100 transition-colors hover:bg-white/10"
                >
                  Masuk
                </Link>
                <Link
                  to="/register"
                  className="rounded-full bg-gold-400 px-4 py-2 text-xs font-bold text-sage-900 shadow-gold transition-all hover:bg-gold-300"
                >
                  Daftar Akun
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-xl p-2 text-cream-100 hover:bg-white/10 md:hidden"
            aria-label="Buka menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="overflow-hidden border-t border-white/10 bg-sage-700 md:hidden"
            >
              <div className="flex flex-col gap-1 px-4 py-4">
                <Link
                  to="/"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-cream-100 hover:bg-white/10"
                >
                  Beranda
                </Link>
                <button
                  type="button"
                  onClick={() => handleScrollToSection('menu-section')}
                  className="rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-cream-100 hover:bg-white/10"
                >
                  Katalog Menu
                </button>
                <Link
                  to="/pool"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-cream-100 hover:bg-white/10"
                >
                  Swimming Pool
                </Link>
                <Link
                  to="/moments"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-3 py-2.5 text-sm font-semibold text-cream-100 hover:bg-white/10"
                >
                  Acara & Momen
                </Link>

                {user ? (
                  <>
                    <div className="my-2 border-t border-white/10" />
                    <Link
                      to="/reservasi"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-gold-200 hover:bg-white/10"
                    >
                      <CalendarDays className="h-4 w-4" />
                      Reservasi Saya
                    </Link>
                    <Link
                      to="/notifikasi"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-semibold text-cream-100 hover:bg-white/10"
                    >
                      <span className="flex items-center gap-2">
                        <Bell className="h-4 w-4" />
                        Notifikasi
                      </span>
                      {unreadCount > 0 && (
                        <span className="rounded-full bg-gold-400 px-2 py-0.5 text-xs font-bold text-sage-900">
                          {unreadCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      to="/profil"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-cream-100 hover:bg-white/10"
                    >
                      <UserIcon className="h-4 w-4" />
                      Profil ({user.nama})
                    </Link>
                    {isStaffRole(user.role) && (
                      <Link
                        to={getDefaultRouteForRole(user.role)}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center gap-2 rounded-xl bg-gold-400/20 px-3 py-2.5 text-sm font-bold text-gold-200"
                      >
                        <LayoutDashboard className="h-4 w-4" />
                        Panel Staf ({user.role})
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-red-300 hover:bg-red-500/10"
                    >
                      <LogOut className="h-4 w-4" />
                      Keluar
                    </button>
                  </>
                ) : (
                  <div className="mt-3 flex gap-2 border-t border-white/10 pt-3">
                    <Link
                      to="/login"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-full border border-white/25 py-2.5 text-center text-xs font-bold text-cream-50"
                    >
                      Masuk
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileOpen(false)}
                      className="flex-1 rounded-full bg-gold-400 py-2.5 text-center text-xs font-bold text-sage-900"
                    >
                      Daftar
                    </Link>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="no-print border-t border-gold-400/25 bg-sage-700 text-cream-50">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            <div className="flex items-center gap-2.5 font-serif text-2xl tracking-[0.14em] text-gold-300">
              <img
                src="/img/logo-mazaya-gold.png"
                alt="Logo Kaligrafi Mazaya"
                className="h-9 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
              />
              <span>MAZAYA</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-cream-100/85">
              {info.profil.deskripsi}
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <h4 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-300">
              Lokasi, Jam Buka &amp; Harga
            </h4>
            <a
              href="https://www.google.com/maps/search/?api=1&query=Mazaya+Resto+%26+Swimming+Pool+Jl.+Janti+Kademangan+Sidowayah+Polanharjo+Klaten"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-start gap-2.5 text-cream-100/90 transition-colors hover:text-gold-200"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-300" />
              <span className="underline decoration-gold-300/40 underline-offset-4 hover:decoration-gold-200">
                {info.alamat}
              </span>
            </a>
            <p className="flex items-center gap-2.5 text-cream-100/90">
              <Clock className="h-4 w-4 shrink-0 text-gold-300" />
              <span>
                {info.profil.jam_operasional.label ||
                  `Setiap hari, pukul ${info.profil.jam_operasional.buka} – ${info.profil.jam_operasional.tutup} WIB`}
              </span>
            </p>
            {info.kisaran_harga && (
              <p className="flex items-center gap-2.5 text-cream-100/90">
                <Wallet className="h-4 w-4 shrink-0 text-gold-300" />
                <span>Kisaran Harga: {info.kisaran_harga}</span>
              </p>
            )}
          </div>

          <div className="space-y-3 text-sm">
            <h4 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-300">
              Telepon / Reservasi &amp; Kanal Resmi
            </h4>
            <a
              href={info.kontak.whatsapp_url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2.5 text-cream-100/90 transition-colors hover:text-gold-200"
            >
              <Phone className="h-4 w-4 text-gold-300" />
              <span>{info.kontak.telepon_display || `+${info.kontak.whatsapp}`}</span>
            </a>
            <a
              href={`mailto:${info.kontak.email}`}
              className="flex items-center gap-2.5 text-cream-100/90 transition-colors hover:text-gold-200"
            >
              <Mail className="h-4 w-4 text-gold-300" />
              <span>{info.kontak.email}</span>
            </a>
            <div className="flex flex-wrap gap-2 pt-1">
              {info.media_sosial.map((soc) => (
                <a
                  key={soc.platform}
                  href={soc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-cream-100/25 px-3 py-1.5 text-xs font-semibold text-cream-50 transition-colors hover:border-gold-300 hover:text-gold-200"
                >
                  <SocialIcon platform={soc.platform} className="h-3.5 w-3.5 shrink-0 text-gold-300" />
                  <span>
                    {soc.platform} ({soc.handle})
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-cream-100/15 py-4 text-center text-xs text-cream-100/70">
          © {new Date().getFullYear()} {info.profil.nama}. Seluruh hak cipta dilindungi.
        </div>
      </footer>
    </div>
  );
};
