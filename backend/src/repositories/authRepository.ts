import { and, count, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import {
  getDb,
  users,
  roles,
  failedLoginAttempts,
  passwordResetTokens,
} from '../db/index.js';

export interface AuthUserRow {
  user_id: string;
  role_id: number;
  role_name: string;
  full_name: string;
  email: string;
  password_hash: string;
  phone_number: string;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface PasswordResetTokenRow {
  token_id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  used_at: Date | null;
}

const authUserSelection = {
  user_id: users.user_id,
  role_id: users.role_id,
  role_name: roles.role_name,
  full_name: users.full_name,
  email: users.email,
  password_hash: users.password_hash,
  phone_number: users.phone_number,
  is_active: users.is_active,
  last_login_at: users.last_login_at,
  created_at: users.created_at,
  updated_at: users.updated_at,
};

export const authRepository = {
  async findUserByEmail(email: string): Promise<AuthUserRow | null> {
    const db = await getDb();
    const normalized = email.trim().toLowerCase();
    const rows = await db
      .select(authUserSelection)
      .from(users)
      .innerJoin(roles, eq(roles.role_id, users.role_id))
      .where(sql`LOWER(${users.email}) = ${normalized}`);
    return rows[0] ?? null;
  },

  async findUserById(userId: string): Promise<AuthUserRow | null> {
    const db = await getDb();
    const rows = await db
      .select(authUserSelection)
      .from(users)
      .innerJoin(roles, eq(roles.role_id, users.role_id))
      .where(eq(users.user_id, userId));
    return rows[0] ?? null;
  },

  async findRoleIdByName(roleName: string): Promise<number | null> {
    const db = await getDb();
    const rows = await db
      .select({ role_id: roles.role_id })
      .from(roles)
      .where(sql`LOWER(${roles.role_name}) = LOWER(${roleName})`);
    return rows[0]?.role_id ?? null;
  },

  async createCustomer(data: {
    role_id: number;
    full_name: string;
    email: string;
    phone_number: string;
    password_hash: string;
    is_active?: boolean;
  }): Promise<AuthUserRow> {
    const db = await getDb();
    const inserted = await db
      .insert(users)
      .output({ user_id: users.user_id })
      .values({
        role_id: data.role_id,
        full_name: data.full_name,
        email: data.email,
        phone_number: data.phone_number,
        password_hash: data.password_hash,
        is_active: data.is_active ?? true,
      });

    const createdId = inserted[0].user_id;
    const created = await this.findUserById(createdId);
    if (!created) {
      throw new Error('Gagal membaca data akun yang baru dibuat.');
    }
    return created;
  },

  async updateLastLogin(userId: string): Promise<void> {
    const db = await getDb();
    await db
      .update(users)
      .set({ last_login_at: sql`SYSDATETIMEOFFSET()` })
      .where(eq(users.user_id, userId));
  },

  async updateProfile(
    userId: string,
    data: { full_name: string; phone_number: string; password_hash?: string }
  ): Promise<AuthUserRow | null> {
    const db = await getDb();
    const updatePayload: {
      full_name: string;
      phone_number: string;
      password_hash?: string;
    } = {
      full_name: data.full_name,
      phone_number: data.phone_number,
    };
    if (data.password_hash) {
      updatePayload.password_hash = data.password_hash;
    }

    await db.update(users).set(updatePayload).where(eq(users.user_id, userId));
    return this.findUserById(userId);
  },

  // ==========================================================================
  // FAILED LOGIN ATTEMPTS (Lockout 3x gagal / 15 menit)
  // ==========================================================================
  async countRecentFailedLogins(email: string, windowMinutes = 15): Promise<number> {
    const db = await getDb();
    const normalized = email.trim().toLowerCase();
    const result = await db
      .select({ cnt: count() })
      .from(failedLoginAttempts)
      .where(
        and(
          sql`LOWER(${failedLoginAttempts.email}) = ${normalized}`,
          sql`${failedLoginAttempts.created_at} >= DATEADD(MINUTE, -${windowMinutes}, SYSDATETIMEOFFSET())`
        )
      );
    return Number(result[0]?.cnt ?? 0);
  },

  async recordFailedLogin(email: string, ipAddress: string): Promise<void> {
    const db = await getDb();
    await db.insert(failedLoginAttempts).values({
      email: email.trim().toLowerCase(),
      ip_address: ipAddress.slice(0, 45),
    });
  },

  async clearFailedLogins(email: string): Promise<void> {
    const db = await getDb();
    const normalized = email.trim().toLowerCase();
    await db
      .delete(failedLoginAttempts)
      .where(sql`LOWER(${failedLoginAttempts.email}) = ${normalized}`);
  },

  // ==========================================================================
  // PASSWORD RESET TOKENS / OTP (E04–E05)
  // ==========================================================================
  async invalidateUnusedResetTokens(userId: string): Promise<void> {
    const db = await getDb();
    await db
      .update(passwordResetTokens)
      .set({ used_at: sql`SYSDATETIMEOFFSET()` })
      .where(
        and(
          eq(passwordResetTokens.user_id, userId),
          isNull(passwordResetTokens.used_at)
        )
      );
  },

  async createPasswordResetToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date
  ): Promise<void> {
    const db = await getDb();
    await db.insert(passwordResetTokens).values({
      user_id: userId,
      token_hash: tokenHash,
      expires_at: expiresAt,
    });
  },

  async findTokenByHash(tokenHash: string): Promise<PasswordResetTokenRow | null> {
    const db = await getDb();
    const rows = await db
      .select({
        token_id: passwordResetTokens.token_id,
        user_id: passwordResetTokens.user_id,
        token_hash: passwordResetTokens.token_hash,
        expires_at: passwordResetTokens.expires_at,
        used_at: passwordResetTokens.used_at,
      })
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.token_hash, tokenHash));
    return rows[0] ?? null;
  },

  async getVerificationOtpStats(
    userId: string,
    windowMinutes = 60
  ): Promise<{
    latestCreatedAt: Date | null;
    sentInWindow: number;
    hasActiveToken: boolean;
  }> {
    const db = await getDb();

    const [latestRows, sentCountRows, activeCountRows] = await Promise.all([
      db
        .select({ created_at: passwordResetTokens.created_at })
        .top(1)
        .from(passwordResetTokens)
        .where(eq(passwordResetTokens.user_id, userId))
        .orderBy(desc(passwordResetTokens.created_at)),
      db
        .select({ cnt: count() })
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.user_id, userId),
            sql`${passwordResetTokens.created_at} >= DATEADD(MINUTE, -${windowMinutes}, SYSDATETIMEOFFSET())`
          )
        ),
      db
        .select({ cnt: count() })
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.user_id, userId),
            isNull(passwordResetTokens.used_at),
            gt(passwordResetTokens.expires_at, sql`SYSDATETIMEOFFSET()`)
          )
        ),
    ]);

    return {
      latestCreatedAt: latestRows[0]?.created_at ?? null,
      sentInWindow: Number(sentCountRows[0]?.cnt ?? 0),
      hasActiveToken: Number(activeCountRows[0]?.cnt ?? 0) > 0,
    };
  },

  async findValidResetToken(tokenHash: string): Promise<PasswordResetTokenRow | null> {
    const db = await getDb();
    const rows = await db
      .select({
        token_id: passwordResetTokens.token_id,
        user_id: passwordResetTokens.user_id,
        token_hash: passwordResetTokens.token_hash,
        expires_at: passwordResetTokens.expires_at,
        used_at: passwordResetTokens.used_at,
      })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.token_hash, tokenHash),
          isNull(passwordResetTokens.used_at),
          gt(passwordResetTokens.expires_at, sql`SYSDATETIMEOFFSET()`)
        )
      );
    return rows[0] ?? null;
  },

  async consumeResetTokenAndUpdatePassword(
    tokenId: string,
    userId: string,
    passwordHash: string
  ): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx
        .update(passwordResetTokens)
        .set({ used_at: sql`SYSDATETIMEOFFSET()` })
        .where(eq(passwordResetTokens.token_id, tokenId));

      await tx
        .update(users)
        .set({ password_hash: passwordHash })
        .where(eq(users.user_id, userId));
    });
  },

  async consumeVerificationTokenAndActivateUser(
    tokenId: string,
    userId: string
  ): Promise<void> {
    const db = await getDb();
    await db.transaction(async (tx) => {
      await tx
        .update(passwordResetTokens)
        .set({ used_at: sql`SYSDATETIMEOFFSET()` })
        .where(eq(passwordResetTokens.token_id, tokenId));

      await tx
        .update(users)
        .set({ is_active: true, updated_at: sql`SYSDATETIMEOFFSET()` })
        .where(eq(users.user_id, userId));
    });
  },
};
