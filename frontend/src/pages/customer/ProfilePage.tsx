import React, { useEffect, useState } from 'react';
import { Lock, Phone, Save, ShieldCheck, User as UserIcon } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { AuthUser } from '../../types/api';
import { formatWhatsAppInput, normalizeWhatsAppSubmit } from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';

export const ProfilePage: React.FC = () => {
  const { user, setUser } = useAuth();
  const toast = useToast();

  const [nama, setNama] = useState(user?.nama ?? '');
  const [noWhatsapp, setNoWhatsapp] = useState(user?.no_whatsapp ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get<AuthUser>('/auth/me')
      .then((res) => {
        setUser(res.data);
        setNama(res.data.nama || '');
        setNoWhatsapp(formatWhatsAppInput(res.data.no_whatsapp || ''));
      })
      .catch(() => {});
  }, [setUser]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, string> = {
        nama: nama.trim(),
        no_whatsapp: normalizeWhatsAppSubmit(noWhatsapp),
      };
      if (newPassword.trim()) {
        payload.current_password = currentPassword;
        payload.password = newPassword;
      }

      const res = await api.put<AuthUser>('/auth/profile', payload);
      setUser(res.data);
      localStorage.setItem('mazaya_user', JSON.stringify(res.data));
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Profil akun berhasil diperbarui.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageTransition className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <span className="section-kicker">Pengaturan Akun</span>
      <h1 className="mt-1 font-serif text-3xl text-sage-900">Profil Saya</h1>
      <p className="mt-1 text-sm text-sage-600">
        Perbarui informasi kontak WhatsApp dan keamanan password akun Anda.
      </p>

      <form onSubmit={handleSubmit} className="surface-card mt-6 space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sage-200 bg-sage-50 px-4 py-3 text-xs">
          <div>
            <p className="font-bold text-sage-900">{user?.email}</p>
            <p className="text-sage-600">Alamat email utama (digunakan untuk masuk)</p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-800 px-3 py-1 font-bold text-gold-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {user?.role}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="label-field">Nama Lengkap</label>
            <div className="relative">
              <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="input-field pl-10"
              />
            </div>
          </div>

          <div>
            <label className="label-field">Nomor WhatsApp</label>
            <div className="relative">
              <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sage-500" />
              <input
                type="tel"
                inputMode="numeric"
                required
                value={noWhatsapp}
                onChange={(e) => setNoWhatsapp(formatWhatsAppInput(e.target.value))}
                onBlur={() => setNoWhatsapp((prev) => normalizeWhatsAppSubmit(prev))}
                placeholder="62812xxxxxxxx"
                className="input-field pl-10"
              />
            </div>
          </div>
        </div>

        <div className="border-t border-cream-200 pt-5">
          <h2 className="flex items-center gap-2 font-serif text-xl text-sage-900">
            <Lock className="h-4 w-4 text-gold-600" />
            Ubah Password (Opsional)
          </h2>
          <p className="mt-1 text-xs text-sage-500">
            Kosongkan jika tidak ingin mengganti password saat ini.
          </p>

          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field">Password Saat Ini</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Wajib jika ganti password"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-field">Password Baru</label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min. 8 karakter, 1 kapital, 1 angka"
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </form>
    </PageTransition>
  );
};
