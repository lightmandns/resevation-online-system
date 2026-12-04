import { and, count, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import {
  getDb,
  systemSettings,
  reservasi,
  reservasiBlok,
  reservasiStatusHistory,
  blokmeja,
  users,
  pembayaran,
  detailPesanan,
  notifikasi,
  type DbTransaction,
} from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';
import { ServiceError } from '../utils/errors.js';

export interface PembayaranRow {
  payment_id: string;
  reservasi_id: string;
  verified_by: string | null;
  jenis_pembayaran: 'DP' | 'Pelunasan';
  metode_pembayaran: 'VirtualAccount' | 'ManualTransfer';
  bank: string | null;
  nominal: number;
  kode_va: string | null;
  referensi_transaksi: string | null;
  link_bukti_transfer: string | null;
  status: 'Menunggu' | 'MenungguVerifikasi' | 'Terkonfirmasi' | 'Ditolak' | 'Kadaluarsa';
  waktu_kadaluarsa: Date;
  paid_at: Date | null;
  catatan_verifikasi: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface ReservasiForPaymentRow {
  reservasi_id: string;
  user_id: string;
  nama_pemesan: string;
  email_pemesan: string;
  no_whatsapp: string;
  jadwal_reservasi: Date;
  status_reservasi: string;
  batas_penahanan: Date | null;
  total_dp_blok: number;
  pending_request_count: number;
  accepted_order_count: number;
  total_pelunasan_menu: number;
}

export interface AdminPaymentListRow extends PembayaranRow {
  nama_pelanggan: string;
  no_whatsapp: string;
  jadwal_reservasi: Date;
  status_reservasi: string;
}

const insertNotificationInTx = async (
  tx: DbTransaction,
  userId: string,
  judul: string,
  isi: string
): Promise<void> => {
  await tx.insert(notifikasi).values({
    user_id: userId,
    judul: judul.slice(0, 150),
    isi,
    is_read: false,
  });
};

const insertReservationHistoryInTx = async (
  tx: DbTransaction,
  reservasiId: string,
  statusLama: string | null,
  statusBaru: string,
  diubahOleh: string | null
): Promise<void> => {
  await tx.insert(reservasiStatusHistory).values({
    reservasi_id: reservasiId,
    status_lama: statusLama,
    status_baru: statusBaru,
    diubah_oleh: diubahOleh,
  });
};

const releaseBlocksInTx = async (tx: DbTransaction, reservasiId: string): Promise<void> => {
  await tx
    .update(reservasiBlok)
    .set({ status_penahanan: 'Dilepas' })
    .where(eq(reservasiBlok.reservasi_id, reservasiId));

  const rbRows = await tx
    .select({ blok_id: reservasiBlok.blok_id })
    .from(reservasiBlok)
    .where(eq(reservasiBlok.reservasi_id, reservasiId));

  const blokIds = rbRows.map((r) => r.blok_id);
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

const occupyBlocksInTx = async (tx: DbTransaction, reservasiId: string): Promise<void> => {
  await tx
    .update(reservasiBlok)
    .set({ status_penahanan: 'Terpakai' })
    .where(eq(reservasiBlok.reservasi_id, reservasiId));

  const rbRows = await tx
    .select({ blok_id: reservasiBlok.blok_id })
    .from(reservasiBlok)
    .where(eq(reservasiBlok.reservasi_id, reservasiId));

  const blokIds = rbRows.map((r) => r.blok_id);
  if (blokIds.length > 0) {
    await tx
      .update(blokmeja)
      .set({
        status_ketersediaan: 'Terisi',
        updated_at: sql`SYSDATETIMEOFFSET()`,
      })
      .where(inArray(blokmeja.blok_id, blokIds));
  }
};

export const pembayaranRepository = {
  async getPaymentSettings(): Promise<{
    batas_waktu_dp_menit: number;
    batas_waktu_pelunasan_menit: number;
    batas_submit_menu_hari: number;
  }> {
    const db = await getDb();
    const rows = await db
      .select({
        setting_key: systemSettings.setting_key,
        setting_value: systemSettings.setting_value,
      })
      .from(systemSettings)
      .where(
        inArray(systemSettings.setting_key, [
          'batas_waktu_dp_menit',
          'batas_waktu_pelunasan_menit',
          'batas_submit_menu_hari',
        ])
      );

    const map: Record<string, string> = {};
    for (const r of rows) map[r.setting_key] = r.setting_value;

    const dp = Number.parseInt(map.batas_waktu_dp_menit || '10', 10);
    const pel = Number.parseInt(map.batas_waktu_pelunasan_menit || '10', 10);
    const hari = Number.parseInt(map.batas_submit_menu_hari || '1', 10);

    return {
      batas_waktu_dp_menit: Number.isNaN(dp) || dp <= 0 ? 10 : dp,
      batas_waktu_pelunasan_menit: Number.isNaN(pel) || pel <= 0 ? 10 : pel,
      batas_submit_menu_hari: Number.isNaN(hari) || hari < 0 ? 1 : hari,
    };
  },

  async getReservationContext(reservasiId: string): Promise<ReservasiForPaymentRow | null> {
    const db = await getDb();

    const baseRows = await db
      .select({
        reservasi_id: reservasi.reservasi_id,
        user_id: reservasi.user_id,
        nama_pemesan: users.full_name,
        email_pemesan: users.email,
        no_whatsapp: users.phone_number,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        status_reservasi: reservasi.status_reservasi,
        batas_penahanan: reservasi.batas_penahanan,
      })
      .from(reservasi)
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(eq(reservasi.reservasi_id, reservasiId));

    const base = baseRows[0];
    if (!base) return null;

    const [dpSumRes, pendingReqRes, acceptedRes] = await Promise.all([
      db
        .select({ total_dp_blok: sql<number>`ISNULL(SUM(${blokmeja.nominal_dp}), 0)` })
        .from(reservasiBlok)
        .innerJoin(blokmeja, eq(blokmeja.blok_id, reservasiBlok.blok_id))
        .where(eq(reservasiBlok.reservasi_id, reservasiId)),
      db
        .select({ cnt: count() })
        .from(detailPesanan)
        .where(
          and(
            eq(detailPesanan.reservasi_id, reservasiId),
            eq(detailPesanan.status_item, 'Diajukan')
          )
        ),
      db
        .select({
          cnt: count(),
          total_subtotal: sql<number>`ISNULL(SUM(${detailPesanan.subtotal}), 0)`,
        })
        .from(detailPesanan)
        .where(
          and(
            eq(detailPesanan.reservasi_id, reservasiId),
            eq(detailPesanan.status_item, 'Diterima')
          )
        ),
    ]);

    return {
      ...base,
      total_dp_blok: Number(dpSumRes[0]?.total_dp_blok ?? 0),
      pending_request_count: Number(pendingReqRes[0]?.cnt ?? 0),
      accepted_order_count: Number(acceptedRes[0]?.cnt ?? 0),
      total_pelunasan_menu: Number(acceptedRes[0]?.total_subtotal ?? 0),
    };
  },

  async findActivePayment(
    reservasiId: string,
    jenis: 'DP' | 'Pelunasan'
  ): Promise<PembayaranRow | null> {
    const db = await getDb();
    const rows = await db
      .select()
      .top(1)
      .from(pembayaran)
      .where(
        and(
          eq(pembayaran.reservasi_id, reservasiId),
          eq(pembayaran.jenis_pembayaran, jenis),
          inArray(pembayaran.status, ['Menunggu', 'MenungguVerifikasi', 'Terkonfirmasi'])
        )
      )
      .orderBy(desc(pembayaran.created_at));
    return (rows[0] as PembayaranRow | undefined) ?? null;
  },

  async listByReservation(
    reservasiId: string,
    jenis?: 'DP' | 'Pelunasan'
  ): Promise<PembayaranRow[]> {
    const db = await getDb();
    const conditions: SQL[] = [eq(pembayaran.reservasi_id, reservasiId)];
    if (jenis) {
      conditions.push(eq(pembayaran.jenis_pembayaran, jenis));
    }

    const rows = await db
      .select()
      .from(pembayaran)
      .where(and(...conditions))
      .orderBy(desc(pembayaran.created_at));
    return rows as PembayaranRow[];
  },

  async findById(paymentId: string): Promise<PembayaranRow | null> {
    const db = await getDb();
    const rows = await db.select().from(pembayaran).where(eq(pembayaran.payment_id, paymentId));
    return (rows[0] as PembayaranRow | undefined) ?? null;
  },

  async createPendingVaPayment(data: {
    reservasiId: string;
    jenis: 'DP' | 'Pelunasan';
    bank: string;
    nominal: number;
    waktuKadaluarsa: Date;
  }): Promise<PembayaranRow> {
    const db = await getDb();
    const inserted = await db
      .insert(pembayaran)
      .output()
      .values({
        reservasi_id: data.reservasiId,
        jenis_pembayaran: data.jenis,
        metode_pembayaran: 'VirtualAccount',
        bank: data.bank,
        nominal: data.nominal,
        status: 'Menunggu',
        waktu_kadaluarsa: data.waktuKadaluarsa,
      });
    return inserted[0] as PembayaranRow;
  },

  async attachGatewayVaDetails(
    paymentId: string,
    kodeVa: string,
    referensiTransaksi: string,
    actor: AuditActor
  ): Promise<PembayaranRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(pembayaran)
        .set({
          kode_va: kodeVa,
          referensi_transaksi: referensiTransaksi,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(pembayaran.payment_id, paymentId));

      const row = updated[0] as PembayaranRow;
      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'INSERT',
        resourceType: 'pembayaran',
        resourceId: row.payment_id,
        oldValues: null,
        newValues: row,
      });

      return row;
    });
  },

  async abortFailedChargeRow(paymentId: string): Promise<void> {
    const db = await getDb();
    await db
      .delete(pembayaran)
      .where(and(eq(pembayaran.payment_id, paymentId), isNull(pembayaran.kode_va)));
  },

  /**
   * E17 — Proses callback Midtrans secara atomik & idempoten.
   */
  async processGatewayCallback(params: {
    paymentId: string;
    referensiTransaksi: string;
    outcome: 'PAID' | 'FAILED' | 'EXPIRED' | 'AMOUNT_MISMATCH';
    catatan?: string;
    actor: AuditActor;
  }): Promise<'diproses' | 'duplikat'> {
    const db = await getDb();

    return db.transaction(
      async (tx) => {
        const payResult = await tx
          .select()
          .from(pembayaran)
          .where(eq(pembayaran.payment_id, params.paymentId));

        const payment = payResult[0] as PembayaranRow | undefined;
        if (!payment || payment.status !== 'Menunggu') {
          return 'duplikat';
        }

        const resResult = await tx
          .select({
            reservasi_id: reservasi.reservasi_id,
            user_id: reservasi.user_id,
            status_reservasi: reservasi.status_reservasi,
          })
          .from(reservasi)
          .where(eq(reservasi.reservasi_id, payment.reservasi_id));
        const resRow = resResult[0];

        if (params.outcome === 'AMOUNT_MISMATCH') {
          const upd = await tx
            .update(pembayaran)
            .set({
              status: 'MenungguVerifikasi',
              catatan_verifikasi: params.catatan || 'Nominal tidak sesuai',
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .output()
            .where(eq(pembayaran.payment_id, payment.payment_id));

          await insertAuditLogInTx(tx, {
            actor: params.actor,
            actionType: 'UPDATE',
            resourceType: 'pembayaran',
            resourceId: payment.payment_id,
            oldValues: payment,
            newValues: upd[0],
          });
          return 'diproses';
        }

        if (params.outcome === 'PAID') {
          const payUpd = await tx
            .update(pembayaran)
            .set({
              status: 'Terkonfirmasi',
              referensi_transaksi: sql`COALESCE(${pembayaran.referensi_transaksi}, ${params.referensiTransaksi})`,
              paid_at: sql`SYSDATETIMEOFFSET()`,
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .output()
            .where(eq(pembayaran.payment_id, payment.payment_id));

          if (payment.jenis_pembayaran === 'DP' && resRow) {
            await tx
              .update(reservasi)
              .set({
                status_reservasi: 'Terkonfirmasi',
                updated_at: sql`SYSDATETIMEOFFSET()`,
              })
              .where(eq(reservasi.reservasi_id, resRow.reservasi_id));
            await occupyBlocksInTx(tx, resRow.reservasi_id);
            await insertReservationHistoryInTx(
              tx,
              resRow.reservasi_id,
              resRow.status_reservasi,
              'Terkonfirmasi',
              null
            );
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              'Pembayaran DP Terkonfirmasi',
              'Pembayaran DP Anda telah diverifikasi otomatis oleh sistem. Anda kini dapat memesan menu pre-order dan melihat E-Receipt.'
            );
          } else if (payment.jenis_pembayaran === 'Pelunasan' && resRow) {
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              'Pelunasan Menu Terkonfirmasi',
              'Pembayaran pelunasan menu pre-order Anda telah berhasil terverifikasi.'
            );
          }

          await insertAuditLogInTx(tx, {
            actor: params.actor,
            actionType: 'UPDATE',
            resourceType: 'pembayaran',
            resourceId: payment.payment_id,
            oldValues: payment,
            newValues: payUpd[0],
          });
        } else {
          // FAILED atau EXPIRED
          const newPayStatus = params.outcome === 'EXPIRED' ? 'Kadaluarsa' : 'Ditolak';
          const newResStatus = params.outcome === 'EXPIRED' ? 'Kadaluarsa' : 'Ditolak';

          const payUpd = await tx
            .update(pembayaran)
            .set({
              status: newPayStatus,
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .output()
            .where(eq(pembayaran.payment_id, payment.payment_id));

          if (payment.jenis_pembayaran === 'DP' && resRow) {
            await tx
              .update(reservasi)
              .set({
                status_reservasi: newResStatus,
                updated_at: sql`SYSDATETIMEOFFSET()`,
              })
              .where(eq(reservasi.reservasi_id, resRow.reservasi_id));
            await releaseBlocksInTx(tx, resRow.reservasi_id);
            await insertReservationHistoryInTx(
              tx,
              resRow.reservasi_id,
              resRow.status_reservasi,
              newResStatus,
              null
            );
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              `Pembayaran DP ${newPayStatus}`,
              'Pembayaran DP tidak berhasil atau melewati batas waktu. Reservasi dibatalkan dan blok telah dilepas.'
            );
          } else if (payment.jenis_pembayaran === 'Pelunasan' && resRow) {
            await tx
              .update(detailPesanan)
              .set({ status_item: 'Dibatalkan' })
              .where(
                and(
                  eq(detailPesanan.reservasi_id, resRow.reservasi_id),
                  eq(detailPesanan.status_item, 'Diterima')
                )
              );
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              `Pelunasan Menu ${newPayStatus}`,
              'Pelunasan menu gagal/kedaluwarsa sehingga item pesanan dibatalkan. Reservasi blok Anda tetap sah.'
            );
          }

          await insertAuditLogInTx(tx, {
            actor: params.actor,
            actionType: 'UPDATE',
            resourceType: 'pembayaran',
            resourceId: payment.payment_id,
            oldValues: payment,
            newValues: payUpd[0],
          });
        }

        return 'diproses';
      },
      { isolationLevel: 'serializable' }
    );
  },

  /**
   * E18 — Simpan bukti transfer manual (jalur cadangan) secara atomik.
   */
  async submitTransferProof(params: {
    reservasiId: string;
    jenis: 'DP' | 'Pelunasan';
    nominal: number;
    waktuKadaluarsa: Date;
    buktiPath: string;
    existingPending: PembayaranRow | null;
    oldReservasiStatus: string;
    userId: string;
    actor: AuditActor;
  }): Promise<PembayaranRow> {
    const db = await getDb();

    return db.transaction(async (tx) => {
      let paymentRow: PembayaranRow;

      if (params.existingPending) {
        const upd = await tx
          .update(pembayaran)
          .set({
            metode_pembayaran: 'ManualTransfer',
            link_bukti_transfer: params.buktiPath,
            status: 'MenungguVerifikasi',
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .output()
          .where(eq(pembayaran.payment_id, params.existingPending.payment_id));
        paymentRow = upd[0] as PembayaranRow;
      } else {
        const ins = await tx
          .insert(pembayaran)
          .output()
          .values({
            reservasi_id: params.reservasiId,
            jenis_pembayaran: params.jenis,
            metode_pembayaran: 'ManualTransfer',
            nominal: params.nominal,
            link_bukti_transfer: params.buktiPath,
            status: 'MenungguVerifikasi',
            waktu_kadaluarsa: params.waktuKadaluarsa,
          });
        paymentRow = ins[0] as PembayaranRow;
      }

      if (params.jenis === 'DP') {
        await tx
          .update(reservasi)
          .set({
            status_reservasi: 'MenungguVerifikasi',
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .where(eq(reservasi.reservasi_id, params.reservasiId));

        await insertReservationHistoryInTx(
          tx,
          params.reservasiId,
          params.oldReservasiStatus,
          'MenungguVerifikasi',
          params.userId
        );
      }

      await insertAuditLogInTx(tx, {
        actor: params.actor,
        actionType: params.existingPending ? 'UPDATE' : 'INSERT',
        resourceType: 'pembayaran',
        resourceId: paymentRow.payment_id,
        oldValues: params.existingPending,
        newValues: paymentRow,
      });

      return paymentRow;
    });
  },

  /**
   * E19 — Daftar pembayaran untuk Admin (default status MenungguVerifikasi)
   */
  async listAdminPayments(filter: {
    status?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: AdminPaymentListRow[]; total: number }> {
    const db = await getDb();
    const whereCond = filter.status
      ? sql`LOWER(${pembayaran.status}) = LOWER(${filter.status})`
      : undefined;

    const countRes = await db.select({ total: count() }).from(pembayaran).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select({
        payment_id: pembayaran.payment_id,
        reservasi_id: pembayaran.reservasi_id,
        verified_by: pembayaran.verified_by,
        jenis_pembayaran: pembayaran.jenis_pembayaran,
        metode_pembayaran: pembayaran.metode_pembayaran,
        bank: pembayaran.bank,
        nominal: pembayaran.nominal,
        kode_va: pembayaran.kode_va,
        referensi_transaksi: pembayaran.referensi_transaksi,
        link_bukti_transfer: pembayaran.link_bukti_transfer,
        status: pembayaran.status,
        waktu_kadaluarsa: pembayaran.waktu_kadaluarsa,
        paid_at: pembayaran.paid_at,
        catatan_verifikasi: pembayaran.catatan_verifikasi,
        created_at: pembayaran.created_at,
        updated_at: pembayaran.updated_at,
        nama_pelanggan: users.full_name,
        no_whatsapp: users.phone_number,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        status_reservasi: reservasi.status_reservasi,
      })
      .from(pembayaran)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, pembayaran.reservasi_id))
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(whereCond)
      .orderBy(desc(pembayaran.updated_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows: rows as AdminPaymentListRow[], total };
  },

  /**
   * E20 — Verifikasi bukti transfer manual oleh Admin/Manajer secara atomik.
   */
  async verifyManualPayment(params: {
    paymentId: string;
    adminId: string;
    keputusan: 'setuju' | 'tolak';
    catatan: string | null;
    actor: AuditActor;
  }): Promise<{ status_pembayaran: string; status_reservasi: string }> {
    const db = await getDb();

    return db.transaction(
      async (tx) => {
        const payRes = await tx
          .select()
          .from(pembayaran)
          .where(eq(pembayaran.payment_id, params.paymentId));
        const payment = payRes[0] as PembayaranRow | undefined;

        if (!payment) {
          throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
        }
        if (payment.status !== 'MenungguVerifikasi') {
          throw new ServiceError(
            409,
            'ERR-PAY-06',
            'Reservasi sudah tidak menunggu verifikasi.'
          );
        }

        const resRes = await tx
          .select({
            reservasi_id: reservasi.reservasi_id,
            user_id: reservasi.user_id,
            status_reservasi: reservasi.status_reservasi,
          })
          .from(reservasi)
          .where(eq(reservasi.reservasi_id, payment.reservasi_id));
        const resRow = resRes[0];

        const isApprove = params.keputusan === 'setuju';
        const newPayStatus = isApprove ? 'Terkonfirmasi' : 'Ditolak';
        let newResStatus = resRow.status_reservasi;

        const payUpdated = await tx
          .update(pembayaran)
          .set({
            status: newPayStatus,
            verified_by: params.adminId,
            catatan_verifikasi: params.catatan,
            ...(isApprove ? { paid_at: sql`SYSDATETIMEOFFSET()` } : {}),
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .output()
          .where(eq(pembayaran.payment_id, payment.payment_id));

        if (payment.jenis_pembayaran === 'DP') {
          newResStatus = isApprove ? 'Terkonfirmasi' : 'Ditolak';
          await tx
            .update(reservasi)
            .set({
              status_reservasi: newResStatus,
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .where(eq(reservasi.reservasi_id, resRow.reservasi_id));

          if (isApprove) {
            await occupyBlocksInTx(tx, resRow.reservasi_id);
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              'Pembayaran DP Disetujui',
              'Bukti transfer DP Anda telah diverifikasi oleh Admin. Reservasi Anda terkonfirmasi.'
            );
          } else {
            await releaseBlocksInTx(tx, resRow.reservasi_id);
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              'Pembayaran DP Ditolak',
              `Bukti transfer DP ditolak oleh Admin. Alasan: ${params.catatan || '-'}`
            );
          }

          await insertReservationHistoryInTx(
            tx,
            resRow.reservasi_id,
            resRow.status_reservasi,
            newResStatus,
            params.adminId
          );
        } else {
          if (isApprove) {
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              'Pelunasan Menu Disetujui',
              'Bukti transfer pelunasan menu Anda telah diverifikasi oleh Admin.'
            );
          } else {
            await insertNotificationInTx(
              tx,
              resRow.user_id,
              'Pelunasan Menu Ditolak',
              `Bukti transfer pelunasan ditolak oleh Admin. Alasan: ${params.catatan || '-'}`
            );
          }
        }

        await insertAuditLogInTx(tx, {
          actor: params.actor,
          actionType: 'PAYMENT_VERIFIED',
          resourceType: 'pembayaran',
          resourceId: payment.payment_id,
          oldValues: payment,
          newValues: payUpdated[0],
        });

        return {
          status_pembayaran: newPayStatus,
          status_reservasi: newResStatus,
        };
      },
      { isolationLevel: 'serializable' }
    );
  },
};
