import { and, asc, count, eq, inArray, sql, type SQL } from 'drizzle-orm';
import {
  getDb,
  reservasi,
  reservasiBlok,
  blokmeja,
  users,
  pembayaran,
  ulasan,
  auditLog,
} from '../db/index.js';

export const dashboardRepository = {
  async getManagerSummary(filter: {
    tanggalMulai?: string;
    tanggalSelesai?: string;
    status?: string;
  }) {
    const db = await getDb();

    // 1. Ringkasan reservasi per status
    const resConds: SQL[] = [];
    if (filter.tanggalMulai) {
      resConds.push(
        sql`CAST(${reservasi.jadwal_reservasi} AS DATE) >= CAST(${filter.tanggalMulai} AS DATE)`
      );
    }
    if (filter.tanggalSelesai) {
      resConds.push(
        sql`CAST(${reservasi.jadwal_reservasi} AS DATE) <= CAST(${filter.tanggalSelesai} AS DATE)`
      );
    }
    if (filter.status) {
      resConds.push(sql`LOWER(${reservasi.status_reservasi}) = LOWER(${filter.status})`);
    }
    const resWhere = resConds.length > 0 ? and(...resConds) : undefined;

    const reservasiSummaryRows = await db
      .select({
        status_reservasi: reservasi.status_reservasi,
        jumlah: count(),
      })
      .from(reservasi)
      .where(resWhere)
      .groupBy(reservasi.status_reservasi);

    // 2. Ringkasan pembayaran per jenis & status
    const payConds: SQL[] = [];
    if (filter.tanggalMulai) {
      payConds.push(
        sql`CAST(${pembayaran.created_at} AS DATE) >= CAST(${filter.tanggalMulai} AS DATE)`
      );
    }
    if (filter.tanggalSelesai) {
      payConds.push(
        sql`CAST(${pembayaran.created_at} AS DATE) <= CAST(${filter.tanggalSelesai} AS DATE)`
      );
    }
    const payWhere = payConds.length > 0 ? and(...payConds) : undefined;

    const paymentSummaryRows = await db
      .select({
        jenis_pembayaran: pembayaran.jenis_pembayaran,
        status: pembayaran.status,
        jumlah: count(),
        total_nominal: sql<number>`ISNULL(SUM(${pembayaran.nominal}), 0)`,
      })
      .from(pembayaran)
      .where(payWhere)
      .groupBy(pembayaran.jenis_pembayaran, pembayaran.status);

    // 3. Rata-rata rating keseluruhan / periode
    const revConds: SQL[] = [];
    if (filter.tanggalMulai) {
      revConds.push(
        sql`CAST(${ulasan.created_at} AS DATE) >= CAST(${filter.tanggalMulai} AS DATE)`
      );
    }
    if (filter.tanggalSelesai) {
      revConds.push(
        sql`CAST(${ulasan.created_at} AS DATE) <= CAST(${filter.tanggalSelesai} AS DATE)`
      );
    }
    const revWhere = revConds.length > 0 ? and(...revConds) : undefined;

    const ratingRes = await db
      .select({
        total_ulasan: count(),
        rata_rata: sql<number | null>`AVG(CAST(${ulasan.rating} AS FLOAT))`,
      })
      .from(ulasan)
      .where(revWhere);

    // 4. Top 5 reservasi terdekat (aktif)
    const upcomingBase = await db
      .select({
        reservasi_id: reservasi.reservasi_id,
        nama_customer: users.full_name,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        jenis_layanan: reservasi.jenis_layanan,
        jenis_acara: reservasi.jenis_acara,
        status_reservasi: reservasi.status_reservasi,
      })
      .top(5)
      .from(reservasi)
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(
        inArray(reservasi.status_reservasi, [
          'MenungguPembayaran',
          'MenungguVerifikasi',
          'Terkonfirmasi',
        ])
      )
      .orderBy(asc(reservasi.jadwal_reservasi));

    const blokMap = new Map<string, string[]>();
    if (upcomingBase.length > 0) {
      const ids = upcomingBase.map((u) => u.reservasi_id);
      const blokRows = await db
        .select({
          reservasi_id: reservasiBlok.reservasi_id,
          nama_blok: blokmeja.nama_blok,
        })
        .from(reservasiBlok)
        .innerJoin(blokmeja, eq(blokmeja.blok_id, reservasiBlok.blok_id))
        .where(inArray(reservasiBlok.reservasi_id, ids));

      for (const br of blokRows) {
        const arr = blokMap.get(br.reservasi_id) ?? [];
        arr.push(br.nama_blok);
        blokMap.set(br.reservasi_id, arr);
      }
    }

    const upcomingReservations = upcomingBase.map((u) => {
      const names = blokMap.get(u.reservasi_id);
      return {
        ...u,
        blok_list: names && names.length > 0 ? names.join(', ') : null,
      };
    });

    // 5. Jumlah perubahan audit log 7 hari terakhir
    const auditRes = await db
      .select({ cnt: count() })
      .from(auditLog)
      .where(
        and(
          inArray(auditLog.action_type, ['INSERT', 'UPDATE', 'DELETE']),
          sql`${auditLog.created_at} >= DATEADD(DAY, -7, SYSDATETIMEOFFSET())`
        )
      );

    const rawAvg = ratingRes[0]?.rata_rata;
    return {
      reservasiSummary: reservasiSummaryRows.map((r) => ({
        status_reservasi: r.status_reservasi,
        jumlah: Number(r.jumlah),
      })),
      paymentSummary: paymentSummaryRows.map((p) => ({
        jenis_pembayaran: p.jenis_pembayaran,
        status: p.status,
        jumlah: Number(p.jumlah),
        total_nominal: Number(p.total_nominal ?? 0),
      })),
      totalUlasan: Number(ratingRes[0]?.total_ulasan ?? 0),
      rataRataRating:
        rawAvg !== null && rawAvg !== undefined ? Number(Number(rawAvg).toFixed(2)) : 0,
      upcomingReservations,
      perubahan7Hari: Number(auditRes[0]?.cnt ?? 0),
    };
  },
};
