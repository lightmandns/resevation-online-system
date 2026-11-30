import { getDb, auditLog, type DbTransaction } from '../db/index.js';
import { isValidUuid } from './errors.js';

export interface AuditActor {
  userId?: string | null;
  userEmail?: string | null;
  ipAddress?: string | null;
}

export interface AuditLogInput {
  actor: AuditActor;
  actionType:
    | 'INSERT'
    | 'UPDATE'
    | 'DELETE'
    | 'LOGIN_SUCCESS'
    | 'LOGIN_FAILED'
    | 'LOGOUT'
    | 'ACCESS_DENIED'
    | 'PAYMENT_VERIFIED'
    | 'SETTING_UPDATED';
  resourceType?: string | null;
  resourceId?: string | null;
  oldValues?: unknown;
  newValues?: unknown;
}

const buildAuditRow = (input: AuditLogInput, defaultEmail: string) => ({
  user_id: isValidUuid(input.actor.userId) ? input.actor.userId : null,
  user_email: (input.actor.userEmail || defaultEmail).slice(0, 150),
  action_type: input.actionType,
  resource_type: input.resourceType || null,
  resource_id: isValidUuid(input.resourceId) ? input.resourceId : null,
  old_values:
    input.oldValues !== undefined && input.oldValues !== null
      ? JSON.stringify(input.oldValues)
      : null,
  new_values:
    input.newValues !== undefined && input.newValues !== null
      ? JSON.stringify(input.newValues)
      : null,
  ip_address: (input.actor.ipAddress || '0.0.0.0').slice(0, 45),
});

/**
 * Mencatat audit log di dalam transaksi Drizzle ORM yang sama (atomik).
 * Jika pencatatan gagal, transaksi pemanggil otomatis di-rollback (ERR-AUD-01).
 */
export const insertAuditLogInTx = async (
  tx: DbTransaction,
  input: AuditLogInput
): Promise<void> => {
  await tx.insert(auditLog).values(buildAuditRow(input, 'system'));
};

/**
 * Mencatat event keamanan (seperti ACCESS_DENIED) secara standalone (best-effort).
 */
export const recordSecurityAudit = async (input: AuditLogInput): Promise<void> => {
  try {
    const db = await getDb();
    await db.insert(auditLog).values(buildAuditRow(input, 'anonymous'));
  } catch (err) {
    console.error('[Security Audit Error]', err);
  }
};
