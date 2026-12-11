import { and, asc, count, eq, inArray, like, ne, sql, type SQL } from 'drizzle-orm';
import { getDb, menus, reservasi, detailPesanan } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';

export interface MenuRow {
  menu_id: string;
  nama_menu: string;
  kategori_menu: string;
  harga: number;
  is_available: boolean;
  minimal_porsi: number;
  deskripsi: string | null;
  link_foto_menu: string | null;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
}

export const menuRepository = {
  async findReservationStatusForUser(
    reservasiId: string
  ): Promise<{ user_id: string; status_reservasi: string } | null> {
    const db = await getDb();
    const rows = await db
      .select({
        user_id: reservasi.user_id,
        status_reservasi: reservasi.status_reservasi,
      })
      .from(reservasi)
      .where(eq(reservasi.reservasi_id, reservasiId));
    return rows[0] ?? null;
  },

  async listAllActiveCatalog(filter: {
    kategori?: string;
    search?: string;
  }): Promise<MenuRow[]> {
    const db = await getDb();
    const conditions: SQL[] = [eq(menus.is_active, true), ne(menus.kategori_menu, 'Request')];

    if (filter.kategori) {
      conditions.push(sql`LOWER(${menus.kategori_menu}) = LOWER(${filter.kategori})`);
    }
    if (filter.search) {
      conditions.push(like(menus.nama_menu, `%${filter.search}%`));
    }

    return db
      .select()
      .from(menus)
      .where(and(...conditions))
      .orderBy(asc(menus.kategori_menu), asc(menus.nama_menu));
  },

  async listPublic(filter: {
    kategori?: string;
    search?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: MenuRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [eq(menus.is_active, true), ne(menus.kategori_menu, 'Request')];

    if (filter.kategori) {
      conditions.push(sql`LOWER(${menus.kategori_menu}) = LOWER(${filter.kategori})`);
    }
    if (filter.search) {
      conditions.push(like(menus.nama_menu, `%${filter.search}%`));
    }

    const whereCond = and(...conditions);

    const countRes = await db.select({ total: count() }).from(menus).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select()
      .from(menus)
      .where(whereCond)
      .orderBy(asc(menus.kategori_menu), asc(menus.nama_menu))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows, total };
  },

  async listAdmin(filter: {
    kategori?: string;
    tersedia?: boolean;
    search?: string;
    includeInactive: boolean;
    offset: number;
    perPage: number;
  }): Promise<{ rows: MenuRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [];

    if (!filter.includeInactive) {
      conditions.push(eq(menus.is_active, true));
    }
    if (filter.kategori) {
      conditions.push(sql`LOWER(${menus.kategori_menu}) = LOWER(${filter.kategori})`);
    }
    if (filter.tersedia !== undefined) {
      conditions.push(eq(menus.is_available, filter.tersedia));
    }
    if (filter.search) {
      conditions.push(like(menus.nama_menu, `%${filter.search}%`));
    }

    const whereCond = conditions.length > 0 ? and(...conditions) : undefined;

    const countRes = await db.select({ total: count() }).from(menus).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select()
      .from(menus)
      .where(whereCond)
      .orderBy(asc(menus.kategori_menu), asc(menus.nama_menu))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows, total };
  },

  async findById(menuId: string): Promise<MenuRow | null> {
    const db = await getDb();
    const rows = await db.select().from(menus).where(eq(menus.menu_id, menuId));
    return rows[0] ?? null;
  },

  async findByName(namaMenu: string, excludeId?: string): Promise<MenuRow | null> {
    const db = await getDb();
    const conditions: SQL[] = [sql`LOWER(${menus.nama_menu}) = LOWER(${namaMenu})`];
    if (excludeId) {
      conditions.push(ne(menus.menu_id, excludeId));
    }
    const rows = await db
      .select()
      .from(menus)
      .where(and(...conditions));
    return rows[0] ?? null;
  },

  async hasActiveReservation(menuId: string): Promise<boolean> {
    const db = await getDb();
    const result = await db
      .select({ cnt: count() })
      .from(detailPesanan)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, detailPesanan.reservasi_id))
      .where(
        and(
          eq(detailPesanan.menu_id, menuId),
          inArray(detailPesanan.status_item, ['Diajukan', 'Diterima']),
          inArray(reservasi.status_reservasi, [
            'MenungguPembayaran',
            'MenungguVerifikasi',
            'Terkonfirmasi',
          ])
        )
      );
    return Number(result[0]?.cnt ?? 0) > 0;
  },

  async create(
    data: {
      nama_menu: string;
      kategori_menu: string;
      harga: number;
      is_available: boolean;
      minimal_porsi: number;
      deskripsi: string | null;
      link_foto_menu: string | null;
    },
    actor: AuditActor
  ): Promise<MenuRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const inserted = await tx
        .insert(menus)
        .output()
        .values({
          nama_menu: data.nama_menu,
          kategori_menu: data.kategori_menu,
          harga: data.harga,
          is_available: data.is_available,
          minimal_porsi: data.minimal_porsi,
          deskripsi: data.deskripsi,
          link_foto_menu: data.link_foto_menu,
        });

      const row = inserted[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'INSERT',
        resourceType: 'menus',
        resourceId: row.menu_id,
        oldValues: null,
        newValues: row,
      });

      return row;
    });
  },

  async update(
    menuId: string,
    oldRow: MenuRow,
    data: {
      nama_menu: string;
      kategori_menu: string;
      harga: number;
      is_available: boolean;
      minimal_porsi: number;
      deskripsi: string | null;
      link_foto_menu: string | null;
    },
    actor: AuditActor
  ): Promise<MenuRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(menus)
        .set({
          nama_menu: data.nama_menu,
          kategori_menu: data.kategori_menu,
          harga: data.harga,
          is_available: data.is_available,
          minimal_porsi: data.minimal_porsi,
          deskripsi: data.deskripsi,
          link_foto_menu: data.link_foto_menu,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(menus.menu_id, menuId));

      const newRow = updated[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'menus',
        resourceId: menuId,
        oldValues: oldRow,
        newValues: newRow,
      });

      return newRow;
    });
  },

  async reactivate(
    menuId: string,
    oldRow: MenuRow,
    data: {
      nama_menu: string;
      kategori_menu: string;
      harga: number;
      is_available: boolean;
      minimal_porsi: number;
      deskripsi: string | null;
      link_foto_menu: string | null;
    },
    actor: AuditActor
  ): Promise<MenuRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(menus)
        .set({
          nama_menu: data.nama_menu,
          kategori_menu: data.kategori_menu,
          harga: data.harga,
          is_available: data.is_available,
          minimal_porsi: data.minimal_porsi,
          deskripsi: data.deskripsi,
          link_foto_menu: data.link_foto_menu,
          is_active: true,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(menus.menu_id, menuId));

      const newRow = updated[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'menus',
        resourceId: menuId,
        oldValues: oldRow,
        newValues: newRow,
      });

      return newRow;
    });
  },

  async softDelete(menuId: string, oldRow: MenuRow, actor: AuditActor): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(menus)
        .set({
          is_active: false,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(menus.menu_id, menuId));

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'DELETE',
        resourceType: 'menus',
        resourceId: menuId,
        oldValues: oldRow,
        newValues: updated[0] ?? null,
      });
    });
  },
};
