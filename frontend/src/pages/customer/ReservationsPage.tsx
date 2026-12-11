import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CreditCard,
  Eye,
  FileText,
  Plus,
  Star,
  UtensilsCrossed,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { PaginationMeta, ReservationSummaryItem } from '../../types/api';
import {
  formatDateId,
  formatStatusLabel,
  formatTimeWib,
  shortCode,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Modal } from '../../components/ui/Modal';

const STATUS_FILTERS = [
  { value: '', label: 'Semua Status' },
  { value: 'MenungguPembayaran', label: 'Menunggu Pembayaran' },
  { value: 'MenungguVerifikasi', label: 'Menunggu Verifikasi' },
  { value: 'Terkonfirmasi', label: 'Terkonfirmasi' },
  { value: 'Selesai', label: 'Selesai' },
  { value: 'Ditolak', label: 'Ditolak' },
  { value: 'Kadaluarsa', label: 'Kadaluarsa' },
];

export const ReservationsPage: React.FC = () => {
  const toast = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<ReservationSummaryItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Review Modal state
  const [reviewTarget, setReviewTarget] = useState<ReservationSummaryItem | null>(null);
  const [rating, setRating] = useState(5);
  const [komentar, setKomentar] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ReservationSummaryItem[]>('/reservations', {
        status: statusFilter || undefined,
        page,
        per_page: 10,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat daftar reservasi.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, toast]);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      await api.post(`/reservations/${reviewTarget.reservasi_id}/reviews`, {
        rating,
        komentar: komentar.trim() || null,
      });
      toast.success('Terima kasih! Ulasan Anda telah tersimpan.');
      setReviewTarget(null);
      setKomentar('');
      setRating(5);
      await loadReservations();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal mengirim ulasan.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const pendingCount = items.filter((r) => /menunggu/i.test(r.status)).length;
  const confirmedCount = items.filter((r) => r.status === 'Terkonfirmasi').length;
  const doneCount = items.filter((r) => r.status === 'Selesai').length;

  return (
    <PageTransition className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Your Mazaya Visits</span>
          <h1 className="mt-1 font-serif text-4xl text-sage-900">Reservasi Saya</h1>
          <p className="mt-1 text-sm text-sage-600">
            Pantau status pembayaran, pesan menu pre-order, cetak struk, dan beri ulasan kunjungan.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link to="/reservasi/baru" className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Buat Reservasi Reguler
          </Link>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="mt-7 grid grid-cols-2 gap-3.5 md:grid-cols-4">
        <div className="rounded-2xl bg-gradient-to-br from-sage-900 to-sage-800 p-5 text-cream-50 shadow-soft">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-300">
            Total Ditampilkan
          </span>
          <strong className="mt-1.5 block font-serif text-3xl">{meta?.total ?? items.length}</strong>
        </div>
        <div className="surface-card p-5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-gold-700">
            Menunggu Bayar / Cek
          </span>
          <strong className="mt-1.5 block font-serif text-3xl text-sage-900">{pendingCount}</strong>
        </div>
        <div className="surface-card p-5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-emerald-700">
            Terkonfirmasi
          </span>
          <strong className="mt-1.5 block font-serif text-3xl text-sage-900">
            {confirmedCount}
          </strong>
        </div>
        <div className="surface-card p-5">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-sage-600">
            Selesai
          </span>
          <strong className="mt-1.5 block font-serif text-3xl text-sage-900">{doneCount}</strong>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => {
              setStatusFilter(f.value);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold transition-all ${
              statusFilter === f.value
                ? 'bg-sage-800 text-cream-50 shadow-sm'
                : 'border border-cream-300 bg-cream-50 text-sage-700 hover:border-sage-500'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Reservation Cards */}
      <div className="mt-6">
        {loading ? (
          <SkeletonCard count={4} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<CalendarDays className="h-6 w-6" />}
            title="Belum ada reservasi"
            description="Rencanakan kunjungan pertama Anda bersama keluarga atau sahabat di Mazaya."
            action={
              <Link to="/reservasi/baru" className="btn-primary">
                <Plus className="h-4 w-4" />
                Buat Reservasi Pertama
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {items.map((r) => (
              <article
                key={r.reservasi_id}
                onClick={() => navigate(`/reservasi/${r.reservasi_id}`)}
                className="surface-card flex cursor-pointer flex-col justify-between p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-gold-300 hover:shadow-card"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 border-b border-cream-200 pb-4">
                    <div>
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-gold-700">
                        {r.jenis_layanan} · #{shortCode(r.reservasi_id)}
                      </p>
                      <h2 className="mt-0.5 font-serif text-2xl text-sage-900">
                        {r.jenis_acara || 'Reservasi Mazaya'}
                      </h2>
                    </div>
                    <StatusBadge status={r.status} />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-sage-500">
                        Tanggal Kunjungan
                      </span>
                      <strong className="mt-0.5 block text-sage-900">
                        {formatDateId(r.jadwal_reservasi)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-sage-500">
                        Waktu
                      </span>
                      <strong className="mt-0.5 block text-sage-900">
                        {formatTimeWib(r.jadwal_reservasi)} – {formatTimeWib(r.jadwal_selesai)}
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-sage-500">
                        Jumlah Tamu
                      </span>
                      <strong className="mt-0.5 block text-sage-900">{r.jumlah_tamu} orang</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-sage-500">
                        Blok Meja
                      </span>
                      <strong className="mt-0.5 block text-sage-900">
                        {r.blok.length > 0 ? r.blok.join(', ') : 'Menyesuaikan'}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="mt-5 border-t border-cream-200 pt-4">
                  <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-sage-600">
                    <span>
                      DP: <strong className="text-gold-700">{formatStatusLabel(r.status_pembayaran.dp)}</strong>
                    </span>
                    {r.status_pembayaran.pelunasan && (
                      <span>
                        · Pelunasan:{' '}
                        <strong className="text-gold-700">
                          {formatStatusLabel(r.status_pembayaran.pelunasan)}
                        </strong>
                      </span>
                    )}
                  </div>

                  <div
                    className="flex flex-wrap gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Link
                      to={`/reservasi/${r.reservasi_id}`}
                      className="btn-outline px-3.5 py-1.5 text-xs"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Detail
                    </Link>

                    {r.aksi_tersedia.lanjut_bayar && (
                      <Link
                        to={`/reservasi/${r.reservasi_id}/bayar?jenis=DP`}
                        className="btn-gold px-3.5 py-1.5 text-xs"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Bayar DP
                      </Link>
                    )}

                    {/* Pre-Order Menu CTA — explicitly fixed! */}
                    {r.aksi_tersedia.pesan_menu ? (
                      <Link
                        to={`/reservasi/${r.reservasi_id}/pesan-menu`}
                        className="btn-primary px-3.5 py-1.5 text-xs"
                      >
                        <UtensilsCrossed className="h-3.5 w-3.5" />
                        Pesan Menu (Pre-Order)
                      </Link>
                    ) : r.status === 'MenungguPembayaran' ||
                      r.status === 'MenungguVerifikasi' ||
                      r.status_pembayaran.pelunasan === 'Terkonfirmasi' ? (
                      <button
                        type="button"
                        disabled
                        title={
                          r.status_pembayaran.pelunasan === 'Terkonfirmasi'
                            ? 'Pelunasan menu sudah dibayar'
                            : 'Selesaikan pembayaran DP terlebih dahulu untuk memesan menu'
                        }
                        className="btn-primary px-3.5 py-1.5 text-xs"
                      >
                        <UtensilsCrossed className="h-3.5 w-3.5" />
                        Pesan Menu (Pre-Order)
                      </button>
                    ) : null}

                    {r.aksi_tersedia.lihat_receipt && (
                      <Link
                        to={`/reservasi/${r.reservasi_id}/struk`}
                        className="btn-outline px-3.5 py-1.5 text-xs"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Struk
                      </Link>
                    )}

                    {r.aksi_tersedia.beri_ulasan ? (
                      <button
                        type="button"
                        onClick={() => {
                          setReviewTarget(r);
                          setRating(5);
                          setKomentar('');
                        }}
                        className="btn-gold px-3.5 py-1.5 text-xs"
                      >
                        <Star className="h-3.5 w-3.5" />
                        Beri Ulasan
                      </button>
                    ) : r.status === 'Selesai' ? (
                      <Link
                        to={`/reservasi/${r.reservasi_id}#ulasan`}
                        className="btn-outline px-3.5 py-1.5 text-xs"
                      >
                        <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-500" />
                        Lihat Ulasan
                      </Link>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        <Pagination meta={meta} onPageChange={setPage} />
      </div>

      {/* Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Beri Rating & Ulasan"
        subtitle={
          reviewTarget
            ? `Reservasi #${shortCode(reviewTarget.reservasi_id)} · ${formatDateId(reviewTarget.jadwal_reservasi)}`
            : undefined
        }
        size="sm"
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <div>
            <label className="label-field">Penilaian Anda (1–5 Bintang)</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="rounded-xl p-1.5 transition-transform hover:scale-110"
                  aria-label={`Beri ${star} bintang`}
                >
                  <Star
                    className={`h-8 w-8 ${
                      star <= rating
                        ? 'fill-gold-400 text-gold-500'
                        : 'text-cream-300'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="label-field" htmlFor="review-comment">
              Komentar (Opsional, maks. 1000 karakter)
            </label>
            <textarea
              id="review-comment"
              rows={4}
              maxLength={1000}
              value={komentar}
              onChange={(e) => setKomentar(e.target.value)}
              placeholder="Ceritakan pengalaman bersantap, pelayanan, atau suasana di Mazaya..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setReviewTarget(null)}
              className="btn-outline text-xs"
            >
              Batal
            </button>
            <button type="submit" disabled={submittingReview} className="btn-primary text-xs">
              {submittingReview ? 'Mengirim...' : 'Kirim Ulasan'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};