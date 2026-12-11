import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  gt,
  inArray,
  like,
  lt,
  ne,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import {
  getDb,
  systemSettings,
  blokmeja,
  reservasi,
  reservasiBlok,
  reservasiStatusHistory,
  pembayaran,
  detailPesanan,
  menus,
  ulasan,
  users,
  roles,
  type DbClient,
} from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';
import { ServiceError } from '../utils/errors.js';

export interface ReservasiRow {
  reservasi_id: string;
  user_id: string;
  dibuat_oleh: string | null;
  jadwal_reservasi: Date;
  jadwal_selesai: Date;
  jenis_layanan: string;
  jenis_acara: string;
  status_reservasi: string;
  jumlah_tamu: number;
  batas_penahanan: Date | null;
  created_at: Date;
  updated_at: Date;
  nama_pemesan?: string;
  no_whatsapp?: string;
  email_pemesan?: string;
}

export interface ReservasiBlokInfo {
  blok_id: string;
  nama_blok: string;
  kapasitas: number;
  nominal_dp: number;
  deskripsi: string | null;
  status_penahanan?: string;
}

export interface ReservasiPaymentInfo {
  payment_id: string;
  jenis_pembayaran: string;
  metode_pembayaran: string;
  bank: string | null;
  nominal: number;
  kode_va: string | null;
  status: string;
  waktu_kadaluarsa: Date;
  paid_at: Date | null;
}

export interface ReservasiOrderInfo {
  order_detail_id: string;
  menu_id: string | null;
  nama_menu: string;
  nama_menu_request: string | null;
  catatan_request: string | null;
  jumlah_porsi: number;
  harga_satuan: number | null;
  subtotal: number | null;
  status_item: string;
  catatan_admin: string | null;
}

export interface ReservasiHistoryInfo {
  history_id: string;
  status_lama: string | null;
  status_baru: string;
  diubah_oleh: string | null;
  created_at: Date;
}

export interface ReservasiListRow extends ReservasiRow {
  blok_list: string | null;
  status_dp: string | null;
  status_pelunasan: string | null;
  has_review: boolean | number;
}

/**
 * Helper ORM untuk memperkaya daftar reservasi dengan blok_list, nominal_dp, status_dp,
 * status_pelunasan, dan has_review tanpa subquery raw SQL.
 */
async function enrichReservationList(
  db: DbClient,
  reservasiIds: string[]
): Promise<{
  blokListMap: Map<string, string>;
  nominalDpMap: Map<string, number>;
  statusDpMap: Map<string, string>;
  statusPelunasanMap: Map<string, string>;
  reviewSet: Set<string>;
}> {
  const blokListMap = new Map<string, string>();
  const nominalDpMap = new Map<string, number>();
  const statusDpMap = new Map<string, string>();
  const statusPelunasanMap = new Map<string, string>();
  const reviewSet = new Set<string>();

  if (reservasiIds.length === 0) {
    return { blokListMap, nominalDpMap, statusDpMap, statusPelunasanMap, reviewSet };
  }

  const [blokRows, payRows, revRows] = await Promise.all([
    db
      .select({
        reservasi_id: reservasiBlok.reservasi_id,
        nama_blok: blokmeja.nama_blok,
        nominal_dp: blokmeja.nominal_dp,
      })
      .from(reservasiBlok)
      .innerJoin(blokmeja, eq(blokmeja.blok_id, reservasiBlok.blok_id))
      .where(inArray(reservasiBlok.reservasi_id, reservasiIds)),
    db
      .select({
        reservasi_id: pembayaran.reservasi_id,
        jenis_pembayaran: pembayaran.jenis_pembayaran,
        status: pembayaran.status,
        created_at: pembayaran.created_at,
      })
      .from(pembayaran)
      .where(inArray(pembayaran.reservasi_id, reservasiIds))
      .orderBy(desc(pembayaran.created_at)),
    db
      .select({ reservasi_id: ulasan.reservasi_id })
      .from(ulasan)
      .where(inArray(ulasan.reservasi_id, reservasiIds)),
  ]);

  const blokNamesGrouped = new Map<string, string[]>();
  for (const br of blokRows) {
    const arr = blokNamesGrouped.get(br.reservasi_id) ?? [];
    arr.push(br.nama_blok);
    blokNamesGrouped.set(br.reservasi_id, arr);
    nominalDpMap.set(
      br.reservasi_id,
      (nominalDpMap.get(br.reservasi_id) ?? 0) + Number(br.nominal_dp)
    );
  }
  for (const [resId, names] of blokNamesGrouped.entries()) {
    blokListMap.set(resId, names.join(', '));
  }

  for (const pr of payRows) {
    if (pr.jenis_pembayaran === 'DP' && !statusDpMap.has(pr.reservasi_id)) {
      statusDpMap.set(pr.reservasi_id, pr.status);
    } else if (
      pr.jenis_pembayaran === 'Pelunasan' &&
      !statusPelunasanMap.has(pr.reservasi_id)
    ) {
      statusPelunasanMap.set(pr.reservasi_id, pr.status);
    }
  }

  for (const rv of revRows) {
    reviewSet.add(rv.reservasi_id);
  }

  return { blokListMap, nominalDpMap, statusDpMap, statusPelunasanMap, reviewSet };
}

