import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type {
  AdminMenuRequestItem,
  AdminPaymentItem,
  PaginationMeta,
} from '../../types/api';
import { formatCurrency, formatDateTimeWib, shortCode } from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Modal } from '../../components/ui/Modal';

export const AdminPaymentsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<AdminPaymentItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState('MenungguVerifikasi');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [verifyTarget, setVerifyTarget] = useState<AdminPaymentItem | null>(null);
  const [keputusan, setKeputusan] = useState<'setuju' | 'tolak'>('setuju');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<AdminPaymentItem[]>('/admin/payments', {
        status,
        page,
        per_page: 15,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat daftar pembayaran.');
    } finally {
      setLoading(false);
    }
  }, [status, page, toast]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    if (keputusan === 'tolak' && !catatan.trim()) {
      toast.error('Catatan alasan penolakan wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post(`/admin/payments/${verifyTarget.pembayaran_id}/verification`, {
        keputusan,
        catatan: catatan.trim() || undefined,
      });
      toast.success(
        keputusan === 'setuju'
          ? 'Pembayaran telah disetujui & dikonfirmasi.'
          : 'Pembayaran telah ditolak dengan catatan.'
      );
      setVerifyTarget(null);
      setCatatan('');
      await loadPayments();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Keuangan &amp; Verifikasi</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Verifikasi Pembayaran</h1>
          <p className="mt-1 text-xs text-sage-600">
            Tinjau unggahan bukti transfer manual dan konfirmasi pembayaran DP / Pelunasan.
          </p>
        </div>
        <button type="button" onClick={loadPayments} className="btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { val: 'MenungguVerifikasi', label: 'Menunggu Verifikasi' },
          { val: 'Menunggu', label: 'Menunggu Bayar (VA)' },
          { val: 'Terkonfirmasi', label: 'Terkonfirmasi' },
          { val: 'Ditolak', label: 'Ditolak' },
          { val: 'all', label: 'Semua Status' },
        ].map((opt) => (
          <button
            key={opt.val}
            type="button"
            onClick={() => {
              setStatus(opt.val);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              status === opt.val
                ? 'bg-sage-800 text-cream-50'
                : 'border border-cream-300 bg-cream-50 text-sage-700'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={5} cols={6} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CreditCard className="h-6 w-6" />}
          title="Tidak ada pembayaran pada filter ini"
          description="Semua transaksi pada status ini sudah ditangani."
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Pelanggan</th>
                  <th className="px-4 py-3">Jenis &amp; Metode</th>
                  <th className="px-4 py-3">Nominal</th>
                  <th className="px-4 py-3">Jadwal Reservasi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((p) => (
                  <tr key={p.pembayaran_id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-sage-900">{p.nama_pelanggan}</p>
                      <p className="text-[11px] text-sage-500">
                        +{p.no_whatsapp} · Res #{shortCode(p.reservasi_id)}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-sage-900">{p.jenis_pembayaran}</p>
                      <p className="text-[11px] text-sage-500">{p.metode_pembayaran}</p>
                    </td>
                    <td className="px-4 py-3.5 font-extrabold text-gold-700">
                      {formatCurrency(p.nominal)}
                    </td>
                    <td className="px-4 py-3.5 text-sage-700">
                      {formatDateTimeWib(p.jadwal_reservasi)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={p.status_pembayaran} />
                      {p.bukti_url && (
                        <p className="mt-1 font-mono text-[10px] text-sage-500">
                          File: {p.bukti_url.split('/').pop()}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      {p.status_pembayaran === 'MenungguVerifikasi' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyTarget(p);
                            setKeputusan('setuju');
                            setCatatan('');
                          }}
                          className="btn-primary px-3.5 py-1.5 text-xs"
                        >
                          Verifikasi
                        </button>
                      ) : (
                        <span className="text-[11px] text-sage-400">Selesai diproses</span>
                      )}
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
        open={Boolean(verifyTarget)}
        onClose={() => setVerifyTarget(null)}
        title="Verifikasi Bukti Transfer"
        subtitle={
          verifyTarget
            ? `${verifyTarget.nama_pelanggan} · ${verifyTarget.jenis_pembayaran} (${formatCurrency(verifyTarget.nominal)})`
            : undefined
        }
        size="sm"
      >
        {verifyTarget && (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="rounded-2xl border border-cream-200 bg-white p-3.5 text-xs text-sage-700">
              <p>
                <strong>Reservasi:</strong> #{shortCode(verifyTarget.reservasi_id)}
              </p>
              <p className="mt-1">
                <strong>Nominal Tagihan:</strong> {formatCurrency(verifyTarget.nominal)}
              </p>
              {verifyTarget.bukti_url && (
                <p className="mt-1 break-all">
                  <strong>Berkas Tersimpan:</strong> {verifyTarget.bukti_url}
                </p>
              )}
            </div>

            <div>
              <label className="label-field">Keputusan Verifikasi</label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setKeputusan('setuju')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                    keputusan === 'setuju'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-cream-300 bg-white text-sage-700'
                  }`}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Setujui
                </button>
                <button
                  type="button"
                  onClick={() => setKeputusan('tolak')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-bold ${
                    keputusan === 'tolak'
                      ? 'border-red-600 bg-red-50 text-red-700'
                      : 'border-cream-300 bg-white text-sage-700'
                  }`}
                >
                  <XCircle className="h-4 w-4" />
                  Tolak
                </button>
              </div>
            </div>

            <div>
              <label className="label-field">
                Catatan Verifikasi {keputusan === 'tolak' ? '(Wajib saat menolak)' : '(Opsional)'}
              </label>
              <textarea
                rows={3}
                required={keputusan === 'tolak'}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder={
                  keputusan === 'tolak'
                    ? 'Contoh: Nominal transfer belum sesuai atau bukti tidak terbaca...'
                    : 'Catatan tambahan (opsional)'
                }
                className="input-field"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="btn-outline text-xs"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={keputusan === 'tolak' ? 'btn-danger text-xs' : 'btn-primary text-xs'}
              >
                {submitting ? 'Menyimpan...' : 'Simpan Keputusan'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </PageTransition>
  );
};

export const AdminMenuRequestsPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<AdminMenuRequestItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState('Diajukan');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [target, setTarget] = useState<AdminMenuRequestItem | null>(null);
  const [keputusan, setKeputusan] = useState<'TERIMA' | 'TOLAK'>('TERIMA');
  const [hargaSatuan, setHargaSatuan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<AdminMenuRequestItem[]>('/admin/menu-requests', {
        status,
        page,
        per_page: 15,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat daftar menu request.');
    } finally {
      setLoading(false);
    }
  }, [status, page, toast]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const handleDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    setSubmitting(true);
    try {
      await api.patch(`/admin/menu-requests/${target.order_detail_id}/decision`, {
        keputusan,
        ...(keputusan === 'TERIMA' ? { harga_satuan: Number(hargaSatuan) } : {}),
        catatan: catatan.trim() || undefined,
      });
      toast.success('Keputusan menu request berhasil disimpan.');
      setTarget(null);
      setHargaSatuan('');
      setCatatan('');
      await loadRequests();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan keputusan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Pre-Order Khusus</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Tinjauan Menu Request</h1>
          <p className="mt-1 text-xs text-sage-600">
            Tetapkan harga satuan atau tolak permintaan menu di luar katalog dari pelanggan.
          </p>
        </div>
        <button type="button" onClick={loadRequests} className="btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { val: 'Diajukan', label: 'Menunggu Keputusan' },
          { val: 'Diterima', label: 'Diterima' },
          { val: 'Ditolak', label: 'Ditolak' },
          { val: 'all', label: 'Semua' },
        ].map((opt) => (
          <button
            key={opt.val}
            type="button"
            onClick={() => {
              setStatus(opt.val);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              status === opt.val
                ? 'bg-sage-800 text-cream-50'
                : 'border border-cream-300 bg-cream-50 text-sage-700'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={5} cols={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-6 w-6" />}
          title="Tidak ada menu request"
          description="Belum ada pengajuan menu khusus pada filter ini."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((req) => (
            <div key={req.order_detail_id} className="surface-card flex flex-col justify-between p-5">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold text-gold-700">
                      {req.nama_pemesan} · +{req.no_whatsapp}
                    </p>
                    <h3 className="mt-0.5 font-serif text-xl text-sage-900">
                      {req.nama_menu_request}
                    </h3>
                  </div>
                  <StatusBadge status={req.status_item} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-sage-600">
                  {req.deskripsi || 'Tidak ada deskripsi tambahan.'}
                </p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sage-700">
                  <span>
                    Jumlah: <strong>{req.jumlah_porsi} porsi</strong>
                  </span>
                  <span>
                    Jadwal: <strong>{formatDateTimeWib(req.jadwal_reservasi)}</strong>
                  </span>
                </div>
                {req.harga_satuan !== null && (
                  <p className="mt-2 text-xs font-bold text-gold-700">
                    Harga ditetapkan: {formatCurrency(req.harga_satuan)} / porsi (Subtotal{' '}
                    {formatCurrency(req.subtotal)})
                  </p>
                )}
                {req.catatan_admin && (
                  <p className="mt-1 text-xs text-sage-600">Catatan Admin: {req.catatan_admin}</p>
                )}
              </div>

              {req.status_item === 'Diajukan' && (
                <div className="mt-4 border-t border-cream-200 pt-3">
                  <button
                    type="button"
                    onClick={() => {
                      setTarget(req);
                      setKeputusan('TERIMA');
                      setHargaSatuan('');
                      setCatatan('');
                    }}
                    className="btn-primary w-full text-xs"
                  >
                    Putuskan Permintaan
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />

      <Modal
        open={Boolean(target)}
        onClose={() => setTarget(null)}
        title="Keputusan Menu Request"
        subtitle={target ? `${target.nama_menu_request} (${target.jumlah_porsi} porsi)` : undefined}
        size="sm"
      >
        <form onSubmit={handleDecision} className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setKeputusan('TERIMA')}
              className={`rounded-xl border py-2.5 text-xs font-bold ${
                keputusan === 'TERIMA'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-cream-300 bg-white text-sage-700'
              }`}
            >
              TERIMA &amp; Tetapkan Harga
            </button>
            <button
              type="button"
              onClick={() => setKeputusan('TOLAK')}
              className={`rounded-xl border py-2.5 text-xs font-bold ${
                keputusan === 'TOLAK'
                  ? 'border-red-600 bg-red-50 text-red-700'
                  : 'border-cream-300 bg-white text-sage-700'
              }`}
            >
              TOLAK Permintaan
            </button>
          </div>

          {keputusan === 'TERIMA' && (
            <div>
              <label className="label-field">Harga Satuan per Porsi (Rp)</label>
              <input
                type="number"
                min={1}
                required
                value={hargaSatuan}
                onChange={(e) => setHargaSatuan(e.target.value)}
                placeholder="Contoh: 45000"
                className="input-field"
              />
            </div>
          )}

          <div>
            <label className="label-field">
              Catatan untuk Pelanggan {keputusan === 'TOLAK' ? '(Wajib)' : '(Opsional)'}
            </label>
            <textarea
              rows={3}
              required={keputusan === 'TOLAK'}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Tulis keterangan harga atau alasan penolakan..."
              className="input-field"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTarget(null)}
              className="btn-outline text-xs"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={keputusan === 'TOLAK' ? 'btn-danger text-xs' : 'btn-primary text-xs'}
            >
              {submitting ? 'Menyimpan...' : 'Simpan Keputusan'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};
