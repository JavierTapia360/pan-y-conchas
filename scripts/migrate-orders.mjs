import { readFile } from 'node:fs/promises';
import pg from 'pg';
const { supabaseCa: ca } = await import('../netlify/supabase-ca.ts');
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL,
  ssl: { ca, rejectUnauthorized: true },
  connectionTimeoutMillis: 10000,
});
try {
  await client.connect();
  await client.query(
    await readFile(
      new URL(
        '../supabase/migrations/202611290001_orders.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  console.log('Orders migration applied.');
} catch (e) {
  console.error('Migration failed:', e.code);
  process.exitCode = 1;
} finally {
  await client.end();
}
