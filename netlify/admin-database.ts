import { Pool, type PoolClient } from 'pg';
import { supabaseCa } from './supabase-ca';
let pool: Pool | undefined;
export function adminDatabase() {
  if (!pool) {
    if (!process.env.ADMIN_DATABASE_URL)
      throw new Error('admin_not_configured');
    const url = new URL(process.env.ADMIN_DATABASE_URL);
    for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert'])
      url.searchParams.delete(key);
    pool = new Pool({
      connectionString: url.href,
      ssl: { ca: supabaseCa, rejectUnauthorized: true },
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      statement_timeout: 10000,
    });
    pool.on('error', () => console.error('admin_database_pool_error'));
  }
  return pool;
}
export async function adminTransaction<T>(
  fn: (client: PoolClient) => Promise<T>,
) {
  const client = await adminDatabase().connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
