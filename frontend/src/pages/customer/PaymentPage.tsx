import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ImagePlus,
  RefreshCw,
  ShieldAlert,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import { api, ApiError } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { PaymentItem, ReservationDetail } from '../../types/api';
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

// Exact enums accepted by backend pembayaranService.ts
const PAYMENT_TYPES: Array<{ value: 'DP' | 'Pelunasan'; label: string; desc: string }> = [
  { value: 'DP', label: 'DP (Uang Muka Blok Meja)', desc: 'Wajib untuk mengonfirmasi reservasi tempat' },
  { value: 'Pelunasan', label: 'Pelunasan (Pre-Order Menu)', desc: 'Pelunasan pesanan menu setelah DP terkonfirmasi' },
];

type BankChoice = 'bca' | 'bri' | 'mandiri' | 'bni';

const SUPPORTED_BANKS: Array<{
  value: BankChoice;
  apiValue: 'bca' | 'bri' | 'bni' | 'permata';
  label: string;
}> = [
  { value: 'bca', apiValue: 'bca', label: 'BCA' },
  { value: 'bri', apiValue: 'bri', label: 'BRI' },
  { value: 'mandiri', apiValue: 'permata', label: 'MANDIRI' },
  { value: 'bni', apiValue: 'bni', label: 'BNI' },
];

