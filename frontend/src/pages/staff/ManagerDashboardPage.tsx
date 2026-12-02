import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Banknote,
  CalendarClock,
  Filter,
  RefreshCw,
  Star,
  TrendingUp,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type { ManagerDashboardData } from '../../types/api';
import {
  formatCurrency,
  formatDateTimeWib,
  formatStatusLabel,
  shortCode,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonStatGrid, SkeletonTable } from '../../components/ui/Skeleton';

export const ManagerDashboardPage: React.FC = () => {
  const toast = useToast();
  const [data, setData] = useState<ManagerDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const [tanggalMulai, setTanggalMulai] = useState('');
  const [tanggalSelesai, setTanggalSelesai] = useState('');
  const [status, setStatus] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<ManagerDashboardData>('/manager/dashboard', {
        tanggal_mulai: tanggalMulai || undefined,
        tanggal_selesai: tanggalSelesai || undefined,
        status: status || undefined,
      });
      setData(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat dashboard manajer.');
    } finally {
      setLoading(false);
    }
  }, [tanggalMulai, tanggalSelesai, status, toast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const totalReservations =
    data?.ringkasan_reservasi.reduce((acc, item) => acc + item.jumlah, 0) ?? 0;

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Executive Overview</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Dashboard Manajer</h1>
          <p className="mt-1 text-xs text-sage-600">
            Ringkasan pendapatan reservasi, status kunjungan, rating pelanggan, dan aktivitas audit.
          </p>
        </div>
        <button type="button" onClick={loadDashboard} className="btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      {/* Filters */}
      <div className="surface-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-4">
        <div>
          <label className="label-field">Tanggal Mulai</label>
          <input
            type="date"
            value={tanggalMulai}
            onChange={(e) => setTanggalMulai(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Tanggal Selesai</label>
          <input
            type="date"
            value={tanggalSelesai}
            onChange={(e) => setTanggalSelesai(e.target.value)}
            className="input-field"
          />
        </div>
        <div>
          <label className="label-field">Filter Status Reservasi</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="input-field"
          >
            <option value="">Semua Status</option>
            <option value="MenungguPembayaran">Menunggu Pembayaran</option>
            <option value="MenungguVerifikasi">Menunggu Verifikasi</option>
            <option value="Terkonfirmasi">Terkonfirmasi</option>
            <option value="Selesai">Selesai</option>
            <option value="Batal">Batal</option>
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button type="button" onClick={loadDashboard} className="btn-primary flex-1 text-xs">
            <Filter className="h-3.5 w-3.5" />
            Terapkan
          </button>
          {(tanggalMulai || tanggalSelesai || status) && (
            <button
              type="button"
              onClick={() => {
                setTanggalMulai('');
                setTanggalSelesai('');
                setStatus('');
              }}
              className="btn-outline px-3 text-xs"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <>
          <SkeletonStatGrid count={4} />
          <SkeletonTable rows={5} cols={5} />
        </>
      ) : data ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl bg-gradient-to-br from-sage-900 to-sage-800 p-5 text-cream-50 shadow-card">
              <div className="flex items-center justify-between text-gold-300">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em]">
                  Total Pendapatan
                </span>
                <TrendingUp className="h-4 w-4" />
              </div>
              <p className="mt-2 font-serif text-3xl text-cream-50">
                {formatCurrency(data.total_pendapatan_reservasi)}
              </p>
              <p className="mt-1 text-[11px] text-cream-200/75">
                DP + Pelunasan Terkonfirmasi
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-sage-600">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em]">
                  DP &amp; Pelunasan
                </span>
                <Banknote className="h-4 w-4 text-gold-600" />
              </div>
              <p className="mt-2 font-serif text-2xl text-sage-900">
                {formatCurrency(data.total_dp_terkonfirmasi)}
              </p>
              <p className="mt-1 text-xs text-sage-600">
                Pelunasan: <strong>{formatCurrency(data.total_pelunasan_terkonfirmasi)}</strong>
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-sage-600">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em]">
                  Rating Pelanggan
                </span>
                <Star className="h-4 w-4 fill-gold-400 text-gold-500" />
              </div>
              <p className="mt-2 font-serif text-3xl text-sage-900">
                {Number(data.rating.rata_rata || 0).toFixed(1)}{' '}
                <span className="text-base text-sage-500">/ 5.0</span>
              </p>
              <p className="mt-1 text-xs text-sage-600">
                Dari <strong>{data.rating.total_ulasan}</strong> ulasan terverifikasi
              </p>
            </div>

            <div className="surface-card p-5">
              <div className="flex items-center justify-between text-sage-600">
                <span className="text-[10px] font-extrabold uppercase tracking-[0.18em]">
                  Aktivitas Audit (7 Hari)
                </span>
                <Activity className="h-4 w-4 text-sage-600" />
              </div>
              <p className="mt-2 font-serif text-3xl text-sage-900">
                {data.perubahan_tercatat_7_hari}
              </p>
              <p className="mt-1 text-xs text-sage-600">Perubahan data tercatat</p>
            </div>
          </div>

          {/* Breakdown Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="surface-card p-6">
              <h2 className="font-serif text-2xl text-sage-900">Distribusi Status Reservasi</h2>
              <p className="text-xs text-sage-500">Total {totalReservations} reservasi pada periode ini</p>
              <div className="mt-4 space-y-3">
                {data.ringkasan_reservasi.length === 0 ? (
                  <p className="text-sm text-sage-500">Belum ada data reservasi.</p>
                ) : (
                  data.ringkasan_reservasi.map((item) => {
                    const pct =
                      totalReservations > 0
                        ? Math.round((item.jumlah / totalReservations) * 100)
                        : 0;
                    return (
                      <div key={item.status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <StatusBadge status={item.status} />
                          <span className="font-bold text-sage-800">
                            {item.jumlah} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-cream-200">
                          <div
                            className="h-full rounded-full bg-sage-700 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="surface-card p-6">
              <h2 className="font-serif text-2xl text-sage-900">Ringkasan Pembayaran</h2>
              <div className="mt-4 space-y-2.5">
                {data.ringkasan_pembayaran.length === 0 ? (
                  <p className="text-sm text-sage-500">Belum ada data transaksi pembayaran.</p>
                ) : (
                  data.ringkasan_pembayaran.map((p, idx) => (
                    <div
                      key={`${p.jenis}-${p.status}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cream-200 bg-white px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-extrabold text-sage-900">{p.jenis}</span>
                        <StatusBadge status={p.status} />
                      </div>
                      <div className="text-right">
                        <strong className="block text-sm text-gold-700">
                          {formatCurrency(p.total_nominal)}
                        </strong>
                        <span className="text-[11px] text-sage-500">{p.jumlah} transaksi</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Upcoming Reservations */}
          <div className="surface-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-cream-200 px-6 py-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-5 w-5 text-gold-600" />
                <h2 className="font-serif text-2xl text-sage-900">Reservasi Terdekat</h2>
              </div>
            </div>

            {data.reservasi_terdekat.length === 0 ? (
              <p className="p-6 text-sm text-sage-600">Tidak ada jadwal reservasi mendatang.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-cream-200 bg-sage-50/70 text-[11px] uppercase tracking-wider text-sage-700">
                      <th className="px-5 py-3">Kode</th>
                      <th className="px-5 py-3">Pelanggan</th>
                      <th className="px-5 py-3">Jadwal</th>
                      <th className="px-5 py-3">Layanan / Acara</th>
                      <th className="px-5 py-3">Blok Meja</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200 bg-white">
                    {data.reservasi_terdekat.map((r) => (
                      <tr key={r.reservasi_id} className="hover:bg-cream-50/80">
                        <td className="px-5 py-3.5 font-mono font-bold text-sage-800">
                          #{shortCode(r.reservasi_id)}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-sage-900">
                          {r.nama_customer}
                        </td>
                        <td className="px-5 py-3.5 text-sage-700">
                          {formatDateTimeWib(r.jadwal_reservasi)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="font-semibold text-sage-900">{r.jenis_acara}</span>
                          <span className="block text-[11px] text-sage-500">
                            {formatStatusLabel(r.jenis_layanan)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-sage-700">
                          {r.blok.join(', ') || '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </PageTransition>
  );
};
