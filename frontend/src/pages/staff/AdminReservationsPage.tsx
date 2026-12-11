import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Eye, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type {
  AdminReservationItem,
  BlockAvailability,
  MenuItem,
  PaginationMeta,
  ReservationDetail,
} from '../../types/api';
import {
  formatCurrency,
  formatDateTimeWib,
  formatStatusLabel,
  getTomorrowLocalDate,
  normalizeMenuItem,
  shortCode,
  toWibIso,
  formatWhatsAppInput,
  normalizeWhatsAppSubmit,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Modal } from '../../components/ui/Modal';

interface SpecialMenuDraft {
  menu_id: string;
  nama_menu: string;
  jumlah_porsi: number;
  harga_satuan: string;
}

const STATUS_OPTIONS_BY_TAB: Record<
  'all' | 'active' | 'history',
  Array<{ value: string; label: string }>
> = {
  all: [
    { value: '', label: 'Semua Status' },
    { value: 'MenungguPembayaran', label: 'Menunggu Pembayaran' },
    { value: 'MenungguVerifikasi', label: 'Menunggu Verifikasi' },
    { value: 'Terkonfirmasi', label: 'Terkonfirmasi' },
    { value: 'Selesai', label: 'Selesai' },
    { value: 'Ditolak', label: 'Ditolak' },
    { value: 'Kadaluarsa', label: 'Kadaluarsa' },
  ],
  active: [
    { value: '', label: 'Semua Status' },
    { value: 'MenungguPembayaran', label: 'Menunggu Pembayaran' },
    { value: 'MenungguVerifikasi', label: 'Menunggu Verifikasi' },
    { value: 'Terkonfirmasi', label: 'Terkonfirmasi' },
  ],
  history: [
    { value: '', label: 'Semua Status' },
    { value: 'Selesai', label: 'Selesai' },
    { value: 'Ditolak', label: 'Ditolak' },
    { value: 'Kadaluarsa', label: 'Kadaluarsa' },
  ],
};

