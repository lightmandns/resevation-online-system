import { and, count, desc, eq, gte, isNull, lte, or, sql } from 'drizzle-orm';
import { getDb, promosi } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';

export interface PromosiRow {
  promosi_id: string;
  judul: string;
  deskripsi: string;
  link_foto: string | null;
  periode_mulai: Date;
  periode_selesai: Date | null;
  is_active: boolean;
  created_at: Date;
}

export const promosiRepository = {
  async listPublicActive(): Promise<PromosiRow[]> {
    const db = await getDb();
    return db
      .select()
      .from(promosi)
      .where(
        and(
          eq(promosi.is_active, true),
          lte(promosi.periode_mulai, sql`SYSDATETIMEOFFSET()`),
          or(
            isNull(promosi.periode_selesai),
            gte(promosi.periode_selesai, sql`SYSDATETIMEOFFSET()`)
          )
        )
      )
      .orderBy(desc(promosi.periode_mulai));
  },

  async listAdmin(filter: {
    aktif?: boolean;
    offset: number;
    perPage: number;
  }): Promise<{ rows: PromosiRow[]; total: number }> {
    const db = await getDb();
    const whereCond =
      filter.aktif !== undefined ? eq(promosi.is_active, filter.aktif) : undefined;

    const countRes = await db.select({ total: count() }).from(promosi).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select()
      .from(promosi)
      .where(whereCond)
      .orderBy(desc(promosi.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows, total };
  },

  async findById(promosiId: string): Promise<PromosiRow | null> {
    const db = await getDb();
    const rows = await db.select().from(promosi).where(eq(promosi.promosi_id, promosiId));
    return rows[0] ?? null;
  },

  async create(
    data: {
      judul: string;
      deskripsi: string;
      link_foto: string | null;
      periode_mulai: Date;
      periode_selesai: Date | null;
      is_active: boolean;
    },
    actor: AuditActor
  ): Promise<PromosiRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const inserted = await tx
        .insert(promosi)
        .output()
        .values({
          judul: data.judul,
          deskripsi: data.deskripsi,
          link_foto: data.link_foto,
          periode_mulai: data.periode_mulai,
          periode_selesai: data.periode_selesai,
          is_active: data.is_active,
        });

      const row = inserted[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'INSERT',
        resourceType: 'promosi',
        resourceId: row.promosi_id,
        oldValues: null,
        newValues: row,
      });

      return row;
    });
  },

  async update(
    promosiId: string,
    oldRow: PromosiRow,
    data: {
      judul: string;
      deskripsi: string;
      link_foto: string | null;
      periode_mulai: Date;
      periode_selesai: Date | null;
      is_active: boolean;
    },
    actor: AuditActor
  ): Promise<PromosiRow> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      const updated = await tx
        .update(promosi)
        .set({
          judul: data.judul,
          deskripsi: data.deskripsi,
          link_foto: data.link_foto,
          periode_mulai: data.periode_mulai,
          periode_selesai: data.periode_selesai,
          is_active: data.is_active,
        })
        .output()
        .where(eq(promosi.promosi_id, promosiId));

      const newRow = updated[0];

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'promosi',
        resourceId: promosiId,
        oldValues: oldRow,
        newValues: newRow,
      });

      return newRow;
    });
  },

  async remove(promosiId: string, oldRow: PromosiRow, actor: AuditActor): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx.delete(promosi).where(eq(promosi.promosi_id, promosiId));

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'DELETE',
        resourceType: 'promosi',
        resourceId: promosiId,
        oldValues: oldRow,
        newValues: null,
      });
    });
  },
};
