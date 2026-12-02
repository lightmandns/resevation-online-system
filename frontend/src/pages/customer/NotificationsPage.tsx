import React, { useCallback, useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { NotificationItem, PaginationMeta } from '../../types/api';
import { formatDateTimeWib } from '../../utils/format';
import { PageTransition } from '../../components/ui/Reveal';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';

export const NotificationsPage: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const { refreshUnreadCount } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get<NotificationItem[]>('/notifications', {
        belum_dibaca: unreadOnly ? true : undefined,
        page,
        per_page: 15,
      });
      setItems(Array.isArray(res.data) ? res.data : []);
      setMeta(res.meta);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memuat notifikasi.');
    } finally {
      setLoading(false);
    }
  }, [page, unreadOnly, toast]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markRead = async (notifId: string) => {
    try {
      await api.patch(`/notifications/${notifId}/read`);
      setItems((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, dibaca: true } : n))
      );
      void refreshUnreadCount();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal menandai notifikasi.');
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.patch('/notifications/read-all');
      toast.success('Semua notifikasi ditandai sudah dibaca.');
      await loadNotifications();
      await refreshUnreadCount();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Gagal memperbarui notifikasi.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <PageTransition className={embedded ? '' : 'mx-auto max-w-4xl px-4 py-8 sm:px-6'}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="section-kicker">Pusat Pemberitahuan</span>
          <h1 className="mt-1 font-serif text-3xl text-sage-900">Notifikasi</h1>
          <p className="mt-1 text-xs text-sage-600">
            Pembaruan status reservasi, verifikasi pembayaran, dan keputusan menu request.
          </p>
        </div>

        <button
          type="button"
          onClick={markAllRead}
          disabled={markingAll}
          className="btn-outline text-xs"
        >
          <CheckCheck className="h-4 w-4" />
          {markingAll ? 'Memproses...' : 'Tandai Semua Dibaca'}
        </button>
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={() => {
            setUnreadOnly(false);
            setPage(1);
          }}
          className={`rounded-full px-4 py-1.5 text-xs font-bold ${
            !unreadOnly
              ? 'bg-sage-800 text-cream-50'
              : 'border border-cream-300 bg-cream-50 text-sage-700'
          }`}
        >
          Semua
        </button>
        <button
          type="button"
          onClick={() => {
            setUnreadOnly(true);
            setPage(1);
          }}
          className={`rounded-full px-4 py-1.5 text-xs font-bold ${
            unreadOnly
              ? 'bg-sage-800 text-cream-50'
              : 'border border-cream-300 bg-cream-50 text-sage-700'
          }`}
        >
          Belum Dibaca
        </button>
      </div>

      <div className="mt-5">
        {loading ? (
          <SkeletonTable rows={5} cols={3} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Bell className="h-6 w-6" />}
            title={unreadOnly ? 'Tidak ada notifikasi belum dibaca' : 'Belum ada notifikasi'}
            description="Pemberitahuan penting terkait aktivitas akun Anda akan muncul di sini."
          />
        ) : (
          <div className="space-y-3">
            {items.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-4 transition-colors ${
                  n.dibaca
                    ? 'border-cream-200 bg-cream-50/70'
                    : 'border-gold-300 bg-white shadow-soft'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      n.dibaca ? 'bg-cream-300' : 'bg-gold-500'
                    }`}
                  />
                  <div>
                    <h3 className="text-sm font-bold text-sage-900">{n.judul}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-sage-600">{n.pesan}</p>
                    <p className="mt-2 text-[11px] text-sage-500">{formatDateTimeWib(n.waktu)}</p>
                  </div>
                </div>

                {!n.dibaca && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-sage-200 bg-sage-50 px-3 py-1.5 text-[11px] font-bold text-sage-800 hover:bg-sage-100"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Tandai Dibaca
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        <Pagination meta={meta} onPageChange={setPage} />
      </div>
    </PageTransition>
  );
};
