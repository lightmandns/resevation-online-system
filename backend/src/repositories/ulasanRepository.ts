import { and, count, desc, eq, sql, type SQL } from 'drizzle-orm';
import { getDb, ulasan, reservasi, users, pembayaran, detailPesanan } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';

export interface ReviewEligibilityContext {
  reservasi_id: string;
  user_id: string;
  jadwal_reservasi: Date;
  status_reservasi: string;
  dp_confirmed: number;
  accepted_order_count: number;
  pelunasan_confirmed: number;
  has_review: number;
}

export interface UlasanRow {
  reservasi_id: string;
  rating: number;
  komentar: string | null;
  created_at: Date;
}

export interface ManagerReviewListRow extends UlasanRow {
  nama_pelanggan: string;
  jadwal_reservasi: Date;
}

export const ulasanRepository = {
  async getEligibilityContext(reservasiId: string): Promise<ReviewEligibilityContext | null> {
    const db = await getDb();

    const resRows = await db
      .select({
        reservasi_id: reservasi.reservasi_id,
        user_id: reservasi.user_id,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        status_reservasi: reservasi.status_reservasi,
      })
      .from(reservasi)
      .where(eq(reservasi.reservasi_id, reservasiId));

    const res = resRows[0];
    if (!res) return null;

    const [dpRes, orderRes, pelRes, revRes] = await Promise.all([
      db
        .select({ cnt: count() })
        .from(pembayaran)
        .where(
          and(
            eq(pembayaran.reservasi_id, reservasiId),
            eq(pembayaran.jenis_pembayaran, 'DP'),
            eq(pembayaran.status, 'Terkonfirmasi')
          )
        ),
      db
        .select({ cnt: count() })
        .from(detailPesanan)
        .where(
          and(
            eq(detailPesanan.reservasi_id, reservasiId),
            eq(detailPesanan.status_item, 'Diterima')
          )
        ),
      db
        .select({ cnt: count() })
        .from(pembayaran)
        .where(
          and(
            eq(pembayaran.reservasi_id, reservasiId),
            eq(pembayaran.jenis_pembayaran, 'Pelunasan'),
            eq(pembayaran.status, 'Terkonfirmasi')
          )
        ),
      db
        .select({ cnt: count() })
        .from(ulasan)
        .where(eq(ulasan.reservasi_id, reservasiId)),
    ]);

    return {
      ...res,
      dp_confirmed: Number(dpRes[0]?.cnt ?? 0),
      accepted_order_count: Number(orderRes[0]?.cnt ?? 0),
      pelunasan_confirmed: Number(pelRes[0]?.cnt ?? 0),
      has_review: Number(revRes[0]?.cnt ?? 0),
    };
  },

  async create(
    data: { reservasiId: string; rating: number; komentar: string | null },
    actor: AuditActor
  ): Promise<UlasanRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const inserted = await tx
        .insert(ulasan)
        .output()
        .values({
          reservasi_id: data.reservasiId,
          rating: data.rating,
          komentar: data.komentar,
        });

      const row = inserted[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'INSERT',
        resourceType: 'ulasan',
        resourceId: row.reservasi_id,
        oldValues: null,
        newValues: row,
      });

      return row;
    });
  },

  async listForManager(filter: {
    skor?: number;
    tanggalDari?: string;
    tanggalSampai?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: ManagerReviewListRow[]; total: number; rataRata: number }> {
    const db = await getDb();
    const conditions: SQL[] = [];

    if (filter.skor !== undefined) {
      conditions.push(eq(ulasan.rating, filter.skor));
    }
    if (filter.tanggalDari) {
      conditions.push(sql`CAST(${ulasan.created_at} AS DATE) >= CAST(${filter.tanggalDari} AS DATE)`);
    }
    if (filter.tanggalSampai) {
      conditions.push(sql`CAST(${ulasan.created_at} AS DATE) <= CAST(${filter.tanggalSampai} AS DATE)`);
    }

    const whereCond = conditions.length > 0 ? and(...conditions) : undefined;

    const summaryRes = await db
      .select({
        total: count(),
        rata_rata: sql<number | null>`AVG(CAST(${ulasan.rating} AS FLOAT))`,
      })
      .from(ulasan)
      .where(whereCond);

    const total = Number(summaryRes[0]?.total ?? 0);
    const rawAvg = summaryRes[0]?.rata_rata;
    const rataRata =
      rawAvg !== null && rawAvg !== undefined ? Number(Number(rawAvg).toFixed(2)) : 0;

    const rows = await db
      .select({
        reservasi_id: ulasan.reservasi_id,
        rating: ulasan.rating,
        komentar: ulasan.komentar,
        created_at: ulasan.created_at,
        nama_pelanggan: users.full_name,
        jadwal_reservasi: reservasi.jadwal_reservasi,
      })
      .from(ulasan)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, ulasan.reservasi_id))
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(whereCond)
      .orderBy(desc(ulasan.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return {
      rows,
      total,
      rataRata,
    };
  },
};
