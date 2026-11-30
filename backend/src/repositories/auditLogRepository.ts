import { and, count, desc, eq, inArray, sql, type SQL } from 'drizzle-orm';
import { getDb, auditLog, users, roles } from '../db/index.js';

export interface AuditLogRow {
  log_id: string;
  user_id: string | null;
  user_email: string;
  role_name: string | null;
  action_type: string;
  resource_type: string | null;
  resource_id: string | null;
  old_values: string | null;
  new_values: string | null;
  ip_address: string;
  created_at: Date;
}

const SECURITY_ACTION_TYPES = [
  'LOGIN_SUCCESS',
  'LOGIN_FAILED',
  'LOGOUT',
  'ACCESS_DENIED',
  'PAYMENT_VERIFIED',
  'SETTING_UPDATED',
];

const DATA_CHANGE_ACTION_TYPES = [
  'INSERT',
  'UPDATE',
  'DELETE',
  'PAYMENT_VERIFIED',
  'SETTING_UPDATED',
];

export const auditLogRepository = {
  async list(filter: {
    securityOnly: boolean;
    resourceType?: string;
    actionType?: string;
    userId?: string;
    tanggalDari?: string;
    tanggalSampai?: string;
    offset: number;
    perPage: number;
  }): Promise<{ rows: AuditLogRow[]; total: number }> {
    const db = await getDb();
    const conditions: SQL[] = [
      inArray(
        auditLog.action_type,
        filter.securityOnly ? SECURITY_ACTION_TYPES : DATA_CHANGE_ACTION_TYPES
      ),
    ];

    if (filter.resourceType) {
      conditions.push(sql`LOWER(${auditLog.resource_type}) = LOWER(${filter.resourceType})`);
    }
    if (filter.actionType) {
      conditions.push(sql`UPPER(${auditLog.action_type}) = UPPER(${filter.actionType})`);
    }
    if (filter.userId) {
      conditions.push(eq(auditLog.user_id, filter.userId));
    }
    if (filter.tanggalDari) {
      conditions.push(sql`CAST(${auditLog.created_at} AS DATE) >= CAST(${filter.tanggalDari} AS DATE)`);
    }
    if (filter.tanggalSampai) {
      conditions.push(sql`CAST(${auditLog.created_at} AS DATE) <= CAST(${filter.tanggalSampai} AS DATE)`);
    }

    const whereCond = and(...conditions);

    const countRes = await db.select({ total: count() }).from(auditLog).where(whereCond);
    const total = Number(countRes[0]?.total ?? 0);

    const rows = await db
      .select({
        log_id: auditLog.log_id,
        user_id: auditLog.user_id,
        user_email: auditLog.user_email,
        role_name: roles.role_name,
        action_type: auditLog.action_type,
        resource_type: auditLog.resource_type,
        resource_id: auditLog.resource_id,
        ip_address: auditLog.ip_address,
        created_at: auditLog.created_at,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.user_id, auditLog.user_id))
      .leftJoin(roles, eq(roles.role_id, users.role_id))
      .where(whereCond)
      .orderBy(desc(auditLog.created_at))
      .offset(filter.offset)
      .fetch(filter.perPage);

    return {
      rows: rows.map((r) => ({
        ...r,
        old_values: null,
        new_values: null,
      })),
      total,
    };
  },

  async findById(logId: string): Promise<AuditLogRow | null> {
    const db = await getDb();
    const rows = await db
      .select({
        log_id: auditLog.log_id,
        user_id: auditLog.user_id,
        user_email: auditLog.user_email,
        role_name: roles.role_name,
        action_type: auditLog.action_type,
        resource_type: auditLog.resource_type,
        resource_id: auditLog.resource_id,
        old_values: auditLog.old_values,
        new_values: auditLog.new_values,
        ip_address: auditLog.ip_address,
        created_at: auditLog.created_at,
      })
      .from(auditLog)
      .leftJoin(users, eq(users.user_id, auditLog.user_id))
      .leftJoin(roles, eq(roles.role_id, users.role_id))
      .where(eq(auditLog.log_id, logId));
    return rows[0] ?? null;
  },
};
