import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Printer } from 'lucide-react';
import { api } from '../../lib/api';
import { useRestaurant } from '../../context/RestaurantContext';
import type { ReservationReceipt } from '../../types/api';
import {
  formatCurrency,
  formatDateId,
  formatStatusLabel,
  formatTimeWib,
  shortCode,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonStatGrid } from '../../components/ui/Skeleton';

export const ReceiptPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { info } = useRestaurant();
  const [receipt, setReceipt] = useState<ReservationReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get<ReservationReceipt>(`/reservations/${id}/receipt`)
      .then((res) => setReceipt(res.data))
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Bukti reservasi belum tersedia.')
      )
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <SkeletonStatGrid count={2} />
      </div>
    );
  }

  if (error || !receipt) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-sm font-medium text-red-700">{error || 'Struk belum tersedia.'}</p>
        <Link to={`/reservasi/${id}`} className="btn-primary mt-4">
          Kembali ke Detail Reservasi
        </Link>
      </div>
    );
  }

  const grandTotal =
    Number(receipt.status_pembayaran.nominal_dp || 0) +
    Number(receipt.status_pembayaran.nominal_pelunasan || 0);

  return (
    <PageTransition className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/reservasi/${id}`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-600 hover:text-sage-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Kembali ke Detail Reservasi
        </Link>
        <button type="button" onClick={() => window.print()} className="btn-primary text-xs">
          <Printer className="h-4 w-4" />
          Cetak / Simpan PDF
        </button>
      </div>

      <article className="print-receipt overflow-hidden rounded-3xl border border-cream-300 bg-white shadow-card">
        {/* Header Band */}
        <div className="bg-sage-900 px-6 py-7 text-cream-50 sm:px-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 font-serif text-2xl tracking-[0.14em] text-gold-300">
                <span>✦</span>
                <span>MAZAYA</span>
              </div>
              <p className="mt-1 text-xs text-cream-200/80">{info.profil.nama}</p>
              <p className="text-[11px] text-cream-200/70">{info.alamat}</p>
            </div>
            <div className="text-left sm:text-right">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold-300">
                Bukti Reservasi Resmi
              </span>
              <p className="mt-1 font-mono text-lg font-bold">
                #{shortCode(receipt.id_reservasi)}
              </p>
              <div className="mt-1.5">
                <StatusBadge status={receipt.status_reservasi} />
              </div>
            </div>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="space-y-6 p-6 sm:p-8">
          <div className="grid grid-cols-1 gap-4 rounded-2xl border border-cream-200 bg-cream-50/70 p-4 text-xs sm:grid-cols-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sage-500">
                Nama Pemesan
              </span>
              <p className="mt-0.5 text-sm font-bold text-sage-900">{receipt.nama_pemesan}</p>
              <p className="text-sage-600">WhatsApp: +{receipt.no_whatsapp}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sage-500">
                Jadwal Kunjungan
              </span>
              <p className="mt-0.5 text-sm font-bold text-sage-900">
                {formatDateId(receipt.jadwal_reservasi)}
              </p>
              <p className="text-sage-600">
                {formatTimeWib(receipt.jadwal_reservasi)} – {formatTimeWib(receipt.jadwal_selesai)}{' '}
                · {receipt.jumlah_tamu} tamu
              </p>
            </div>
          </div>

          {/* Blocks */}
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.18em] text-sage-600">
              Blok Meja Dipesan ({receipt.jenis_layanan} · {receipt.jenis_acara})
            </h2>
            <div className="mt-2.5 divide-y divide-cream-200 rounded-2xl border border-cream-200">
              {receipt.blok.map((b) => (
                <div
                  key={b.blok_id}
                  className="flex items-center justify-between px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-bold text-sage-900">{b.kode}</p>
                    <p className="text-xs text-sage-600">Kapasitas {b.kapasitas} orang</p>
                  </div>
                  <strong className="text-sage-900">{formatCurrency(b.nominal_dp)}</strong>
                </div>
              ))}
            </div>
          </div>

          {/* Pre-order Menus */}
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-[0.18em] text-sage-600">
              Rincian Pesanan Menu
            </h2>
            {receipt.pesanan_menu.length === 0 ? (
              <p className="mt-2 rounded-2xl border border-dashed border-cream-300 px-4 py-3 text-xs text-sage-600">
                {receipt.pesan_menu_info || 'Belum ada pesanan menu pre-order.'}
              </p>
            ) : (
              <div className="mt-2.5 divide-y divide-cream-200 rounded-2xl border border-cream-200">
                {receipt.pesanan_menu.map((o) => (
                  <div
                    key={o.order_detail_id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold text-sage-900">
                        {o.nama_menu || o.menu || o.nama_menu_request}
                      </p>
                      <p className="text-xs text-sage-600">
                        {o.jumlah_porsi} porsi ×{' '}
                        {o.harga_satuan !== null ? formatCurrency(o.harga_satuan) : '—'} ·{' '}
                        {o.status_item}
                      </p>
                    </div>
                    <strong className="text-sage-900">
                      {o.subtotal !== null ? formatCurrency(o.subtotal) : '—'}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Payment Summary */}
          <div className="rounded-2xl border border-gold-300/70 bg-gold-50/70 p-5 text-sm">
            <div className="flex items-center justify-between py-1">
              <span className="text-sage-700">
                Pembayaran DP ({formatStatusLabel(receipt.status_pembayaran.dp)})
              </span>
              <strong>{formatCurrency(receipt.status_pembayaran.nominal_dp)}</strong>
            </div>
            <div className="flex items-center justify-between py-1">
              <span className="text-sage-700">
                Pelunasan Menu (
                {receipt.status_pembayaran.pelunasan
                  ? formatStatusLabel(receipt.status_pembayaran.pelunasan)
                  : 'Belum ada'}
                )
              </span>
              <strong>{formatCurrency(receipt.status_pembayaran.nominal_pelunasan)}</strong>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-gold-300/60 pt-3">
              <span className="font-bold text-sage-900">Total Pembayaran Tercatat</span>
              <strong className="text-xl font-extrabold text-gold-700">
                {formatCurrency(grandTotal)}
              </strong>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-cream-200 pt-4 text-[11px] text-sage-500">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Tunjukkan struk ini kepada resepsionis saat kedatangan.
            </span>
            <span>WhatsApp Admin: +{info.kontak.whatsapp}</span>
          </div>
        </div>
      </article>
    </PageTransition>
  );
};
