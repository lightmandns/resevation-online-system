import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  Heart,
  MapPin,
  Phone,
  Search,
  Sparkles,
  Tag,
  UtensilsCrossed,
  Wallet,
  Waves,
  PartyPopper,
  SlidersHorizontal,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { MenuItem, Promotion } from '../../types/api';
import {
  formatCurrency,
  formatShortDateId,
  getFallbackFoodImage,
  normalizeMenuItem,
} from '../../utils/format';
import { PageTransition, Reveal } from '../../components/ui/Reveal';
import { Modal } from '../../components/ui/Modal';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';

const FAV_KEY = 'mazaya_fav_menus';
const GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=Mazaya+Resto+%26+Swimming+Pool+Jl.+Janti+Kademangan+Sidowayah+Polanharjo+Klaten';

export const HomePage: React.FC = () => {
  const { info } = useRestaurant();
  const { user } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [menusLoading, setMenusLoading] = useState(true);
  const [menusError, setMenusError] = useState<string | null>(null);
  const [promotions, setPromotions] = useState<Promotion[]>([]);

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'default' | 'low' | 'high' | 'az'>('default');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(FAV_KEY) || '[]') as string[];
    } catch {
      return [];
    }
  });
  const [selectedMenu, setSelectedMenu] = useState<MenuItem | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Smooth scroll when navigating to /#section from another route
  useEffect(() => {
    if (!location.hash) return;
    const id = location.hash.replace('#', '');
    const timer = window.setTimeout(() => {
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [location.hash]);

  const fetchPublicCatalog = async () => {
    setMenusLoading(true);
    setMenusError(null);
    try {
      const [menuRes, promoRes] = await Promise.all([
        api.get<Array<Partial<MenuItem> & Record<string, unknown>>>('/public/menus', {
          per_page: 100,
        }),
        api.get<Promotion[]>('/public/promotions').catch(() => ({ data: [] as Promotion[] })),
      ]);
      const normalized = (Array.isArray(menuRes.data) ? menuRes.data : []).map(normalizeMenuItem);
      setMenus(normalized);
      setPromotions(Array.isArray(promoRes.data) ? promoRes.data : []);
    } catch (err) {
      setMenusError(err instanceof Error ? err.message : 'Gagal memuat katalog menu.');
    } finally {
      setMenusLoading(false);
    }
  };

  useEffect(() => {
    void fetchPublicCatalog();
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    menus.forEach((m) => {
      if (m.kategori) set.add(m.kategori);
    });
    return Array.from(set);
  }, [menus]);

  const filteredMenus = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = menus.filter((m) => {
      if (activeCategory !== 'all' && m.kategori !== activeCategory) return false;
      if (!q) return true;
      return [m.nama, m.kategori, m.deskripsi ?? ''].join(' ').toLowerCase().includes(q);
    });

    if (sortBy === 'low') return [...list].sort((a, b) => a.harga - b.harga);
    if (sortBy === 'high') return [...list].sort((a, b) => b.harga - a.harga);
    if (sortBy === 'az') return [...list].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    return list;
  }, [menus, search, activeCategory, sortBy]);

  const toggleFavorite = (menu: MenuItem) => {
    setFavorites((prev) => {
      const exists = prev.includes(menu.id);
      const next = exists ? prev.filter((id) => id !== menu.id) : [...prev, menu.id];
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
      toast.info(exists ? `${menu.nama} dihapus dari favorit.` : `${menu.nama} disimpan ke favorit.`);
      return next;
    });
  };

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tabOptions = useMemo(
    () => [
      { key: 'all', label: `Semua Menu (${menus.length})` },
      ...categories.map((cat) => ({
        key: cat,
        label: `Menu ${cat}`,
      })),
    ],
    [categories, menus.length]
  );

  return (
    <PageTransition>
      {/* HERO COVER — Softly Blurred /img/background.png + Deep Sage Green Overlay for Crisp Text */}
      <section className="relative isolate overflow-hidden bg-sage-900 text-cream-50">
        {/* Full-bleed background.png with soft blur(2.5px), lowered opacity, and bleed-safe scale */}
        <img
          src="/img/background.png"
          alt={info.profil.nama}
          className="animate-kenburns pointer-events-none absolute inset-0 -z-20 h-full w-full scale-105 object-cover object-[center_48%] opacity-30 blur-[2.5px]"
        />

        {/* Strengthened soft dark-Sage Green gradient overlays for effortless text legibility */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-sage-900/92 via-sage-800/84 to-sage-800/76"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-sage-900/92 via-sage-900/35 to-sage-900/60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 -z-10 h-96 w-96 rounded-full bg-gold-400/10 blur-3xl"
        />

        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          {/* 1. Hero Entrance: Gentle Scale + Fade for MAZAYA Wordmark */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-4xl"
          >
            <div className="inline-flex items-center gap-2.5 rounded-full border border-gold-300/45 bg-sage-900/50 px-4 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.24em] text-gold-200 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-gold-400" />
              Resto · Swimming Pool · Family Dining
            </div>

            <div className="mt-5 flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <span className="font-serif text-6xl leading-none tracking-[0.14em] text-gold-300 drop-shadow-[0_4px_24px_rgba(18,30,20,0.65)] sm:text-7xl lg:text-8xl">
                MAZAYA
              </span>
              <span className="text-xs font-extrabold uppercase tracking-[0.34em] text-cream-50/95 sm:text-sm">
                RESTO &amp; SWIMMING POOL
              </span>
            </div>
            <div className="mt-4 h-[2px] w-24 rounded-full bg-gradient-to-r from-gold-400 via-gold-300 to-transparent" />
          </motion.div>

          {/* 2. Calm Staggered Slide-Up: Main Headline, Description & CTAs */}
          <div className="mt-8 max-w-3xl">
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.58, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-4xl leading-[1.1] tracking-tight text-cream-50 drop-shadow-[0_2px_12px_rgba(18,30,20,0.45)] sm:text-5xl lg:text-6xl"
            >
              Satu tempat untuk{' '}
              <span className="italic text-gold-300">rasa, suasana,</span> dan cerita.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="mt-5 max-w-2xl text-sm leading-relaxed text-cream-50/95 sm:text-base"
            >
              {info.profil.deskripsi}
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
              className="mt-8 flex flex-wrap items-center gap-3.5"
            >
              <Link
                to={user ? '/reservasi/baru' : '/login'}
                className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-gradient-to-r from-gold-500 via-gold-400 to-gold-500 px-7 py-3.5 text-sm font-bold text-sage-900 shadow-gold transition-all duration-300 hover:-translate-y-0.5 hover:brightness-105 active:translate-y-0"
              >
                <span className="relative z-10 inline-flex items-center gap-2">
                  Rencanakan Kunjungan
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </span>
                <span
                  aria-hidden="true"
                  className="animate-gold-sheen pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent"
                />
              </Link>
              <button
                type="button"
                onClick={() => scrollToId('jelajahi')}
                className="group inline-flex items-center gap-2 rounded-full border border-cream-50/45 bg-sage-900/35 px-6 py-3.5 text-sm font-semibold text-cream-50 backdrop-blur-md transition-all duration-300 hover:-translate-y-0.5 hover:border-gold-300 hover:bg-sage-900/55"
              >
                Jelajahi Mazaya
                <ArrowDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" />
              </button>
            </motion.div>
          </div>

          {/* 3. Structured 4-Column Info Bar (Clickable Google Maps + WhatsApp) */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.58, delay: 0.48, ease: [0.22, 1, 0.36, 1] }}
            className="mt-12 grid grid-cols-1 gap-3 rounded-3xl border border-gold-300/35 bg-sage-900/65 p-4 shadow-card backdrop-blur-md sm:grid-cols-2 lg:grid-cols-4 sm:p-5"
          >
            {/* Clickable Google Maps Address */}
            <a
              href={GOOGLE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 rounded-2xl border border-transparent bg-cream-50/10 p-3 transition-all duration-200 hover:border-gold-300/45 hover:bg-cream-50/16"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/20 text-gold-300 transition-colors group-hover:bg-gold-400 group-hover:text-sage-900">
                <MapPin className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-300">
                    Alamat · Buka Maps
                  </p>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-gold-300 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <p className="mt-0.5 text-xs leading-snug text-cream-50/95 underline decoration-gold-300/35 underline-offset-2 group-hover:text-gold-100 group-hover:decoration-gold-300">
                  {info.alamat}
                </p>
              </div>
            </a>

            <div className="flex items-start gap-3 rounded-2xl bg-cream-50/10 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/20 text-gold-300">
                <Clock className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-300">
                  Jam Buka
                </p>
                <p className="mt-0.5 text-xs leading-snug text-cream-50/95">
                  {info.profil.jam_operasional.label ||
                    `Setiap hari, pukul ${info.profil.jam_operasional.buka} – ${info.profil.jam_operasional.tutup} WIB`}
                </p>
              </div>
            </div>

            <a
              href={info.kontak.whatsapp_url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-start gap-3 rounded-2xl border border-transparent bg-cream-50/10 p-3 transition-all duration-200 hover:border-gold-300/45 hover:bg-cream-50/16"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/20 text-gold-300 transition-colors group-hover:bg-gold-400 group-hover:text-sage-900">
                <Phone className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-300">
                    Telepon / Reservasi
                  </p>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-gold-300 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
                <p className="mt-0.5 text-xs font-semibold text-cream-50 group-hover:text-gold-200">
                  {info.kontak.telepon_display || `+${info.kontak.whatsapp}`}
                </p>
              </div>
            </a>

            <div className="flex items-start gap-3 rounded-2xl bg-cream-50/10 p-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold-400/20 text-gold-300">
                <Wallet className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-300">
                  Kisaran Harga
                </p>
                <p className="mt-0.5 text-xs font-semibold text-cream-50/95">
                  {info.kisaran_harga || 'Rp25.000 – Rp50.000 per orang'}
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* INTRO & UPGRADED 3 FEATURE CARDS SECTION */}
      <section id="jelajahi" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <Reveal>
          <div className="grid grid-cols-1 items-end gap-8 md:grid-cols-12">
            <div className="md:col-span-7">
              <span className="section-kicker">
                <Sparkles className="h-3.5 w-3.5" />A Place to Gather
              </span>
              <h2 className="mt-3 font-serif text-4xl leading-tight text-sage-900 sm:text-5xl">
                Lebih dari sekadar{' '}
                <span className="italic text-gold-600">tempat untuk makan.</span>
              </h2>
            </div>
            <div className="md:col-span-5">
              <p className="text-sm leading-relaxed text-sage-600">
                Mazaya menyatukan cita rasa hidangan segar, area kolam renang keluarga, serta ruang
                privat dan ballroom untuk setiap momen kebersamaan Anda.
              </p>
              <button
                type="button"
                onClick={() => scrollToId('menu-section')}
                className="mt-4 inline-flex items-center gap-2 border-b border-gold-500 pb-1 text-xs font-extrabold uppercase tracking-wider text-gold-700 transition-colors hover:text-sage-900"
              >
                Temukan menu kami
                <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Reveal>

        {/* Luxury Editorial 3 Feature Cards */}
        <div className="mt-11 grid grid-cols-1 gap-6 md:grid-cols-3">
          {/* Card 01 — Resto & Dining */}
          <Reveal delay={0.04}>
            <div className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[1.75rem] border border-sage-500/40 bg-gradient-to-br from-sage-700 via-sage-600 to-sage-700 p-7 text-cream-50 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-[0_18px_40px_-12px_rgba(74,99,77,0.34)]">
              {/* Subtle top gold hairline & watermark ordinal */}
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-gold-400 via-gold-300 to-transparent opacity-80" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 top-3 font-serif text-8xl leading-none text-cream-50/[0.07] select-none"
              >
                01
              </span>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-300/45 bg-gold-400/15 text-gold-300 transition-colors duration-300 group-hover:bg-gold-400 group-hover:text-sage-900">
                    <UtensilsCrossed className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-gold-300/35 bg-sage-800/45 px-3 py-1 font-serif text-sm tracking-widest text-gold-300">
                    01
                  </span>
                </div>

                <div className="mt-6 flex items-center gap-2">
                  <span className="h-px w-6 bg-gold-300/70" />
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold-200">
                    Dine &amp; Enjoy
                  </p>
                </div>

                <h3 className="mt-2 font-serif text-3xl text-cream-50">Resto &amp; Dining</h3>
                <p className="mt-3 text-sm leading-relaxed text-cream-100/85">
                  Hidangan lokal dan western dimasak segar sesuai pesanan, tersedia pre-order menu
                  sebelum kedatangan.
                </p>
              </div>

              <div className="relative z-10 mt-7 border-t border-cream-100/15 pt-5">
                <button
                  type="button"
                  onClick={() => scrollToId('menu-section')}
                  className="inline-flex w-full items-center justify-between rounded-full border border-gold-300/35 bg-cream-50/10 px-4 py-2.5 text-xs font-bold text-gold-200 transition-all duration-200 hover:border-gold-300 hover:bg-gold-400 hover:text-sage-900"
                >
                  <span>Eksplorasi Katalog Menu</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          </Reveal>

          {/* Card 02 — Swimming Pool */}
          <Reveal delay={0.12}>
            <Link
              to="/pool"
              className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[1.75rem] border border-cream-300 bg-gradient-to-br from-cream-50 via-cream-50 to-sage-50 p-7 text-sage-900 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-[0_18px_38px_-12px_rgba(200,162,75,0.28)]"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-sage-500 via-gold-400 to-transparent opacity-75" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 top-3 font-serif text-8xl leading-none text-sage-600/[0.06] select-none"
              >
                02
              </span>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sage-300/70 bg-sage-100 text-sage-700 transition-colors duration-300 group-hover:border-gold-400 group-hover:bg-sage-600 group-hover:text-cream-50">
                    <Waves className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-sage-200 bg-sage-50 px-3 py-1 font-serif text-sm tracking-widest text-sage-700">
                    02
                  </span>
                </div>

                <div className="mt-6 flex items-center gap-2">
                  <span className="h-px w-6 bg-sage-500/70" />
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-sage-600">
                    Splash &amp; Relax
                  </p>
                </div>

                <h3 className="mt-2 font-serif text-3xl text-sage-900">Swimming Pool</h3>
                <p className="mt-3 text-sm leading-relaxed text-sage-600">
                  Area kolam renang jernih, gazebo tepi kolam, ruang bilas bersih, serta mushola
                  nyaman untuk quality time keluarga.
                </p>
              </div>

              <div className="relative z-10 mt-7 border-t border-cream-200 pt-5">
                <span className="inline-flex w-full items-center justify-between rounded-full border border-sage-300/70 bg-white px-4 py-2.5 text-xs font-bold text-sage-800 transition-all duration-200 group-hover:border-gold-400 group-hover:bg-sage-600 group-hover:text-cream-50">
                  <span>Lihat Galeri &amp; Fasilitas</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          </Reveal>

          {/* Card 03 — Gather & Celebrate */}
          <Reveal delay={0.2}>
            <Link
              to="/moments"
              className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[1.75rem] border border-gold-200 bg-gradient-to-br from-gold-50 via-cream-50 to-cream-50 p-7 text-sage-900 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold-500 hover:shadow-[0_18px_38px_-12px_rgba(200,162,75,0.32)]"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-gold-500 via-gold-300 to-transparent opacity-85" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-2 top-3 font-serif text-8xl leading-none text-gold-600/[0.08] select-none"
              >
                03
              </span>

              <div className="relative z-10">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-gold-300 bg-gold-100 text-gold-700 transition-colors duration-300 group-hover:bg-gold-500 group-hover:text-cream-50">
                    <PartyPopper className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-gold-300/70 bg-gold-100/70 px-3 py-1 font-serif text-sm tracking-widest text-gold-700">
                    03
                  </span>
                </div>

                <div className="mt-6 flex items-center gap-2">
                  <span className="h-px w-6 bg-gold-500/70" />
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-gold-700">
                    Moments Together
                  </p>
                </div>

                <h3 className="mt-2 font-serif text-3xl text-sage-900">Gather &amp; Celebrate</h3>
                <p className="mt-3 text-sm leading-relaxed text-sage-600">
                  Venue fleksibel untuk pernikahan intim, gathering perusahaan, ulang tahun, hingga
                  paket prasmanan khusus.
                </p>
              </div>

              <div className="relative z-10 mt-7 border-t border-gold-200/70 pt-5">
                <span className="inline-flex w-full items-center justify-between rounded-full border border-gold-300 bg-white px-4 py-2.5 text-xs font-bold text-gold-700 transition-all duration-200 group-hover:border-gold-500 group-hover:bg-gold-500 group-hover:text-cream-50">
                  <span>Lihat Layanan Acara</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ACTIVE PROMOTIONS */}
      {promotions.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-6 sm:px-6 lg:px-8">
          <Reveal>
            <div className="rounded-3xl border border-gold-300/70 bg-gradient-to-r from-gold-50 via-cream-50 to-gold-50 p-6 shadow-soft sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="section-kicker">
                    <Tag className="h-3.5 w-3.5" />
                    Penawaran Spesial
                  </span>
                  <h2 className="mt-1 font-serif text-2xl text-sage-900 sm:text-3xl">
                    Promo Spesial Mazaya
                  </h2>
                </div>
                <Link to={user ? '/reservasi/baru' : '/login'} className="btn-outline text-xs">
                  Gunakan saat reservasi <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                {promotions.map((promo) => (
                  <div
                    key={promo.id}
                    className="rounded-2xl border border-gold-200 bg-white/90 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-soft"
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 text-gold-500">✦</span>
                      <div>
                        <h3 className="font-serif text-lg text-sage-900">{promo.judul}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-sage-600">
                          {promo.deskripsi}
                        </p>
                        <p className="mt-2.5 text-[11px] font-semibold text-gold-700">
                          Berlaku: {formatShortDateId(promo.tanggal_mulai)}
                          {promo.tanggal_selesai
                            ? ` – ${formatShortDateId(promo.tanggal_selesai)}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* MENU CATALOG SECTION — Calm Cross-Fade & Smooth Underline Tabs */}
      <section
        id="menu-section"
        className="mx-auto max-w-7xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8"
      >
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-cream-300 pt-10">
            <div>
              <span className="section-kicker">Mazaya&apos;s Selection</span>
              <h2 className="mt-2 font-serif text-4xl text-sage-900">Jelajahi Menu</h2>
              <p className="mt-1 text-sm text-sage-600">
                Temukan hidangan pilihan untuk makan di tempat atau pre-order reservasi Anda.
              </p>
            </div>
            <span className="hidden text-[11px] font-extrabold uppercase tracking-[0.2em] text-gold-600 sm:inline">
              Made For Shared Moments
            </span>
          </div>
        </Reveal>

        {/* Search, Sort & Clean Category Tabs */}
        <Reveal delay={0.05} className="mt-6">
          <div className="rounded-2xl border border-cream-300/80 bg-cream-50 p-4 shadow-soft">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="relative sm:col-span-8">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama hidangan, rempah, atau deskripsi..."
                  className="input-field pl-10"
                />
              </div>
              <div className="relative sm:col-span-4">
                <SlidersHorizontal className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="input-field pl-10"
                  aria-label="Urutkan menu"
                >
                  <option value="default">Urutan default</option>
                  <option value="low">Harga terendah</option>
                  <option value="high">Harga tertinggi</option>
                  <option value="az">Nama A – Z</option>
                </select>
              </div>
            </div>

            {/* Clean Underline / Pill Category Tabs with Calm Indicator */}
            <div
              className="mt-4 flex flex-wrap items-center gap-1 border-b border-cream-200 pb-1"
              role="tablist"
              aria-label="Kategori menu"
            >
              {tabOptions.map((tab) => {
                const isActive = activeCategory === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveCategory(tab.key)}
                    className={`relative rounded-full px-4 py-2 text-xs font-bold transition-colors duration-200 ${
                      isActive
                        ? 'text-sage-900'
                        : 'text-sage-600 hover:bg-cream-200/60 hover:text-sage-900'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="menu-category-indicator"
                        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-full border border-gold-400/60 bg-gold-100/80"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </Reveal>

        {/* Menu Grid — Clean 220ms Opacity Cross-Fade on Tab Change (Zero Bouncing) */}
        <div className="mt-7">
          {menusLoading ? (
            <SkeletonCard count={6} />
          ) : menusError ? (
            <EmptyState
              title="Menu belum dapat dimuat"
              description={menusError}
              action={
                <button type="button" onClick={fetchPublicCatalog} className="btn-primary">
                  Muat ulang katalog
                </button>
              }
            />
          ) : filteredMenus.length === 0 ? (
            <EmptyState
              icon={<Search className="h-6 w-6" />}
              title="Menu tidak ditemukan"
              description="Coba ubah kata kunci pencarian atau pilih kategori lain."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setActiveCategory('all');
                  }}
                  className="btn-outline"
                >
                  Reset filter
                </button>
              }
            />
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeCategory}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
                className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
              >
                {filteredMenus.map((item) => {
                  const isFav = favorites.includes(item.id);
                  const photoSrc = item.foto_url || getFallbackFoodImage(item.id || item.nama);

                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col overflow-hidden rounded-3xl border border-cream-300/75 bg-cream-50 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-card"
                    >
                      <div className="relative h-52 overflow-hidden bg-cream-200">
                        <img
                          src={photoSrc}
                          alt={item.nama}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = getFallbackFoodImage(item.nama);
                          }}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-sage-900/45 via-transparent to-transparent" />
                        <span className="absolute left-3.5 top-3.5 rounded-full bg-cream-50/95 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-sage-800 shadow-sm">
                          {item.kategori}
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleFavorite(item)}
                          aria-label={isFav ? 'Hapus dari favorit' : 'Simpan ke favorit'}
                          className={`absolute right-3.5 top-3.5 flex h-9 w-9 items-center justify-center rounded-full backdrop-blur-md transition-colors duration-200 ${
                            isFav
                              ? 'bg-gold-400 text-sage-900'
                              : 'bg-cream-50/90 text-sage-700 hover:bg-white'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                        {item.minimal_porsi > 1 && (
                          <span className="absolute bottom-3 left-3.5 rounded-full bg-sage-800/85 px-2.5 py-0.5 text-[10px] font-semibold text-gold-200 backdrop-blur-sm">
                            Min. {item.minimal_porsi} porsi
                          </span>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <h3 className="font-serif text-xl text-sage-900">{item.nama}</h3>
                        <p className="mt-1.5 line-clamp-2 flex-1 text-xs leading-relaxed text-sage-600">
                          {item.deskripsi ||
                            'Hidangan pilihan khas Mazaya yang dimasak segar untuk momen bersantap Anda.'}
                        </p>
                        <div className="mt-4 flex items-center justify-between gap-3 border-t border-cream-200 pt-4">
                          <span className="text-base font-extrabold text-gold-700">
                            {formatCurrency(item.harga)}
                          </span>
                          {/* Always pass the actual MenuItem object (never raw array index) */}
                          <button
                            type="button"
                            onClick={() => setSelectedMenu(item)}
                            className="btn-primary px-4 py-2 text-xs"
                          >
                            Lihat Detail
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </section>

      {/* SECTION 5 — STACKED VERTICAL LAYOUT: FASILITAS & INFORMASI (TOP) -> FAQ (BOTTOM) */}
      <section className="border-t border-cream-300 bg-cream-50/80 py-16">
        <div className="mx-auto max-w-6xl space-y-16 px-4 sm:px-6 lg:px-8">
          {/* TOP BLOCK: Fasilitas & Informasi (Full Width) */}
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <span className="section-kicker">Fasilitas &amp; Informasi</span>
                <h2 className="mt-2 font-serif text-3xl text-sage-900 sm:text-4xl">
                  Kenyamanan Lengkap untuk Keluarga
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-sage-600">
                  Berlokasi strategis di{' '}
                  <a
                    href={GOOGLE_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-sage-800 underline decoration-gold-500/60 underline-offset-4 hover:text-gold-700"
                  >
                    {info.alamat}
                  </a>
                  , dilengkapi fasilitas menyeluruh untuk bersantap santai, berenang, beribadah,
                  hingga menyelenggarakan acara keluarga dan komunitas.
                </p>
              </div>
              <a
                href={GOOGLE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-outline text-xs"
              >
                <MapPin className="h-3.5 w-3.5 text-gold-600" />
                Lihat Lokasi di Google Maps
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {info.fasilitas.map((fac) => (
                <div
                  key={fac}
                  className="flex items-start gap-3 rounded-2xl border border-cream-300/80 bg-white px-4 py-4 text-sm font-medium text-sage-800 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-soft"
                >
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-sage-100 text-sage-700">
                    <CheckCircle2 className="h-4 w-4" />
                  </span>
                  <span className="leading-snug">{fac}</span>
                </div>
              ))}
            </div>
          </Reveal>

          {/* BOTTOM BLOCK: Pertanyaan Umum (FAQ) — Clean Full-Width Stacked Accordion */}
          <Reveal delay={0.08}>
            <div className="border-t border-cream-300 pt-14">
              <div className="mx-auto max-w-4xl">
                <div className="text-center">
                  <span className="section-kicker">Pertanyaan Umum</span>
                  <h2 className="mt-2 font-serif text-3xl text-sage-900 sm:text-4xl">
                    Seputar Reservasi &amp; Pre-Order
                  </h2>
                  <p className="mx-auto mt-2 max-w-xl text-sm text-sage-600">
                    Temukan jawaban cepat mengenai alur pemesanan tempat, uang muka (DP), pre-order
                    menu, dan layanan acara khusus Mazaya.
                  </p>
                </div>

                <div className="mt-8 space-y-3">
                  {info.faq.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div
                        key={faq.pertanyaan}
                        className={`overflow-hidden rounded-2xl border bg-white transition-colors duration-200 ${
                          isOpen
                            ? 'border-gold-400 shadow-soft'
                            : 'border-cream-300/80 hover:border-sage-400'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-bold text-sage-900 transition-colors hover:bg-cream-50/70"
                        >
                          <span>{faq.pertanyaan}</span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-gold-600 transition-transform duration-200 ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                              className="overflow-hidden"
                            >
                              <p className="border-t border-cream-200 px-6 py-4 text-sm leading-relaxed text-sage-600">
                                {faq.jawaban}
                              </p>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* MENU DETAIL MODAL */}
      <Modal
        open={Boolean(selectedMenu)}
        onClose={() => setSelectedMenu(null)}
        size="md"
        noPadding
      >
        {selectedMenu && (
          <div>
            <div className="relative h-64 w-full overflow-hidden bg-cream-200 sm:h-72">
              <img
                src={
                  selectedMenu.foto_url ||
                  getFallbackFoodImage(selectedMenu.id || selectedMenu.nama)
                }
                alt={selectedMenu.nama}
                onError={(e) => {
                  e.currentTarget.src = getFallbackFoodImage(selectedMenu.nama);
                }}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedMenu(null)}
                className="absolute right-4 top-4 rounded-full bg-sage-900/75 px-3 py-1.5 text-xs font-bold text-cream-50 backdrop-blur-md hover:bg-sage-900"
              >
                Tutup
              </button>
              <span className="absolute bottom-4 left-5 rounded-full bg-cream-50/95 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-sage-800">
                {selectedMenu.kategori}
              </span>
            </div>

            <div className="p-6">
              <h3 className="font-serif text-3xl text-sage-900">{selectedMenu.nama}</h3>
              <p className="mt-2 text-sm leading-relaxed text-sage-600">
                {selectedMenu.deskripsi ||
                  'Disiapkan segar dari dapur Mazaya dengan bahan pilihan berkualitas.'}
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-cream-200 bg-white p-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sage-500">
                    Harga per Porsi
                  </span>
                  <p className="mt-0.5 text-xl font-extrabold text-gold-700">
                    {formatCurrency(selectedMenu.harga)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sage-500">
                    Minimal Pemesanan
                  </span>
                  <p className="mt-0.5 text-base font-bold text-sage-800">
                    {selectedMenu.minimal_porsi} Porsi
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMenu(null);
                    navigate(user ? '/reservasi/baru' : '/login');
                  }}
                  className="btn-primary flex-1"
                >
                  Reservasi &amp; Pre-Order Menu
                  <ArrowUpRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMenu(null)}
                  className="btn-outline"
                >
                  Kembali
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </PageTransition>
  );
};
