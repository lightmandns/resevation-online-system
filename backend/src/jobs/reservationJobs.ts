import { and, eq, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
import {
  getDb,
  reservasi,
  reservasiBlok,
  reservasiStatusHistory,
  blokmeja,
  pembayaran,
  detailPesanan,
  notifikasi,
  systemSettings,
  type DbTransaction,
} from '../db/index.js';
import { insertAuditLogInTx } from '../utils/auditHelper.js';

const SYSTEM_ACTOR = {
  userId: null,
  userEmail: 'system',
  ipAddress: '0.0.0.0',
};

let isExpireRunning = false;
let isCompleteRunning = false;

const releaseReservationBlocks = async (
  tx: DbTransaction,
  reservasiId: string
): Promise<void> => {
  await tx
    .update(reservasiBlok)
    .set({ status_penahanan: 'Dilepas' })
    .where(eq(reservasiBlok.reservasi_id, reservasiId));

  const rbRows = await tx
    .select({ blok_id: reservasiBlok.blok_id })
    .from(reservasiBlok)
    .where(eq(reservasiBlok.reservasi_id, reservasiId));

  const blokIds = rbRows.map((row) => row.blok_id);
  if (blokIds.length > 0) {
    await tx
      .update(blokmeja)
      .set({
        status_ketersediaan: 'Tersedia',
        updated_at: sql`SYSDATETIMEOFFSET()`,
      })
      .where(inArray(blokmeja.blok_id, blokIds));
  }
};

/**
 * Job 1 — job_expire_reservations (TSD 5.1.10, dijalankan tiap 1 menit):
 * 1. Membatalkan (Kadaluarsa) reservasi MenungguPembayaran yang batas_penahanan-nya lewat & melepas blok.
 * 2. Menandai pembayaran Pelunasan Menunggu yang lewat waktu_kadaluarsa menjadi Kadaluarsa & membatalkan item pesanan (blok tetap sah).
 * 3. Membatalkan menu request Diajukan yang belum diputuskan Admin saat melewati batas H-1.
 */
export const runExpireReservationsJob = async (): Promise<void> => {
  if (isExpireRunning) return;
  isExpireRunning = true;

  try {
    const db = await getDb();
    await db.transaction(async (tx) => {
      // 1. Reservasi DP yang melewati batas_penahanan (10 menit)
      const expiredRes = await tx
        .select({
          reservasi_id: reservasi.reservasi_id,
          user_id: reservasi.user_id,
        })
        .from(reservasi)
        .where(
          and(
            eq(reservasi.status_reservasi, 'MenungguPembayaran'),
            isNotNull(reservasi.batas_penahanan),
            lt(reservasi.batas_penahanan, sql`SYSDATETIMEOFFSET()`)
          )
        );

      for (const r of expiredRes) {
        await tx
          .update(reservasi)
          .set({
            status_reservasi: 'Kadaluarsa',
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .where(eq(reservasi.reservasi_id, r.reservasi_id));

        await tx
          .update(pembayaran)
          .set({
            status: 'Kadaluarsa',
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .where(
            and(
              eq(pembayaran.reservasi_id, r.reservasi_id),
              eq(pembayaran.jenis_pembayaran, 'DP'),
              eq(pembayaran.status, 'Menunggu')
            )
          );

        await releaseReservationBlocks(tx, r.reservasi_id);

        await tx.insert(reservasiStatusHistory).values({
          reservasi_id: r.reservasi_id,
          status_lama: 'MenungguPembayaran',
          status_baru: 'Kadaluarsa',
          diubah_oleh: null,
        });

        await tx.insert(notifikasi).values({
          user_id: r.user_id,
          judul: 'Reservasi Kadaluarsa',
          isi: 'Batas waktu pembayaran DP telah habis. Reservasi dibatalkan dan blok meja dilepas kembali.',
          is_read: false,
        });

        await insertAuditLogInTx(tx, {
          actor: SYSTEM_ACTOR,
          actionType: 'UPDATE',
          resourceType: 'reservasi',
          resourceId: r.reservasi_id,
          oldValues: { status_reservasi: 'MenungguPembayaran' },
          newValues: { status_reservasi: 'Kadaluarsa', reason: 'DP_EXPIRED_JOB' },
        });
      }

      // 2. Pembayaran Pelunasan yang melewati waktu_kadaluarsa
      const expiredPel = await tx
        .select({
          payment_id: pembayaran.payment_id,
          reservasi_id: pembayaran.reservasi_id,
          user_id: reservasi.user_id,
        })
        .from(pembayaran)
        .innerJoin(reservasi, eq(reservasi.reservasi_id, pembayaran.reservasi_id))
        .where(
          and(
            eq(pembayaran.jenis_pembayaran, 'Pelunasan'),
            eq(pembayaran.status, 'Menunggu'),
            lt(pembayaran.waktu_kadaluarsa, sql`SYSDATETIMEOFFSET()`)
          )
        );

      for (const p of expiredPel) {
        await tx
          .update(pembayaran)
          .set({
            status: 'Kadaluarsa',
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .where(eq(pembayaran.payment_id, p.payment_id));

        await tx
          .update(detailPesanan)
          .set({ status_item: 'Dibatalkan' })
          .where(
            and(
              eq(detailPesanan.reservasi_id, p.reservasi_id),
              eq(detailPesanan.status_item, 'Diterima')
            )
          );

        await tx.insert(notifikasi).values({
          user_id: p.user_id,
          judul: 'Pelunasan Menu Kadaluarsa',
          isi: 'Waktu pelunasan menu telah habis sehingga pesanan menu dibatalkan. Reservasi blok Anda tetap sah.',
          is_read: false,
        });

        await insertAuditLogInTx(tx, {
          actor: SYSTEM_ACTOR,
          actionType: 'UPDATE',
          resourceType: 'pembayaran',
          resourceId: p.payment_id,
          oldValues: { status: 'Menunggu' },
          newValues: { status: 'Kadaluarsa', reason: 'PELUNASAN_EXPIRED_JOB' },
        });
      }

      // 3. Menu request Diajukan yang belum diputuskan saat H-1 terlewati
      const settingRes = await tx
        .select({ setting_value: systemSettings.setting_value })
        .from(systemSettings)
        .where(eq(systemSettings.setting_key, 'batas_submit_menu_hari'));
      const batasHari = Number.parseInt(settingRes[0]?.setting_value || '1', 10) || 1;

      const expiredMenuRequests = await tx
        .select({
          order_detail_id: detailPesanan.order_detail_id,
          nama_menu_request: detailPesanan.nama_menu_request,
          user_id: reservasi.user_id,
        })
        .from(detailPesanan)
        .innerJoin(reservasi, eq(reservasi.reservasi_id, detailPesanan.reservasi_id))
        .where(
          and(
            isNull(detailPesanan.menu_id),
            eq(detailPesanan.status_item, 'Diajukan'),
            sql`SYSDATETIMEOFFSET() > DATEADD(DAY, -${batasHari}, ${reservasi.jadwal_reservasi})`
          )
        );

      for (const mr of expiredMenuRequests) {
        await tx
          .update(detailPesanan)
          .set({
            status_item: 'Dibatalkan',
            catatan_admin:
              'Otomatis dibatalkan karena melewati batas H-1 tanpa keputusan Admin.',
          })
          .where(eq(detailPesanan.order_detail_id, mr.order_detail_id));

        await tx.insert(notifikasi).values({
          user_id: mr.user_id,
          judul: 'Menu Request Dibatalkan Otomatis',
          isi: `Menu request '${mr.nama_menu_request}' otomatis dibatalkan karena telah melewati batas H-1.`,
          is_read: false,
        });

        await insertAuditLogInTx(tx, {
          actor: SYSTEM_ACTOR,
          actionType: 'UPDATE',
          resourceType: 'detail_pesanan',
          resourceId: mr.order_detail_id,
          oldValues: { status_item: 'Diajukan' },
          newValues: { status_item: 'Dibatalkan', reason: 'H_MINUS_1_PASSED' },
        });
      }
    });
  } catch (error) {
    console.error('[Job job_expire_reservations Error]', error);
  } finally {
    isExpireRunning = false;
  }
};

/**
 * Job 2 — job_complete_reservations (TSD 5.1.13, dijalankan tiap 5 menit):
 * Menyelesaikan reservasi Terkonfirmasi yang jadwal_selesai-nya telah terlewati & melepas blok.
 */
export const runCompleteReservationsJob = async (): Promise<void> => {
  if (isCompleteRunning) return;
  isCompleteRunning = true;

  try {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const doneRes = await tx
        .select({
          reservasi_id: reservasi.reservasi_id,
          user_id: reservasi.user_id,
        })
        .from(reservasi)
        .where(
          and(
            eq(reservasi.status_reservasi, 'Terkonfirmasi'),
            lte(reservasi.jadwal_selesai, sql`SYSDATETIMEOFFSET()`)
          )
        );

      for (const r of doneRes) {
        await tx
          .update(reservasi)
          .set({
            status_reservasi: 'Selesai',
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .where(eq(reservasi.reservasi_id, r.reservasi_id));

        await releaseReservationBlocks(tx, r.reservasi_id);

        await tx.insert(reservasiStatusHistory).values({
          reservasi_id: r.reservasi_id,
          status_lama: 'Terkonfirmasi',
          status_baru: 'Selesai',
          diubah_oleh: null,
        });

        await tx.insert(notifikasi).values({
          user_id: r.user_id,
          judul: 'Reservasi Selesai',
          isi: 'Terima kasih telah berkunjung ke Restoran Mazaya! Anda kini dapat memberikan rating dan ulasan.',
          is_read: false,
        });

        await insertAuditLogInTx(tx, {
          actor: SYSTEM_ACTOR,
          actionType: 'UPDATE',
          resourceType: 'reservasi',
          resourceId: r.reservasi_id,
          oldValues: { status_reservasi: 'Terkonfirmasi' },
          newValues: { status_reservasi: 'Selesai', reason: 'AUTO_COMPLETE_JOB' },
        });
      }
    });
  } catch (error) {
    console.error('[Job job_complete_reservations Error]', error);
  } finally {
    isCompleteRunning = false;
  }
};

export const startReservationJobs = (): void => {
  // Job 1: tiap 1 menit
  setInterval(() => {
    void runExpireReservationsJob();
  }, 60 * 1000);

  // Job 2: tiap 5 menit
  setInterval(() => {
    void runCompleteReservationsJob();
  }, 5 * 60 * 1000);

  console.log('[Jobs] job_expire_reservations (1m) & job_complete_reservations (5m) aktif.');
};
