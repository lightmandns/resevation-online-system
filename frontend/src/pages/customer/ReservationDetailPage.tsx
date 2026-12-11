import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  MapPin,
  Star,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { ReservationDetail } from '../../types/api';
import {
  formatCurrency,
  formatDateId,
  formatDateTimeWib,
  formatTimeWib,
  shortCode,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonStatGrid } from '../../components/ui/Skeleton';

export const ReservationDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { hash } = useLocation();
  const toast = useToast();

  const [detail, setDetail] = useState<ReservationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewEligible, setReviewEligible] = useState(false);

  const [rating, setRating] = useState(5);
  const [komentar, setKomentar] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await api.get<ReservationDetail>(`/reservations/${id}`);
      setDetail(res.data);

      if (!res.data.ulasan) {
        api
          .get<{ eligible: boolean }>(`/reservations/${id}/review-eligibility`)
          .then((elig) => setReviewEligible(Boolean(elig.data?.eligible)))
          .catch(() => setReviewEligible(false));
      } else {
        setReviewEligible(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat detail reservasi.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (!loading && detail && hash === '#ulasan') {
      document.getElementById('ulasan')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, detail, hash]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSubmittingReview(true);
    try {
      await api.post(`/reservations/${id}/reviews`, {
        rating,
        komentar: komentar.trim() || null,
      });
      toast.success('Terima kasih atas ulasan Anda!');
      await loadDetail();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim ulasan.');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <SkeletonStatGrid count={4} />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-sage-700">Detail reservasi tidak ditemukan.</p>
        <Link to="/reservasi" className="btn-primary mt-4">
          Kembali ke Reservasi Saya
        </Link>
      </div>
    );
  }

  const orders = detail.pesanan ?? detail.pesanan_menu ?? [];
  const totalDp = detail.blok.reduce((s, b) => s + Number(b.nominal_dp || 0), 0);
  const totalMenu = orders
    .filter((o) => o.status_item === 'Diterima' && o.subtotal !== null)
    .reduce((s, o) => s + Number(o.subtotal || 0), 0);

  const canPayDp =
    detail.reservasi.status === 'MenungguPembayaran' ||
    detail.reservasi.status === 'MenungguVerifikasi';
  const isPelunasanPaid = detail.pembayaran.some(
    (p) =>
      p.jenis === 'Pelunasan' &&
      (p.status === 'Terkonfirmasi' || p.status_pembayaran === 'Terkonfirmasi')
  );
  const canPreOrder = detail.reservasi.status === 'Terkonfirmasi' && !isPelunasanPaid;
  const canSeeReceipt =
    detail.reservasi.status === 'Terkonfirmasi' || detail.reservasi.status === 'Selesai';
  const hasUnpaidAcceptedOrders =
    canPreOrder && totalMenu > 0 && !isPelunasanPaid;

  return (
    <PageTransition className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to="/reservasi"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-600 hover:text-sage-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Daftar Reservasi
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl text-sage-900 sm:text-4xl">
              {detail.reservasi.jenis_acara || 'Detail Reservasi'}
            </h1>
            <StatusBadge status={detail.reservasi.status} />
          </div>
          <p className="mt-1 text-xs text-sage-600">
            ID #{shortCode(detail.reservasi.reservasi_id)} · Layanan {detail.reservasi.jenis_layanan}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canPayDp && (
            <Link to={`/reservasi/${id}/bayar?jenis=DP`} className="btn-gold text-xs">
              <CreditCard className="h-4 w-4" />
              Bayar DP / Unggah Bukti
            </Link>
          )}
          {canPreOrder ? (
            <Link to={`/reservasi/${id}/pesan-menu`} className="btn-primary text-xs">
              <UtensilsCrossed className="h-4 w-4" />
              Pesan Menu (Pre-Order)
            </Link>
          ) : canPayDp || isPelunasanPaid ? (
            <button
              type="button"
              disabled
              title={
                isPelunasanPaid
                  ? 'Pelunasan menu sudah dibayar'
                  : 'Selesaikan pembayaran DP terlebih dahulu untuk memesan menu'
              }
              className="btn-primary text-xs"
            >
              <UtensilsCrossed className="h-4 w-4" />
              Pesan Menu (Pre-Order)
            </button>
          ) : null}
          {hasUnpaidAcceptedOrders && (
            <Link to={`/reservasi/${id}/bayar?jenis=Pelunasan`} className="btn-gold text-xs">
              <CreditCard className="h-4 w-4" />
              Bayar Pelunasan Menu
            </Link>
          )}
          {canSeeReceipt && (
            <Link to={`/reservasi/${id}/struk`} className="btn-outline text-xs">
              <FileText className="h-4 w-4" />
              Struk Reservasi
            </Link>
          )}
        </div>
      </div>

      {/* Overview Info Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-4">
          <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
            <Calendar className="h-3.5 w-3.5 text-gold-600" />
            Tanggal
          </span>
          <p className="mt-1.5 text-sm font-bold text-sage-900">
            {formatDateId(detail.reservasi.jadwal_reservasi)}
          </p>
        </div>
        <div className="surface-card p-4">
          <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
            <Clock className="h-3.5 w-3.5 text-gold-600" />
            Jam Kunjungan
          </span>
          <p className="mt-1.5 text-sm font-bold text-sage-900">
            {formatTimeWib(detail.reservasi.jadwal_reservasi)} –{' '}
            {formatTimeWib(detail.reservasi.jadwal_selesai)}
          </p>
        </div>
        <div className="surface-card p-4">
          <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
            <Users className="h-3.5 w-3.5 text-gold-600" />
            Jumlah Tamu
          </span>
          <p className="mt-1.5 text-sm font-bold text-sage-900">
            {detail.reservasi.jumlah_tamu} orang
          </p>
        </div>
        <div className="surface-card p-4">
          <span className="flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-sage-500">
            <MapPin className="h-3.5 w-3.5 text-gold-600" />
            Total DP Blok
          </span>
          <p className="mt-1.5 text-sm font-extrabold text-gold-700">{formatCurrency(totalDp)}</p>
        </div>
      </div>

      {/* Blocks & Payments */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="surface-card p-6">
          <h2 className="font-serif text-2xl text-sage-900">Blok Meja Terpilih</h2>
          <div className="mt-4 space-y-3">
            {detail.blok.map((b) => (
              <div
                key={b.blok_id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-cream-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="font-bold text-sage-900">{b.kode}</p>
                  <p className="text-xs text-sage-600">Kapasitas {b.kapasitas} orang</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-extrabold text-gold-700">
                    {formatCurrency(b.nominal_dp)}
                  </p>
                  {b.status_penahanan && (
                    <span className="text-[10px] font-semibold text-sage-500">
                      {b.status_penahanan}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="surface-card p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-2xl text-sage-900">Riwayat Pembayaran</h2>
            <Link
              to={`/reservasi/${id}/bayar`}
              className="text-xs font-bold text-gold-700 hover:underline"
            >
              Kelola Pembayaran →
            </Link>
          </div>

          {detail.pembayaran.length === 0 ? (
            <p className="mt-4 text-sm text-sage-600">Belum ada pembayaran yang tercatat.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {detail.pembayaran.map((p) => (
                <div
                  key={p.pembayaran_id}
                  className="rounded-2xl border border-cream-200 bg-white px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-gold-700">
                        {p.jenis} · {p.metode}
                        {p.bank ? ` (${p.bank.toUpperCase()})` : ''}
                      </span>
                      <p className="font-extrabold text-sage-900">{formatCurrency(p.nominal)}</p>
                    </div>
                    <StatusBadge status={p.status ?? p.status_pembayaran} />
                  </div>
                  {p.kode_va && (
                    <p className="mt-1.5 font-mono text-xs text-sage-700">VA: {p.kode_va}</p>
                  )}
                  {p.paid_at && (
                    <p className="mt-1 text-[11px] text-emerald-700">
                      Dibayar pada {formatDateTimeWib(p.paid_at)}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Pre-Order Menu Section */}
      <div className="surface-card mt-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl text-sage-900">Pesanan Menu (Pre-Order)</h2>
            <p className="text-xs text-sage-600">
              Estimasi total menu diterima:{' '}
              <strong className="text-gold-700">{formatCurrency(totalMenu)}</strong>
            </p>
          </div>
          {canPreOrder ? (
            <Link to={`/reservasi/${id}/pesan-menu`} className="btn-primary text-xs">
              <UtensilsCrossed className="h-4 w-4" />
              Tambah / Pesan Menu
            </Link>
          ) : canPayDp || isPelunasanPaid ? (
            <button
              type="button"
              disabled
              title={
                isPelunasanPaid
                  ? 'Pelunasan menu sudah dibayar'
                  : 'Selesaikan pembayaran DP terlebih dahulu untuk memesan menu'
              }
              className="btn-primary text-xs"
            >
              <UtensilsCrossed className="h-4 w-4" />
              Tambah / Pesan Menu
            </button>
          ) : null}
        </div>

        {orders.length === 0 ? (
          <p className="mt-4 text-sm text-sage-600">
            Belum ada pesanan menu pre-order untuk reservasi ini.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-cream-200 text-[11px] uppercase tracking-wider text-sage-600">
                  <th className="py-2.5 pr-4">Menu</th>
                  <th className="py-2.5 pr-4">Porsi</th>
                  <th className="py-2.5 pr-4">Harga Satuan</th>
                  <th className="py-2.5 pr-4">Subtotal</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200/80">
                {orders.map((o) => (
                  <tr key={o.order_detail_id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-sage-900">
                        {o.nama_menu || o.menu || o.nama_menu_request}
                      </p>
                      {o.catatan_request && (
                        <p className="text-xs text-sage-600">Catatan: {o.catatan_request}</p>
                      )}
                      {o.catatan_admin && (
                        <p className="text-xs font-medium text-gold-700">
                          Respon Admin: {o.catatan_admin}
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-4 font-semibold text-sage-800">{o.jumlah_porsi}</td>
                    <td className="py-3 pr-4 text-sage-700">
                      {o.harga_satuan !== null ? formatCurrency(o.harga_satuan) : 'Menunggu Admin'}
                    </td>
                    <td className="py-3 pr-4 font-bold text-sage-900">
                      {o.subtotal !== null ? formatCurrency(o.subtotal) : '—'}
                    </td>
                    <td className="py-3">
                      <StatusBadge status={o.status_item} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Status Timeline & Review */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="surface-card p-6">
          <h2 className="font-serif text-2xl text-sage-900">Riwayat Perubahan Status</h2>
          {detail.status_history.length === 0 ? (
            <p className="mt-3 text-sm text-sage-600">Belum ada riwayat perubahan status.</p>
          ) : (
            <ol className="mt-4 space-y-3 border-l-2 border-sage-200 pl-4">
              {detail.status_history.map((h, idx) => (
                <li key={idx} className="relative text-xs">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-sage-600" />
                  <p className="font-bold text-sage-900">
                    {h.status_lama ? `${h.status_lama} → ` : ''}
                    {h.status_baru}
                  </p>
                  {h.catatan && <p className="mt-0.5 text-sage-600">{h.catatan}</p>}
                  <p className="mt-0.5 text-[11px] text-sage-500">
                    {formatDateTimeWib(h.diubah_pada || h.created_at)}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="surface-card p-6">
        <div id="ulasan" className="surface-card p-6"></div>
          <h2 className="font-serif text-2xl text-sage-900">Rating &amp; Ulasan Kunjungan</h2>
          {detail.ulasan ? (
            <div className="mt-4 rounded-2xl border border-gold-200 bg-gold-50/70 p-4">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-5 w-5 ${
                      s <= detail.ulasan!.rating
                        ? 'fill-gold-400 text-gold-500'
                        : 'text-cream-300'
                    }`}
                  />
                ))}
                <span className="ml-2 text-xs font-bold text-sage-800">
                  {detail.ulasan.rating} / 5
                </span>
              </div>
              <p className="mt-2.5 text-sm text-sage-800">
                {detail.ulasan.komentar || 'Tidak ada komentar tertulis.'}
              </p>
              <p className="mt-2 flex items-center gap-1 text-[11px] text-sage-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Dikirim pada {formatDateTimeWib(detail.ulasan.created_at)}
              </p>
            </div>
          ) : reviewEligible ? (
            <form onSubmit={handleSubmitReview} className="mt-4 space-y-3">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className="p-1 transition-transform hover:scale-110"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        s <= rating ? 'fill-gold-400 text-gold-500' : 'text-cream-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
              <textarea
                rows={3}
                value={komentar}
                onChange={(e) => setKomentar(e.target.value)}
                placeholder="Tulis kesan Anda mengenai hidangan dan suasana Mazaya..."
                className="input-field"
              />
              <button type="submit" disabled={submittingReview} className="btn-primary text-xs">
                {submittingReview ? 'Mengirim...' : 'Kirim Ulasan'}
              </button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-sage-600">
              Ulasan dapat diberikan setelah pembayaran terkonfirmasi dan jadwal kunjungan telah
              selesai.
            </p>
          )}
        </div>
      </div>
    </PageTransition>
  );
};