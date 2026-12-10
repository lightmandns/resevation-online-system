import { and, asc, count, eq, gt, inArray, lt, ne, or, sql, type SQL } from 'drizzle-orm';
import { getDb, blokmeja, reservasi, reservasiBlok, systemSettings } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';

export interface BlokMejaRow {
  blok_id: string;
  nama_blok: string;
  kapasitas: number;
  nominal_dp: number;
  deskripsi: string | null;
  link_foto: string | null;
  status_ketersediaan: string;
  is_active: boolean;
  created_at: Date;
  updated_at: Date;
  terkunci?: boolean | number;
}

export interface BlokAvailabilityRow {
  blok_id: string;
  nama_blok: string;
  kapasitas: number;
  nominal_dp: number;
  deskripsi: string | null;
  link_foto: string | null;
  status_ketersediaan: string;
  is_active: boolean;
  availability_status: 'kosong' | 'terisi' | 'ditahan' | 'dinonaktifkan';
}

export const blokMejaRepository = {
  async getScheduleSettings(): Promise<{
    jam_buka: string;
    jam_tutup: string;
    durasi_slot_jam: number;
  }> {
    const db = await getDb();
    const rows = await db
      .select({
        setting_key: systemSettings.setting_key,
        setting_value: systemSettings.setting_value,
      })
      .from(systemSettings)
      .where(
        inArray(systemSettings.setting_key, ['jam_buka', 'jam_tutup', 'durasi_slot_jam'])
      );

    const map: Record<string, string> = {};
    for (const r of rows) {
      map[r.setting_key] = r.setting_value;
    }

    const durasi = Number.parseInt(map.durasi_slot_jam || '3', 10);
    return {
      jam_buka: map.jam_buka || '10:00',
      jam_tutup: map.jam_tutup || '22:00',
      durasi_slot_jam: Number.isNaN(durasi) || durasi <= 0 ? 3 : durasi,
    };
  },

  /**
   * E10 — Cek ketersediaan seluruh blok (termasuk yang dinonaktifkan admin) pada slot [jadwalMulai, jadwalSelesai)
   */
  async listAvailability(
    jadwalMulai: Date,
    jadwalSelesai: Date
  ): Promise<BlokAvailabilityRow[]> {
    const db = await getDb();

    const allBlocks = await db
      .select({
        blok_id: blokmeja.blok_id,
        nama_blok: blokmeja.nama_blok,
        kapasitas: blokmeja.kapasitas,
        nominal_dp: blokmeja.nominal_dp,
        deskripsi: blokmeja.deskripsi,
        link_foto: blokmeja.link_foto,
        status_ketersediaan: blokmeja.status_ketersediaan,
        is_active: blokmeja.is_active,
      })
      .from(blokmeja)
      .orderBy(asc(blokmeja.nama_blok));

    if (allBlocks.length === 0) return [];

    const blokIds = allBlocks.map((b) => b.blok_id);

    const overlapping = await db
      .select({
        blok_id: reservasiBlok.blok_id,
        status_penahanan: reservasiBlok.status_penahanan,
        status_reservasi: reservasi.status_reservasi,
      })
      .from(reservasiBlok)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, reservasiBlok.reservasi_id))
      .where(
        and(
          inArray(reservasiBlok.blok_id, blokIds),
          inArray(reservasiBlok.status_penahanan, ['Ditahan', 'Terpakai']),
          inArray(reservasi.status_reservasi, [
            'Terkonfirmasi',
            'MenungguVerifikasi',
            'MenungguPembayaran',
          ]),
          or(
            ne(reservasi.status_reservasi, 'MenungguPembayaran'),
            gt(reservasi.batas_penahanan, sql`SYSDATETIMEOFFSET()`)
          ),
          lt(reservasi.jadwal_reservasi, jadwalSelesai),
          gt(reservasi.jadwal_selesai, jadwalMulai)
        )
      );

    const terisiSet = new Set<string>();
    const ditahanSet = new Set<string>();

    for (const row of overlapping) {
      if (
        row.status_reservasi === 'Terkonfirmasi' ||
        row.status_reservasi === 'MenungguVerifikasi'
      ) {
        terisiSet.add(row.blok_id);
      } else if (
        row.status_reservasi === 'MenungguPembayaran' &&
        row.status_penahanan === 'Ditahan'
      ) {
        ditahanSet.add(row.blok_id);
      }
    }

    return allBlocks.map((b) => ({
      ...b,
      is_active: Boolean(b.is_active),
      availability_status: !b.is_active
        ? 'dinonaktifkan'
        : terisiSet.has(b.blok_id) || b.status_ketersediaan === 'Terisi'
          ? 'terisi'
          : ditahanSet.has(b.blok_id) || b.status_ketersediaan === 'Waiting'
            ? 'ditahan'
            : 'kosong',
    }));
  },

  async listAdmin(filter: {
    includeInactive: boolean;
    offset: number;
    perPage: number;
  }): Promise<{ rows: BlokMejaRow[]; total: number }> {
    const db = await getDb();
    const whereCond = filter.includeInactive ? undefined : eq(blokmeja.is_active, true);

    const countRes = await db.select({ total: count() }).from(blokmeja).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const blocks = await db
      .select()
      .from(blokmeja)
      .where(whereCond)
      .orderBy(asc(blokmeja.nama_blok))
      .offset(filter.offset)
      .fetch(filter.perPage);

    if (blocks.length === 0) {
      return { rows: [], total };
    }

    const blokIds = blocks.map((b) => b.blok_id);
    const lockedRows = await db
      .select({ blok_id: reservasiBlok.blok_id })
      .from(reservasiBlok)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, reservasiBlok.reservasi_id))
      .where(
        and(
          inArray(reservasiBlok.blok_id, blokIds),
          inArray(reservasiBlok.status_penahanan, ['Ditahan', 'Terpakai']),
          inArray(reservasi.status_reservasi, [
            'MenungguPembayaran',
            'MenungguVerifikasi',
            'Terkonfirmasi',
          ]),
          or(
            ne(reservasi.status_reservasi, 'MenungguPembayaran'),
            gt(reservasi.batas_penahanan, sql`SYSDATETIMEOFFSET()`)
          )
        )
      );

    const lockedSet = new Set(lockedRows.map((r) => r.blok_id));
    const rows: BlokMejaRow[] = blocks.map((b) => ({
      ...b,
      terkunci: lockedSet.has(b.blok_id),
    }));

    return { rows, total };
  },

  async findById(blokId: string): Promise<BlokMejaRow | null> {
    const db = await getDb();
    const rows = await db.select().from(blokmeja).where(eq(blokmeja.blok_id, blokId));
    return rows[0] ?? null;
  },

  async findByName(namaBlok: string, excludeId?: string): Promise<BlokMejaRow | null> {
    const db = await getDb();
    const conditions: SQL[] = [sql`LOWER(${blokmeja.nama_blok}) = LOWER(${namaBlok})`];
    if (excludeId) {
      conditions.push(ne(blokmeja.blok_id, excludeId));
    }
    const rows = await db
      .select()
      .from(blokmeja)
      .where(and(...conditions));
    return rows[0] ?? null;
  },

  async hasActiveReservation(blokId: string): Promise<boolean> {
    const db = await getDb();
    const result = await db
      .select({ cnt: count() })
      .from(reservasiBlok)
      .innerJoin(reservasi, eq(reservasi.reservasi_id, reservasiBlok.reservasi_id))
      .where(
        and(
          eq(reservasiBlok.blok_id, blokId),
          inArray(reservasiBlok.status_penahanan, ['Ditahan', 'Terpakai']),
          inArray(reservasi.status_reservasi, [
            'MenungguPembayaran',
            'MenungguVerifikasi',
            'Terkonfirmasi',
          ]),
          or(
            ne(reservasi.status_reservasi, 'MenungguPembayaran'),
            gt(reservasi.batas_penahanan, sql`SYSDATETIMEOFFSET()`)
          )
        )
      );
    return Number(result[0]?.cnt ?? 0) > 0;
  },

  async create(
    data: {
      nama_blok: string;
      kapasitas: number;
      nominal_dp: number;
      deskripsi: string | null;
      link_foto: string | null;
    },
    actor: AuditActor
  ): Promise<BlokMejaRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const inserted = await tx
        .insert(blokmeja)
        .output()
        .values({
          nama_blok: data.nama_blok,
          kapasitas: data.kapasitas,
          nominal_dp: data.nominal_dp,
          deskripsi: data.deskripsi,
          link_foto: data.link_foto,
        });

      const row = inserted[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'INSERT',
        resourceType: 'blokmeja',
        resourceId: row.blok_id,
        oldValues: null,
        newValues: row,
      });

      return row;
    });
  },

  async update(
    blokId: string,
    oldRow: BlokMejaRow,
    data: {
      nama_blok: string;
      kapasitas: number;
      nominal_dp: number;
      deskripsi: string | null;
      link_foto: string | null;
      status_ketersediaan: string;
    },
    actor: AuditActor
  ): Promise<BlokMejaRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(blokmeja)
        .set({
          nama_blok: data.nama_blok,
          kapasitas: data.kapasitas,
          nominal_dp: data.nominal_dp,
          deskripsi: data.deskripsi,
          link_foto: data.link_foto,
          status_ketersediaan: data.status_ketersediaan,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(blokmeja.blok_id, blokId));

      const newRow = updated[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'blokmeja',
        resourceId: blokId,
        oldValues: oldRow,
        newValues: newRow,
      });

      return newRow;
    });
  },

  async reactivate(
    blokId: string,
    oldRow: BlokMejaRow,
    data: {
      nama_blok: string;
      kapasitas: number;
      nominal_dp: number;
      deskripsi: string | null;
      link_foto: string | null;
    },
    actor: AuditActor
  ): Promise<BlokMejaRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(blokmeja)
        .set({
          nama_blok: data.nama_blok,
          kapasitas: data.kapasitas,
          nominal_dp: data.nominal_dp,
          deskripsi: data.deskripsi,
          link_foto: data.link_foto,
          status_ketersediaan: 'Tersedia',
          is_active: true,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(blokmeja.blok_id, blokId));

      const newRow = updated[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'blokmeja',
        resourceId: blokId,
        oldValues: oldRow,
        newValues: newRow,
      });

      return newRow;
    });
  },

  async softDelete(blokId: string, oldRow: BlokMejaRow, actor: AuditActor): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const updated = await tx
        .update(blokmeja)
        .set({
          is_active: false,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(blokmeja.blok_id, blokId));

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'DELETE',
        resourceType: 'blokmeja',
        resourceId: blokId,
        oldValues: oldRow,
        newValues: updated[0] ?? null,
      });
    });
  },
};
