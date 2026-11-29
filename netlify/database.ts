import { Pool, type PoolClient } from 'pg';
import { supabaseCa } from './supabase-ca';
let pool: Pool | undefined;
export function database() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('database_unavailable');
    const url = new URL(process.env.DATABASE_URL);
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
    pool.on('error', () => {
      console.error('database_pool_error');
    });
  }
  return pool;
}
export async function transaction<T>(
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await database().connect();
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
