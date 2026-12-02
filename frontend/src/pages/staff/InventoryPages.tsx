import React, { useCallback, useEffect, useState } from 'react';
import { Boxes, Edit3, PackagePlus, Plus, RefreshCw, Search } from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { PaginationMeta, StockItem } from '../../types/api';
import {
  formatCurrency,
  formatDateTimeWib,
  formatShortDateId,
  getTodayLocalDate,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Modal } from '../../components/ui/Modal';

export const InventoryStocksPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<StockItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [target, setTarget] = useState<StockItem | null>(null);
  const [newQty, setNewQty] = useState('');
  const [saving, setSaving] = useState(false);

  const loadStocks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<StockItem[]>('/inventory/stocks', {
        nama_bahan: search || undefined,
        page,
        per_page: 20,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat stok bahan baku.');
    } finally {
      setLoading(false);
    }
  }, [search, page, toast]);

  useEffect(() => {
    void loadStocks();
  }, [loadStocks]);

  const handleUpdateQty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      await api.patch(`/inventory/stocks/${target.bahan_id}`, {
        jumlah_stok_baru: Number(newQty),
      });
      toast.success(`Stok ${target.nama_bahan} berhasil diperbarui.`);
      setTarget(null);
      await loadStocks();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui stok.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Gudang &amp; Dapur</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Stok Bahan Baku</h1>
          <p className="mt-1 text-xs text-sage-600">
            Pantau jumlah persediaan gudang dan lakukan penyesuaian stok harian.
          </p>
        </div>
        <button type="button" onClick={loadStocks} className="btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      <div className="surface-card p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama bahan baku..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={6} cols={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-6 w-6" />}
          title="Belum ada data stok"
          description="Catat penerimaan bahan masuk terlebih dahulu untuk menambah stok."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Nama Bahan</th>
                  <th className="px-4 py-3">Jumlah Stok</th>
                  <th className="px-4 py-3">Harga Satuan</th>
                  <th className="px-4 py-3">Terakhir Diperbarui</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((item) => {
                  const lowStock = item.jumlah_stok <= 10;
                  return (
                    <tr key={item.bahan_id} className="hover:bg-cream-50/70">
                      <td className="px-4 py-3.5 font-bold text-sage-900">{item.nama_bahan}</td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 font-bold ${
                            lowStock
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {item.jumlah_stok} {item.satuan}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-sage-700">
                        {formatCurrency(item.harga_satuan)} / {item.satuan}
                      </td>
                      <td className="px-4 py-3.5 text-sage-500">
                        {formatDateTimeWib(item.updated_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setTarget(item);
                            setNewQty(String(item.jumlah_stok));
                          }}
                          className="btn-outline px-3 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Update Stok
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Perbarui Jumlah Stok"
        subtitle={target ? `${target.nama_bahan} (Satuan: ${target.satuan})` : undefined}
        size="sm"
      >
        <form onSubmit={handleUpdateQty} className="space-y-4">
          <div>
            <label className="label-field">Jumlah Stok Baru ({target?.satuan})</label>
            <input
              type="number"
              step="any"
              min={0}
              required
              value={newQty}
              onChange={(e) => setNewQty(e.target.value)}
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTarget(null)} className="btn-outline text-xs">
              Batal
            </button>
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Menyimpan...' : 'Simpan Stok'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};

export const IngredientReceiptsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<StockItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [namaBahanFilter, setNamaBahanFilter] = useState('');
  const [tanggalDari, setTanggalDari] = useState('');
  const [tanggalSampai, setTanggalSampai] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [namaBahan, setNamaBahan] = useState('');
  const [satuan, setSatuan] = useState('kg');
  const [jumlah, setJumlah] = useState('');
  const [harga, setHarga] = useState('');
  const [tanggalPencatatan, setTanggalPencatatan] = useState(() => getTodayLocalDate());
  const [saving, setSaving] = useState(false);

  const loadReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<StockItem[]>('/ingredient-receipts', {
        nama_bahan: namaBahanFilter || undefined,
        tanggal_dari: tanggalDari || undefined,
        tanggal_sampai: tanggalSampai || undefined,
        page,
        per_page: 20,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat riwayat bahan masuk.');
    } finally {
      setLoading(false);
    }
  }, [namaBahanFilter, tanggalDari, tanggalSampai, page, toast]);

  useEffect(() => {
    void loadReceipts();
  }, [loadReceipts]);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/ingredient-receipts', {
        nama_bahan: namaBahan.trim(),
        satuan: satuan.trim(),
        jumlah: Number(jumlah),
        harga: Number(harga),
        tanggal_pencatatan: tanggalPencatatan,
      });
      toast.success('Penerimaan bahan masuk berhasil dicatat.');
      setModalOpen(false);
      setNamaBahan('');
      setJumlah('');
      setHarga('');
      await loadReceipts();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mencatat bahan masuk.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Logistik &amp; Pembelian</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Penerimaan Bahan Masuk</h1>
        </div>
        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Catat Bahan Masuk
        </button>
      </div>

      <div className="surface-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <div>
          <label className="label-field">Nama Bahan</label>
          <input
            type="search"
            value={namaBahanFilter}
            onChange={(e) => {
              setNamaBahanFilter(e.target.value);
              setPage(1);
            }}
            placeholder="Cari bahan..."
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Dari Tanggal</label>
          <input
            type="date"
            value={tanggalDari}
            onChange={(e) => setTanggalDari(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Sampai Tanggal</label>
          <input
            type="date"
            value={tanggalSampai}
            onChange={(e) => setTanggalSampai(e.target.value)}
            className="input-field"
          />
        </div>
        <div className="flex items-end">
          <button
            type="button"
            onClick={() => {
              setNamaBahanFilter('');
              setTanggalDari('');
              setTanggalSampai('');
            }}
            className="btn-outline w-full text-xs"
          >
            Reset Filter
          </button>
        </div>
      </div>

      {loading ? (
        <SkeletonTable rows={5} cols={4} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<PackagePlus className="h-6 w-6" />}
          title="Belum ada catatan bahan masuk"
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="btn-primary text-xs"
            >
              Catat Penerimaan Pertama
            </button>
          }
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Nama Bahan</th>
                  <th className="px-4 py-3">Stok Tercatat</th>
                  <th className="px-4 py-3">Harga Satuan</th>
                  <th className="px-4 py-3">Tanggal Masuk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((item) => (
                  <tr key={item.bahan_id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3.5 font-bold text-sage-900">{item.nama_bahan}</td>
                    <td className="px-4 py-3.5 font-semibold text-sage-800">
                      {item.jumlah_stok} {item.satuan}
                    </td>
                    <td className="px-4 py-3.5 font-bold text-gold-700">
                      {formatCurrency(item.harga_satuan)}
                    </td>
                    <td className="px-4 py-3.5 text-sage-600">
                      {formatShortDateId(item.tanggal_masuk)}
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
        title="Catat Penerimaan Bahan Masuk"
        size="md"
      >
        <form onSubmit={handleRecord} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label-field">Nama Bahan Baku</label>
              <input
                type="text"
                required
                value={namaBahan}
                onChange={(e) => setNamaBahan(e.target.value)}
                placeholder="Contoh: Beras Basmati Premium"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Jumlah Masuk</label>
              <input
                type="number"
                step="any"
                min={0.01}
                required
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Satuan</label>
              <input
                type="text"
                required
                value={satuan}
                onChange={(e) => setSatuan(e.target.value)}
                placeholder="kg, liter, ekor, pcs"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Harga per Satuan (Rp)</label>
              <input
                type="number"
                min={0}
                required
                value={harga}
                onChange={(e) => setHarga(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Tanggal Pencatatan</label>
              <input
                type="date"
                max={getTodayLocalDate()}
                required
                value={tanggalPencatatan}
                onChange={(e) => setTanggalPencatatan(e.target.value)}
                className="input-field"
              />
            </div>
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
              {saving ? 'Menyimpan...' : 'Catat Bahan Masuk'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};
