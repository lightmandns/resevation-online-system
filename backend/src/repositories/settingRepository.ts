import { eq, sql } from 'drizzle-orm';
import { getDb, systemSettings } from '../db/index.js';
import { AuditActor, insertAuditLogInTx } from '../utils/auditHelper.js';

export interface SystemSettingRow {
  setting_key: string;
  setting_value: string;
  updated_by: string | null;
  updated_at: Date;
}

export const settingRepository = {
  async getAll(): Promise<Record<string, string>> {
    const db = await getDb();
    const rows = await db
      .select({
        setting_key: systemSettings.setting_key,
        setting_value: systemSettings.setting_value,
      })
      .from(systemSettings);

    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.setting_key] = row.setting_value;
    }
    return map;
  },

  async updateMany(
    updates: Record<string, string>,
    oldSettings: Record<string, string>,
    userId: string,
    actor: AuditActor
  ): Promise<Record<string, string>> {
    const db = await getDb();
    return db.transaction(async (tx) => {
      for (const [key, value] of Object.entries(updates)) {
        const existing = await tx
          .select({ setting_key: systemSettings.setting_key })
          .from(systemSettings)
          .where(eq(systemSettings.setting_key, key));

        if (existing.length > 0) {
          await tx
            .update(systemSettings)
            .set({
              setting_value: value,
              updated_by: userId,
              updated_at: sql`SYSDATETIMEOFFSET()`,
            })
            .where(eq(systemSettings.setting_key, key));
        } else {
          await tx.insert(systemSettings).values({
            setting_key: key,
            setting_value: value,
            updated_by: userId,
          });
        }
      }

      const newSettings = { ...oldSettings, ...updates };
      await insertAuditLogInTx(tx, {
        actor,
        actionType: 'SETTING_UPDATED',
        resourceType: 'system_settings',
        resourceId: null,
        oldValues: oldSettings,
        newValues: newSettings,
      });

      return newSettings;
    });
  },
};
