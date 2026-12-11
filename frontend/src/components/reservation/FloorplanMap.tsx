import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  Users,
  X,
} from 'lucide-react';
import type { BlockAvailability } from '../../types/api';
import { formatCurrency } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface FloorplanMapProps {
  blocks: BlockAvailability[];
  selectedIds: string[];
  onToggleBlock: (block: BlockAvailability) => void;
  interactive?: boolean;
  guestCount?: number;
  canAddMoreBlocks?: boolean;
  getBlockAddError?: (block: BlockAvailability) => string | null;
}

/**
 * Backend GET /api/v1/blocks/availability returns `status`:
 *   'kosong' | 'ditahan' | 'terisi' | 'dinonaktifkan'
 * Admin endpoint returns `status_ketersediaan`: 'Tersedia' | 'Waiting' | 'Terisi'.
 */
export function isBlockDisabledByAdmin(b: BlockAvailability): boolean {
  if (b.is_active === false) return true;
  const s = String(b.status || '').trim().toLowerCase();
  return s === 'dinonaktifkan' || s === 'nonaktif' || s === 'inactive';
}

export function isBlockOpen(b: BlockAvailability): boolean {
  if (isBlockDisabledByAdmin(b)) return false;
  const s = String(b.status || b.status_ketersediaan || '').trim().toLowerCase();
  return s === 'kosong' || s.includes('tersedia') || s.includes('available') || s.includes('open');
}

export function isBlockWaiting(b: BlockAvailability): boolean {
  if (isBlockDisabledByAdmin(b)) return false;
  const s = String(b.status || b.status_ketersediaan || '').trim().toLowerCase();
  return s === 'ditahan' || s.includes('waiting') || s.includes('menunggu');
}

export function getBlockStatusLabel(b: BlockAvailability): string {
  if (isBlockDisabledByAdmin(b)) return 'Dinonaktifkan Admin';
  if (isBlockOpen(b)) return 'Tersedia';
  if (isBlockWaiting(b)) return 'Ditahan';
  const raw = String(b.status || b.status_ketersediaan || '').trim();
  if (!raw || raw.toLowerCase() === 'terisi') return 'Terisi';
  return raw;
}

function getUnavailableReason(b: BlockAvailability): string {
  if (isBlockDisabledByAdmin(b)) {
    return 'Blok ini sedang dinonaktifkan sementara oleh Admin sehingga tidak dapat dipesan.';
  }
  if (isBlockWaiting(b)) {
    return 'Blok ini sedang ditahan oleh pelanggan lain yang menunggu pembayaran DP atau status Waiting dari Admin.';
  }
  return 'Blok ini sudah terisi oleh reservasi lain pada tanggal dan jam yang Anda pilih.';
}

function normalizeBlockKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

interface FloorplanSlot {
  key: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
}

const FLOORPLAN_SLOTS: FloorplanSlot[] = [
  // Left side (top to bottom below Musala)
  { key: 'gazebo 3', label: 'Gazebo 3', x: 22, y: 616, w: 142, h: 48, rx: 8 },
  { key: 'gazebo 2', label: 'Gazebo 2', x: 22, y: 676, w: 142, h: 48, rx: 8 },
  { key: 'gazebo 1', label: 'Gazebo 1', x: 22, y: 736, w: 142, h: 48, rx: 8 },
  { key: 'wide dining 1', label: 'Wide Dining 1', x: 22, y: 798, w: 132, h: 112, rx: 10 },
  // Right side (top to bottom below Right Toilet)
  { key: 'gazebo 2f', label: 'Gazebo 2F', x: 228, y: 556, w: 94, h: 48, rx: 8 },
  { key: 'terrace 2', label: 'Terrace 2', x: 228, y: 616, w: 116, h: 44, rx: 8 },
  { key: 'terrace 1', label: 'Terrace 1', x: 228, y: 740, w: 116, h: 44, rx: 8 },
  { key: 'wide dining 2', label: 'Wide Dining 2', x: 226, y: 798, w: 132, h: 112, rx: 10 },
];

