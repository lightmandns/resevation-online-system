import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Grid2x2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { BlockAvailability, MenuItem, PaginationMeta, Promotion } from '../../types/api';
import {
  formatCurrency,
  formatShortDateId,
  getFallbackFoodImage,
  getTodayLocalDate,
  normalizeMenuItem,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Modal } from '../../components/ui/Modal';

/* ================= ADMIN MENUS CRUD ================= */
export const AdminMenusPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [kategori, setKategori] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [saving, setSaving] = useState(false);

  const [nama, setNama] = useState('');
  const [kat, setKat] = useState<'Reguler' | 'Khusus'>('Reguler');
  const [harga, setHarga] = useState('');
  const [minPorsi, setMinPorsi] = useState('1');
  const [tersedia, setTersedia] = useState(true);
  const [deskripsi, setDeskripsi] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');

  const loadMenus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<Array<Partial<MenuItem> & Record<string, unknown>>>(
        '/admin/menus',
        {
          search: search || undefined,
          kategori: kategori || undefined,
          page,
          per_page: 15,
        }
      );
      setItems((Array.isArray(res.data) ? res.data : []).map(normalizeMenuItem));
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat katalog menu.');
    } finally {
      setLoading(false);
    }
  }, [search, kategori, page, toast]);

  useEffect(() => {
    void loadMenus();
  }, [loadMenus]);

  const openCreate = () => {
    setEditing(null);
    setNama('');
    setKat('Reguler');
    setHarga('');
    setMinPorsi('1');
    setTersedia(true);
    setDeskripsi('');
    setFotoUrl('');
    setModalOpen(true);
  };

  const openEdit = (m: MenuItem) => {
    setEditing(m);
    setNama(m.nama);
    setKat(m.kategori === 'Khusus' ? 'Khusus' : 'Reguler');
    setHarga(String(m.harga));
    setMinPorsi(String(m.minimal_porsi));
    setTersedia(m.tersedia);
    setDeskripsi(m.deskripsi ?? '');
    setFotoUrl(m.foto_url ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        nama: nama.trim(),
        kategori: kat,
        harga: Number(harga),
        minimal_porsi: Number(minPorsi) || 1,
        tersedia,
        deskripsi: deskripsi.trim() || null,
        foto_url: fotoUrl.trim() || null,
      };
      if (editing) {
        await api.patch(`/admin/menus/${editing.id}`, body);
        toast.success('Menu berhasil diperbarui.');
      } else {
        await api.post('/admin/menus', body);
        toast.success('Menu baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      await loadMenus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan menu.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (m: MenuItem) => {
    if (!window.confirm(`Hapus menu "${m.nama}" dari katalog aktif?`)) return;
    try {
      await api.delete(`/admin/menus/${m.id}`);
      toast.success('Menu berhasil dihapus.');
      await loadMenus();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus menu.');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Manajemen Katalog</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Kelola Menu</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={loadMenus} className="btn-outline text-xs">
            <RefreshCw className="h-3.5 w-3.5" />
            Muat Ulang
          </button>
          <button type="button" onClick={openCreate} className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Tambah Menu
          </button>
        </div>
      </div>

      <div className="surface-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama menu..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={kategori}
          onChange={(e) => {
            setKategori(e.target.value);
            setPage(1);
          }}
          className="input-field"
        >
          <option value="">Semua Kategori</option>
          <option value="Reguler">Reguler</option>
          <option value="Khusus">Khusus</option>
        </select>
      </div>

      {loading ? (
        <SkeletonTable rows={6} cols={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<UtensilsCrossed className="h-6 w-6" />}
          title="Belum ada menu"
          action={
            <button type="button" onClick={openCreate} className="btn-primary text-xs">
              Tambah Menu Pertama
            </button>
          }
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Menu</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Harga</th>
                  <th className="px-4 py-3">Ketersediaan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((m) => (
                  <tr key={m.id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={m.foto_url || getFallbackFoodImage(m.id)}
                          alt={m.nama}
                          className="h-11 w-11 rounded-xl object-cover"
                        />
                        <div>
                          <p className="font-bold text-sage-900">{m.nama}</p>
                          <p className="text-[11px] text-sage-500">Min. {m.minimal_porsi} porsi</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-sage-700">{m.kategori}</td>
                    <td className="px-4 py-3 font-extrabold text-gold-700">
                      {formatCurrency(m.harga)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge
                        status={m.tersedia ? 'Tersedia' : 'Terisi'}
                        label={m.tersedia ? 'Tersedia' : 'Habis'}
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(m)}
                          className="btn-outline px-3 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Ubah
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(m)}
                          className="rounded-full border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100"
                          title="Hapus menu"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Data Menu' : 'Tambah Menu Baru'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label-field">Nama Menu</label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Kategori</label>
              <select
                value={kat}
                onChange={(e) => setKat(e.target.value as 'Reguler' | 'Khusus')}
                className="input-field"
              >
                <option value="Reguler">Reguler</option>
                <option value="Khusus">Khusus</option>
              </select>
            </div>
            <div>
              <label className="label-field">Harga (Rp)</label>
              <input
                type="number"
                min={1}
                required
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Minimal Porsi</label>
              <input
                type="number"
                min={1}
                required
                value={minPorsi}
                onChange={(e) => setMinPorsi(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-sage-800">
                <input
                  type="checkbox"
                  checked={tersedia}
                  onChange={(e) => setTersedia(e.target.checked)}
                  className="h-4 w-4 rounded border-cream-300"
                />
                Menu Tersedia untuk Dipesan
              </label>
            </div>
          </div>

          <div>
            <label className="label-field">URL Foto Menu (Opsional)</label>
            <input
              type="url"
              value={fotoUrl}
              onChange={(e) => setFotoUrl(e.target.value)}
              placeholder="https://..."
              className="input-field"
            />
          </div>

          <div>
            <label className="label-field">Deskripsi Hidangan</label>
            <textarea
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-outline text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Menyimpan...' : 'Simpan Menu'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};

/* ================= ADMIN PROMOTIONS CRUD ================= */
export const AdminPromotionsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<Promotion[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Promotion | null>(null);
  const [saving, setSaving] = useState(false);

  const [judul, setJudul] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState(() => getTodayLocalDate());
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [gambarUrl, setGambarUrl] = useState('');
  const [aktif, setAktif] = useState(true);

  const loadPromos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<Promotion[]>('/admin/promotions', { page, per_page: 15 });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat promosi.');
    } finally {
      setLoading(false);
    }
  }, [page, toast]);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const openCreate = () => {
    setEditing(null);
    setJudul('');
    setDeskripsi('');
    setTanggalMulai(getTodayLocalDate());
    setTanggalSelesai('');
    setGambarUrl('');
    setAktif(true);
    setModalOpen(true);
  };

  const openEdit = (p: Promotion) => {
    setEditing(p);
    setJudul(p.judul);
    setDeskripsi(p.deskripsi);
    setTanggalMulai(p.tanggal_mulai ? p.tanggal_mulai.slice(0, 10) : getTodayLocalDate());
    setTanggalSelesai(p.tanggal_selesai ? p.tanggal_selesai.slice(0, 10) : '');
    setGambarUrl(p.gambar_url ?? '');
    setAktif(p.aktif !== false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        judul: judul.trim(),
        deskripsi: deskripsi.trim(),
        tanggal_mulai: `${tanggalMulai}T00:00:00+07:00`,
        tanggal_selesai: tanggalSelesai ? `${tanggalSelesai}T23:59:59+07:00` : null,
        gambar_url: gambarUrl.trim() || null,
        aktif,
      };
      if (editing) {
        await api.patch(`/admin/promotions/${editing.id}`, body);
        toast.success('Promosi diperbarui.');
      } else {
        await api.post('/admin/promotions', body);
        toast.success('Promosi baru ditambahkan.');
      }
      setModalOpen(false);
      await loadPromos();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan promosi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Promotion) => {
    if (!window.confirm(`Hapus promosi "${p.judul}"?`)) return;
    try {
      await api.delete(`/admin/promotions/${p.id}`);
      toast.success('Promosi dihapus.');
      await loadPromos();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus promosi.');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Pemasaran</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Kelola Promosi</h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Tambah Promosi
        </button>
      </div>

      {loading ? (
        <SkeletonTable rows={4} cols={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Tag className="h-6 w-6" />}
          title="Belum ada promosi"
          action={
            <button type="button" onClick={openCreate} className="btn-primary text-xs">
              Buat Promosi Pertama
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((p) => (
            <div key={p.id} className="surface-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-serif text-xl text-sage-900">{p.judul}</h3>
                  <StatusBadge
                    status={p.aktif ? 'Aktif' : 'Batal'}
                    label={p.aktif ? 'Aktif' : 'Nonaktif'}
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-sage-600">{p.deskripsi}</p>
                <p className="mt-3 text-[11px] font-semibold text-gold-700">
                  Periode: {formatShortDateId(p.tanggal_mulai)} –{' '}
                  {p.tanggal_selesai ? formatShortDateId(p.tanggal_selesai) : 'Seterusnya'}
                </p>
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-cream-200 pt-3">
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="btn-outline px-3 py-1.5 text-xs"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p)}
                  className="rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100"
                >
                  Hapus
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Promosi' : 'Tambah Promosi Baru'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-field">Judul Promosi</label>
            <input
              type="text"
              required
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Deskripsi</label>
            <textarea
              rows={3}
              required
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Tanggal Mulai</label>
              <input
                type="date"
                required
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Tanggal Selesai (Opsional)</label>
              <input
                type="date"
                value={tanggalSelesai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="label-field">URL Gambar Banner (Opsional)</label>
            <input
              type="url"
              value={gambarUrl}
              onChange={(e) => setGambarUrl(e.target.value)}
              className="input-field"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-sage-800">
            <input
              type="checkbox"
              checked={aktif}
              onChange={(e) => setAktif(e.target.checked)}
              className="h-4 w-4 rounded border-cream-300"
            />
            Tampilkan di halaman publik (Aktif)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-outline text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Menyimpan...' : 'Simpan Promosi'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};

/* ================= ADMIN BLOCKS CRUD ================= */
export const AdminBlocksPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<BlockAvailability[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BlockAvailability | null>(null);
  const [saving, setSaving] = useState(false);

  const [kodeBlok, setKodeBlok] = useState('');
  const [kapasitas, setKapasitas] = useState('6');
  const [nominalDp, setNominalDp] = useState('100000');
  const [fasilitas, setFasilitas] = useState('');
  const [fotoUrl, setFotoUrl] = useState('');
  const [statusBlok, setStatusBlok] = useState<'Tersedia' | 'Terisi' | 'Waiting'>('Tersedia');

  const loadBlocks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<BlockAvailability[]>('/admin/blocks', { page, per_page: 20 });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat blok meja.');
    } finally {
      setLoading(false);
    }
  }, [page, toast]);

  useEffect(() => {
    void loadBlocks();
  }, [loadBlocks]);

  const openCreate = () => {
    setEditing(null);
    setKodeBlok('');
    setKapasitas('6');
    setNominalDp('100000');
    setFasilitas('');
    setFotoUrl('');
    setStatusBlok('Tersedia');
    setModalOpen(true);
  };

  const openEdit = (b: BlockAvailability) => {
    setEditing(b);
    setKodeBlok(b.kode || b.nama_blok || '');
    setKapasitas(String(b.kapasitas));
    setNominalDp(String(b.nominal_dp));
    setFasilitas(b.fasilitas ?? '');
    setFotoUrl(b.foto_url ?? '');
    const st = b.status_ketersediaan || b.status;
    setStatusBlok(st === 'Terisi' || st === 'Waiting' ? st : 'Tersedia');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        kode_blok: kodeBlok.trim(),
        kapasitas: Number(kapasitas),
        nominal_dp: Number(nominalDp),
        fasilitas: fasilitas.trim() || null,
        foto_url: fotoUrl.trim() || null,
        ...(editing ? { status_ketersediaan: statusBlok } : {}),
      };
      if (editing) {
        await api.patch(`/admin/blocks/${editing.blok_id}`, body);
        toast.success('Blok meja diperbarui.');
      } else {
        await api.post('/admin/blocks', body);
        toast.success('Blok meja baru ditambahkan.');
      }
      setModalOpen(false);
      await loadBlocks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan blok meja.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: BlockAvailability) => {
    if (!window.confirm(`Hapus blok "${b.kode || b.nama_blok}"?`)) return;
    try {
      await api.delete(`/admin/blocks/${b.blok_id}`);
      toast.success('Blok meja berhasil dihapus.');
      await loadBlocks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menghapus blok meja.');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Denah &amp; Area</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Kelola Blok Meja</h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Tambah Blok Meja
        </button>
      </div>

      {loading ? (
        <SkeletonTable rows={5} cols={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Grid2x2 className="h-6 w-6" />}
          title="Belum ada blok meja"
          action={
            <button type="button" onClick={openCreate} className="btn-primary text-xs">
              Tambah Blok Pertama
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((b) => (
            <div key={b.blok_id} className="surface-card overflow-hidden">
              <div className="flex">
                <img
                  src={b.foto_url || '/img/mazaya-front.jpg'}
                  alt={b.kode}
                  className="h-auto w-28 shrink-0 object-cover sm:w-32"
                />
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-serif text-lg text-sage-900">{b.kode || b.nama_blok}</h3>
                      <StatusBadge status={b.status_ketersediaan || b.status} />
                    </div>
                    <p className="mt-1 text-xs text-sage-600">{b.fasilitas || '—'}</p>
                    <p className="mt-2 text-xs font-semibold text-sage-800">
                      Kapasitas {b.kapasitas} orang ·{' '}
                      <span className="text-gold-700">DP {formatCurrency(b.nominal_dp)}</span>
                    </p>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-cream-200 pt-2.5">
                    {b.terkunci ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                        <Lock className="h-3.5 w-3.5" />
                        Memiliki reservasi aktif
                      </span>
                    ) : (
                      <span className="text-[11px] text-sage-500">Bebas diubah</span>
                    )}
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(b.terkunci)}
                        onClick={() => openEdit(b)}
                        className="btn-outline px-3 py-1 text-xs"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(b.terkunci)}
                        onClick={() => handleDelete(b)}
                        className="rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-bold text-red-600 hover:bg-red-100 disabled:opacity-40"
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Ubah Blok Meja' : 'Tambah Blok Meja'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="label-field">Kode / Nama Blok</label>
            <input
              type="text"
              required
              value={kodeBlok}
              onChange={(e) => setKodeBlok(e.target.value)}
              placeholder="Contoh: Blok D - Gazebo Pool"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Kapasitas (Orang)</label>
              <input
                type="number"
                min={1}
                required
                value={kapasitas}
                onChange={(e) => setKapasitas(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Nominal DP (Rp)</label>
              <input
                type="number"
                min={0}
                required
                value={nominalDp}
                onChange={(e) => setNominalDp(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          {editing && (
            <div>
              <label className="label-field">Status Ketersediaan</label>
              <select
                value={statusBlok}
                onChange={(e) =>
                  setStatusBlok(e.target.value as 'Tersedia' | 'Terisi' | 'Waiting')
                }
                className="input-field"
              >
                <option value="Tersedia">Tersedia</option>
                <option value="Waiting">Waiting</option>
                <option value="Terisi">Terisi</option>
              </select>
            </div>
          )}

          <div>
            <label className="label-field">URL Foto Area (Opsional)</label>
            <input
              type="url"
              value={fotoUrl}
              onChange={(e) => setFotoUrl(e.target.value)}
              placeholder="https://..."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-field">Fasilitas / Deskripsi</label>
            <textarea
              rows={2}
              value={fasilitas}
              onChange={(e) => setFasilitas(e.target.value)}
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-outline text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Menyimpan...' : 'Simpan Blok'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};
