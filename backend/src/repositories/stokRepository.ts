import { and, asc, count, desc, eq, gte, like, lte, sql, type SQL } from 'drizzle-orm';
import { getDb, stok, userStok, type DbTransaction } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';
import { isValidUuid } from '../utils/errors.js';

export interface StokRow {
  bahan_id: string;
  nama_bahan: string;
  jumlah_stok: number;
  satuan: string;
  harga_satuan: number;
  tanggal_masuk: Date;
  created_at: Date;
  updated_at: Date;
}

const ensureUserStokLink = async (
  tx: DbTransaction,
  userId: string,
  bahanId: string
): Promise<void> => {
  const existingLink = await tx
    .select({ user_id: userStok.user_id })
    .from(userStok)
    .where(and(eq(userStok.user_id, userId), eq(userStok.bahan_id, bahanId)));

  if (existingLink.length === 0) {
    await tx.insert(userStok).values({
      user_id: userId,
      bahan_id: bahanId,
    });
  }
};

export const stokRepository = {
  async list(filter: {
    namaBahan?: string;
    tanggalDari?: string;
    tanggalSampai?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: StokRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [];

    if (filter.namaBahan) {
      conditions.push(like(stok.nama_bahan, `%${filter.namaBahan}%`));
    }
    if (filter.tanggalDari) {
      conditions.push(gte(stok.tanggal_masuk, new Date(filter.tanggalDari)));
    }
    if (filter.tanggalSampai) {
      conditions.push(lte(stok.tanggal_masuk, new Date(filter.tanggalSampai)));
    }

    const whereCond = conditions.length > 0 ? and(...conditions) : undefined;

    const countRes = await db.select({ total: count() }).from(stok).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select()
      .from(stok)
      .where(whereCond)
      .orderBy(desc(stok.tanggal_masuk), asc(stok.nama_bahan))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows, total };
  },

  async findById(bahanId: string): Promise<StokRow | null> {
    const db = await getDb();
    const rows = await db.select().from(stok).where(eq(stok.bahan_id, bahanId));
    return rows[0] ?? null;
  },

  async findByName(namaBahan: string): Promise<StokRow | null> {
    const db = await getDb();
    const rows = await db
      .select()
      .from(stok)
      .where(sql`LOWER(${stok.nama_bahan}) = LOWER(${namaBahan})`);
    return rows[0] ?? null;
  },

  /**
   * E43 — Catat bahan masuk (tambah ke stok yang ada jika nama sama, atau insert baru).
   * Sekaligus mencatat relasi di dbo.user_stok dan audit log secara atomik.
   */
  async recordStockIn(
    data: {
      nama_bahan: string;
      satuan: string;
      jumlah: number;
      harga_satuan: number;
      tanggal_masuk: string;
    },
    existing: StokRow | null,
    actor: AuditActor
  ): Promise<StokRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      let resultRow: StokRow;
      const tanggalDate = new Date(data.tanggal_masuk);

      if (existing) {
        const updated = await tx
          .update(stok)
          .set({
            jumlah_stok: sql`${stok.jumlah_stok} + ${data.jumlah}`,
            satuan: data.satuan,
            harga_satuan: data.harga_satuan,
            tanggal_masuk: tanggalDate,
            updated_at: sql`SYSDATETIMEOFFSET()`,
          })
          .output()
          .where(eq(stok.bahan_id, existing.bahan_id));

        resultRow = updated[0];

        await insertAuditLogInTx(tx, {
          actor,
          actionType: 'UPDATE',
          resourceType: 'stok',
          resourceId: resultRow.bahan_id,
          oldValues: existing,
          newValues: resultRow,
        });
      } else {
        const inserted = await tx
          .insert(stok)
          .output()
          .values({
            nama_bahan: data.nama_bahan,
            jumlah_stok: data.jumlah,
            satuan: data.satuan,
            harga_satuan: data.harga_satuan,
            tanggal_masuk: tanggalDate,
          });

        resultRow = inserted[0];

        await insertAuditLogInTx(tx, {
          actor,
          actionType: 'INSERT',
          resourceType: 'stok',
          resourceId: resultRow.bahan_id,
          oldValues: null,
          newValues: resultRow,
        });
      }

      if (isValidUuid(actor.userId)) {
        await ensureUserStokLink(tx, actor.userId, resultRow.bahan_id);
      }

      return resultRow;
    });
  },

  /**
   * E45 — Perbarui jumlah stok gudang secara atomik + catat audit log.
   */
  async updateQuantity(
    bahanId: string,
    oldRow: StokRow,
    jumlahBaru: number,
    actor: AuditActor
  ): Promise<StokRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(stok)
        .set({
          jumlah_stok: jumlahBaru,
          updated_at: sql`SYSDATETIMEOFFSET()`,
        })
        .output()
        .where(eq(stok.bahan_id, bahanId));

      const newRow = updated[0];

      if (isValidUuid(actor.userId)) {
        await ensureUserStokLink(tx, actor.userId, bahanId);
      }

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'stok',
        resourceId: bahanId,
        oldValues: oldRow,
        newValues: newRow,
      });

      return newRow;
    });
  },
};