export const FloorplanMap: React.FC<FloorplanMapProps> = ({
  blocks,
  selectedIds,
  onToggleBlock,
  interactive = true,
  guestCount,
  canAddMoreBlocks = true,
  getBlockAddError,
}) => {
  const [activeBlock, setActiveBlock] = useState<BlockAvailability | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const blockByKey = useMemo(() => {
    const map = new Map<string, BlockAvailability>();
    for (const b of blocks) {
      const name = b.kode || b.nama_blok || '';
      if (name) {
        map.set(normalizeBlockKey(name), b);
      }
    }
    return map;
  }, [blocks]);

  const extraBlocks = useMemo(() => {
    const slotKeys = new Set(FLOORPLAN_SLOTS.map((s) => s.key));
    return blocks.filter((b) => !slotKeys.has(normalizeBlockKey(b.kode || b.nama_blok || '')));
  }, [blocks]);

  const availableCount = useMemo(() => blocks.filter((b) => isBlockOpen(b)).length, [blocks]);

  const activeIsOpen = activeBlock ? isBlockOpen(activeBlock) : false;
  const activeIsSelected = activeBlock ? selectedIds.includes(activeBlock.blok_id) : false;
  const activeAddError =
    activeBlock && activeIsOpen && !activeIsSelected && getBlockAddError
      ? getBlockAddError(activeBlock)
      : null;

  const handleOpenPopup = (block: BlockAvailability | undefined) => {
    if (!block) return;
    setActiveBlock(block);
  };

  return (
    <div className="space-y-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <span className="section-kicker">Denah Area Interaktif</span>
          <h4 className="mt-1 font-serif text-2xl text-sage-900">
            Pilih Blok Meja di Denah Mazaya
          </h4>
        </div>
        <p className="text-xs text-sage-600">
          Klik blok pada denah untuk melihat detail &amp; memilih area ({availableCount} dari{' '}
          {blocks.length} blok tersedia).
        </p>
      </div>

      {/* Main Split: Floorplan Map + Legend & Quick Panel */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left: Interactive SVG Floorplan */}
        <div className="surface-card flex flex-col items-center p-4 sm:p-6 lg:col-span-6">
          <div className="mb-3 flex w-full items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-bold text-sage-800">
              <MapPin className="h-3.5 w-3.5 text-gold-600" />
              Denah Lokasi Mazaya
            </span>
            <span className="rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-semibold text-sage-700">
              Klik blok untuk detail
            </span>
          </div>

          <div className="w-full max-w-[390px] overflow-hidden rounded-2xl border border-sage-800/20 shadow-card">
            <svg
              viewBox="0 0 380 1100"
              className="block h-auto w-full select-none"
              role="img"
              aria-label="Denah pemilihan blok meja Mazaya Resto & Swimming Pool"
            >
              <defs>
                {/* Diagonal hatching pattern for unavailable / booked / admin-disabled blocks */}
                <pattern
                  id="mazaya-hatch-unavailable"
                  width="10"
                  height="10"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <rect width="10" height="10" fill="#E6E1D5" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="10"
                    stroke="#8B7E74"
                    strokeWidth="3"
                    strokeOpacity="0.55"
                  />
                </pattern>

                {/* Subtle drop shadow for blocks */}
                <filter id="block-shadow" x="-10%" y="-10%" width="120%" height="125%">
                  <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1A261C" floodOpacity="0.28" />
                </filter>

                {/* Water gradient for Swimming Pool */}
                <linearGradient id="pool-water" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#94DDFC" />
                  <stop offset="100%" stopColor="#6EC7F0" />
                </linearGradient>

                {/* Warm gold gradient for public facilities */}
                <linearGradient id="facility-gold" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F9DF96" />
                  <stop offset="100%" stopColor="#F0CA6C" />
                </linearGradient>
              </defs>

              {/* Garden / Foliage Background (Mazaya sage palette) */}
              <rect x="0" y="0" width="380" height="1100" fill="#3B523F" />
              <g opacity="0.45">
                <ellipse cx="48" cy="430" rx="68" ry="44" fill="#2B3E2E" />
                <ellipse cx="330" cy="470" rx="74" ry="52" fill="#2B3E2E" />
                <ellipse cx="75" cy="600" rx="80" ry="55" fill="#4B6650" />
                <ellipse cx="315" cy="675" rx="85" ry="60" fill="#2B3E2E" />
                <ellipse cx="62" cy="835" rx="72" ry="65" fill="#2B3E2E" />
                <ellipse cx="335" cy="870" rx="78" ry="58" fill="#4B6650" />
                <ellipse cx="195" cy="510" rx="60" ry="42" fill="#2F4433" />
                <ellipse cx="120" cy="30" rx="90" ry="45" fill="#2B3E2E" />
                <ellipse cx="310" cy="40" rx="70" ry="38" fill="#4B6650" />
                <ellipse cx="190" cy="940" rx="120" ry="35" fill="#2B3E2E" />
              </g>

              {/* ================= TOP: SWIMMING POOL DECK ================= */}
              <g>
                {/* Slanted concrete pool deck */}
                <polygon
                  points="18,92 362,18 362,396 18,396"
                  fill="#C7CBC6"
                  stroke="#A8AFA7"
                  strokeWidth="1.5"
                />
                {/* Upper Pool (angled top) */}
                <polygon
                  points="44,110 338,48 338,184 44,184"
                  fill="url(#pool-water)"
                  stroke="#5AB5DE"
                  strokeWidth="2"
                />
                {/* Lower Pool */}
                <rect
                  x="44"
                  y="202"
                  width="294"
                  height="170"
                  rx="4"
                  fill="url(#pool-water)"
                  stroke="#5AB5DE"
                  strokeWidth="2"
                />
                <text
                  x="191"
                  y="292"
                  textAnchor="middle"
                  fill="#1E5A7A"
                  fillOpacity="0.6"
                  fontSize="14"
                  fontWeight="700"
                  letterSpacing="1.6"
                >
                  SWIMMING POOL
                </text>
              </g>

              {/* ================= CENTRAL WALKWAY & CONNECTORS ================= */}
              <g fill="#C7CBC6">
                {/* Main vertical walkway from pool to mid */}
                <rect x="174" y="394" width="32" height="190" />
                {/* Slight curve right past Musala down to Gazebo 1 / Terrace 1 */}
                <polygon points="174,580 206,580 220,636 220,774 190,774 190,636" />
                {/* Transition into wider plaza between Wide Dining 1 & 2 */}
                <polygon points="190,768 220,768 214,798 166,798" />
                {/* Plaza between Wide Dining 1 & Wide Dining 2 */}
                <rect x="162" y="798" width="56" height="114" />
                {/* Connector down to Parking Area */}
                <rect x="174" y="910" width="32" height="32" />

                {/* Left spurs (Musala, Gazebo 3, 2, 1) */}
                <rect x="162" y="534" width="20" height="44" />
                <rect x="162" y="632" width="34" height="16" />
                <rect x="162" y="692" width="34" height="16" />
                <rect x="162" y="752" width="34" height="16" />

                {/* Right spurs (Toilet, Gazebo 2F, Terrace 2, Terrace 1) */}
                <rect x="200" y="518" width="32" height="14" />
                <rect x="200" y="572" width="32" height="16" />
                <rect x="214" y="630" width="18" height="16" />
                <rect x="214" y="754" width="18" height="16" />
              </g>

              {/* ================= NON-BOOKABLE FACILITIES ================= */}
              {/* Upper Left Toilet */}
              <g filter="url(#block-shadow)">
                <rect
                  x="22"
                  y="404"
                  width="86"
                  height="88"
                  rx="8"
                  fill="url(#facility-gold)"
                  stroke="#B8913D"
                  strokeWidth="1.5"
                />
                <text
                  x="65"
                  y="452"
                  textAnchor="middle"
                  fill="#3B2D0F"
                  fontSize="13"
                  fontWeight="700"
                >
                  Toilet
                </text>
              </g>

              {/* Left Musala */}
              <g filter="url(#block-shadow)">
                <rect
                  x="22"
                  y="506"
                  width="142"
                  height="96"
                  rx="8"
                  fill="url(#facility-gold)"
                  stroke="#B8913D"
                  strokeWidth="1.5"
                />
                <text
                  x="93"
                  y="559"
                  textAnchor="middle"
                  fill="#3B2D0F"
                  fontSize="14"
                  fontWeight="700"
                >
                  Musala
                </text>
              </g>

              {/* Right Toilet */}
              <g filter="url(#block-shadow)">
                <rect
                  x="228"
                  y="506"
                  width="94"
                  height="42"
                  rx="8"
                  fill="url(#facility-gold)"
                  stroke="#B8913D"
                  strokeWidth="1.5"
                />
                <text
                  x="275"
                  y="532"
                  textAnchor="middle"
                  fill="#3B2D0F"
                  fontSize="13"
                  fontWeight="700"
                >
                  Toilet
                </text>
              </g>

              {/* Right Circular Landmark (Taman Bundar) */}
              <g filter="url(#block-shadow)">
                <circle
                  cx="286"
                  cy="700"
                  r="42"
                  fill="url(#facility-gold)"
                  stroke="#B8913D"
                  strokeWidth="1.5"
                />
                <circle
                  cx="286"
                  cy="700"
                  r="33"
                  fill="none"
                  stroke="#C8A24B"
                  strokeWidth="1"
                  strokeDasharray="4 3"
                  opacity="0.7"
                />
              </g>

              {/* ================= BOTTOM: PARKING AREA ================= */}
              <g>
                <rect
                  x="22"
                  y="936"
                  width="336"
                  height="146"
                  rx="10"
                  fill="#C7CBC6"
                  stroke="#A8AFA7"
                  strokeWidth="1.5"
                />
                <text
                  x="190"
                  y="1015"
                  textAnchor="middle"
                  fill="#3A443C"
                  fontSize="15"
                  fontWeight="700"
                  letterSpacing="0.8"
                >
                  Parking Area
                </text>
              </g>

              {/* ================= 8 INTERACTIVE BOOKABLE BLOCKS ================= */}
              {FLOORPLAN_SLOTS.map((slot) => {
                const block = blockByKey.get(slot.key);
                const open = block ? isBlockOpen(block) : false;
                const selected = block ? selectedIds.includes(block.blok_id) : false;
                const hovered = hoveredKey === slot.key;
                const isTall = slot.h >= 90;

                const fill = !block || !open
                  ? 'url(#mazaya-hatch-unavailable)'
                  : selected
                    ? '#FBF0D1'
                    : hovered
                      ? '#FFF8E6'
                      : '#FAF7F0';

                const stroke = !block || !open
                  ? '#7D736A'
                  : selected
                    ? '#C8A24B'
                    : hovered
                      ? '#C8A24B'
                      : '#243527';

                const strokeWidth = selected ? 3 : hovered ? 2.4 : 1.7;

                return (
                  <g
                    key={slot.key}
                    filter="url(#block-shadow)"
                    role="button"
                    tabIndex={block ? 0 : -1}
                    aria-label={
                      block
                        ? `${slot.label} — ${getBlockStatusLabel(block)}, kapasitas ${block.kapasitas} orang`
                        : `${slot.label} — Tidak tersedia`
                    }
                    onClick={() => handleOpenPopup(block)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenPopup(block);
                      }
                    }}
                    onMouseEnter={() => setHoveredKey(slot.key)}
                    onMouseLeave={() => setHoveredKey(null)}
                    style={{
                      cursor: block ? 'pointer' : 'not-allowed',
                      transition: 'transform 160ms ease',
                    }}
                  >
                    <rect
                      x={slot.x}
                      y={slot.y}
                      width={slot.w}
                      height={slot.h}
                      rx={slot.rx ?? 8}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={!block || !open ? '5 3' : undefined}
                    />

                    {/* Subtle white pill backdrop behind text on hatched blocks so text stays readable */}
                    {(!block || !open) && (
                      <rect
                        x={slot.x + 8}
                        y={slot.y + slot.h / 2 - (isTall ? 18 : 11)}
                        width={slot.w - 16}
                        height={isTall ? 36 : 22}
                        rx="6"
                        fill="#FAF7F0"
                        fillOpacity="0.82"
                      />
                    )}

                    {/* Block Label */}
                    <text
                      x={slot.x + slot.w / 2}
                      y={
                        slot.y +
                        slot.h / 2 +
                        (block ? (isTall ? -2 : -1) : 4)
                      }
                      textAnchor="middle"
                      fill={!block || !open ? '#5C544E' : '#1E2F22'}
                      fontSize={slot.w < 105 ? '11.5' : '12.5'}
                      fontWeight="700"
                    >
                      {slot.label}
                    </text>

                    {/* Capacity / Status Sublabel */}
                    {block && (
                      <text
                        x={slot.x + slot.w / 2}
                        y={slot.y + slot.h / 2 + (isTall ? 14 : 12)}
                        textAnchor="middle"
                        fill={
                          !open
                            ? '#8B3A3A'
                            : selected
                              ? '#8A671A'
                              : '#526856'
                        }
                        fontSize="9.5"
                        fontWeight="600"
                      >
                        {!open
                          ? isBlockDisabledByAdmin(block)
                            ? 'Nonaktif'
                            : isBlockWaiting(block)
                              ? 'Ditahan'
                              : 'Terisi'
                          : `Maks. ${block.kapasitas} org`}
                      </text>
                    )}

                    {/* Selected Check Badge */}
                    {selected && (
                      <g transform={`translate(${slot.x + slot.w - 13}, ${slot.y + 13})`}>
                        <circle cx="0" cy="0" r="9.5" fill="#C8A24B" stroke="#FAF7F0" strokeWidth="1.5" />
                        <path
                          d="M-3.8 0.2 L-1.1 2.9 L4 -2.6"
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Legend, Quick List, and Selected Summary */}
        <div className="space-y-4 lg:col-span-6">
          {/* Legend Card */}
          <div className="surface-card p-5">
            <h5 className="font-serif text-lg text-sage-900">Keterangan Denah</h5>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="h-5 w-7 shrink-0 rounded border-2 border-sage-800 bg-cream-50" />
                <span className="font-medium text-sage-800">Tersedia (Bisa Dipesan)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-5 w-7 shrink-0 items-center justify-center rounded border-2 border-gold-500 bg-gold-100 text-gold-700">
                  <Check className="h-3 w-3" />
                </span>
                <span className="font-medium text-sage-800">Blok Dipilih</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span
                  className="h-5 w-7 shrink-0 rounded border border-dashed border-stone-500"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(45deg, #E6E1D5, #E6E1D5 4px, #8B7E74 4px, #8B7E74 6px)',
                  }}
                />
                <span className="font-medium text-sage-800">
                  Diarsir (Terisi / Ditahan / Nonaktif)
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="h-5 w-7 shrink-0 rounded border border-amber-500/70 bg-amber-200/80" />
                <span className="font-medium text-sage-800">Fasilitas Umum (Musala, Toilet)</span>
              </div>
            </div>
          </div>

          {/* Quick Directory of Blocks (click to open detail popup) */}
          <div className="surface-card p-5">
            <div className="flex items-center justify-between gap-2">
              <h5 className="font-serif text-lg text-sage-900">Daftar Blok Area</h5>
              <span className="text-[11px] font-semibold text-sage-500">
                Klik untuk lihat detail
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FLOORPLAN_SLOTS.map((slot) => {
                const block = blockByKey.get(slot.key);
                if (!block) return null;
                const open = isBlockOpen(block);
                const selected = selectedIds.includes(block.blok_id);
                const addBlocked =
                  open && !selected && getBlockAddError ? Boolean(getBlockAddError(block)) : false;
                const minGuests = Math.ceil(block.kapasitas * 0.5);
                return (
                  <button
                    key={block.blok_id}
                    type="button"
                    onClick={() => handleOpenPopup(block)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                      selected
                        ? 'border-gold-500 bg-gold-50 ring-1 ring-gold-400/50'
                        : !open
                          ? 'border-dashed border-stone-300 bg-stone-100/80 text-stone-600'
                          : addBlocked
                            ? 'border-cream-300 bg-cream-50/70 opacity-75 hover:border-amber-400'
                            : 'border-cream-300 bg-white hover:border-gold-400 hover:bg-cream-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-sage-900">{slot.label}</p>
                      <p className="text-[11px] text-sage-600">
                        {minGuests}–{block.kapasitas} org · {formatCurrency(block.nominal_dp)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        selected
                          ? 'bg-gold-500 text-sage-900'
                          : !open
                            ? 'bg-stone-200 text-stone-700'
                            : addBlocked
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {selected
                        ? 'Dipilih'
                        : !open
                          ? getBlockStatusLabel(block)
                          : addBlocked
                            ? !canAddMoreBlocks
                              ? 'Kapasitas Cukup'
                              : 'Tidak Sesuai'
                            : 'Tersedia'}
                    </span>
                  </button>
                );
              })}

              {/* Any extra custom blocks added by Admin outside the 8 floorplan slots */}
              {extraBlocks.map((block) => {
                const open = isBlockOpen(block);
                const selected = selectedIds.includes(block.blok_id);
                const addBlocked =
                  open && !selected && getBlockAddError ? Boolean(getBlockAddError(block)) : false;
                const minGuests = Math.ceil(block.kapasitas * 0.5);
                const label = block.kode || block.nama_blok || 'Blok Meja';
                return (
                  <button
                    key={block.blok_id}
                    type="button"
                    onClick={() => handleOpenPopup(block)}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-all ${
                      selected
                        ? 'border-gold-500 bg-gold-50 ring-1 ring-gold-400/50'
                        : !open
                          ? 'border-dashed border-stone-300 bg-stone-100/80 text-stone-600'
                          : addBlocked
                            ? 'border-cream-300 bg-cream-50/70 opacity-75 hover:border-amber-400'
                            : 'border-cream-300 bg-white hover:border-gold-400 hover:bg-cream-50'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold text-sage-900">{label}</p>
                      <p className="text-[11px] text-sage-600">
                        {minGuests}–{block.kapasitas} org · {formatCurrency(block.nominal_dp)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        selected
                          ? 'bg-gold-500 text-sage-900'
                          : !open
                            ? 'bg-stone-200 text-stone-700'
                            : addBlocked
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {selected
                        ? 'Dipilih'
                        : !open
                          ? getBlockStatusLabel(block)
                          : addBlocked
                            ? !canAddMoreBlocks
                              ? 'Kapasitas Cukup'
                              : 'Tidak Sesuai'
                            : 'Tersedia'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Blocks Chips */}
          {selectedIds.length > 0 && (
            <div className="surface-card border-gold-300/80 bg-gold-50/50 p-4">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-gold-700">
                Blok Terpilih ({selectedIds.length})
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {blocks
                  .filter((b) => selectedIds.includes(b.blok_id))
                  .map((b) => (
                    <span
                      key={b.blok_id}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold-400 bg-white px-3 py-1 text-xs font-bold text-sage-900 shadow-sm"
                    >
                      {b.kode || b.nama_blok}
                      {interactive && (
                        <button
                          type="button"
                          onClick={() => onToggleBlock(b)}
                          className="rounded-full p-0.5 text-sage-500 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Batalkan ${b.kode || b.nama_blok}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ))}
              </div>
            </div>
          )}

          {/* Subtle tip */}
          <div className="flex items-start gap-2.5 rounded-2xl border border-cream-300 bg-cream-50/80 px-4 py-3 text-xs text-sage-600">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
            <span>
              Total kapasitas blok harus mencukupi jumlah tamu dengan minimal 50% kapasitas terisi
              {guestCount ? ` (saat ini ${guestCount} tamu)` : ''}. Penambahan blok lain hanya
              diperbolehkan jika kapasitas terpilih belum mencukupi. Blok yang diarsir tidak dapat
              dipilih karena sedang terisi, ditahan, atau dinonaktifkan.
            </span>
          </div>
        </div>
      </div>

      {/* Block Detail Popup Card */}
      <Modal
        open={Boolean(activeBlock)}
        onClose={() => setActiveBlock(null)}
        title={activeBlock?.kode || activeBlock?.nama_blok || 'Detail Blok'}
        subtitle="Detail Informasi Area & Ketersediaan"
        size="md"
      >
        {activeBlock && (
          <div className="space-y-4">
            {/* Showcase Image */}
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-cream-200 bg-cream-200">
              <img
                src={activeBlock.foto_url || '/img/background.png'}
                alt={activeBlock.kode || activeBlock.nama_blok || 'Blok Meja'}
                onError={(e) => {
                  e.currentTarget.src = '/img/background.png';
                }}
                className={`h-full w-full object-cover ${!activeIsOpen ? 'grayscale-[45%]' : ''}`}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-sage-900/50 via-transparent to-transparent" />
              <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                    activeIsOpen
                      ? 'bg-emerald-100 text-emerald-800'
                      : isBlockWaiting(activeBlock)
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-red-100 text-red-700'
                  }`}
                >
                  {activeIsOpen ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : isBlockWaiting(activeBlock) ? (
                    <Clock className="h-3.5 w-3.5" />
                  ) : (
                    <Ban className="h-3.5 w-3.5" />
                  )}
                  {getBlockStatusLabel(activeBlock)}
                </span>
              </div>
              <span className="absolute bottom-3 left-3 rounded-full bg-cream-50/95 px-3.5 py-1 text-xs font-extrabold text-gold-700 shadow-sm backdrop-blur-sm">
                DP {formatCurrency(activeBlock.nominal_dp)}
              </span>
            </div>

            {/* Key Specs */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
                  Kapasitas (Min. 50% Terisi)
                </span>
                <p className="mt-1 flex items-center gap-1.5 text-sm font-bold text-sage-900">
                  <Users className="h-4 w-4 text-gold-600" />
                  {Math.ceil(activeBlock.kapasitas * 0.5)} – {activeBlock.kapasitas} orang
                </p>
              </div>
              <div className="rounded-2xl border border-cream-200 bg-white p-3.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
                  Nominal DP Blok
                </span>
                <p className="mt-1 text-sm font-extrabold text-gold-700">
                  {formatCurrency(activeBlock.nominal_dp)}
                </p>
              </div>
            </div>

            {/* Description */}
            <div className="rounded-2xl border border-cream-200 bg-white p-4">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
                Deskripsi &amp; Fasilitas
              </span>
              <p className="mt-1.5 text-sm leading-relaxed text-sage-700">
                {activeBlock.fasilitas ||
                  'Area bersantap nyaman di Mazaya Resto & Swimming Pool yang cocok untuk keluarga maupun rombongan.'}
              </p>
            </div>

            {/* Unavailable Notice */}
            {!activeIsOpen && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
                <Ban className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{getUnavailableReason(activeBlock)}</span>
              </div>
            )}

            {/* Capacity Rule Restriction Notice */}
            {activeIsOpen && !activeIsSelected && activeAddError && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{activeAddError}</span>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap justify-end gap-2 border-t border-cream-200 pt-3">
              <button
                type="button"
                onClick={() => setActiveBlock(null)}
                className="btn-outline text-xs"
              >
                Tutup
              </button>

              {interactive &&
                (activeIsOpen ? (
                  <button
                    type="button"
                    disabled={!activeIsSelected && Boolean(activeAddError)}
                    onClick={() => {
                      onToggleBlock(activeBlock);
                      setActiveBlock(null);
                    }}
                    className={
                      activeIsSelected ? 'btn-danger text-xs' : 'btn-primary text-xs'
                    }
                  >
                    {activeIsSelected ? (
                      <>
                        <X className="h-4 w-4" />
                        Batalkan Pilihan
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-4 w-4" />
                        Pilih Blok Ini
                      </>
                    )}
                  </button>
                ) : (
                  <button type="button" disabled className="btn-primary text-xs">
                    <Ban className="h-4 w-4" />
                    Tidak Dapat Dipesan
                  </button>
                ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};