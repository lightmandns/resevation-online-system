import { and, asc, count, desc, eq, inArray, isNull, sql, type SQL } from 'drizzle-orm';
import {
  getDb,
  systemSettings,
  reservasi,
  users,
  roles,
  menus,
  detailPesanan,
  notifikasi,
  pembayaran,
} from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';
import { ServiceError } from '../utils/errors.js';

export interface OrderDetailRow {
  order_detail_id: string;
  reservasi_id: string;
  menu_id: string | null;
  decided_by: string | null;
  nama_menu: string;
  nama_menu_request: string | null;
  catatan_request: string | null;
  jumlah_porsi: number;
  harga_satuan: number | null;
  subtotal: number | null;
  status_item: string;
  catatan_admin: string | null;
  created_at: Date;
}

export interface AdminMenuRequestRow extends OrderDetailRow {
  nama_pemesan: string;
  no_whatsapp: string;
  jadwal_reservasi: Date;
  status_reservasi: string;
}

export interface OrderReservationContext {
  reservasi_id: string;
  user_id: string;
  jadwal_reservasi: Date;
  status_reservasi: string;
  nama_pemesan: string;
}

export const pesananRepository = {
  async getOrderSettings(): Promise<{
    min_porsi_request: number;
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
        inArray(systemSettings.setting_key, ['min_porsi_request', 'batas_submit_menu_hari'])
      );

    const map: Record<string, string> = {};
    for (const r of rows) map[r.setting_key] = r.setting_value;

    const minPorsi = Number.parseInt(map.min_porsi_request || '20', 10);
    const batasHari = Number.parseInt(map.batas_submit_menu_hari || '1', 10);

    return {
      min_porsi_request: Number.isNaN(minPorsi) || minPorsi < 1 ? 20 : minPorsi,
      batas_submit_menu_hari: Number.isNaN(batasHari) || batasHari < 0 ? 1 : batasHari,
    };
  },

  async findReservationContext(reservasiId: string): Promise<OrderReservationContext | null> {
    const db = await getDb();
    const rows = await db
      .select({
        reservasi_id: reservasi.reservasi_id,
        user_id: reservasi.user_id,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        status_reservasi: reservasi.status_reservasi,
        nama_pemesan: users.full_name,
      })
      .from(reservasi)
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(eq(reservasi.reservasi_id, reservasiId));
    return rows[0] ?? null;
  },

  async hasConfirmedPelunasan(reservasiId: string): Promise<boolean> {
    const db = await getDb();
    const result = await db
      .select({ cnt: count() })
      .from(pembayaran)
      .where(
        and(
          eq(pembayaran.reservasi_id, reservasiId),
          eq(pembayaran.jenis_pembayaran, 'Pelunasan'),
          eq(pembayaran.status, 'Terkonfirmasi')
        )
      );
    return Number(result[0]?.cnt ?? 0) > 0;
  },

  /**
   * E22 — Simpan pesanan menu katalog & menu request dalam satu transaksi atomik.
   */
  async createOrders(
    params: {
      reservasiId: string;
      namaPemesan: string;
      catalogItems: Array<{ menu_id: string; jumlah_porsi: number }>;
      requestItems: Array<{ nama_menu: string; deskripsi: string; jumlah_porsi: number }>;
    },
    actor: AuditActor
  ): Promise<OrderDetailRow[]> {
    const db = await getDb();

    await db.transaction(async (tx) => {
      // 1. Proses menu katalog
      for (const item of params.catalogItems) {
        const menuRes = await tx
          .select({
            menu_id: menus.menu_id,
            nama_menu: menus.nama_menu,
            kategori_menu: menus.kategori_menu,
            harga: menus.harga,
            is_available: menus.is_available,
            minimal_porsi: menus.minimal_porsi,
            is_active: menus.is_active,
          })
          .from(menus)
          .where(and(eq(menus.menu_id, item.menu_id), eq(menus.is_active, true)));

        const menu = menuRes[0];
        if (!menu) {
          throw new ServiceError(
            404,
            'ERR-DATA-01',
            `Menu (${item.menu_id}) tidak ditemukan atau tidak aktif.`
          );
        }

        if (!menu.is_available) {
          throw new ServiceError(
            409,
            'ERR-MENU-04',
            `Menu '${menu.nama_menu}' sedang tidak tersedia, silakan pilih menu alternatif.`
          );
        }

        if (item.jumlah_porsi < menu.minimal_porsi) {
          throw new ServiceError(
            422,
            'ERR-MENU-01',
            `Pesanan '${menu.nama_menu}' minimal ${menu.minimal_porsi} porsi.`,
            'items'
          );
        }

        // Cek duplikat menu pada reservasi yang sama
        const dupRes = await tx
          .select({ cnt: count() })
          .from(detailPesanan)
          .where(
            and(
              eq(detailPesanan.reservasi_id, params.reservasiId),
              eq(detailPesanan.menu_id, item.menu_id)
            )
          );
        if (Number(dupRes[0]?.cnt ?? 0) > 0) {
          throw new ServiceError(
            409,
            'ERR-VAL-02',
            `Menu '${menu.nama_menu}' sudah ada pada pesanan reservasi ini.`
          );
        }

        const hargaSatuan = Number(menu.harga);
        const subtotal = hargaSatuan * item.jumlah_porsi;

        const insRes = await tx
          .insert(detailPesanan)
          .output({ order_detail_id: detailPesanan.order_detail_id })
          .values({
            reservasi_id: params.reservasiId,
            menu_id: item.menu_id,
            jumlah_porsi: item.jumlah_porsi,
            harga_satuan: hargaSatuan,
            subtotal,
            status_item: 'Diterima',
          });
        const newId = insRes[0].order_detail_id;

        await insertAuditLogInTx(tx, {
          actor,
          actionType: 'INSERT',
          resourceType: 'detail_pesanan',
          resourceId: newId,
          oldValues: null,
          newValues: {
            order_detail_id: newId,
            reservasi_id: params.reservasiId,
            menu_id: item.menu_id,
            jumlah_porsi: item.jumlah_porsi,
            harga_satuan: hargaSatuan,
            subtotal,
            status_item: 'Diterima',
          },
        });
      }

      // 2. Proses menu request
      for (const reqItem of params.requestItems) {
        const insRes = await tx
          .insert(detailPesanan)
          .output({ order_detail_id: detailPesanan.order_detail_id })
          .values({
            reservasi_id: params.reservasiId,
            menu_id: null,
            nama_menu_request: reqItem.nama_menu,
            catatan_request: reqItem.deskripsi,
            jumlah_porsi: reqItem.jumlah_porsi,
            harga_satuan: null,
            subtotal: null,
            status_item: 'Diajukan',
          });
        const newId = insRes[0].order_detail_id;

        await insertAuditLogInTx(tx, {
          actor,
          actionType: 'INSERT',
          resourceType: 'detail_pesanan',
          resourceId: newId,
          oldValues: null,
          newValues: {
            order_detail_id: newId,
            reservasi_id: params.reservasiId,
            nama_menu_request: reqItem.nama_menu,
            catatan_request: reqItem.deskripsi,
            jumlah_porsi: reqItem.jumlah_porsi,
            status_item: 'Diajukan',
          },
        });
      }

      // 3. Jika ada menu request, kirim notifikasi ke semua Admin & Manajer aktif
      if (params.requestItems.length > 0) {
        const staffRows = await tx
          .select({ user_id: users.user_id })
          .from(users)
          .innerJoin(roles, eq(roles.role_id, users.role_id))
          .where(
            and(eq(users.is_active, true), inArray(roles.role_name, ['Admin', 'Manajer']))
          );

        if (staffRows.length > 0) {
          const isi = `${params.namaPemesan} mengajukan ${params.requestItems.length} menu request pada reservasi ${params.reservasiId}. Silakan tinjau dan tetapkan harga.`;
          await tx.insert(notifikasi).values(
            staffRows.map((s) => ({
              user_id: s.user_id,
              judul: 'Menu Request Baru Diajukan',
              isi,
              is_read: false,
            }))
          );
        }
      }
    });

    return this.listByReservation(params.reservasiId);
  },

  /**
   * E23 — Ambil daftar pesanan menu untuk satu reservasi
   */
  async listByReservation(reservasiId: string): Promise<OrderDetailRow[]> {
    const db = await getDb();
    const rows = await db
      .select({
        order_detail_id: detailPesanan.order_detail_id,
        reservasi_id: detailPesanan.reservasi_id,
        menu_id: detailPesanan.menu_id,
        decided_by: detailPesanan.decided_by,
        menu_nama: menus.nama_menu,
        nama_menu_request: detailPesanan.nama_menu_request,
        catatan_request: detailPesanan.catatan_request,
        jumlah_porsi: detailPesanan.jumlah_porsi,
        harga_satuan: detailPesanan.harga_satuan,
        subtotal: detailPesanan.subtotal,
        status_item: detailPesanan.status_item,
        catatan_admin: detailPesanan.catatan_admin,
        created_at: detailPesanan.created_at,
      })
      .from(detailPesanan)
      .leftJoin(menus, eq(menus.menu_id, detailPesanan.menu_id))
      .where(eq(detailPesanan.reservasi_id, reservasiId))
      .orderBy(asc(detailPesanan.created_at));

    return rows.map((r) => ({
      order_detail_id: r.order_detail_id,
      reservasi_id: r.reservasi_id,
      menu_id: r.menu_id,
      decided_by: r.decided_by,
      nama_menu: r.menu_nama ?? r.nama_menu_request ?? '',
      nama_menu_request: r.nama_menu_request,
      catatan_request: r.catatan_request,
      jumlah_porsi: r.jumlah_porsi,
      harga_satuan: r.harga_satuan,
      subtotal: r.subtotal,
      status_item: r.status_item,
      catatan_admin: r.catatan_admin,
      created_at: r.created_at,
    }));
  },

  /**
   * E55 — Daftar menu request untuk Admin (hanya menu_id IS NULL)
   */
  async listAdminMenuRequests(filter: {
    status?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: AdminMenuRequestRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [isNull(detailPesanan.menu_id)];

    if (filter.status) {
      conditions.push(sql`LOWER(${detailPesanan.status_item}) = LOWER(${filter.status})`);
    }

    const whereCond = and(...conditions);

    const countRes = await db.select({ total: count() }).from(detailPesanan).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select({
        order_detail_id: detailPesanan.order_detail_id,
        reservasi_id: detailPesanan.reservasi_id,
        menu_id: detailPesanan.menu_id,
        decided_by: detailPesanan.decided_by,
        nama_menu_request: detailPesanan.nama_menu_request,
        catatan_request: detailPesanan.catatan_request,
        jumlah_porsi: detailPesanan.jumlah_porsi,
        harga_satuan: detailPesanan.harga_satuan,
        subtotal: detailPesanan.subtotal,
        status_item: detailPesanan.status_item,
        catatan_admin: detailPesanan.catatan_admin,
        created_at: detailPesanan.created_at,
        nama_pemesan: users.full_name,
        no_whatsapp: users.phone_number,
        jadwal_reservasi: reservasi.jadwal_reservasi,
        status_reservasi: reservasi.status_reservasi,
      })
      .from(detailPesanan)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, detailPesanan.reservasi_id))
      .innerJoin(users, eq(users.user_id, reservasi.user_id))
      .where(whereCond)
      .orderBy(desc(detailPesanan.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return {
      rows: rows.map((r) => ({
        ...r,
        nama_menu: r.nama_menu_request ?? '',
      })),
      total,
    };
  },

  /**
   * E56 — Admin memutuskan menu request (TERIMA + harga_satuan, atau TOLAK + catatan)
   */
  async decideMenuRequest(params: {
    orderDetailId: string;
    adminId: string;
    keputusan: 'TERIMA' | 'TOLAK';
    hargaSatuan: number | null;
    catatan: string | null;
    actor: AuditActor;
  }): Promise<OrderDetailRow> {
    const db = await getDb();

    return db.transaction(
      async (tx) => {
        const findRes = await tx
          .select({
            order_detail_id: detailPesanan.order_detail_id,
            reservasi_id: detailPesanan.reservasi_id,
            menu_id: detailPesanan.menu_id,
            decided_by: detailPesanan.decided_by,
            nama_menu_request: detailPesanan.nama_menu_request,
            catatan_request: detailPesanan.catatan_request,
            jumlah_porsi: detailPesanan.jumlah_porsi,
            harga_satuan: detailPesanan.harga_satuan,
            subtotal: detailPesanan.subtotal,
            status_item: detailPesanan.status_item,
            catatan_admin: detailPesanan.catatan_admin,
            created_at: detailPesanan.created_at,
            customer_id: reservasi.user_id,
          })
          .from(detailPesanan)
          .innerJoin(reservasi, eq(reservasi.reservasi_id, detailPesanan.reservasi_id))
          .where(
            and(
              eq(detailPesanan.order_detail_id, params.orderDetailId),
              isNull(detailPesanan.menu_id)
            )
          );

        const existing = findRes[0];
        if (!existing) {
          throw new ServiceError(404, 'ERR-DATA-01', 'Data yang dipilih tidak ditemukan.');
        }

        if (existing.status_item !== 'Diajukan') {
          throw new ServiceError(409, 'ERR-MENU-06', 'Menu request sudah diputuskan.');
        }

        const isAccept = params.keputusan === 'TERIMA';
        const newStatus = isAccept ? 'Diterima' : 'Ditolak';
        const hargaSatuan = isAccept ? params.hargaSatuan : null;
        const subtotal =
          isAccept && hargaSatuan !== null ? hargaSatuan * existing.jumlah_porsi : null;

        const updRes = await tx
          .update(detailPesanan)
          .set({
            status_item: newStatus,
            harga_satuan: hargaSatuan,
            subtotal,
            catatan_admin: params.catatan,
            decided_by: params.adminId,
          })
          .output()
          .where(eq(detailPesanan.order_detail_id, params.orderDetailId));

        const updated = updRes[0];

        // Notifikasi ke Customer
        await tx.insert(notifikasi).values({
          user_id: existing.customer_id,
          judul: isAccept ? 'Menu Request Diterima' : 'Menu Request Ditolak',
          isi: isAccept
            ? `Menu request '${existing.nama_menu_request}' (${existing.jumlah_porsi} porsi) telah diterima dengan harga Rp ${hargaSatuan}/porsi. Silakan lanjutkan pembayaran pelunasan.`
            : `Menu request '${existing.nama_menu_request}' ditolak oleh Admin. Alasan: ${params.catatan || '-'}`,
          is_read: false,
        });

        await insertAuditLogInTx(tx, {
          actor: params.actor,
          actionType: 'UPDATE',
          resourceType: 'detail_pesanan',
          resourceId: params.orderDetailId,
          oldValues: existing,
          newValues: updated,
        });

        return {
          ...updated,
          nama_menu: existing.nama_menu_request || '',
        };
      },
      { isolationLevel: 'serializable' }
    );
  },
};
