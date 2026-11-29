-- Private schema: never expose customer details through the public Data API.
begin;
create schema if not exists cuates_commerce;
revoke all on schema cuates_commerce from public, anon, authenticated;
create table if not exists cuates_commerce.orders (
 id uuid primary key,
 request_key uuid unique not null,
 quote_hash text not null,
 language text not null check(language in ('en','es')),
 mode text not null check(mode in ('test','live')),
 status text not null default 'pending' check(status in ('pending','paid','expired')),
 currency text not null default 'usd' check(currency='usd'),
 subtotal_cents integer not null check(subtotal_cents>0),
 shipping_cents integer not null check(shipping_cents>=0),
 total_cents integer not null check(total_cents=subtotal_cents+shipping_cents),
 stripe_session_id text unique,
 stripe_payment_intent_id text unique,
 customer_name text,
 customer_email text,
 customer_phone text,
 shipping_name text,
 shipping_address jsonb,
 billing_address jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 paid_at timestamptz
);
create table if not exists cuates_commerce.order_items (
 order_id uuid not null references cuates_commerce.orders(id),
 line_number integer not null,
 product_slug text not null,
 product_name text not null,
 presentation text not null,
 quantity integer not null check(quantity>0),
 unit_price_cents integer not null check(unit_price_cents>0),
 contents jsonb not null default '[]'::jsonb,
 primary key(order_id,line_number)
);
create table if not exists cuates_commerce.stripe_events (
 event_id text primary key,
 event_type text not null,
 order_id uuid references cuates_commerce.orders(id),
 processed_at timestamptz not null default now()
);
alter table cuates_commerce.order_items add column if not exists contents jsonb not null default '[]'::jsonb;
alter table cuates_commerce.orders enable row level security;
alter table cuates_commerce.order_items enable row level security;
alter table cuates_commerce.stripe_events enable row level security;
revoke all on all tables in schema cuates_commerce from public, anon, authenticated;
create index if not exists orders_created_at_idx on cuates_commerce.orders(created_at desc);
create index if not exists orders_paid_at_idx on cuates_commerce.orders(paid_at desc) where status='paid';
comment on table cuates_commerce.orders is 'CUATESFARMZ orders. USD integer cents. Contains private delivery data. Backend only.';
commit;
