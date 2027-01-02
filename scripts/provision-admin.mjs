import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { readFile, writeFile, access } from 'node:fs/promises';
import pg from 'pg';
import { supabaseCa } from '../netlify/supabase-ca.ts';
const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
if (!password || password.length < 12)
  throw new Error(
    'Provide ADMIN_BOOTSTRAP_PASSWORD with at least 12 characters.',
  );
try {
  await access('.env.admin-local');
  throw new Error(
    'Admin already provisioned; refusing to overwrite credentials.',
  );
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
const owner = new URL(process.env.DATABASE_URL);
const project = owner.username.split('.').at(-1);
const runtimePassword = randomBytes(36).toString('hex');
const client = new pg.Client({
  connectionString: owner.href,
  ssl: { ca: supabaseCa, rejectUnauthorized: true },
});
try {
  await client.connect();
  const existing = await client.query(
    "select 1 from pg_roles where rolname='cuates_admin_runtime'",
  );
  if (existing.rowCount)
    throw new Error('Admin role already exists; refusing credential rotation.');
  await client.query(
    `create role cuates_admin_runtime login password '${runtimePassword}'`,
  );
  await client.query(
    await readFile('supabase/migrations/202612010001_admin_orders.sql', 'utf8'),
  );
  await client.query(`grant usage on schema cuates_commerce to cuates_admin_runtime;
 grant select on cuates_commerce.orders,cuates_commerce.order_items to cuates_admin_runtime;
 grant select,insert,update on cuates_commerce.admin_sessions,cuates_commerce.admin_login_limits,cuates_commerce.order_fulfillment,cuates_commerce.catalog_settings to cuates_admin_runtime;
 grant select,insert on cuates_commerce.order_activity,cuates_commerce.catalog_media,cuates_commerce.catalog_activity to cuates_admin_runtime;
 grant select on cuates_commerce.catalog_settings,cuates_commerce.catalog_media to cuates_orders_runtime;`);
  for (const table of ['orders', 'order_items'])
    await client.query(
      `create policy admin_read on cuates_commerce.${table} for select to cuates_admin_runtime using(true)`,
    );
  for (const table of [
    'admin_sessions',
    'admin_login_limits',
    'order_fulfillment',
    'catalog_settings',
    'order_activity',
    'catalog_media',
    'catalog_activity',
  ])
    await client.query(
      `create policy admin_access on cuates_commerce.${table} to cuates_admin_runtime using(true) with check(true)`,
    );
  for (const table of ['catalog_settings', 'catalog_media'])
    await client.query(
      `create policy storefront_read on cuates_commerce.${table} for select to cuates_orders_runtime using(true)`,
    );
  await client.query(
    await readFile(
      'supabase/migrations/202612310001_storefront_access.sql',
      'utf8',
    ),
  );
  const salt = randomBytes(16).toString('hex');
  const hash = await promisify(scryptCallback)(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 128 * 1024 * 1024,
  });
  const runtime = new URL(owner);
  runtime.username = 'cuates_admin_runtime.' + project;
  runtime.password = runtimePassword;
  await writeFile(
    '.env.admin-local',
    `ADMIN_DATABASE_URL=${runtime.href}\nADMIN_LOGIN_NAME=administrador\nADMIN_PASSWORD_HASH=scrypt$${salt}$${hash.toString('hex')}\n`,
    { mode: 0o600 },
  );
  console.log(
    'Private admin schema and restricted runtime configured. Credentials saved only in ignored .env.admin-local.',
  );
} catch (error) {
  console.error('Admin provisioning failed:', error.code || error.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
