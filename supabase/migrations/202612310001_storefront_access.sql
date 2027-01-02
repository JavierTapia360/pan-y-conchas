begin;
create table if not exists cuates_commerce.storefront_access (
  slot smallint primary key check (slot = 1),
  version text not null check (version ~ '^[0-9a-f]{32}$'),
  code_hash text not null check (code_hash ~ '^[0-9a-f]{32}:[0-9a-f]{128}$'),
  session_key text not null check (session_key ~ '^[0-9a-f]{64}$'),
  updated_at timestamptz not null default now(),
  updated_by text not null
);
create table if not exists cuates_commerce.storefront_access_limits (
  bucket_key text primary key,
  attempts integer not null check (attempts > 0),
  expires_at timestamptz not null
);
alter table cuates_commerce.storefront_access enable row level security;
alter table cuates_commerce.storefront_access_limits enable row level security;
revoke all on cuates_commerce.storefront_access, cuates_commerce.storefront_access_limits from public, anon, authenticated;
grant select, insert, update on cuates_commerce.storefront_access, cuates_commerce.storefront_access_limits to cuates_admin_runtime;
drop policy if exists admin_access on cuates_commerce.storefront_access;
drop policy if exists admin_access on cuates_commerce.storefront_access_limits;
create policy admin_access on cuates_commerce.storefront_access to cuates_admin_runtime using (true) with check (true);
create policy admin_access on cuates_commerce.storefront_access_limits to cuates_admin_runtime using (true) with check (true);
commit;