export const reservasiRepository = {
  async getReservationSettings(): Promise<{
    jam_buka: string;
    jam_tutup: string;
    durasi_slot_jam: number;
    batas_waktu_dp_menit: number;
    batas_submit_menu_hari: number;
    whatsapp_admin: string;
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
          'jam_buka',
          'jam_tutup',
          'durasi_slot_jam',
          'batas_waktu_dp_menit',
          'batas_submit_menu_hari',
          'whatsapp_admin',
        ])
      );

    const map: Record<string, string> = {};
    for (const r of rows) {
      map[r.setting_key] = r.setting_value;
    }

    const durasi = Number.parseInt(map.durasi_slot_jam || '3', 10);
    const dpMenit = Number.parseInt(map.batas_waktu_dp_menit || '10', 10);
    const menuHari = Number.parseInt(map.batas_submit_menu_hari || '1', 10);

    return {
      jam_buka: map.jam_buka || '10:00',
      jam_tutup: map.jam_tutup || '22:00',
      durasi_slot_jam: Number.isNaN(durasi) || durasi <= 0 ? 3 : durasi,
      batas_waktu_dp_menit: Number.isNaN(dpMenit) || dpMenit <= 0 ? 10 : dpMenit,
      batas_submit_menu_hari: Number.isNaN(menuHari) || menuHari < 0 ? 1 : menuHari,
      whatsapp_admin: map.whatsapp_admin || '',
    };
  },

  /**
   * E11 — Buat reservasi reguler secara atomik dengan isolasi SERIALIZABLE.
   */
  async createRegularReservation(
    params: {
      userId: string;
      jadwalReservasi: Date;
      jadwalSelesai: Date;
      jumlahTamu: number;
      blokIds: string[];
      batasPenahanan: Date;
    },
    actor: AuditActor
  ): Promise<{
    reservasi: ReservasiRow;
    blocks: ReservasiBlokInfo[];
    nominalDp: number;
  }> {
    const db = await getDb();

    return db.transaction(
      async (tx) => {
        // 1. Kunci baris blok yang dipilih secara atomik
        const lockedBlocks = await tx
          .select({
            blok_id: blokmeja.blok_id,
            nama_blok: blokmeja.nama_blok,
            kapasitas: blokmeja.kapasitas,
            nominal_dp: blokmeja.nominal_dp,
            deskripsi: blokmeja.deskripsi,
          })
          .from(blokmeja)
          .where(and(inArray(blokmeja.blok_id, params.blokIds), eq(blokmeja.is_active, true)));

        if (lockedBlocks.length !== params.blokIds.length) {
          throw new ServiceError(
            404,
            'ERR-DATA-01',
            'Salah satu blok yang dipilih tidak ditemukan atau tidak aktif.'
          );
        }

        // 2. Validasi aturan kapasitas blok (cukup, minimal 50% terisi, dan tidak ada blok berlebih)
        const totalKapasitas = lockedBlocks.reduce((sum, b) => sum + b.kapasitas, 0);
        if (params.jumlahTamu > totalKapasitas) {
          throw new ServiceError(
            422,
            'ERR-VAL-02',
            `Total kapasitas blok terpilih (${totalKapasitas} orang) belum mencukupi untuk ${params.jumlahTamu} tamu.`,
            'blok_ids'
          );
        }

        const minimalTamu = Math.ceil(totalKapasitas * 0.5);
        if (params.jumlahTamu * 2 < totalKapasitas) {
          throw new ServiceError(
            422,
            'ERR-VAL-02',
            `Jumlah tamu (${params.jumlahTamu} orang) minimal harus 50% dari total kapasitas blok terpilih (minimal ${minimalTamu} orang untuk kapasitas ${totalKapasitas} orang).`,
            'jumlah_tamu'
          );
        }

        if (lockedBlocks.length > 1) {
          const kapasitasTerkecil = Math.min(...lockedBlocks.map((b) => b.kapasitas));
          if (totalKapasitas - kapasitasTerkecil >= params.jumlahTamu) {
            throw new ServiceError(
              422,
              'ERR-VAL-02',
              `Penambahan blok tidak diperbolehkan karena kapasitas sudah mencukupi ${params.jumlahTamu} tamu tanpa perlu memilih seluruh blok tersebut.`,
              'blok_ids'
            );
          }
        }
        
        // 3. Cek ulang bentrok jadwal secara atomik pada slot [jadwalReservasi, jadwalSelesai)
        const conflictResult = await tx
          .select({ cnt: count() })
          .from(reservasiBlok)
          .innerJoin(reservasi, eq(reservasi.reservasi_id, reservasiBlok.reservasi_id))
          .where(
            and(
              inArray(reservasiBlok.blok_id, params.blokIds),
              inArray(reservasiBlok.status_penahanan, ['Ditahan', 'Terpakai']),
              inArray(reservasi.status_reservasi, [
                'MenungguPembayaran',
                'MenungguVerifikasi',
                'Terkonfirmasi',
              ]),
              or(
                ne(reservasi.status_reservasi, 'MenungguPembayaran'),
                gt(reservasi.batas_penahanan, sql`SYSDATETIMEOFFSET()`)
              ),
              lt(reservasi.jadwal_reservasi, params.jadwalSelesai),
              gt(reservasi.jadwal_selesai, params.jadwalReservasi)
            )
          );

        if (Number(conflictResult[0]?.cnt ?? 0) > 0) {
          throw new ServiceError(
            409,
            'ERR-RES-02',
            'Blok baru saja dipesan, silakan pilih blok lain.'
          );
        }

        // 4. Insert reservasi baru
        const resInserted = await tx
          .insert(reservasi)
          .output()
          .values({
            user_id: params.userId,
            jadwal_reservasi: params.jadwalReservasi,
            jadwal_selesai: params.jadwalSelesai,
            jenis_layanan: 'Reguler',
            jenis_acara: 'Basic',
            status_reservasi: 'MenungguPembayaran',
            jumlah_tamu: params.jumlahTamu,
            batas_penahanan: params.batasPenahanan,
          });

        const newReservasi = resInserted[0];

        // 5. Insert reservasi_blok & update status_ketersediaan blokmeja
        for (const block of lockedBlocks) {
          await tx.insert(reservasiBlok).values({
            reservasi_id: newReservasi.reservasi_id,
            blok_id: block.blok_id,
            status_penahanan: 'Ditahan',
          });

          await tx
            .update(blokmeja)
            .set({
              status_ketersediaan: 'Waiting',
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .where(eq(blokmeja.blok_id, block.blok_id));
        }

        // 6. Catat riwayat status awal
        await tx.insert(reservasiStatusHistory).values({
          reservasi_id: newReservasi.reservasi_id,
          status_lama: null,
          status_baru: 'MenungguPembayaran',
          diubah_oleh: params.userId,
        });

        // 7. Catat audit log
        await insertAuditLogInTx(tx, {
          actor,
          actionType: 'INSERT',
          resourceType: 'reservasi',
          resourceId: newReservasi.reservasi_id,
          oldValues: null,
          newValues: {
            ...newReservasi,
            blok_ids: params.blokIds,
          },
        });

        const nominalDp = lockedBlocks.reduce((sum, b) => sum + Number(b.nominal_dp), 0);
        return {
          reservasi: newReservasi,
          blocks: lockedBlocks,
          nominalDp,
        };
      },
      { isolationLevel: 'serializable' }
    );
  },

  /**
   * E12 — Daftar reservasi milik user
   */
  async listByUser(filter: {
    userId: string;
    status?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: ReservasiListRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [eq(reservasi.user_id, filter.userId)];

    if (filter.status) {
      conditions.push(sql`LOWER(${reservasi.status_reservasi}) = LOWER(${filter.status})`);
    }

    const whereCond = and(...conditions);

    const countRes = await db.select({ total: count() }).from(reservasi).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const baseRows = await db
      .select()
      .from(reservasi)
      .where(whereCond)
      .orderBy(desc(reservasi.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    const enriched = await enrichReservationList(
      db,
      baseRows.map((r) => r.reservasi_id)
    );

    const rows: ReservasiListRow[] = baseRows.map((r) => ({
      ...r,
      blok_list: enriched.blokListMap.get(r.reservasi_id) ?? null,
      status_dp: enriched.statusDpMap.get(r.reservasi_id) ?? null,
      status_pelunasan: enriched.statusPelunasanMap.get(r.reservasi_id) ?? null,
      has_review: enriched.reviewSet.has(r.reservasi_id),
    }));

    return { rows, total };
  },

  /**
   * E13 & E14 — Ambil detail lengkap satu reservasi beserta relasinya
   */
  async findDetailById(reservasiId: string): Promise<{
    reservasi: ReservasiRow;
    blocks: ReservasiBlokInfo[];
    payments: ReservasiPaymentInfo[];
    orders: ReservasiOrderInfo[];
    history: ReservasiHistoryInfo[];
    review: { rating: number; komentar: string | null; created_at: Date } | null;
  } | null> {
    const db = await getDb();

    const resRows = await db
      .select({
        reservasi_id: reservasi.reservasi_id,
        user_id: reservasi.user_id,
        dibuat_oleh: reservasi.dibuat_oleh,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        jadwal_selesai: reservasi.jadwal_selesai,
        jenis_layanan: reservasi.jenis_layanan,
        jenis_acara: reservasi.jenis_acara,
        status_reservasi: reservasi.status_reservasi,
        jumlah_tamu: reservasi.jumlah_tamu,
        batas_penahanan: reservasi.batas_penahanan,
        created_at: reservasi.created_at,
        updated_at: reservasi.updated_at,
        nama_pemesan: users.full_name,
        no_whatsapp: users.phone_number,
        email_pemesan: users.email,
      })
      .from(reservasi)
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(eq(reservasi.reservasi_id, reservasiId));

    const resRow = resRows[0];
    if (!resRow) return null;

    const [blocks, payments, rawOrders, history, revRows] = await Promise.all([
      db
        .select({
          blok_id: blokmeja.blok_id,
          nama_blok: blokmeja.nama_blok,
          kapasitas: blokmeja.kapasitas,
          nominal_dp: blokmeja.nominal_dp,
          deskripsi: blokmeja.deskripsi,
          status_penahanan: reservasiBlok.status_penahanan,
        })
        .from(reservasiBlok)
        .innerJoin(blokmeja, eq(blokmeja.blok_id, reservasiBlok.blok_id))
        .where(eq(reservasiBlok.reservasi_id, reservasiId))
        .orderBy(asc(blokmeja.nama_blok)),
      db
        .select({
          payment_id: pembayaran.payment_id,
          jenis_pembayaran: pembayaran.jenis_pembayaran,
          metode_pembayaran: pembayaran.metode_pembayaran,
          bank: pembayaran.bank,
          nominal: pembayaran.nominal,
          kode_va: pembayaran.kode_va,
          status: pembayaran.status,
          waktu_kadaluarsa: pembayaran.waktu_kadaluarsa,
          paid_at: pembayaran.paid_at,
        })
        .from(pembayaran)
        .where(eq(pembayaran.reservasi_id, reservasiId))
        .orderBy(desc(pembayaran.created_at)),
      db
        .select({
          order_detail_id: detailPesanan.order_detail_id,
          menu_id: detailPesanan.menu_id,
          menu_nama: menus.nama_menu,
          nama_menu_request: detailPesanan.nama_menu_request,
          catatan_request: detailPesanan.catatan_request,
          jumlah_porsi: detailPesanan.jumlah_porsi,
          harga_satuan: detailPesanan.harga_satuan,
          subtotal: detailPesanan.subtotal,
          status_item: detailPesanan.status_item,
          catatan_admin: detailPesanan.catatan_admin,
        })
        .from(detailPesanan)
        .leftJoin(menus, eq(menus.menu_id, detailPesanan.menu_id))
        .where(eq(detailPesanan.reservasi_id, reservasiId))
        .orderBy(asc(detailPesanan.created_at)),
      db
        .select({
          history_id: reservasiStatusHistory.history_id,
          status_lama: reservasiStatusHistory.status_lama,
          status_baru: reservasiStatusHistory.status_baru,
          diubah_oleh: reservasiStatusHistory.diubah_oleh,
          created_at: reservasiStatusHistory.created_at,
        })
        .from(reservasiStatusHistory)
        .where(eq(reservasiStatusHistory.reservasi_id, reservasiId))
        .orderBy(asc(reservasiStatusHistory.created_at)),
      db
        .select({
          rating: ulasan.rating,
          komentar: ulasan.komentar,
          created_at: ulasan.created_at,
        })
        .from(ulasan)
        .where(eq(ulasan.reservasi_id, reservasiId)),
    ]);

    const orders: ReservasiOrderInfo[] = rawOrders.map((o) => ({
      order_detail_id: o.order_detail_id,
      menu_id: o.menu_id,
      nama_menu: o.menu_nama ?? o.nama_menu_request ?? '',
      nama_menu_request: o.nama_menu_request,
      catatan_request: o.catatan_request,
      jumlah_porsi: o.jumlah_porsi,
      harga_satuan: o.harga_satuan,
      subtotal: o.subtotal,
      status_item: o.status_item,
      catatan_admin: o.catatan_admin,
    }));

    return {
      reservasi: resRow,
      blocks,
      payments,
      orders,
      history,
      review: revRows[0] ?? null,
    };
  },

  /**
   * E26 & E27 — Daftar reservasi untuk Admin/Manajer (aktif urut terdekat, riwayat urut terbaru)
   */
  async listAdmin(filter: {
    mode: 'all' | 'active' | 'history';
    tanggal?: string;
    namaPelanggan?: string;
    status?: string;
    hasPreorder?: boolean;
    offset: number;
    perPage: number;
  }): Promise<{
    rows: Array<
      ReservasiListRow & {
        nama_customer: string;
        no_whatsapp: string;
        nominal_dp: number;
      }
    >;
    total: number;
  }> {
    const db = await getDb();
    const conditions: SQL[] = [];

    if (filter.mode === 'active') {
      conditions.push(
        inArray(reservasi.status_reservasi, [
          'MenungguPembayaran',
          'MenungguVerifikasi',
          'Terkonfirmasi',
        ])
      );
    } else if (filter.mode === 'history') {
      conditions.push(
        inArray(reservasi.status_reservasi, ['Selesai', 'Dibatalkan', 'Ditolak', 'Kadaluarsa'])
      );
    }

    if (filter.tanggal) {
      conditions.push(
        sql`CAST(${reservasi.jadwal_reservasi} AS DATE) = CAST(${filter.tanggal} AS DATE)`
      );
    }
    if (filter.namaPelanggan) {
      conditions.push(like(users.full_name, `%${filter.namaPelanggan}%`));
    }
    if (filter.status) {
      conditions.push(sql`LOWER(${reservasi.status_reservasi}) = LOWER(${filter.status})`);
    }
    if (filter.hasPreorder !== undefined) {
      const preorderSubquery = db
        .select({ id: detailPesanan.order_detail_id })
        .from(detailPesanan)
        .where(
          and(
            eq(detailPesanan.reservasi_id, reservasi.reservasi_id),
            ne(detailPesanan.status_item, 'Dibatalkan')
          )
        );
      conditions.push(
        filter.hasPreorder ? exists(preorderSubquery) : notExists(preorderSubquery)
      );
    }

    const whereCond = conditions.length > 0 ? and(...conditions) : undefined;

    const countRes = await db
      .select({ total: count() })
      .from(reservasi)
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const baseRows = await db
      .select({
        reservasi_id: reservasi.reservasi_id,
        user_id: reservasi.user_id,
        dibuat_oleh: reservasi.dibuat_oleh,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        jadwal_selesai: reservasi.jadwal_selesai,
        jenis_layanan: reservasi.jenis_layanan,
        jenis_acara: reservasi.jenis_acara,
        status_reservasi: reservasi.status_reservasi,
        jumlah_tamu: reservasi.jumlah_tamu,
        batas_penahanan: reservasi.batas_penahanan,
        created_at: reservasi.created_at,
        updated_at: reservasi.updated_at,
        nama_customer: users.full_name,
        no_whatsapp: users.phone_number,
      })
      .from(reservasi)
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(whereCond)
      .orderBy(
        filter.mode === 'active'
          ? asc(reservasi.jadwal_reservasi)
          : desc(reservasi.jadwal_reservasi)
      )
      .offset(filter.offset)
      .fetch(filter.perPage);

    const enriched = await enrichReservationList(
      db,
      baseRows.map((r) => r.reservasi_id)
    );

    const rows = baseRows.map((r) => ({
      ...r,
      blok_list: enriched.blokListMap.get(r.reservasi_id) ?? null,
      nominal_dp: enriched.nominalDpMap.get(r.reservasi_id) ?? 0,
      status_dp: enriched.statusDpMap.get(r.reservasi_id) ?? null,
      status_pelunasan: enriched.statusPelunasanMap.get(r.reservasi_id) ?? null,
      has_review: enriched.reviewSet.has(r.reservasi_id),
    }));

    return { rows, total };
  },

  /**
   * E29 — Input reservasi layanan khusus oleh Admin secara atomik.
   */
  async createSpecialReservation(
    params: {
      adminId: string;
      namaPemesan: string;
      nomorWhatsapp: string;
      emailPemesan?: string;
      jenisAcara: string;
      jadwalReservasi: Date;
      jadwalSelesai: Date;
      jumlahTamu: number;
      blokIds: string[];
      batasPenahanan: Date;
      statusPembayaran: 'belum' | 'dp' | 'lunas';
      pesananMenu: Array<{
        menu_id?: string;
        nama_menu?: string;
        jumlah_porsi: number;
        harga_satuan?: number;
        keterangan?: string;
      }>;
    },
    actor: AuditActor
  ): Promise<{ reservasi: ReservasiRow; blocks: ReservasiBlokInfo[] }> {
    const db = await getDb();

    return db.transaction(
      async (tx) => {
        // 1. Kunci blok yang dipilih
        const lockedBlocks = await tx
          .select({
            blok_id: blokmeja.blok_id,
            nama_blok: blokmeja.nama_blok,
            kapasitas: blokmeja.kapasitas,
            nominal_dp: blokmeja.nominal_dp,
            deskripsi: blokmeja.deskripsi,
          })
          .from(blokmeja)
          .where(and(inArray(blokmeja.blok_id, params.blokIds), eq(blokmeja.is_active, true)));

        if (lockedBlocks.length !== params.blokIds.length) {
          throw new ServiceError(
            404,
            'ERR-DATA-01',
            'Salah satu blok yang dipilih tidak ditemukan atau tidak aktif.'
          );
        }

        const totalKapasitas = lockedBlocks.reduce((sum, b) => sum + b.kapasitas, 0);
        if (params.jumlahTamu > totalKapasitas) {
          throw new ServiceError(
            422,
            'ERR-VAL-02',
            `Jumlah tamu (${params.jumlahTamu}) melebihi total kapasitas blok terpilih (${totalKapasitas}).`,
            'jumlah_tamu'
          );
        }

        // 2. Cek bentrok jadwal
        const conflictResult = await tx
          .select({ cnt: count() })
          .from(reservasiBlok)
          .innerJoin(reservasi, eq(reservasi.reservasi_id, reservasiBlok.reservasi_id))
          .where(
            and(
              inArray(reservasiBlok.blok_id, params.blokIds),
              inArray(reservasiBlok.status_penahanan, ['Ditahan', 'Terpakai']),
              inArray(reservasi.status_reservasi, [
                'MenungguPembayaran',
                'MenungguVerifikasi',
                'Terkonfirmasi',
              ]),
              or(
                ne(reservasi.status_reservasi, 'MenungguPembayaran'),
                gt(reservasi.batas_penahanan, sql`SYSDATETIMEOFFSET()`)
              ),
              lt(reservasi.jadwal_reservasi, params.jadwalSelesai),
              gt(reservasi.jadwal_selesai, params.jadwalReservasi)
            )
          );

        if (Number(conflictResult[0]?.cnt ?? 0) > 0) {
          throw new ServiceError(
            409,
            'ERR-RES-02',
            'Blok tidak tersedia pada jadwal tersebut.'
          );
        }

        // 3. Cari atau buat akun Customer berdasarkan WA / Email
        const userCond = params.emailPemesan
          ? or(
              eq(users.phone_number, params.nomorWhatsapp),
              sql`LOWER(${users.email}) = ${params.emailPemesan.toLowerCase()}`
            )
          : eq(users.phone_number, params.nomorWhatsapp);

        const existingUserRes = await tx
          .select({ user_id: users.user_id })
          .top(1)
          .from(users)
          .where(userCond);

        let customerId = existingUserRes[0]?.user_id;
        if (!customerId) {
          const roleRes = await tx
            .select({ role_id: roles.role_id })
            .from(roles)
            .where(sql`LOWER(${roles.role_name}) = 'customer'`);
          const customerRoleId = roleRes[0]?.role_id;
          if (!customerRoleId) {
            throw new Error('Role Customer tidak ditemukan.');
          }

          const placeholderEmail =
            params.emailPemesan?.toLowerCase() ||
            `khusus-${crypto.randomUUID().slice(0, 8)}@guest.mazaya.local`;
          const randomHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 12);

          const createdUser = await tx
            .insert(users)
            .output({ user_id: users.user_id })
            .values({
              role_id: customerRoleId,
              full_name: params.namaPemesan,
              email: placeholderEmail,
              phone_number: params.nomorWhatsapp,
              password_hash: randomHash,
              is_active: true,
            });
          customerId = createdUser[0].user_id;
        }

        // 4. Simpan reservasi khusus
        const isConfirmed =
          params.statusPembayaran === 'dp' || params.statusPembayaran === 'lunas';
        const statusReservasi = isConfirmed ? 'Terkonfirmasi' : 'MenungguPembayaran';

        const resInserted = await tx
          .insert(reservasi)
          .output()
          .values({
            user_id: customerId,
            dibuat_oleh: params.adminId,
            jadwal_reservasi: params.jadwalReservasi,
            jadwal_selesai: params.jadwalSelesai,
            jenis_layanan: 'Khusus',
            jenis_acara: params.jenisAcara,
            status_reservasi: statusReservasi,
            jumlah_tamu: params.jumlahTamu,
            batas_penahanan: isConfirmed ? null : params.batasPenahanan,
          });
        const newReservasi = resInserted[0];

        // 5. Simpan reservasi_blok & update blokmeja
        const penahananStatus = isConfirmed ? 'Terpakai' : 'Ditahan';
        const blokStatus = isConfirmed ? 'Terisi' : 'Waiting';

        for (const block of lockedBlocks) {
          await tx.insert(reservasiBlok).values({
            reservasi_id: newReservasi.reservasi_id,
            blok_id: block.blok_id,
            status_penahanan: penahananStatus,
          });

          await tx
            .update(blokmeja)
            .set({
              status_ketersediaan: blokStatus,
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .where(eq(blokmeja.blok_id, block.blok_id));
        }

        // 6. Simpan pesanan menu (bila diisi Admin)
        let totalMenu = 0;
        for (const item of params.pesananMenu) {
          let hargaSatuan = item.harga_satuan ?? 0;
          let menuId: string | null = null;
          let namaMenuReq: string | null = null;

          if (item.menu_id) {
            const mRes = await tx
              .select({ menu_id: menus.menu_id, harga: menus.harga })
              .from(menus)
              .where(and(eq(menus.menu_id, item.menu_id), eq(menus.is_active, true)));
            const menuRow = mRes[0];
            if (!menuRow) {
              throw new ServiceError(
                404,
                'ERR-DATA-01',
                `Menu (${item.menu_id}) tidak ditemukan.`
              );
            }
            menuId = menuRow.menu_id;
            hargaSatuan = item.harga_satuan ?? Number(menuRow.harga);
          } else {
            namaMenuReq = item.nama_menu || 'Menu Khusus';
          }

          const subtotal = hargaSatuan * item.jumlah_porsi;
          totalMenu += subtotal;

          await tx.insert(detailPesanan).values({
            reservasi_id: newReservasi.reservasi_id,
            menu_id: menuId,
            decided_by: menuId ? null : params.adminId,
            nama_menu_request: namaMenuReq,
            catatan_request: item.keterangan || null,
            jumlah_porsi: item.jumlah_porsi,
            harga_satuan: hargaSatuan,
            subtotal,
            status_item: 'Diterima',
          });
        }

        // 7. Jika status_pembayaran = dp atau lunas, catat pembayaran terkonfirmasi
        const totalDp = lockedBlocks.reduce((sum, b) => sum + Number(b.nominal_dp), 0);
        if (isConfirmed) {
          await tx.insert(pembayaran).values({
            reservasi_id: newReservasi.reservasi_id,
            verified_by: params.adminId,
            jenis_pembayaran: 'DP',
            metode_pembayaran: 'ManualTransfer',
            nominal: totalDp,
            status: 'Terkonfirmasi',
            waktu_kadaluarsa: sql`SYSDATETIMEOFFSET()`,
            paid_at: sql`SYSDATETIMEOFFSET()`,
            catatan_verifikasi: 'Dicatat langsung oleh Admin (Layanan Khusus)',
          });
        }

        if (params.statusPembayaran === 'lunas' && totalMenu > 0) {
          await tx.insert(pembayaran).values({
            reservasi_id: newReservasi.reservasi_id,
            verified_by: params.adminId,
            jenis_pembayaran: 'Pelunasan',
            metode_pembayaran: 'ManualTransfer',
            nominal: totalMenu,
            status: 'Terkonfirmasi',
            waktu_kadaluarsa: sql`SYSDATETIMEOFFSET()`,
            paid_at: sql`SYSDATETIMEOFFSET()`,
            catatan_verifikasi: 'Dicatat lunas oleh Admin (Layanan Khusus)',
          });
        }

        // 8. Riwayat status & audit log
        await tx.insert(reservasiStatusHistory).values({
          reservasi_id: newReservasi.reservasi_id,
          status_lama: null,
          status_baru: statusReservasi,
          diubah_oleh: params.adminId,
        });

        await insertAuditLogInTx(tx, {
          actor,
          actionType: 'INSERT',
          resourceType: 'reservasi',
          resourceId: newReservasi.reservasi_id,
          oldValues: null,
          newValues: { ...newReservasi, blok_ids: params.blokIds },
        });

        return { reservasi: newReservasi, blocks: lockedBlocks };
      },
      { isolationLevel: 'serializable' }
    );
  },
};
