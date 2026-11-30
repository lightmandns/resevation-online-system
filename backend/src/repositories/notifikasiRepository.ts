import { and, count, desc, eq, type SQL } from 'drizzle-orm';
import { getDb, notifikasi } from '../db/index.js';

export interface NotifikasiRow {
  notif_id: string;
  user_id: string;
  judul: string;
  isi: string;
  is_read: boolean;
  created_at: Date;
}

export const notifikasiRepository = {
  async listByUser(filter: {
    userId: string;
    unreadOnly: boolean;
    offset: number;
    perPage: number;
  }): Promise<{ rows: NotifikasiRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [eq(notifikasi.user_id, filter.userId)];

    if (filter.unreadOnly) {
      conditions.push(eq(notifikasi.is_read, false));
    }

    const whereCond = and(...conditions);

    const countRes = await db.select({ total: count() }).from(notifikasi).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select({
        notif_id: notifikasi.notif_id,
        user_id: notifikasi.user_id,
        judul: notifikasi.judul,
        isi: notifikasi.isi,
        is_read: notifikasi.is_read,
        created_at: notifikasi.created_at,
      })
      .from(notifikasi)
      .where(whereCond)
      .orderBy(desc(notifikasi.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows, total };
  },

  async markAsRead(notifId: string, userId: string): Promise<NotifikasiRow | null> {
    const db = await getDb();
    const updated = await db
      .update(notifikasi)
      .set({ is_read: true })
      .output()
      .where(and(eq(notifikasi.notif_id, notifId), eq(notifikasi.user_id, userId)));
    return updated[0] ?? null;
  },

  async markAllAsRead(userId: string): Promise<number> {
    const db = await getDb();
    const updated = await db
      .update(notifikasi)
      .set({ is_read: true })
      .output()
      .where(and(eq(notifikasi.user_id, userId), eq(notifikasi.is_read, false)));
    return updated.length;
  },
};
