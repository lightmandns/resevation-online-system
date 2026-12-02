import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Expand,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  Wallet,
  Waves,
  X,
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { PageTransition, Reveal } from '../../components/ui/Reveal';

interface GalleryItem {
  id: string;
  src: string;
  title: string;
  category: string;
  description: string;
  span?: string;
  objectPosition?: string;
}

const FACILITY_GALLERY: GalleryItem[] = [
  {
    id: 'pool-utama',
    src: '/img/pool_mazaya.png',
    title: 'Area Kolam Renang Utama',
    category: 'Swimming Pool',
    description:
      'Kolam renang jernih dengan suasana terbuka yang sejuk, dilengkapi wahana perosotan anak serta tempat duduk tepi kolam untuk keluarga.',
    span: 'md:col-span-2',
    objectPosition: 'object-[center_72%]',
  },
  {
    id: 'pool-2',
    src: '/img/pool-2.png',
    title: 'Area Tepi Kolam & Rekreasi',
    category: 'Swimming Pool',
    description:
      'Sudut bersantai di pinggir kolam yang terhubung langsung dengan area makan dan gazebo keluarga Mazaya.',
  },
  {
    id: 'toilet',
    src: '/img/toilet.png',
    title: 'Area Toilet Bersih & Terawat',
    category: 'Fasilitas Kebersihan',
    description:
      'Toilet dan ruang bilas yang dijaga kebersihannya secara berkala demi kenyamanan pengunjung setelah berenang.',
  },
  {
    id: 'tempat-wudhu',
    src: '/img/tempat_wudhu.png',
    title: 'Tempat Wudhu Nyaman',
    category: 'Fasilitas Ibadah',
    description:
      'Area wudhu tertata rapi, bersih, dan mudah dijangkau tepat di samping area mushola Mazaya.',
  },
  {
    id: 'mushola',
    src: '/img/mushola.png',
    title: 'Mushola Mazaya',
    category: 'Fasilitas Ibadah',
    description:
      'Ruang ibadah yang tenang, bersih, dan nyaman agar pengunjung tetap dapat beribadah dengan khusyuk saat berkunjung.',
  },
];

