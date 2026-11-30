import { inArray } from 'drizzle-orm';
import { getDb, systemSettings } from '../db/index.js';

export const restaurantRepository = {
  async getPublicSettings(): Promise<Record<string, string>> {
    const db = await getDb();
    const rows = await db
      .select({
        setting_key: systemSettings.setting_key,
        setting_value: systemSettings.setting_value,
      })
      .from(systemSettings)
      .where(inArray(systemSettings.setting_key, ['jam_buka', 'jam_tutup', 'whatsapp_admin']));

    const settings: Record<string, string> = {};
    for (const row of rows) {
      settings[row.setting_key] = row.setting_value;
    }
    return settings;
  },
};