export const AdminReservationsPage: React.FC = () => {
  const toast = useToast();
  const [tab, setTab] = useState<'all' | 'active' | 'history'>('all');
  const [items, setItems] = useState<AdminReservationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [tanggal, setTanggal] = useState('');
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [status, setStatus] = useState('');
  const [hasPreorder, setHasPreorder] = useState<'' | 'true' | 'false'>('');

  // Detail modal
  const [detailData, setDetailData] = useState<ReservationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Special reservation modal
  const [specialOpen, setSpecialOpen] = useState(false);
  const [blocks, setBlocks] = useState<BlockAvailability[]>([]);
  const [menus, setMenus] = useState<MenuItem[]>([]);
  const [savingSpecial, setSavingSpecial] = useState(false);

  const [spNama, setSpNama] = useState('');
  const [spWa, setSpWa] = useState('');
  const [spEmail, setSpEmail] = useState('');
  const [spAcara, setSpAcara] = useState('');
  const [spDate, setSpDate] = useState(() => getTomorrowLocalDate());
  const [spTime, setSpTime] = useState('12:00');
  const [spTamu, setSpTamu] = useState(25);
  const [spPayStatus, setSpPayStatus] = useState<'belum' | 'dp' | 'lunas'>('dp');
  const [spBlokIds, setSpBlokIds] = useState<string[]>([]);
  const [spMenus, setSpMenus] = useState<SpecialMenuDraft[]>([]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint =
        tab === 'history' ? '/admin/reservations/history' : '/admin/reservations';
      const res = await api.get<AdminReservationItem[]>(endpoint, {
        scope: tab === 'all' ? 'all' : undefined,
        tanggal: tanggal || undefined,
        nama_pelanggan: namaPelanggan || undefined,
        status: status || undefined,
        has_preorder: hasPreorder || undefined,
        page,
        per_page: 15,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat daftar reservasi.');
    } finally {
      setLoading(false);
    }
  }, [tab, tanggal, namaPelanggan, status, hasPreorder, page, toast]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    setDetailData(null);
    try {
      const res = await api.get<ReservationDetail>(`/admin/reservations/${id}`);
      setDetailData(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat detail reservasi.');
    } finally {
      setDetailLoading(false);
    }
  };

  const openSpecialModal = async () => {
    setSpecialOpen(true);
    try {
      const [bRes, mRes] = await Promise.all([
        api.get<BlockAvailability[]>('/admin/blocks', { per_page: 100 }),
        api.get<Array<Partial<MenuItem> & Record<string, unknown>>>('/admin/menus', {
          per_page: 100,
        }),
      ]);
      setBlocks(Array.isArray(bRes.data) ? bRes.data : []);
      setMenus((Array.isArray(mRes.data) ? mRes.data : []).map(normalizeMenuItem));
    } catch {
      // Allow manual entry even if lookup fails
    }
  };

  const toggleSpBlok = (id: string) => {
    setSpBlokIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreateSpecial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (spBlokIds.length === 0) {
      toast.error('Pilih minimal satu blok meja.');
      return;
    }

    setSavingSpecial(true);
    try {
      const pesanan_menu = spMenus
        .filter((m) => m.menu_id || m.nama_menu.trim())
        .map((m) => ({
          ...(m.menu_id ? { menu_id: m.menu_id } : { nama_menu: m.nama_menu.trim() }),
          jumlah_porsi: Number(m.jumlah_porsi),
          ...(m.harga_satuan !== '' ? { harga_satuan: Number(m.harga_satuan) } : {}),
        }));

      await api.post('/admin/reservations/special', {
        nama_pemesan: spNama.trim(),
        nomor_whatsapp: normalizeWhatsAppSubmit(spWa),
        email_pemesan: spEmail.trim() || undefined,
        jenis_acara: spAcara.trim(),
        jadwal_reservasi: toWibIso(spDate, spTime),
        jumlah_tamu: Number(spTamu),
        status_pembayaran: spPayStatus,
        blok_ids: spBlokIds,
        pesanan_menu,
      });

      toast.success('Reservasi layanan khusus berhasil dicatat!');
      setSpecialOpen(false);
      setSpNama('');
      setSpWa('');
      setSpEmail('');
      setSpAcara('');
      setSpBlokIds([]);
      setSpMenus([]);
      await loadList();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mencatat reservasi khusus.');
    } finally {
      setSavingSpecial(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Operasional Reservasi</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Kelola Reservasi</h1>
          <p className="mt-1 text-xs text-sage-600">
            Pantau kunjungan berjalan, riwayat reservasi, serta catat reservasi acara khusus.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={loadList} className="btn-outline text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang
          </button>
          <button type="button" onClick={openSpecialModal} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Input Reservasi Khusus
          </button>
        </div>
      </div>

      {/* Mode Tabs + Status Switcher */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap rounded-full border border-cream-300 bg-cream-50 p-1">
            {(
              [
                { value: 'all', label: 'Semua Reservasi' },
                { value: 'active', label: 'Reservasi Berjalan' },
                { value: 'history', label: 'Riwayat Selesai / Batal' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setTab(opt.value);
                  setStatus('');
                  setPage(1);
                }}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
                  tab === opt.value ? 'bg-sage-800 text-cream-50' : 'text-sage-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-cream-300 bg-cream-50 p-1">
            {STATUS_OPTIONS_BY_TAB[tab].map((opt) => (
              <button
                key={opt.value || 'all-status'}
                type="button"
                onClick={() => {
                  setStatus(opt.value);
                  setPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                  status === opt.value
                    ? 'bg-sage-800 text-cream-50'
                    : 'text-sage-700 hover:bg-cream-200/70'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="surface-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <div>
          <label className="label-field">Cari Pelanggan</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
            <input
              type="search"
              value={namaPelanggan}
              onChange={(e) => {
                setNamaPelanggan(e.target.value);
                setPage(1);
              }}
              placeholder="Nama pelanggan..."
              className="input-field pl-9"
            />
          </div>
        </div>
        <div>
          <label className="label-field">Filter Tanggal</label>
          <input
            type="date"
            value={tanggal}
            onChange={(e) => {
              setTanggal(e.target.value);
              setPage(1);
            }}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Pre-Order Menu</label>
          <select
            value={hasPreorder}
            onChange={(e) => {
              setHasPreorder(e.target.value as '' | 'true' | 'false');
              setPage(1);
            }}
            className="input-field"
          >
            <option value="">Semua Pesanan (General)</option>
            <option value="true">Dengan Pre-Order Menu</option>
            <option value="false">Tanpa Pre-Order Menu</option>
          </select>
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => {
              setTab('all');
              setTanggal('');
              setNamaPelanggan('');
              setStatus('');
              setHasPreorder('');
              setPage(1);
            }}
            className="btn-outline w-full text-xs"
          >
            Reset Filter
          </button>
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <SkeletonTable rows={6} cols={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-6 w-6" />}
          title="Belum ada data reservasi"
          description="Tidak ada reservasi yang cocok dengan filter saat ini."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Jadwal</th>
                  <th className="px-4 py-3">Acara &amp; Tamu</th>
                  <th className="px-4 py-3">Blok Meja</th>
                  <th className="px-4 py-3">DP &amp; Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((r) => (
                  <tr key={r.reservasi_id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-sage-900">{r.nama_customer}</p>
                      <p className="text-[11px] text-sage-500">
                        +{r.no_whatsapp} · #{shortCode(r.reservasi_id)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-sage-700">
                      {formatDateTimeWib(r.jadwal_reservasi)}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-sage-900">{r.jenis_acara}</p>
                      <p className="text-[11px] text-sage-500">
                        {r.jenis_layanan} · {r.jumlah_tamu} orang
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-sage-700">{r.blok.join(', ') || '—'}</td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={r.status} />
                      <p className="mt-1 text-[11px] text-sage-600">
                        DP {formatCurrency(r.nominal_dp)} ({formatStatusLabel(r.status_pembayaran.dp)})
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(r.reservasi_id)}
                        className="btn-outline px-3 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      {/* Structured Detail Modal (Zero Raw JSON!) */}
      <Modal
        open={detailLoading || Boolean(detailData)}
        onClose={() => {
          setDetailData(null);
          setDetailLoading(false);
        }}
        title={detailData ? `Detail Reservasi #${shortCode(detailData.reservasi.reservasi_id)}` : 'Memuat Detail...'}
        size="lg"
      >
        {detailLoading ? (
          <SkeletonTable rows={4} cols={3} />
        ) : detailData ? (
          <div className="space-y-5 text-sm">
            <div className="grid grid-cols-1 gap-3 rounded-2xl border border-cream-200 bg-white p-4 sm:grid-cols-2">
              <div>
                <span className="text-[10px] font-bold uppercase text-sage-500">Pelanggan</span>
                <p className="font-bold text-sage-900">
                  {detailData.pelanggan?.nama || detailData.reservasi.nama_pemesan}
                </p>
                <p className="text-xs text-sage-600">
                  +{detailData.pelanggan?.no_whatsapp || detailData.reservasi.no_whatsapp}
                  {detailData.pelanggan?.email ? ` · ${detailData.pelanggan.email}` : ''}
                </p>
              </div>
              <div className="sm:text-right">
                <StatusBadge status={detailData.reservasi.status} />
                <p className="mt-1.5 text-xs font-semibold text-sage-800">
                  {formatDateTimeWib(detailData.reservasi.jadwal_reservasi)}
                </p>
                <p className="text-xs text-sage-500">
                  {detailData.reservasi.jenis_layanan} · {detailData.reservasi.jenis_acara} ·{' '}
                  {detailData.reservasi.jumlah_tamu} tamu
                </p>
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-sage-600">
                Blok Meja
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {detailData.blok.map((b) => (
                  <div
                    key={b.blok_id}
                    className="flex items-center justify-between rounded-xl border border-cream-200 bg-white px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <strong className="text-sage-900">{b.kode}</strong>
                      <span className="block text-sage-500">Kapasitas {b.kapasitas} orang</span>
                    </div>
                    <strong className="text-gold-700">{formatCurrency(b.nominal_dp)}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-sage-600">
                Pembayaran ({detailData.pembayaran.length})
              </h4>
              {detailData.pembayaran.length === 0 ? (
                <p className="text-xs text-sage-500">Belum ada catatan pembayaran.</p>
              ) : (
                <div className="space-y-2">
                  {detailData.pembayaran.map((p) => (
                    <div
                      key={p.pembayaran_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cream-200 bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <strong>
                          {p.jenis} · {p.metode}
                          {p.bank ? ` (${p.bank.toUpperCase()})` : ''}
                        </strong>
                        <p className="text-sage-500">{formatCurrency(p.nominal)}</p>
                      </div>
                      <StatusBadge status={p.status ?? p.status_pembayaran} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 text-xs font-extrabold uppercase tracking-wider text-sage-600">
                Pesanan Menu ({(detailData.pesanan_menu ?? detailData.pesanan ?? []).length})
              </h4>
              {(detailData.pesanan_menu ?? detailData.pesanan ?? []).length === 0 ? (
                <p className="text-xs text-sage-500">Belum ada pesanan menu.</p>
              ) : (
                <div className="space-y-2">
                  {(detailData.pesanan_menu ?? detailData.pesanan ?? []).map((o) => (
                    <div
                      key={o.order_detail_id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cream-200 bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <strong className="text-sage-900">
                          {o.nama_menu || o.menu || o.nama_menu_request}
                        </strong>
                        <span className="block text-sage-600">
                          {o.jumlah_porsi} porsi ·{' '}
                          {o.subtotal !== null ? formatCurrency(o.subtotal) : 'Harga belum ditetapkan'}
                        </span>
                      </div>
                      <StatusBadge status={o.status_item} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Input Special Reservation Modal */}
      <Modal
        open={specialOpen}
        onClose={() => setSpecialOpen(false)}
        title="Input Reservasi Layanan Khusus"
        subtitle="Catat pesanan acara besar (Pernikahan, Gathering, Ulang Tahun) hasil kesepakatan WhatsApp."
        size="lg"
      >
        <form onSubmit={handleCreateSpecial} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Nama Pemesan</label>
              <input
                type="text"
                required
                value={spNama}
                onChange={(e) => setSpNama(e.target.value)}
                placeholder="Nama lengkap pemesan"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Nomor WhatsApp</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={spWa}
                onChange={(e) => setSpWa(formatWhatsAppInput(e.target.value))}
                onBlur={() => setSpWa((prev) => normalizeWhatsAppSubmit(prev))}
                placeholder="0812xxxxxxxx atau 62812..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Email Pemesan (Opsional)</label>
              <input
                type="email"
                value={spEmail}
                onChange={(e) => setSpEmail(e.target.value)}
                placeholder="email@domain.com"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Jenis Acara (Selain &ldquo;Basic&rdquo;)</label>
              <input
                type="text"
                required
                value={spAcara}
                onChange={(e) => setSpAcara(e.target.value)}
                placeholder="Contoh: Gathering Perusahaan, Pernikahan"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="label-field">Tanggal</label>
              <input
                type="date"
                required
                value={spDate}
                onChange={(e) => setSpDate(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Jam (WIB)</label>
              <input
                type="time"
                required
                value={spTime}
                onChange={(e) => setSpTime(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Jumlah Tamu</label>
              <input
                type="number"
                min={1}
                required
                value={spTamu}
                onChange={(e) => setSpTamu(Number(e.target.value) || 1)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Status Pembayaran</label>
              <select
                value={spPayStatus}
                onChange={(e) => setSpPayStatus(e.target.value as 'belum' | 'dp' | 'lunas')}
                className="input-field"
              >
                <option value="belum">Belum Bayar</option>
                <option value="dp">Sudah DP</option>
                <option value="lunas">Lunas</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-field">Pilih Blok Meja ({spBlokIds.length} dipilih)</label>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {blocks.map((b) => {
                const selected = spBlokIds.includes(b.blok_id);
                return (
                  <button
                    key={b.blok_id}
                    type="button"
                    onClick={() => toggleSpBlok(b.blok_id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                      selected
                        ? 'border-gold-500 bg-gold-50 font-bold text-sage-900'
                        : 'border-cream-300 bg-white text-sage-700 hover:border-sage-400'
                    }`}
                  >
                    <p>{b.kode || b.nama_blok}</p>
                    <span className="text-[11px] font-normal text-sage-500">
                      Kapasitas {b.kapasitas} · DP {formatCurrency(b.nominal_dp)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="label-field mb-0">Pesanan Menu (Opsional)</label>
              <button
                type="button"
                onClick={() =>
                  setSpMenus((prev) => [
                    ...prev,
                    { menu_id: '', nama_menu: '', jumlah_porsi: 20, harga_satuan: '' },
                  ])
                }
                className="text-xs font-bold text-sage-700 hover:underline"
              >
                + Tambah Item Menu
              </button>
            </div>
            <div className="mt-2 space-y-2">
              {spMenus.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-cream-200 bg-white p-2.5 sm:grid-cols-12"
                >
                  <select
                    value={item.menu_id}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSpMenus((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, menu_id: val } : m))
                      );
                    }}
                    className="input-field py-1.5 text-xs sm:col-span-5"
                  >
                    <option value="">-- Atau ketik menu custom --</option>
                    {menus.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama} ({formatCurrency(m.harga)})
                      </option>
                    ))}
                  </select>
                  {!item.menu_id && (
                    <input
                      type="text"
                      value={item.nama_menu}
                      onChange={(e) =>
                        setSpMenus((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, nama_menu: e.target.value } : m))
                        )
                      }
                      placeholder="Nama menu custom"
                      className="input-field py-1.5 text-xs sm:col-span-3"
                    />
                  )}
                  <input
                    type="number"
                    min={1}
                    value={item.jumlah_porsi}
                    onChange={(e) =>
                      setSpMenus((prev) =>
                        prev.map((m, i) =>
                          i === idx ? { ...m, jumlah_porsi: Number(e.target.value) || 1 } : m
                        )
                      )
                    }
                    placeholder="Porsi"
                    className="input-field py-1.5 text-xs sm:col-span-2"
                  />
                  <input
                    type="number"
                    min={0}
                    value={item.harga_satuan}
                    onChange={(e) =>
                      setSpMenus((prev) =>
                        prev.map((m, i) => (i === idx ? { ...m, harga_satuan: e.target.value } : m))
                      )
                    }
                    placeholder="Harga (ops)"
                    className="input-field py-1.5 text-xs sm:col-span-2"
                  />
                  <button
                    type="button"
                    onClick={() => setSpMenus((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex items-center justify-center rounded-lg text-red-500 hover:bg-red-50 sm:col-span-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-cream-200 pt-4">
            <button
              type="button"
              onClick={() => setSpecialOpen(false)}
              className="btn-outline text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={savingSpecial} className="btn-primary text-xs">
              {savingSpecial ? 'Menyimpan...' : 'Simpan Reservasi Khusus'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};
