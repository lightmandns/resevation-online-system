import React from 'react';
import { Check, CheckCircle2, Users } from 'lucide-react';
import type { BlockAvailability } from '../../types/api';
import { formatCurrency } from '../../utils/format';

interface FloorplanMapProps {
  blocks: BlockAvailability[];
  selectedIds: string[];
  onToggleBlock: (block: BlockAvailability) => void;
  interactive?: boolean;
}

/**
 * Backend GET /api/v1/blocks/availability returns `status`: 'kosong' | 'ditahan' | 'terisi'.
 * Admin endpoint returns `status_ketersediaan`: 'Tersedia' | 'Waiting' | 'Terisi'.
 */
export function isBlockOpen(b: BlockAvailability): boolean {
  const s = String(b.status || b.status_ketersediaan || '').trim().toLowerCase();
  return s === 'kosong' || s.includes('tersedia') || s.includes('available') || s.includes('open');
}

export function isBlockWaiting(b: BlockAvailability): boolean {
  const s = String(b.status || b.status_ketersediaan || '').trim().toLowerCase();
  return s === 'ditahan' || s.includes('waiting') || s.includes('menunggu');
}

export function getBlockStatusLabel(b: BlockAvailability): string {
  if (isBlockOpen(b)) return 'Tersedia';
  if (isBlockWaiting(b)) return 'Ditahan';
  const raw = String(b.status || b.status_ketersediaan || '').trim();
  if (!raw || raw.toLowerCase() === 'terisi') return 'Terisi';
  return raw;
}

export const FloorplanMap: React.FC<FloorplanMapProps> = ({
  blocks,
  selectedIds,
  onToggleBlock,
  interactive = true,
}) => {
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="section-kicker">Pilihan Area &amp; Suasana</span>
          <h4 className="mt-1 font-serif text-2xl text-sage-900">
            Detail &amp; Foto Setiap Blok ({blocks.length} Area)
          </h4>
        </div>
        <p className="text-xs text-sage-600">
          Klik kartu blok yang tersedia untuk memilih atau membatalkan pilihan.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {blocks.map((block) => {
          const open = isBlockOpen(block);
          const waiting = isBlockWaiting(block);
          const selected = selectedIds.includes(block.blok_id);
          const name = block.kode || block.nama_blok || 'Blok Meja';
          const statusLabel = getBlockStatusLabel(block);

          return (
            <button
              key={block.blok_id}
              type="button"
              disabled={!interactive || !open}
              onClick={() => open && onToggleBlock(block)}
              className={`group flex flex-col overflow-hidden rounded-3xl border text-left transition-all duration-300 ${
                selected
                  ? 'border-gold-500 bg-gold-50/75 ring-2 ring-gold-400/45 shadow-card'
                  : open
                    ? 'border-cream-300 bg-cream-50 shadow-soft hover:-translate-y-1 hover:border-gold-400 hover:shadow-card'
                    : 'cursor-not-allowed border-cream-200 bg-cream-100/80 opacity-65'
              }`}
            >
              {/* 1. TOP: Title + Capacity & Status Badges */}
              <div className="flex items-start justify-between gap-3 px-5 pb-3.5 pt-5">
                <div className="min-w-0">
                  <h5 className="font-serif text-xl leading-snug text-sage-900 sm:text-2xl">
                    {name}
                  </h5>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-2.5 py-0.5 font-semibold text-sage-800">
                      <Users className="h-3.5 w-3.5" />
                      Maks. {block.kapasitas} orang
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        open
                          ? 'bg-emerald-100 text-emerald-800'
                          : waiting
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                </div>

                {selected && (
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold-500 text-white shadow-sm">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>

              {/* 2. MIDDLE: Large, Wide Showcase Photo (aspect-video) */}
              <div className="relative mx-5 aspect-video overflow-hidden rounded-2xl border border-cream-200 bg-cream-200">
                <img
                  src={block.foto_url || '/img/background.png'}
                  alt={name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = '/img/background.png';
                  }}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-sage-900/40 via-transparent to-transparent" />
                <span className="absolute bottom-3 left-3 rounded-full bg-cream-50/95 px-3.5 py-1 text-xs font-extrabold text-gold-700 shadow-sm backdrop-blur-sm">
                  DP {formatCurrency(block.nominal_dp)}
                </span>
              </div>

              {/* 3. BOTTOM: Full Description & Selection CTA */}
              <div className="flex flex-1 flex-col justify-between p-5">
                <p className="text-sm leading-relaxed text-sage-700">
                  {block.fasilitas ||
                    'Area bersantap nyaman di Mazaya Resto & Swimming Pool yang cocok untuk keluarga maupun rombongan.'}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-cream-200 pt-3.5 text-xs">
                  <span className="font-semibold text-sage-600">
                    Uang muka (DP):{' '}
                    <strong className="text-gold-700">{formatCurrency(block.nominal_dp)}</strong>
                  </span>
                  {open ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-bold transition-colors ${
                        selected
                          ? 'bg-gold-500 text-sage-900'
                          : 'bg-sage-600 text-cream-50 group-hover:bg-sage-700'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {selected ? 'Blok Dipilih' : 'Pilih Blok Ini'}
                    </span>
                  ) : (
                    <span className="font-bold text-red-600">{statusLabel}</span>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
