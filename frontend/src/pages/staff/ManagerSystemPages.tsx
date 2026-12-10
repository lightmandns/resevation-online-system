import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  Eye,
  FileClock,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldAlert,
  Star,
  Trash2,
  Users,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import type {
  AuditLogItem,
  AuthUser,
  ManagerReviewItem,
  PaginationMeta,
  SystemSettings,
} from '../../types/api';
import {
  formatDateId,
  formatDateTimeWib,
  formatWhatsAppInput,
  normalizeWhatsAppSubmit,
  shortCode,
} from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { Modal } from '../../components/ui/Modal';

const ROLE_OPTIONS = ['Customer', 'Admin', 'Manajer', 'Petugas Inventaris'];

/* ================= ADMIN USERS (MANAJER) ================= */
export const AdminUsersPage: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<AuthUser[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AuthUser | null>(null);
  const [saving, setSaving] = useState(false);

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [role, setRole] = useState('Admin');
  const [password, setPassword] = useState('');
  const [isActive, setIsActive] = useState(true);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<AuthUser[]>('/users', {
        search: search || undefined,
        role: roleFilter || undefined,
        include_inactive: true,
        page,
        per_page: 15,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, page, toast]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const openCreate = () => {
    setEditing(null);
    setNama('');
    setEmail('');
    setNoWhatsapp('');
    setRole('Admin');
    setPassword('');
    setIsActive(true);
    setModalOpen(true);
  };

  const openEdit = (u: AuthUser) => {
    setEditing(u);
    setNama(u.nama);
    setEmail(u.email);
    setNoWhatsapp(formatWhatsAppInput(u.no_whatsapp ?? ''));
    setRole(u.role);
    setPassword('');
    setIsActive(u.is_active !== false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        nama: nama.trim(),
        email: email.trim(),
        no_whatsapp: normalizeWhatsAppSubmit(noWhatsapp),
        role,
        is_active: isActive,
      };
      if (password.trim()) body.password = password;

      if (editing) {
        await api.patch(`/users/${editing.id}`, body);
        toast.success('Akun pengguna diperbarui.');
      } else {
        await api.post('/users', body);
        toast.success('Akun pengguna baru berhasil dibuat.');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async (u: AuthUser) => {
    if (!window.confirm(`Nonaktifkan akun "${u.nama}" (${u.email})?`)) return;
    try {
      await api.delete(`/users/${u.id}`);
      toast.success('Akun dinonaktifkan.');
      await loadUsers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menonaktifkan pengguna.');
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Manajemen Akses</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Kelola Pengguna</h1>
        </div>
        <button type="button" onClick={openCreate} className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Tambah Pengguna
        </button>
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
            placeholder="Cari nama atau email pengguna..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          className="input-field"
        >
          <option value="">Semua Role</option>
          {ROLE_OPTIONS.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <SkeletonTable rows={5} cols={5} />
      ) : items.length === 0 ? (
        <EmptyState icon={<Users className="h-6 w-6" />} title="Pengguna tidak ditemukan" />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Pengguna</th>
                  <th className="px-4 py-3">WhatsApp</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((u) => (
                  <tr key={u.id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-sage-900">{u.nama}</p>
                      <p className="text-[11px] text-sage-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5 text-sage-700">
                      {u.no_whatsapp ? `+${u.no_whatsapp}` : '—'}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-sage-100 px-2.5 py-1 font-bold text-sage-800">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge
                        status={u.is_active ? 'Aktif' : 'Batal'}
                        label={u.is_active ? 'Aktif' : 'Nonaktif'}
                      />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="btn-outline px-3 py-1.5 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Ubah
                        </button>
                        {u.is_active && (
                          <button
                            type="button"
                            onClick={() => handleDeactivate(u)}
                            className="rounded-full border border-red-200 bg-red-50 p-2 text-red-600 hover:bg-red-100"
                            title="Nonaktifkan akun"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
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
        title={editing ? 'Ubah Akun Pengguna' : 'Tambah Pengguna Baru'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Nama Lengkap</label>
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Nomor WhatsApp</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={noWhatsapp}
                onChange={(e) => setNoWhatsapp(formatWhatsAppInput(e.target.value))}
                onBlur={() => setNoWhatsapp((prev) => normalizeWhatsAppSubmit(prev))}
                placeholder="0812xxxxxxxx atau 62812..."
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value)} className="input-field">
                {ROLE_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="label-field">
              Password {editing ? '(Kosongkan jika tidak diganti)' : '(Wajib)'}
            </label>
            <input
              type="password"
              required={!editing}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Min. 8 karakter, 1 huruf kapital, 1 angka"
              className="input-field"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-sage-800">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 rounded border-cream-300"
            />
            Akun Aktif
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
              {saving ? 'Menyimpan...' : 'Simpan Pengguna'}
            </button>
          </div>
        </form>
      </Modal>
    </PageTransition>
  );
};

/* ================= MANAGER REVIEWS ================= */
export const ManagerReviewsPage: React.FC = () => {
  const toast = useToast();
  const [rataRata, setRataRata] = useState(0);
  const [items, setItems] = useState<ManagerReviewItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [skor, setSkor] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<{ rata_rata: number; items: ManagerReviewItem[] }>(
        '/manager/reviews',
        { skor: skor || undefined, page, per_page: 15 }
      );
      setRataRata(Number(res.data?.rata_rata ?? 0));
      setItems(Array.isArray(res.data?.items) ? res.data.items : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat daftar ulasan.');
    } finally {
      setLoading(false);
    }
  }, [skor, page, toast]);

  useEffect(() => {
    void loadReviews();
  }, [loadReviews]);

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Kepuasan Pelanggan</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Rating &amp; Ulasan</h1>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-gold-300 bg-gold-50 px-5 py-3">
          <Star className="h-6 w-6 fill-gold-400 text-gold-500" />
          <div>
            <span className="block text-[10px] font-extrabold uppercase tracking-wider text-gold-700">
              Skor Rata-Rata
            </span>
            <strong className="font-serif text-2xl text-sage-900">
              {rataRata.toFixed(1)} / 5.0
            </strong>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {['', '5', '4', '3', '2', '1'].map((s) => (
          <button
            key={s || 'all'}
            type="button"
            onClick={() => {
              setSkor(s);
              setPage(1);
            }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold ${
              skor === s
                ? 'bg-sage-800 text-cream-50'
                : 'border border-cream-300 bg-cream-50 text-sage-700'
            }`}
          >
            {s ? `★ ${s} Bintang` : 'Semua Skor'}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonTable rows={4} cols={4} />
      ) : items.length === 0 ? (
        <EmptyState icon={<Star className="h-6 w-6" />} title="Belum ada ulasan" />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((rev) => (
            <div key={rev.reservasi_id} className="surface-card p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-sage-900">{rev.nama_pelanggan}</p>
                  <p className="text-[11px] text-sage-500">
                    Kunjungan {formatDateId(rev.jadwal_reservasi)} · Res #{shortCode(rev.reservasi_id)}
                  </p>
                </div>
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((st) => (
                    <Star
                      key={st}
                      className={`h-4 w-4 ${
                        st <= rev.rating ? 'fill-gold-400 text-gold-500' : 'text-cream-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-sage-700">
                {rev.komentar || 'Pelanggan memberikan rating tanpa komentar tertulis.'}
              </p>
              <p className="mt-3 text-[11px] text-sage-400">
                Dikirim: {formatDateTimeWib(rev.created_at)}
              </p>
            </div>
          ))}
        </div>
      )}

      <Pagination meta={meta} onPageChange={setPage} />
    </PageTransition>
  );
};

/* ================= SYSTEM SETTINGS (MANAJER) ================= */
export const SettingsPage: React.FC = () => {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [jamBuka, setJamBuka] = useState('10:00');
  const [jamTutup, setJamTutup] = useState('22:00');
  const [whatsappAdmin, setWhatsappAdmin] = useState('');
  const [durasiSlot, setDurasiSlot] = useState('3');
  const [batasDp, setBatasDp] = useState('10');
  const [batasPelunasan, setBatasPelunasan] = useState('10');
  const [batasMenuHari, setBatasMenuHari] = useState('1');
  const [minPorsiRequest, setMinPorsiRequest] = useState('20');

  useEffect(() => {
    api
      .get<SystemSettings>('/settings')
      .then((res) => {
        const s = res.data;
        setJamBuka(s.jam_operasional.buka);
        setJamTutup(s.jam_operasional.tutup);
        setWhatsappAdmin(s.whatsapp_admin);
        setDurasiSlot(String(s.durasi_slot_jam));
        setBatasDp(String(s.batas_waktu_dp_menit));
        setBatasPelunasan(String(s.batas_waktu_pelunasan_menit));
        setBatasMenuHari(String(s.batas_submit_menu_hari));
        setMinPorsiRequest(String(s.min_porsi_request));
      })
      .catch((err) =>
        toast.error(err instanceof Error ? err.message : 'Gagal memuat pengaturan sistem.')
      )
      .finally(() => setLoading(false));
  }, [toast]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/settings', {
        jam_buka: jamBuka,
        jam_tutup: jamTutup,
        whatsapp_admin: normalizeWhatsAppSubmit(whatsappAdmin),
        durasi_slot_jam: Number(durasiSlot),
        batas_waktu_dp_menit: Number(batasDp),
        batas_waktu_pelunasan_menit: Number(batasPelunasan),
        batas_submit_menu_hari: Number(batasMenuHari),
        min_porsi_request: Number(minPorsiRequest),
      });
      toast.success('Pengaturan operasional berhasil diperbarui.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="max-w-3xl space-y-6">
      <div>
        <span className="section-kicker">Konfigurasi Sistem</span>
        <h1 className="mt-1 font-serif text-3xl text-sage-900">Pengaturan Restoran</h1>
        <p className="mt-1 text-xs text-sage-600">
          Atur jam operasional, WhatsApp Admin, durasi slot meja, batas waktu pembayaran, dan
          minimal porsi menu request.
        </p>
      </div>

      {loading ? (
        <SkeletonTable rows={4} cols={2} />
      ) : (
        <form onSubmit={handleSave} className="surface-card space-y-5 p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Jam Buka (WIB)</label>
              <input
                type="time"
                required
                value={jamBuka}
                onChange={(e) => setJamBuka(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Jam Tutup (WIB)</label>
              <input
                type="time"
                required
                value={jamTutup}
                onChange={(e) => setJamTutup(e.target.value)}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label-field">Nomor WhatsApp Admin (Format 628...)</label>
              <input
                type="tel"
                inputMode="numeric"
                required
                value={whatsappAdmin}
                onChange={(e) => setWhatsappAdmin(formatWhatsAppInput(e.target.value))}
                onBlur={() => setWhatsappAdmin((prev) => normalizeWhatsAppSubmit(prev))}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Durasi Slot Reservasi (Jam)</label>
              <input
                type="number"
                min={3}
                required
                value={durasiSlot}
                onChange={(e) => setDurasiSlot(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Minimal Porsi Menu Request</label>
              <input
                type="number"
                min={1}
                required
                value={minPorsiRequest}
                onChange={(e) => setMinPorsiRequest(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Batas Waktu Bayar DP (Menit)</label>
              <input
                type="number"
                min={1}
                required
                value={batasDp}
                onChange={(e) => setBatasDp(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Batas Waktu Pelunasan (Menit)</label>
              <input
                type="number"
                min={1}
                required
                value={batasPelunasan}
                onChange={(e) => setBatasPelunasan(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Batas Submit Pre-Order (H-Hari)</label>
              <input
                type="number"
                min={0}
                required
                value={batasMenuHari}
                onChange={(e) => setBatasMenuHari(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      )}
    </PageTransition>
  );
};

/* ================= AUDIT & SECURITY LOGS (MANAJER) ================= */
function renderStructuredValue(val: unknown): React.ReactNode {
  if (val === null || val === undefined) {
    return <span className="text-sage-400">Tidak ada data</span>;
  }
  if (typeof val !== 'object') {
    return <span className="font-medium text-sage-900">{String(val)}</span>;
  }
  const entries = Object.entries(val as Record<string, unknown>);
  if (entries.length === 0) return <span className="text-sage-400">Kosong</span>;
  return (
    <dl className="divide-y divide-cream-200 rounded-xl border border-cream-200 bg-white text-xs">
      {entries.map(([k, v]) => (
        <div key={k} className="flex flex-wrap justify-between gap-2 px-3 py-2">
          <dt className="font-semibold text-sage-600">{k.replace(/_/g, ' ')}</dt>
          <dd className="max-w-[65%] break-words text-right font-bold text-sage-900">
            {v === null || v === undefined
              ? '—'
              : typeof v === 'object'
                ? JSON.stringify(v)
                : String(v)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export const AuditLogsPage: React.FC<{ securityOnly?: boolean }> = ({ securityOnly = false }) => {
  const toast = useToast();
  const [items, setItems] = useState<AuditLogItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [actionType, setActionType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<AuditLogItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = securityOnly ? '/security-logs' : '/audit-logs';
      const res = await api.get<AuditLogItem[]>(endpoint, {
        action_type: actionType || undefined,
        page,
        per_page: 20,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat catatan log.');
    } finally {
      setLoading(false);
    }
  }, [securityOnly, actionType, page, toast]);

  useEffect(() => {
    setPage(1);
    setActionType('');
  }, [securityOnly]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const openLogDetail = async (logId: string) => {
    setDetailLoading(true);
    setDetail(null);
    try {
      const res = await api.get<AuditLogItem>(`/audit-logs/${logId}`);
      setDetail(res.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat detail log.');
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">
            {securityOnly ? 'Keamanan Sistem' : 'Jejak Audit Data'}
          </span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">
            {securityOnly ? 'Log Keamanan' : 'Log Audit Aktivitas'}
          </h1>
        </div>
        <button type="button" onClick={loadLogs} className="btn-outline text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </button>
      </div>

      {loading ? (
        <SkeletonTable rows={6} cols={5} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={securityOnly ? <ShieldAlert className="h-6 w-6" /> : <FileClock className="h-6 w-6" />}
          title="Belum ada catatan log"
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cream-200 bg-sage-50/80 text-[11px] uppercase tracking-wider text-sage-700">
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Aktor</th>
                  <th className="px-4 py-3">Aksi</th>
                  <th className="px-4 py-3">Sumber Daya</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200 bg-white">
                {items.map((log) => (
                  <tr key={log.log_id} className="hover:bg-cream-50/70">
                    <td className="px-4 py-3 text-sage-600">
                      {formatDateTimeWib(log.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-sage-900">{log.user_email}</p>
                      <p className="text-[11px] text-sage-500">
                        {log.role || 'System'} · IP {log.ip_address || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={log.action_type} />
                    </td>
                    <td className="px-4 py-3 text-sage-700">
                      <span className="font-semibold">{log.resource_type}</span>
                      {log.resource_id && (
                        <span className="block font-mono text-[10px] text-sage-500">
                          #{shortCode(log.resource_id)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openLogDetail(log.log_id)}
                        className="btn-outline px-3 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Periksa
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

      <Modal
        open={detailLoading || Boolean(detail)}
        onClose={() => {
          setDetail(null);
          setDetailLoading(false);
        }}
        title="Detail Catatan Audit"
        size="lg"
      >
        {detailLoading ? (
          <SkeletonTable rows={3} cols={2} />
        ) : detail ? (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-cream-200 bg-white p-4">
              <div>
                <span className="text-[10px] font-bold uppercase text-sage-500">Aktor</span>
                <p className="font-bold text-sage-900">{detail.user_email}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-sage-500">Waktu &amp; IP</span>
                <p className="font-semibold text-sage-900">
                  {formatDateTimeWib(detail.created_at)} ({detail.ip_address || '—'})
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <h4 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-sage-600">
                  Nilai Sebelumnya
                </h4>
                {renderStructuredValue(detail.old_values)}
              </div>
              <div>
                <h4 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-gold-700">
                  Nilai Baru
                </h4>
                {renderStructuredValue(detail.new_values)}
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageTransition>
  );
};