function useCountdown(targetIso: string | null | undefined): string | null {
  const [remaining, setRemaining] = useState<string | null>(null);

  useEffect(() => {
    if (!targetIso) {
      setRemaining(null);
      return;
    }
    const update = () => {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) {
        setRemaining('Waktu habis');
        return;
      }
      const mins = Math.floor(diff / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      setRemaining(`${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [targetIso]);

  return remaining;
}

export const PaymentPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  const initialJenis =
    searchParams.get('jenis')?.toLowerCase() === 'pelunasan' ? 'Pelunasan' : 'DP';

  const [detail, setDetail] = useState<ReservationDetail | null>(null);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'va' | 'proof'>('va');

  // VA payment form
  const [jenis, setJenis] = useState<'DP' | 'Pelunasan'>(initialJenis);
  const [bank, setBank] = useState<BankChoice>('bca');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [creatingVa, setCreatingVa] = useState(false);
  const [vaError, setVaError] = useState('');

  // Proof upload form
  const [proofJenis, setProofJenis] = useState<'DP' | 'Pelunasan'>(initialJenis);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofError, setProofError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const detailRes = await api.get<ReservationDetail>(`/reservations/${id}`);
      setDetail(detailRes.data);
      try {
        const payRes = await api.get<PaymentItem[]>(`/reservations/${id}/payments`);
        setPayments(Array.isArray(payRes.data) ? payRes.data : []);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setPayments([]);
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat data pembayaran.');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (proofPreview) URL.revokeObjectURL(proofPreview);
    };
  }, [proofPreview]);

  const holdCountdown = useCountdown(
    detail?.reservasi.status === 'MenungguPembayaran' ? detail.reservasi.batas_penahanan : null
  );

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Nomor Virtual Account berhasil disalin.');
    } catch {
      toast.info(`Nomor VA: ${text}`);
    }
  };

  const handleCreateVa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setVaError('');

    if (!agreeTerms) {
      setVaError('Anda wajib menyetujui ketentuan transaksi tidak dapat di-refund.');
      return;
    }

    setCreatingVa(true);
    try {
      const selectedBankObj = SUPPORTED_BANKS.find((b) => b.value === bank);
      await api.post<PaymentItem>(`/reservations/${id}/payments`, {
        jenis,
        bank: selectedBankObj?.apiValue ?? 'bca',
        setuju_ketentuan: true,
      });
      toast.success('Kode Virtual Account berhasil dibuat!');
      await loadData();
    } catch (err) {
      setVaError(err instanceof Error ? err.message : 'Gagal membuat pembayaran Virtual Account.');
    } finally {
      setCreatingVa(false);
    }
  };

  const handleFileChange = (file: File | null) => {
    setProofError('');
    if (proofPreview) {
      URL.revokeObjectURL(proofPreview);
      setProofPreview(null);
    }
    if (!file) {
      setProofFile(null);
      return;
    }

    const validMime = ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type.toLowerCase());
    if (!validMime) {
      setProofError('Format berkas harus JPG atau PNG.');
      setProofFile(null);
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProofError('Ukuran berkas maksimal 10 MB.');
      setProofFile(null);
      return;
    }

    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
  };

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setProofError('');

    if (!proofFile) {
      setProofError('Pilih file gambar bukti transfer (JPG/PNG) terlebih dahulu.');
      return;
    }

    setUploadingProof(true);
    try {
      const formData = new FormData();
      formData.append('jenis', proofJenis);
      formData.append('berkas_bukti', proofFile);

      await api.post(`/reservations/${id}/payments/proof`, formData);
      toast.success('Bukti transfer berhasil diunggah! Menunggu verifikasi Admin.');
      handleFileChange(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await loadData();
    } catch (err) {
      setProofError(err instanceof Error ? err.message : 'Gagal mengunggah bukti transfer.');
    } finally {
      setUploadingProof(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <SkeletonStatGrid count={3} />
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-sage-700">Reservasi tidak ditemukan.</p>
        <Link to="/reservasi" className="btn-primary mt-4">
          Kembali ke Daftar Reservasi
        </Link>
      </div>
    );
  }

  const totalDp = detail.blok.reduce((s, b) => s + Number(b.nominal_dp || 0), 0);
  const ordersList = detail.pesanan ?? detail.pesanan_menu ?? [];
  const totalMenuDiterima = ordersList
    .filter((o) => o.status_item === 'Diterima' && o.subtotal !== null)
    .reduce((s, o) => s + Number(o.subtotal || 0), 0);

  return (
    <PageTransition className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={`/reservasi/${id}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-600 hover:text-sage-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Detail Reservasi
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="font-serif text-3xl text-sage-900">Pembayaran Reservasi</h1>
            <StatusBadge status={detail.reservasi.status} />
          </div>
          <p className="mt-1 text-xs text-sage-600">
            Kode Reservasi #{shortCode(detail.reservasi.reservasi_id)} ·{' '}
            {formatDateId(detail.reservasi.jadwal_reservasi)} pukul{' '}
            {formatTimeWib(detail.reservasi.jadwal_reservasi)}
          </p>
        </div>

        <button type="button" onClick={loadData} className="btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Perbarui Status
        </button>
      </div>

      {/* Hold Timer Banner */}
      {holdCountdown && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-400/60 bg-gold-50 px-5 py-4 text-sage-900 shadow-sm">
          <div className="flex items-center gap-3">
            <Clock className="h-5 w-5 text-gold-700" />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-gold-700">
                Batas Waktu Penahanan Blok Meja
              </p>
              <p className="text-xs text-sage-700">
                Selesaikan pembayaran DP atau unggah bukti transfer sebelum batas waktu berakhir.
              </p>
            </div>
          </div>
          <span className="rounded-xl bg-sage-900 px-4 py-2 font-mono text-lg font-extrabold text-gold-300">
            {holdCountdown}
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Payment Action Forms */}
        <div className="space-y-6 lg:col-span-7">
          <div className="surface-card overflow-hidden">
            <div className="grid grid-cols-2 border-b border-cream-200 bg-cream-100/80 p-1.5">
              <button
                type="button"
                onClick={() => setActiveTab('va')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all ${
                  activeTab === 'va'
                    ? 'bg-sage-800 text-cream-50 shadow-sm'
                    : 'text-sage-700 hover:bg-cream-200/70'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Virtual Account (Otomatis)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('proof')}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all ${
                  activeTab === 'proof'
                    ? 'bg-sage-800 text-cream-50 shadow-sm'
                    : 'text-sage-700 hover:bg-cream-200/70'
                }`}
              >
                <Upload className="h-4 w-4" />
                Unggah Bukti Transfer
              </button>
            </div>

            {activeTab === 'va' ? (
              <form onSubmit={handleCreateVa} className="space-y-4 p-6">
                <div>
                  <label className="label-field" htmlFor="pay-jenis">
                    Jenis Pembayaran
                  </label>
                  <select
                    id="pay-jenis"
                    value={jenis}
                    onChange={(e) => setJenis(e.target.value as 'DP' | 'Pelunasan')}
                    className="input-field"
                  >
                    {PAYMENT_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-sage-500">
                    {PAYMENT_TYPES.find((p) => p.value === jenis)?.desc}
                  </p>
                </div>

                <div>
                  <label className="label-field" htmlFor="pay-bank">
                    Bank Tujuan Transfer
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
                    <select
                      id="pay-bank"
                      value={bank}
                      onChange={(e) => setBank(e.target.value as BankChoice)}
                      className="input-field pl-10"
                    >
                      {SUPPORTED_BANKS.map((b) => (
                        <option key={b.value} value={b.value}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  {bank === 'mandiri' && (
                    <p className="mt-1.5 text-[11px] text-sage-600">
                      Transfer via Mandiri diproses melalui jaringan Virtual Account bank mitra
                      sesuai konfigurasi payment gateway backend.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-gold-200 bg-gold-50/70 p-4 text-xs text-sage-800">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-gold-700" />
                    <label className="flex cursor-pointer items-start gap-2.5">
                      <input
                        type="checkbox"
                        checked={agreeTerms}
                        onChange={(e) => setAgreeTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-gold-400 text-sage-700 focus:ring-gold-400"
                      />
                      <span>
                        Saya memahami dan menyetujui bahwa seluruh transaksi pembayaran{' '}
                        <strong>DP maupun Pelunasan tidak dapat di-refund</strong>.
                      </span>
                    </label>
                  </div>
                </div>

                {vaError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{vaError}</span>
                  </div>
                )}

                <button type="submit" disabled={creatingVa} className="btn-primary w-full py-3">
                  {creatingVa ? 'Membuat Kode Virtual Account...' : `Buat Kode VA (${jenis})`}
                </button>
              </form>
            ) : (
              <form onSubmit={handleUploadProof} className="space-y-4 p-6">
                <div>
                  <label className="label-field" htmlFor="proof-jenis">
                    Jenis Pembayaran
                  </label>
                  <select
                    id="proof-jenis"
                    value={proofJenis}
                    onChange={(e) => setProofJenis(e.target.value as 'DP' | 'Pelunasan')}
                    className="input-field"
                  >
                    {PAYMENT_TYPES.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="label-field">Berkas Bukti Transfer (JPG / PNG, maks. 10 MB)</label>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="group cursor-pointer rounded-2xl border-2 border-dashed border-cream-300 bg-white p-6 text-center transition-colors hover:border-gold-500 hover:bg-gold-50/30"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                    />

                    {proofPreview ? (
                      <div className="space-y-3">
                        <img
                          src={proofPreview}
                          alt="Pratinjau bukti transfer"
                          className="mx-auto max-h-60 rounded-xl border border-cream-200 object-contain shadow-sm"
                        />
                        <p className="text-xs font-semibold text-sage-800">{proofFile?.name}</p>
                        <span className="inline-block text-[11px] font-bold text-gold-700 underline">
                          Klik untuk mengganti gambar
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-sage-100 text-sage-700 transition-transform group-hover:scale-105">
                          <ImagePlus className="h-6 w-6" />
                        </div>
                        <p className="text-sm font-bold text-sage-900">
                          Klik untuk memilih foto bukti transfer
                        </p>
                        <p className="mt-1 text-xs text-sage-500">
                          Format didukung: JPG, JPEG, PNG · Maksimal 10 MB
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {proofError && (
                  <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{proofError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={uploadingProof || !proofFile}
                  className="btn-gold w-full py-3"
                >
                  <Upload className="h-4 w-4" />
                  {uploadingProof ? 'Mengunggah Bukti Transfer...' : 'Unggah Bukti Transfer'}
                </button>
              </form>
            )}
          </div>

          {/* Payment History Cards */}
          <div className="surface-card p-6">
            <h2 className="font-serif text-2xl text-sage-900">Riwayat &amp; Status Pembayaran</h2>
            {payments.length === 0 ? (
              <p className="mt-3 text-sm text-sage-600">
                Belum ada transaksi pembayaran untuk reservasi ini. Buat Virtual Account atau unggah
                bukti transfer di atas.
              </p>
            ) : (
              <div className="mt-4 space-y-3.5">
                {payments.map((pay) => {
                  const statusVal = pay.status_pembayaran ?? pay.status ?? 'Menunggu';
                  return (
                    <div
                      key={pay.pembayaran_id}
                      className="rounded-2xl border border-cream-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-extrabold uppercase tracking-wider text-gold-700">
                            {pay.jenis} · {pay.metode}
                            {pay.bank ? ` (${pay.bank.toUpperCase()})` : ''}
                          </span>
                          <p className="mt-0.5 text-lg font-extrabold text-sage-900">
                            {formatCurrency(pay.nominal)}
                          </p>
                        </div>
                        <StatusBadge status={statusVal} />
                      </div>

                      {pay.kode_va && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage-200 bg-sage-50 px-3.5 py-2.5">
                          <div>
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-sage-600">
                              Nomor Virtual Account
                            </span>
                            <span className="font-mono text-base font-extrabold tracking-wider text-sage-900">
                              {pay.kode_va}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(pay.kode_va!)}
                            className="inline-flex items-center gap-1.5 rounded-full bg-sage-800 px-3 py-1.5 text-xs font-bold text-cream-50 hover:bg-sage-700"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            Salin
                          </button>
                        </div>
                      )}

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-sage-600">
                        {pay.waktu_kadaluarsa && (
                          <span>Batas bayar: {formatDateTimeWib(pay.waktu_kadaluarsa)}</span>
                        )}
                        {pay.paid_at && (
                          <span className="font-semibold text-emerald-700">
                            Dibayar: {formatDateTimeWib(pay.paid_at)}
                          </span>
                        )}
                        {pay.link_bukti_transfer && (
                          <span className="inline-flex items-center gap-1 font-semibold text-sage-700">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            Bukti transfer terunggah
                          </span>
                        )}
                      </div>

                      {pay.catatan_verifikasi && (
                        <div className="mt-2.5 rounded-xl bg-cream-100 px-3 py-2 text-xs text-sage-800">
                          <strong>Catatan Admin:</strong> {pay.catatan_verifikasi}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Invoice Summary Sidebar */}
        <div className="space-y-4 lg:col-span-5">
          <div className="surface-card p-6">
            <span className="section-kicker">Ringkasan Tagihan</span>
            <h3 className="mt-1 font-serif text-2xl text-sage-900">Detail Reservasi</h3>

            <dl className="mt-4 space-y-3 border-t border-cream-200 pt-4 text-sm">
              <div className="flex justify-between gap-2">
                <dt className="text-sage-600">Jadwal</dt>
                <dd className="text-right font-semibold text-sage-900">
                  {formatDateId(detail.reservasi.jadwal_reservasi)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-sage-600">Waktu</dt>
                <dd className="font-semibold text-sage-900">
                  {formatTimeWib(detail.reservasi.jadwal_reservasi)} –{' '}
                  {formatTimeWib(detail.reservasi.jadwal_selesai)}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-sage-600">Jumlah Tamu</dt>
                <dd className="font-semibold text-sage-900">{detail.reservasi.jumlah_tamu} orang</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-sage-600">Blok Meja</dt>
                <dd className="text-right font-semibold text-sage-900">
                  {detail.blok.map((b) => b.kode).join(', ')}
                </dd>
              </div>
            </dl>

            <div className="mt-5 space-y-2 rounded-2xl border border-cream-200 bg-white p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-sage-600">Total DP Blok</span>
                <strong className="text-sage-900">{formatCurrency(totalDp)}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sage-600">Pelunasan Pre-Order Menu</span>
                <strong className="text-sage-900">{formatCurrency(totalMenuDiterima)}</strong>
              </div>
              <div className="flex items-center justify-between border-t border-cream-200 pt-2.5">
                <span className="font-bold text-sage-900">Total Keseluruhan</span>
                <strong className="text-lg font-extrabold text-gold-700">
                  {formatCurrency(totalDp + totalMenuDiterima)}
                </strong>
              </div>
            </div>

            {detail.reservasi.status === 'Terkonfirmasi' ? (
              <Link
                to={`/reservasi/${id}/pesan-menu`}
                className="btn-outline mt-4 w-full text-xs"
              >
                <UtensilsCrossed className="h-4 w-4" />
                Pesan Menu (Pre-Order)
              </Link>
            ) : detail.reservasi.status === 'MenungguPembayaran' ||
              detail.reservasi.status === 'MenungguVerifikasi' ? (
              <button
                type="button"
                disabled
                title="Selesaikan pembayaran DP terlebih dahulu untuk memesan menu"
                className="btn-outline mt-4 w-full text-xs"
              >
                <UtensilsCrossed className="h-4 w-4" />
                Pesan Menu (Pre-Order)
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </PageTransition>
  );
};
