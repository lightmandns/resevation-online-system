import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-mssql';
import { getPool } from '../config/db.js';

type DrizzleDb = ReturnType<typeof createDrizzle>;

function createDrizzle(pool: Awaited<ReturnType<typeof getPool>>) {
  return drizzle({ client: pool });
}

let dbInstance: DrizzleDb | null = null;
let cachedPool: Awaited<ReturnType<typeof getPool>> | null = null;

/**
 * Mengembalikan instance Drizzle ORM yang berbagi ConnectionPool SQL Server aktif.
 */
export async function getDb(): Promise<DrizzleDb> {
  const pool = await getPool();
  if (!dbInstance || cachedPool !== pool) {
    cachedPool = pool;
    dbInstance = createDrizzle(pool);
  }
  return dbInstance;
}

export type DbClient = DrizzleDb;
export type DbTransaction = Parameters<Parameters<DrizzleDb['transaction']>[0]>[0];
export type DbExecutor = DbClient | DbTransaction;

export * from './schema.js';
