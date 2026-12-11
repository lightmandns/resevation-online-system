import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CreditCard,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { MenuItem, OrderItem, ReservationDetail } from '../../types/api';
import {
  formatCurrency,
  getFallbackFoodImage,
  normalizeMenuItem,
  shortCode,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonCard } from '../../components/ui/Skeleton';

interface CustomRequestDraft {
  id: string;
  nama_menu: string;
  deskripsi: string;
  jumlah_porsi: number;
}

export const PreOrderMenuPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const navigate = useNavigate();

  const [catalog, setCatalog] = useState<MenuItem[]>([]);
  const [existingOrders, setExistingOrders] = useState<OrderItem[]>([]);
  const [existingTotal, setExistingTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  // Cart: menu_id -> quantity
  const [cart, setCart] = useState<Record<string, number>>({});
  const [customRequests, setCustomRequests] = useState<CustomRequestDraft[]>([]);
  const [reqName, setReqName] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqQty, setReqQty] = useState(20);

  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setLoadError('');
    try {
      const [detailRes, menuRes, orderRes] = await Promise.all([
        api.get<ReservationDetail>(`/reservations/${id}`),
        api.get<Array<Partial<MenuItem> & Record<string, unknown>>>('/menus', {
          reservasi_id: id,
        }),
        api.get<{ pesanan: OrderItem[]; estimasi_total: number }>(`/reservations/${id}/orders`),
      ]);
      const isPelunasanPaid = (detailRes.data?.pembayaran ?? []).some(
        (p) =>
          p.jenis === 'Pelunasan' &&
          (p.status === 'Terkonfirmasi' || p.status_pembayaran === 'Terkonfirmasi')
      );
      if (isPelunasanPaid) {
        setLoadError('Pelunasan menu untuk reservasi ini sudah dibayar. Penambahan menu tidak lagi tersedia.');
        return;
      }
      setCatalog((Array.isArray(menuRes.data) ? menuRes.data : []).map(normalizeMenuItem));
      setExistingOrders(orderRes.data?.pesanan ?? []);
      setExistingTotal(Number(orderRes.data?.estimasi_total ?? 0));
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Katalog pre-order belum dapat dibuka. Pastikan DP sudah terkonfirmasi.'
      );
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((m) => {
      if (category !== 'all' && m.kategori !== category) return false;
      if (!q) return true;
      return [m.nama, m.kategori, m.deskripsi ?? ''].join(' ').toLowerCase().includes(q);
    });
  }, [catalog, search, category]);

  const addMenu = (menu: MenuItem) => {
    if (!menu.tersedia) return;
    setCart((prev) => {
      const current = prev[menu.id] ?? 0;
      const next = current === 0 ? Math.max(1, menu.minimal_porsi) : current + 1;
      return { ...prev, [menu.id]: next };
    });
  };

  const decMenu = (menu: MenuItem) => {
    setCart((prev) => {
      const current = prev[menu.id] ?? 0;
      const minPorsi = Math.max(1, menu.minimal_porsi);
      if (current <= minPorsi) {
        const clone = { ...prev };
        delete clone[menu.id];
        return clone;
      }
      return { ...prev, [menu.id]: current - 1 };
    });
  };

  const addCustomRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqName.trim() || !reqDesc.trim()) {
      toast.error('Nama dan deskripsi menu request wajib diisi.');
      return;
    }
    if (reqQty < 20) {
      toast.error('Menu request di luar katalog memerlukan minimal 20 porsi.');
      return;
    }
    setCustomRequests((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        nama_menu: reqName.trim(),
        deskripsi: reqDesc.trim(),
        jumlah_porsi: reqQty,
      },
    ]);
    setReqName('');
    setReqDesc('');
    setReqQty(20);
    toast.info('Menu request ditambahkan ke keranjang.');
  };

  const cartItems = useMemo(() => {
    return Object.entries(cart)
      .map(([menuId, qty]) => {
        const found = catalog.find((m) => m.id === menuId);
        return found ? { menu: found, qty } : null;
      })
      .filter((x): x is { menu: MenuItem; qty: number } => Boolean(x));
  }, [cart, catalog]);

  const draftCatalogTotal = cartItems.reduce((s, item) => s + item.menu.harga * item.qty, 0);

  const handleSubmitOrders = async () => {
    if (!id) return;
    if (cartItems.length === 0 && customRequests.length === 0) {
      toast.error('Pilih minimal satu menu atau tambahkan menu request.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post<{
        menunggu_keputusan_admin: boolean;
        estimasi_total: number;
      }>(`/reservations/${id}/orders`, {
        items: cartItems.map((c) => ({ menu_id: c.menu.id, jumlah_porsi: c.qty })),
        request_items: customRequests.map((r) => ({
          nama_menu: r.nama_menu,
          deskripsi: r.deskripsi,
          jumlah_porsi: r.jumlah_porsi,
        })),
      });

      setCart({});
      setCustomRequests([]);
      if (res.data?.menunggu_keputusan_admin) {
        toast.success(
          'Pesanan terkirim! Menu request sedang ditinjau Admin untuk penetapan harga.'
        );
      } else {
        toast.success('Pesanan menu pre-order berhasil disimpan!');
      }
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim pesanan menu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={`/reservasi/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-600 hover:text-sage-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Detail Reservasi
          </Link>
          <h1 className="mt-2 font-serif text-3xl text-sage-900 sm:text-4xl">
            Pesan Menu (Pre-Order)
          </h1>
          <p className="mt-1 text-xs text-sage-600">
            Reservasi #{shortCode(id)} · Pemesanan menu dilakukan maksimal H-1 sebelum kunjungan.
          </p>
        </div>

        {existingTotal > 0 && (
          <button
            type="button"
            onClick={() => navigate(`/reservasi/${id}/bayar?jenis=Pelunasan`)}
            className="btn-gold text-xs"
          >
            <CreditCard className="h-4 w-4" />
            Lanjut Pelunasan ({formatCurrency(existingTotal)})
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonCard count={6} />
      ) : loadError ? (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-6 text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
          <h2 className="mt-2 font-serif text-2xl text-red-900">Pre-Order Belum Tersedia</h2>
          <p className="mt-1 text-sm text-red-700">{loadError}</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link to={`/reservasi/${id}/bayar?jenis=DP`} className="btn-gold text-xs">
              Bayar DP Sekarang
            </Link>
            <Link to={`/reservasi/${id}`} className="btn-outline text-xs">
              Kembali ke Detail
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Catalog + Custom Menu Request */}
          <div className="space-y-6 lg:col-span-8">
            <div className="surface-card p-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari menu katalog..."
                    className="input-field pl-10"
                  />
                </div>
                <div className="flex gap-2">
                  {['all', 'Reguler', 'Khusus'].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-full px-4 py-2 text-xs font-bold ${
                        category === cat
                          ? 'bg-sage-800 text-cream-50'
                          : 'border border-cream-300 bg-white text-sage-700'
                      }`}
                    >
                      {cat === 'all' ? 'Semua' : cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {filteredCatalog.map((item) => {
                const qty = cart[item.id] ?? 0;
                return (
                  <div
                    key={item.id}
                    className={`surface-card flex flex-col overflow-hidden ${
                      !item.tersedia ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="relative h-40 bg-cream-200">
                      <img
                        src={item.foto_url || getFallbackFoodImage(item.id || item.nama)}
                        alt={item.nama}
                        onError={(e) => {
                          e.currentTarget.src = getFallbackFoodImage(item.nama);
                        }}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute left-3 top-3 rounded-full bg-cream-50/95 px-2.5 py-0.5 text-[10px] font-bold text-sage-800">
                        {item.kategori}
                      </span>
                      {!item.tersedia && (
                        <span className="absolute right-3 top-3 rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Habis / Tidak Tersedia
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <h3 className="font-serif text-lg text-sage-900">{item.nama}</h3>
                        <p className="mt-1 line-clamp-2 text-xs text-sage-600">
                          {item.deskripsi || 'Hidangan spesial Mazaya.'}
                        </p>
                        {item.minimal_porsi > 1 && (
                          <p className="mt-1 text-[11px] font-semibold text-gold-700">
                            Minimal pesan: {item.minimal_porsi} porsi
                          </p>
                        )}
                      </div>

                      {!item.tersedia && item.alternatif && item.alternatif.length > 0 && (
                        <div className="mt-3 rounded-xl bg-gold-50 p-2.5 text-[11px] text-sage-800">
                          <strong className="block text-gold-700">Rekomendasi Alternatif:</strong>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.alternatif.map((alt) => (
                              <span
                                key={alt.id}
                                className="rounded-full bg-white px-2 py-0.5 font-semibold"
                              >
                                {alt.nama} ({formatCurrency(alt.harga)})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-cream-200 pt-3">
                        <span className="font-extrabold text-gold-700">
                          {formatCurrency(item.harga)}
                        </span>

                        {item.tersedia ? (
                          qty > 0 ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => decMenu(item)}
                                className="flex h-8 w-8 items-center justify-center rounded-full border border-sage-300 bg-white text-sage-800 hover:bg-sage-50"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[24px] text-center text-sm font-bold text-sage-900">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => addMenu(item)}
                                className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-700 text-white hover:bg-sage-800"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addMenu(item)}
                              className="btn-primary px-3.5 py-1.5 text-xs"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              Tambah
                            </button>
                          )
                        ) : (
                          <span className="text-xs font-semibold text-sage-500">
                            Tidak dapat dipilih
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Custom Menu Request Form */}
            <form onSubmit={addCustomRequest} className="surface-card p-6">
              <span className="section-kicker">
                <Sparkles className="h-3.5 w-3.5" />
                Menu di Luar Katalog
              </span>
              <h2 className="mt-1 font-serif text-2xl text-sage-900">Ajukan Menu Request</h2>
              <p className="mt-1 text-xs text-sage-600">
                Ingin memesan hidangan khusus di luar daftar katalog? Minimal 20 porsi dan harga
                akan dikonfirmasi oleh Admin.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="label-field">Nama Hidangan Request</label>
                  <input
                    type="text"
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Contoh: Tumpeng Nusantara Spesial"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-field">Jumlah Porsi (Min. 20)</label>
                  <input
                    type="number"
                    min={20}
                    value={reqQty}
                    onChange={(e) => setReqQty(Number(e.target.value) || 20)}
                    className="input-field"
                  />
                </div>
              </div>
              <div className="mt-3">
                <label className="label-field">Deskripsi &amp; Detail Permintaan</label>
                <textarea
                  rows={2}
                  value={reqDesc}
                  onChange={(e) => setReqDesc(e.target.value)}
                  placeholder="Jelaskan komposisi lauk, tingkat pedas, atau penyajian yang diinginkan..."
                  className="input-field"
                />
              </div>
              <button type="submit" className="btn-outline mt-4 text-xs">
                <Plus className="h-4 w-4" />
                Masukkan ke Daftar Request
              </button>
            </form>
          </div>

          {/* Right: Cart & Existing Orders */}
          <div className="space-y-5 lg:col-span-4">
            <div className="surface-card sticky top-24 p-5">
              <div className="flex items-center gap-2 border-b border-cream-200 pb-3">
                <ShoppingBag className="h-5 w-5 text-gold-600" />
                <h2 className="font-serif text-2xl text-sage-900">Keranjang Pre-Order</h2>
              </div>

              {cartItems.length === 0 && customRequests.length === 0 ? (
                <p className="py-6 text-center text-xs text-sage-500">
                  Belum ada menu dipilih. Klik &ldquo;Tambah&rdquo; pada menu di sebelah kiri.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {cartItems.map(({ menu, qty }) => (
                    <div
                      key={menu.id}
                      className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold text-sage-900">{menu.nama}</p>
                        <p className="text-sage-600">
                          {qty} × {formatCurrency(menu.harga)}
                        </p>
                      </div>
                      <strong className="text-gold-700">{formatCurrency(menu.harga * qty)}</strong>
                    </div>
                  ))}

                  {customRequests.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-start justify-between gap-2 rounded-xl border border-gold-200 bg-gold-50/70 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="text-[10px] font-extrabold uppercase text-gold-700">
                          Menu Request
                        </span>
                        <p className="font-bold text-sage-900">
                          {r.nama_menu} ({r.jumlah_porsi} porsi)
                        </p>
                        <p className="text-[11px] text-sage-600">{r.deskripsi}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomRequests((prev) => prev.filter((x) => x.id !== r.id))
                        }
                        className="text-red-500 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}

                  <div className="flex items-center justify-between border-t border-cream-200 pt-3 text-sm">
                    <span className="font-semibold text-sage-700">Estimasi Keranjang</span>
                    <strong className="text-base font-extrabold text-gold-700">
                      {formatCurrency(draftCatalogTotal)}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleSubmitOrders}
                    disabled={submitting}
                    className="btn-primary w-full py-3 text-xs"
                  >
                    {submitting ? 'Mengirim Pesanan...' : 'Kirim Pesanan Pre-Order'}
                  </button>
                </div>
              )}

              {/* Already Submitted Orders */}
              {existingOrders.length > 0 && (
                <div className="mt-6 border-t border-cream-200 pt-4">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-sage-600">
                    Pesanan Sudah Tercatat ({existingOrders.length})
                  </h3>
                  <div className="mt-2.5 space-y-2">
                    {existingOrders.map((o) => (
                      <div
                        key={o.order_detail_id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-cream-200 bg-white px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-sage-900">
                            {o.menu || o.nama_menu || o.nama_menu_request}
                          </p>
                          <p className="text-[11px] text-sage-500">
                            {o.jumlah_porsi} porsi ·{' '}
                            {o.subtotal !== null ? formatCurrency(o.subtotal) : 'Tunggu harga'}
                          </p>
                        </div>
                        <StatusBadge status={o.status_item} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PageTransition>
  );
};
