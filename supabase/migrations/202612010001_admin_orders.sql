begin;
create table if not exists cuates_commerce.admin_sessions (
 token_hash text primary key, email text not null, csrf text not null,
 credential_fingerprint text not null, created_at timestamptz not null default now(),
 expires_at timestamptz not null, revoked_at timestamptz
);
create table if not exists cuates_commerce.admin_login_limits (
 bucket_key text primary key, attempts integer not null, expires_at timestamptz not null
);
create table if not exists cuates_commerce.order_fulfillment (
 order_id uuid primary key references cuates_commerce.orders(id),
 status text not null default 'unfulfilled' check(status in ('unfulfilled','preparing','shipped','delivered','cancelled')),
 carrier text not null default '', tracking_number text not null default '', tracking_url text not null default '',
 notes text not null default '', delivery_override jsonb,
 version integer not null default 1, updated_at timestamptz not null default now(),
 shipped_at timestamptz, delivered_at timestamptz
);
create table if not exists cuates_commerce.order_activity (
 id uuid primary key, order_id uuid not null references cuates_commerce.orders(id),
 actor text not null, action text not null, previous_status text, next_status text,
 changed_fields jsonb not null default '[]'::jsonb, created_at timestamptz not null default now()
);
alter table cuates_commerce.admin_sessions enable row level security;
alter table cuates_commerce.admin_login_limits enable row level security;
alter table cuates_commerce.order_fulfillment enable row level security;
alter table cuates_commerce.order_activity enable row level security;
revoke all on cuates_commerce.admin_sessions,cuates_commerce.admin_login_limits,cuates_commerce.order_fulfillment,cuates_commerce.order_activity from public,anon,authenticated;
create index if not exists admin_sessions_expiry_idx on cuates_commerce.admin_sessions(expires_at);
create index if not exists order_activity_order_idx on cuates_commerce.order_activity(order_id,created_at desc);
create index if not exists order_fulfillment_status_idx on cuates_commerce.order_fulfillment(status);
commit;
begin;
create table if not exists cuates_commerce.catalog_settings (
 key text primary key, value jsonb not null, version integer not null default 1,
 updated_at timestamptz not null default now(), updated_by text not null
);
create table if not exists cuates_commerce.catalog_media (
 id uuid primary key, filename text not null, content_type text not null check(content_type in ('image/png','image/jpeg','image/webp')),
 data bytea not null check(octet_length(data)<=4194304), created_at timestamptz not null default now(), created_by text not null
);
create table if not exists cuates_commerce.catalog_activity (
 id uuid primary key,key text not null,actor text not null,created_at timestamptz not null default now(), version integer not null
);
alter table cuates_commerce.catalog_settings enable row level security;
alter table cuates_commerce.catalog_media enable row level security;
alter table cuates_commerce.catalog_activity enable row level security;
revoke all on cuates_commerce.catalog_settings,cuates_commerce.catalog_media,cuates_commerce.catalog_activity from public,anon,authenticated;
commit;