export const SwimmingPoolPage: React.FC = () => {
  const { info } = useRestaurant();
  const { user } = useAuth();
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const highlights = [
    {
      icon: Waves,
      title: 'Area Kolam Keluarga',
      desc: 'Dirancang nyaman untuk bersantai bersama anak-anak maupun rombongan keluarga besar.',
    },
    {
      icon: Sun,
      title: 'Gazebo & Area Semi-Outdoor',
      desc: 'Nikmati sajian hangat langsung dari dapur Mazaya di tepi kolam dengan suasana sejuk.',
    },
    {
      icon: ShieldCheck,
      title: 'Fasilitas Lengkap & Bersih',
      desc: 'Dilengkapi toilet & ruang bilas bersih, tempat wudhu, mushola, area parkir luas, dan Wi-Fi gratis.',
    },
  ];

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % FACILITY_GALLERY.length
        );
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null
            ? null
            : (prev - 1 + FACILITY_GALLERY.length) % FACILITY_GALLERY.length
        );
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex]);

  const activePhoto = lightboxIndex !== null ? FACILITY_GALLERY[lightboxIndex] : null;

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Banner Hero using /img/pool_mazaya.png positioned cleanly on the pool & signage */}
        <section className="relative isolate overflow-hidden rounded-[2rem] bg-sage-900 text-cream-50 shadow-card">
          <motion.img
            src="/img/pool_mazaya.png"
            alt="Kolam Renang Mazaya Resto & Swimming Pool"
            initial={{ scale: 1.07 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 -z-20 h-full w-full object-cover object-[center_72%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-r from-sage-900/90 via-sage-900/68 to-sage-900/32"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 -z-10 bg-gradient-to-t from-sage-900/82 via-transparent to-sage-900/25"
          />

          <div className="relative z-10 max-w-2xl px-7 py-16 sm:px-12 sm:py-24">
            <motion.span
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="inline-flex items-center gap-2 rounded-full border border-gold-300/35 bg-sage-900/50 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold-300 backdrop-blur-sm"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Splash · Relax · Recharge
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.1 }}
              className="mt-4 font-serif text-4xl leading-tight drop-shadow-sm sm:text-6xl"
            >
              Swimming Pool &amp; Rekreasi Mazaya
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="mt-4 text-sm leading-relaxed text-cream-100/95 sm:text-base"
            >
              Padukan rekreasi kolam renang yang menyegarkan dengan santapan keluarga hangat serta
              fasilitas ibadah dan kebersihan yang terawat di {info.profil.nama}.
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.3 }}
              className="mt-7 flex flex-wrap gap-3"
            >
              <Link to={user ? '/reservasi/baru' : '/login'} className="btn-gold">
                Rencanakan Kunjungan
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <a
                href={info.kontak.whatsapp_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-cream-100/40 bg-sage-900/45 px-5 py-2.5 text-sm font-semibold text-cream-50 backdrop-blur-md transition-colors hover:bg-white/20"
              >
                Tanya via WhatsApp
              </a>
            </motion.div>
          </div>
        </section>

        {/* Highlights */}
        <section className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {highlights.map((item, idx) => (
            <Reveal key={item.title} delay={idx * 0.08}>
              <div className="surface-card h-full p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-300 hover:shadow-card">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sage-100 text-sage-800">
                  <item.icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-serif text-2xl text-sage-900">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-sage-600">{item.desc}</p>
              </div>
            </Reveal>
          ))}
        </section>

        {/* Interactive Facility & Pool Photo Gallery with Lightbox */}
        <section className="mt-14">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="section-kicker">Dokumentasi Fasilitas Nyata</span>
                <h2 className="mt-2 font-serif text-3xl text-sage-900 sm:text-4xl">
                  Galeri Kolam &amp; Fasilitas Mazaya
                </h2>
                <p className="mt-1.5 max-w-2xl text-sm text-sage-600">
                  Klik foto mana pun untuk memperbesar dan melihat langsung kebersihan kolam renang,
                  toilet, tempat wudhu, serta mushola kami.
                </p>
              </div>
              <span className="rounded-full border border-cream-300 bg-cream-50 px-4 py-1.5 text-xs font-bold text-sage-700">
                {FACILITY_GALLERY.length} Foto Fasilitas
              </span>
            </div>
          </Reveal>

          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-3">
            {FACILITY_GALLERY.map((photo, idx) => (
              <Reveal key={photo.id} delay={idx * 0.06} className={photo.span ?? ''}>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-cream-200 bg-cream-50 text-left shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:border-gold-300 hover:shadow-card focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  <div className="relative h-64 w-full overflow-hidden bg-cream-200 sm:h-72">
                    <img
                      src={photo.src}
                      alt={photo.title}
                      loading="lazy"
                      className={`h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 ${
                        photo.objectPosition || 'object-center'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-sage-900/65 via-transparent to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-90" />

                    <span className="absolute left-4 top-4 rounded-full bg-cream-50/95 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-sage-800 shadow-sm">
                      {photo.category}
                    </span>

                    <span className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-sage-900/70 text-cream-50 backdrop-blur-md transition-transform duration-300 group-hover:scale-110 group-hover:bg-gold-400 group-hover:text-sage-900">
                      <Expand className="h-4 w-4" />
                    </span>

                    <div className="absolute bottom-4 left-4 right-4 text-cream-50">
                      <h3 className="font-serif text-2xl leading-snug">{photo.title}</h3>
                    </div>
                  </div>

                  <div className="p-5">
                    <p className="text-xs leading-relaxed text-sage-600">{photo.description}</p>
                    <span className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-gold-700 transition-transform group-hover:translate-x-1">
                      Klik untuk perbesar
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Video Tour & Visit Info */}
        <Reveal className="mt-14">
          <div className="grid grid-cols-1 items-center gap-8 rounded-3xl border border-cream-200 bg-cream-50 p-6 shadow-soft lg:grid-cols-12 sm:p-8">
            <div className="lg:col-span-7">
              <div className="relative aspect-video overflow-hidden rounded-2xl bg-sage-900 shadow-card">
                <iframe
                  src="https://www.youtube-nocookie.com/embed/YSxq_sR3ALw?rel=0"
                  title="Cuplikan Suasana Mazaya Resto dan Swimming Pool"
                  loading="lazy"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="h-full w-full border-0"
                />
              </div>
            </div>
            <div className="space-y-4 lg:col-span-5">
              <span className="section-kicker">Informasi Kunjungan</span>
              <h2 className="font-serif text-3xl text-sage-900">
                Suasana Segar di Setiap Sudut
              </h2>
              <p className="text-sm leading-relaxed text-sage-600">
                Anda dapat memesan area Gazebo atau Semi-Outdoor melalui fitur reservasi online agar
                keluarga mendapatkan posisi terbaik di dekat area kolam.
              </p>
              <div className="space-y-2.5 rounded-2xl border border-cream-200 bg-white p-4 text-xs text-sage-700">
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                  <span>{info.alamat}</span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-gold-600" />
                  <span>
                    {info.profil.jam_operasional.label ||
                      `Setiap hari, pukul ${info.profil.jam_operasional.buka} – ${info.profil.jam_operasional.tutup} WIB`}
                  </span>
                </p>
                <p className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-gold-600" />
                  <span>{info.kontak.telepon_display || `+${info.kontak.whatsapp}`}</span>
                </p>
                {info.kisaran_harga && (
                  <p className="flex items-center gap-2.5">
                    <Wallet className="h-4 w-4 shrink-0 text-gold-600" />
                    <span>Kisaran Harga: {info.kisaran_harga}</span>
                  </p>
                )}
              </div>
              <Link
                to={user ? '/reservasi/baru' : '/login'}
                className="btn-primary w-full sm:w-auto"
              >
                Cek Ketersediaan Area
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>

      {/* Interactive Lightbox Modal */}
      <AnimatePresence>
        {activePhoto && lightboxIndex !== null && (
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8"
            role="dialog"
            aria-modal="true"
            aria-label={activePhoto.title}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setLightboxIndex(null)}
              className="fixed inset-0 bg-sage-900/90 backdrop-blur-md"
            />

            <motion.div
              key={activePhoto.id}
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-gold-400/30 bg-sage-900 shadow-2xl"
            >
              {/* Top Controls */}
              <div className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-3.5 text-cream-50">
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-gold-400/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-gold-300">
                    {activePhoto.category}
                  </span>
                  <span className="text-xs font-semibold text-cream-200/80">
                    {lightboxIndex + 1} / {FACILITY_GALLERY.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(null)}
                  className="rounded-full bg-white/10 p-2 text-cream-50 transition-colors hover:bg-white/20"
                  aria-label="Tutup lightbox"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Image Viewport with Prev / Next Controls */}
              <div className="relative flex flex-1 items-center justify-center bg-black/40 p-2 sm:p-4">
                <img
                  src={activePhoto.src}
                  alt={activePhoto.title}
                  className="max-h-[65vh] w-auto max-w-full rounded-2xl object-contain"
                />

                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex(
                      (lightboxIndex - 1 + FACILITY_GALLERY.length) % FACILITY_GALLERY.length
                    )
                  }
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-sage-900/75 p-2.5 text-cream-50 backdrop-blur-md transition-all hover:bg-gold-400 hover:text-sage-900 sm:left-5"
                  aria-label="Foto sebelumnya"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((lightboxIndex + 1) % FACILITY_GALLERY.length)
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/20 bg-sage-900/75 p-2.5 text-cream-50 backdrop-blur-md transition-all hover:bg-gold-400 hover:text-sage-900 sm:right-5"
                  aria-label="Foto berikutnya"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>

              {/* Caption Footer */}
              <div className="border-t border-white/10 bg-sage-900 px-6 py-4 text-cream-50">
                <h3 className="font-serif text-2xl text-gold-300">{activePhoto.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-cream-200/85">
                  {activePhoto.description}
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
};
