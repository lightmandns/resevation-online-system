import type { MenuItem } from '../types/api';

const FALLBACK_FOOD_IMAGES = [
  'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=900&q=80',
  'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=80',
];

/**
 * Synchronous local date helper (YYYY-MM-DD) — fixes the old async Promise bug.
 */
export function getLocalDateString(offsetDays = 0): string {
  const now = new Date();
  now.setDate(now.getDate() + offsetDays);
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayLocalDate(): string {
  return getLocalDateString(0);
}

export function getTomorrowLocalDate(): string {
  return getLocalDateString(1);
}

export function toWibIso(date: string, time: string): string {
  const cleanTime = time.length === 5 ? `${time}:00` : time;
  return `${date}T${cleanTime}+07:00`;
}

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Rp 0';
  const num = Number(value);
  if (Number.isNaN(num)) return 'Rp 0';
  return `Rp ${num.toLocaleString('id-ID')}`;
}

export function formatDateId(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function formatShortDateId(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function formatTimeWib(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d)} WIB`;
}

export function formatDateTimeWib(value: string | Date | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${formatShortDateId(d)}, ${formatTimeWib(d)}`;
}

export function formatStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Belum diketahui';
  return String(status)
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2');
}

export function getStatusTone(
  status: string | null | undefined
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  const s = String(status ?? '').toLowerCase();
  if (
    s.includes('terkonfirmasi') ||
    s === 'selesai' ||
    s === 'diterima' ||
    s === 'tersedia' ||
    s === 'kosong' ||
    s === 'aktif' ||
    s.includes('success')
  ) {
    return 'success';
  }
  if (
    s.includes('menunggu') ||
    s === 'diajukan' ||
    s === 'waiting' ||
    s === 'ditahan' ||
    s === 'pending'
  ) {
    return 'warning';
  }
  if (
    s.includes('batal') ||
    s.includes('kadaluarsa') ||
    s.includes('tolak') ||
    s.includes('gagal') ||
    s === 'terisi' ||
    s.includes('denied') ||
    s.includes('failed')
  ) {
    return 'danger';
  }
  if (s.includes('login') || s.includes('create') || s.includes('update')) {
    return 'info';
  }
  return 'neutral';
}

export function hashIndex(seed: string, length: number): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }
  return Math.abs(hash) % length;
}

export function getFallbackFoodImage(seed: string): string {
  return FALLBACK_FOOD_IMAGES[hashIndex(seed || 'mazaya', FALLBACK_FOOD_IMAGES.length)];
}

export function normalizeMenuItem(raw: Partial<MenuItem> & Record<string, unknown>): MenuItem {
  const id = String(raw.id ?? raw.menu_id ?? '');
  const nama = String(raw.nama ?? raw.nama_menu ?? 'Menu Pilihan');
  const kategori = String(raw.kategori ?? raw.kategori_menu ?? 'Reguler');
  const foto =
    (raw.foto_url as string | null | undefined) ??
    (raw.link_foto_menu as string | null | undefined) ??
    null;

  return {
    id,
    menu_id: id,
    nama,
    nama_menu: nama,
    kategori,
    kategori_menu: kategori,
    harga: Number(raw.harga ?? 0),
    tersedia:
      raw.tersedia !== undefined
        ? Boolean(raw.tersedia)
        : raw.is_available !== undefined
          ? Boolean(raw.is_available)
          : true,
    minimal_porsi: Number(raw.minimal_porsi ?? 1),
    deskripsi: raw.deskripsi ? String(raw.deskripsi) : null,
    foto_url: foto && foto.trim() !== '' ? foto.trim() : null,
    is_active: raw.is_active !== undefined ? Boolean(raw.is_active) : true,
    alternatif: Array.isArray(raw.alternatif) ? raw.alternatif : undefined,
    created_at: raw.created_at ? String(raw.created_at) : undefined,
    updated_at: raw.updated_at ? String(raw.updated_at) : undefined,
  };
}

export function formatWhatsAppInput(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length >= 2) {
    digits = `62${digits.replace(/^0+/, '')}`;
  }
  if (digits.startsWith('620')) {
    digits = `62${digits.slice(2).replace(/^0+/, '')}`;
  }
  return digits.slice(0, 15);
}

export function normalizeWhatsAppSubmit(raw: string): string {
  let digits = formatWhatsAppInput(raw);
  if (digits.startsWith('0')) {
    digits = `62${digits.replace(/^0+/, '')}`;
  } else if (digits.startsWith('8')) {
    digits = `62${digits}`;
  }
  return digits.slice(0, 15);
}

export function buildWhatsAppLink(phone: string | null | undefined, message: string): string {
  const cleaned = String(phone || '6281234567890').replace(/[^\d]/g, '');
  const normalized = cleaned.startsWith('0') ? `62${cleaned.slice(1)}` : cleaned;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function isStaffRole(role: string | null | undefined): boolean {
  const r = String(role ?? '').toLowerCase();
  return r === 'admin' || r === 'manajer' || r === 'petugas inventaris';
}

export function getDefaultRouteForRole(role: string | null | undefined): string {
  const r = String(role ?? '').toLowerCase();
  if (r === 'manajer') return '/staff/dashboard';
  if (r === 'admin') return '/staff/reservasi';
  if (r === 'petugas inventaris') return '/staff/stok';
  return '/';
}

export function shortCode(id: string | null | undefined): string {
  if (!id) return '—';
  return id.slice(0, 8).toUpperCase();
}
