import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  Building2,
  Cake,
  HeartHandshake,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import { useRestaurant } from '../../context/RestaurantContext';
import { useAuth } from '../../context/AuthContext';
import { buildWhatsAppLink } from '../../utils/format';
import { PageTransition, Reveal } from '../../components/ui/Reveal';
import { SocialIcon } from '../../components/ui/SocialIcon';

const BANNER_SLIDES = [
  { src: '/img/acara-1.png', alt: 'Kebersamaan Komunitas di Mazaya' },
  { src: '/img/acara-2.png', alt: 'Makan Malam Hangat & Gathering Mazaya' },
  { src: '/img/acara-3.png', alt: 'Family Gathering Rombongan di Area Outdoor Mazaya' },
  { src: '/img/acara-4.png', alt: 'Silaturahmi & Acara Bersama di Pendopo Mazaya' },
];

const SLIDE_INTERVAL_MS = 4000;

export const MomentsPage: React.FC = () => {
  const { info } = useRestaurant();
  const { user } = useAuth();
  const [activeIndex, setActiveIndex] = useState(0);

  // Automatic ambient background slideshow every 4 seconds (no manual controls)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % BANNER_SLIDES.length);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, []);

  const eventPackages = [
    {
      icon: HeartHandshake,
      title: 'Intimate Wedding & Lamaran',
      desc: 'Dekorasi ruang privat hingga ballroom berkapasitas besar lengkap dengan sajian prasmanan khusus.',
      waText: 'Halo Admin Mazaya, saya ingin konsultasi reservasi acara Wedding / Lamaran.',
    },
    {
      icon: Building2,
      title: 'Corporate Gathering & Rapat',
      desc: 'Ruang VIP ber-AC dengan layar presentasi, audio nyaman, serta paket konsumsi yang fleksibel.',
      waText: 'Halo Admin Mazaya, saya ingin menanyakan paket Corporate Gathering / Rapat.',
    },
    {
      icon: Cake,
      title: 'Ulang Tahun & Syukuran',
      desc: 'Rayakan momen spesial bersama keluarga dan teman dengan pilihan area semi-outdoor maupun indoor.',
      waText: 'Halo Admin Mazaya, saya ingin merencanakan acara Ulang Tahun / Syukuran.',
    },
    {
      icon: Users,
      title: 'Arisan, Reuni & Komunitas',
      desc: 'Pilihan paket nampan keluarga dan menu request khusus minimal 20 porsi sesuai selera rombongan.',
      waText: 'Halo Admin Mazaya, saya ingin menanyakan reservasi Arisan / Reuni Komunitas.',
    },
  ];

  const primarySocial = info.media_sosial[0];
  const currentSlide = BANNER_SLIDES[activeIndex];

  return (
    <PageTransition>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Spacious Auto-Slideshow Banner (larger & wider, yet sleeker than Home Hero) */}
        <section className="relative isolate flex min-h-[360px] items-center overflow-hidden rounded-[2rem] border border-gold-300/35 bg-sage-900 text-cream-50 shadow-card sm:min-h-[420px] lg:min-h-[450px]">
          {/* Automatic cross-fading transparent background photos */}
          <AnimatePresence mode="sync">
            <motion.img
              key={currentSlide.src}
              src={currentSlide.src}
              alt={currentSlide.alt}
              initial={{ opacity: 0, scale: 1.05 }}
              animate={{ opacity: 0.42, scale: 1.01 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover object-center"
            />
          </AnimatePresence>

          {/* Soft Sage Green & dark gradient overlay for crisp foreground readability */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-sage-900/92 via-sage-800/78 to-sage-800/55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-sage-900/85 via-transparent to-sage-900/40"
          />

          <div className="relative z-10 w-full max-w-3xl px-8 py-14 sm:px-14 sm:py-20">
            <span className="inline-flex items-center gap-2 rounded-full border border-gold-300/40 bg-sage-900/50 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.22em] text-gold-300 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              Moments Worth Keeping
            </span>
            <h1 className="mt-4 font-serif text-4xl leading-tight drop-shadow-sm sm:text-5xl lg:text-6xl">
              Gather &amp; Celebrate di Mazaya
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-cream-50/95 sm:text-base">
              Dari makan keluarga hangat hingga perayaan berskala besar, tim kami siap membantu
              menyiapkan ruang, susunan meja, dan menu terbaik untuk acara Anda.
            </p>
            <div className="mt-8 flex flex-wrap gap-3.5">
              <Link
                to={user ? '/reservasi/baru?layanan=khusus' : '/login'}
                className="btn-gold px-6 py-3"
              >
                Ajukan Reservasi Khusus
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              {primarySocial && (
                <a
                  href={primarySocial.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full border border-cream-50/40 bg-sage-900/45 px-5 py-3 text-sm font-semibold text-cream-50 backdrop-blur-md transition-colors hover:border-gold-300 hover:bg-sage-900/65"
                >
                  <SocialIcon platform={primarySocial.platform} className="h-4 w-4 shrink-0 text-gold-300" />
                  <span>
                    {primarySocial.platform} {primarySocial.handle}
                  </span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </section>

        {/* Event Packages Grid */}
        <section className="mt-14">
          <Reveal>
            <span className="section-kicker">Pilihan Layanan Acara</span>
            <h2 className="mt-2 font-serif text-3xl text-sage-900 sm:text-4xl">
              Ruang Fleksibel untuk Setiap Perayaan
            </h2>
          </Reveal>

          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2">
            {eventPackages.map((pkg, idx) => (
              <Reveal key={pkg.title} delay={idx * 0.06}>
                <div className="surface-card flex h-full flex-col justify-between p-6 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-card">
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gold-100 text-gold-700">
                      <pkg.icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-serif text-2xl text-sage-900">{pkg.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-sage-600">{pkg.desc}</p>
                  </div>
                  <div className="mt-6 flex flex-wrap gap-3 border-t border-cream-200 pt-4">
                    <a
                      href={buildWhatsAppLink(info.kontak.whatsapp, pkg.waText)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-primary text-xs"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Konsultasi WhatsApp Admin
                    </a>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>
      </div>
    </PageTransition>
  );
};
