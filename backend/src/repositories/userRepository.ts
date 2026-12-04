import { and, count, desc, eq, like, ne, or, sql, type SQL } from 'drizzle-orm';
import { getDb, users, roles } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';

export interface UserRow {
  user_id: string;
  role_id: number;
  role_name: string;
  full_name: string;
  email: string;
  phone_number: string;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

const userSelection = {
  user_id: users.user_id,
  role_id: users.role_id,
  role_name: roles.role_name,
  full_name: users.full_name,
  email: users.email,
  phone_number: users.phone_number,
  is_active: users.is_active,
  last_login_at: users.last_login_at,
  created_at: users.created_at,
  updated_at: users.updated_at,
};

export const userRepository = {
  async list(filter: {
    role?: string;
    search?: string;
    includeInactive: boolean;
    offset: number;
    perPage: number;
  }): Promise<{ rows: UserRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [];

    if (!filter.includeInactive) {
      conditions.push(eq(users.is_active, true));
    }

    if (filter.role) {
      conditions.push(sql`LOWER(${roles.role_name}) = LOWER(${filter.role})`);
    }

    if (filter.search) {
      const pattern = `%${filter.search}%`;
      const searchCond = or(like(users.full_name, pattern), like(users.email, pattern));
      if (searchCond) conditions.push(searchCond);
    }

    const whereCond = conditions.length > 0 ? and(...conditions) : undefined;

    const countRes = await db
      .select({ total: count() })
      .from(users)
      .innerJoin(roles, eq(roles.role_id, users.role_id))
      .where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select(userSelection)
      .from(users)
      .innerJoin(roles, eq(roles.role_id, users.role_id))
      .where(whereCond)
      .orderBy(desc(users.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return { rows, total };
  },

  async findById(userId: string): Promise<UserRow | null> {
    const db = await getDb();
    const rows = await db
      .select(userSelection)
      .from(users)
      .innerJoin(roles, eq(roles.role_id, users.role_id))
      .where(eq(users.user_id, userId));
    return rows[0] ?? null;
  },

  async findByEmail(email: string, excludeUserId?: string): Promise<UserRow | null> {
    const db = await getDb();
    const normalized = email.trim().toLowerCase();
    const conditions: SQL[] = [sql`LOWER(${users.email}) = ${normalized}`];
    if (excludeUserId) {
      conditions.push(ne(users.user_id, excludeUserId));
    }

    const rows = await db
      .select(userSelection)
      .from(users)
      .innerJoin(roles, eq(roles.role_id, users.role_id))
      .where(and(...conditions));
    return rows[0] ?? null;
  },

  async findRoleIdByName(roleName: string): Promise<{ role_id: number; role_name: string } | null> {
    const db = await getDb();
    const rows = await db
      .select({ role_id: roles.role_id, role_name: roles.role_name })
      .from(roles)
      .where(sql`LOWER(${roles.role_name}) = LOWER(${roleName})`);
    return rows[0] ?? null;
  },

  async create(
    data: {
      role_id: number;
      full_name: string;
      email: string;
      phone_number: string;
      password_hash: string;
      is_active: boolean;
    },
    actor: AuditActor
  ): Promise<UserRow> {
    const db = await getDb();
    const newId = await db.transaction(async (tx) => {
      const ins = await tx
        .insert(users)
        .output({ user_id: users.user_id })
        .values({
          role_id: data.role_id,
          full_name: data.full_name,
          email: data.email,
          phone_number: data.phone_number,
          password_hash: data.password_hash,
          is_active: data.is_active,
        });

      const createdId = ins[0].user_id;

      // Jangan catat password_hash di audit log (BR-62)
      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'INSERT',
        resourceType: 'users',
        resourceId: createdId,
        oldValues: null,
        newValues: {
          user_id: createdId,
          role_id: data.role_id,
          full_name: data.full_name,
          email: data.email,
          phone_number: data.phone_number,
          is_active: data.is_active,
        },
      });

      return createdId;
    });

    const created = await this.findById(newId);
    if (!created) throw new Error('Gagal membaca user baru.');
    return created;
  },

  async update(
    userId: string,
    oldRow: UserRow,
    data: {
      role_id: number;
      full_name: string;
      email: string;
      phone_number: string;
      is_active: boolean;
      password_hash?: string;
    },
    actor: AuditActor
  ): Promise<UserRow> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      const updatePayload: {
        role_id: number;
        full_name: string;
        email: string;
        phone_number: string;
        is_active: boolean;
        password_hash?: string;
      } = {
        role_id: data.role_id,
        full_name: data.full_name,
        email: data.email,
        phone_number: data.phone_number,
        is_active: data.is_active,
      };
      if (data.password_hash) {
        updatePayload.password_hash = data.password_hash;
      }

      await tx.update(users).set(updatePayload).where(eq(users.user_id, userId));

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'UPDATE',
        resourceType: 'users',
        resourceId: userId,
        oldValues: {
          role_id: oldRow.role_id,
          role_name: oldRow.role_name,
          full_name: oldRow.full_name,
          email: oldRow.email,
          phone_number: oldRow.phone_number,
          is_active: oldRow.is_active,
        },
        newValues: {
          role_id: data.role_id,
          full_name: data.full_name,
          email: data.email,
          phone_number: data.phone_number,
          is_active: data.is_active,
          password_changed: Boolean(data.password_hash),
        },
      });
    });

    const updated = await this.findById(userId);
    if (!updated) throw new Error('Gagal membaca user setelah diperbarui.');
    return updated;
  },

  async softDelete(userId: string, oldRow: UserRow, actor: AuditActor): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx.update(users).set({ is_active: false }).where(eq(users.user_id, userId));

      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'DELETE',
        resourceType: 'users',
        resourceId: userId,
        oldValues: {
          user_id: oldRow.user_id,
          email: oldRow.email,
          role_name: oldRow.role_name,
          is_active: oldRow.is_active,
        },
        newValues: { is_active: false },
      });
    });
  },
};
