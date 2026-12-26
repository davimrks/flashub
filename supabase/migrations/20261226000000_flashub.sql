-- Written by tools/supabase/schema.mjs from the PocketBase migrations. Do not edit by hand.
-- The browser only reads, and only what row level security allows. Everything that writes goes through the server.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon, service_role;

create function private.new_id() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('abcdefghijklmnopqrstuvwxyz0123456789', 1 + floor(random() * 36)::int, 1), '') from generate_series(1, 15)
$$;
create function private.touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated = clock_timestamp(); return new; end $$;

create table public."users" (
  "id" text primary key default private.new_id(),
  "email" text not null default '' check ("email" <> ''),
  "verified" boolean not null default false,
  "name" text not null default '' check (char_length("name") <= 255),
  "avatar" text not null default '',
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "role" text not null default '' check ("role" in ('', 'driver', 'operator', 'admin', 'merchant')),
  "phone" text not null default '' check (char_length("phone") <= 40),
  "company" text,
  "public_profile" boolean not null default false,
  "city" text not null default '' check (char_length("city") <= 120),
  "state" text not null default '' check (char_length("state") <= 60),
  "seq" bigint generated always as identity,
  "auth_id" uuid unique
);

create trigger touch before update on public."users" for each row execute function private.touch();

create table public."_integratedAiMessages" (
  "id" text primary key default private.new_id(),
  "userId" text not null default '',
  "role" text not null default '' check ("role" in ('user', 'assistant')),
  "content" jsonb,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."_integratedAiMessages" for each row execute function private.touch();

create table public."_integratedAiImages" (
  "id" text primary key default private.new_id(),
  "file" text not null default '' check ("file" <> ''),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."companies" (
  "id" text primary key default private.new_id(),
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "document" text not null default '' check (char_length("document") <= 2000),
  "contact_email" text not null default '' check (char_length("contact_email") <= 2000),
  "status" text not null default '' check ("status" in ('', 'active', 'suspended', 'pending')),
  "general_rewards" boolean not null default false,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "station_operator" text,
  "seq" bigint generated always as identity
);

create trigger touch before update on public."companies" for each row execute function private.touch();

create table public."memberships" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "user" text not null,
  "role" text not null default '' check ("role" in ('', 'owner', 'manager')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."memberships" for each row execute function private.touch();

create table public."units" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "address" text not null default '' check (char_length("address") <= 2000),
  "description" text not null default '' check (char_length("description") <= 2000),
  "chargers" double precision not null default 0 check ("chargers" >= 0),
  "power" double precision not null default 0 check ("power" >= 0),
  "hours" text not null default '' check (char_length("hours") <= 2000),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."units" for each row execute function private.touch();

create table public."chargers" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "unit" text not null,
  "name" text not null default '' check (char_length("name") <= 2000),
  "power" double precision not null default 0 check ("power" >= 0),
  "connector" text not null default '' check (char_length("connector") <= 2000),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."chargers" for each row execute function private.touch();

create table public."drivers" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "user" text,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "email" text not null default '',
  "phone" text not null default '' check (char_length("phone") <= 2000),
  "external_id" text not null default '' check (char_length("external_id") <= 2000),
  "tags" text not null default '' check (char_length("tags") <= 2000),
  "referral_code" text not null default '' check (char_length("referral_code") <= 2000),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."drivers" for each row execute function private.touch();

create table public."segments" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "type" text not null default '' check ("type" in ('', 'new', 'first', 'recurring', 'high_value', 'inactive', 'at_risk', 'referred', 'custom')),
  "days" double precision not null default 0 check ("days" >= 0),
  "min_sessions" double precision not null default 0 check ("min_sessions" >= 0),
  "min_value" double precision not null default 0 check ("min_value" >= 0),
  "tag" text not null default '' check (char_length("tag") <= 2000),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."segments" for each row execute function private.touch();

create table public."programs" (
  "id" text primary key default private.new_id(),
  "company" text,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "scope" text not null default '' check ("scope" in ('', 'general', 'operator')),
  "points_per_kwh" double precision not null default 0 check ("points_per_kwh" >= 0),
  "validity_days" double precision not null default 0 check ("validity_days" >= 0),
  "referral_points" double precision not null default 0 check ("referral_points" >= 0),
  "tiers" text not null default '' check (char_length("tiers") <= 2000),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."programs" for each row execute function private.touch();

create table public."campaigns" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "unit" text,
  "segment" text,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "description" text not null default '' check (char_length("description") <= 2000),
  "objective" text not null default '' check ("objective" in ('', 'acquisition', 'first', 'referral', 'recurring', 'reactivation', 'offpeak', 'special')),
  "audience" text not null default '' check (char_length("audience") <= 2000),
  "starts" timestamptz,
  "ends" timestamptz,
  "budget" double precision not null default 0 check ("budget" >= 0),
  "spent" double precision not null default 0 check ("spent" >= 0),
  "participant_limit" double precision not null default 0 check ("participant_limit" >= 0),
  "max_uses" double precision not null default 0 check ("max_uses" >= 0),
  "reward_points" double precision not null default 0 check ("reward_points" >= 0),
  "incentive_cost" double precision not null default 0 check ("incentive_cost" >= 0),
  "eligibility" text not null default '' check (char_length("eligibility") <= 2000),
  "status" text not null default '' check ("status" in ('', 'draft', 'active', 'paused', 'ended')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."campaigns" for each row execute function private.touch();

create table public."coupons" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "campaign" text not null,
  "code" text not null default '' check (char_length("code") <= 2000 and "code" <> ''),
  "expires" timestamptz,
  "limit" double precision not null default 0 check ("limit" >= 0),
  "uses" double precision not null default 0 check ("uses" >= 0),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."coupons" for each row execute function private.touch();

create table public."sessions" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "driver" text,
  "unit" text,
  "campaign" text,
  "external_id" text not null default '' check (char_length("external_id") <= 2000 and "external_id" <> ''),
  "occurred" timestamptz not null,
  "kwh" double precision not null default 0 check ("kwh" >= 0),
  "amount" double precision not null default 0 check ("amount" >= 0),
  "status" text not null default '' check ("status" in ('', 'confirmed', 'cancelled')),
  "reactivated" boolean not null default false,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "campaign_cost" double precision not null default 0 check ("campaign_cost" >= 0),
  "rank_vehicle" text not null default '' check (char_length("rank_vehicle") <= 120),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."sessions" for each row execute function private.touch();

create table public."wallets" (
  "id" text primary key default private.new_id(),
  "company" text,
  "user" text,
  "driver" text,
  "program" text not null,
  "scope" text not null default '' check ("scope" in ('', 'general', 'operator')),
  "balance" double precision not null default 0,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."wallets" for each row execute function private.touch();

create table public."points" (
  "id" text primary key default private.new_id(),
  "company" text,
  "wallet" text not null,
  "session" text,
  "amount" double precision not null default 0,
  "reason" text not null default '' check (char_length("reason") <= 2000 and "reason" <> ''),
  "key" text not null default '' check (char_length("key") <= 2000 and "key" <> ''),
  "expires" timestamptz,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."points" for each row execute function private.touch();

create table public."rewards" (
  "id" text primary key default private.new_id(),
  "company" text,
  "program" text not null,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "description" text not null default '' check (char_length("description") <= 2000),
  "points_cost" double precision not null default 0 check ("points_cost" >= 0),
  "cost" double precision not null default 0 check ("cost" >= 0),
  "stock" double precision not null default 0 check ("stock" >= 0),
  "financier" text not null default '' check (char_length("financier") <= 2000 and "financier" <> ''),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "station_id" text not null default '' check (char_length("station_id") <= 15),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."rewards" for each row execute function private.touch();

create table public."redemptions" (
  "id" text primary key default private.new_id(),
  "company" text,
  "wallet" text not null,
  "reward" text not null,
  "user" text,
  "code" text not null default '' check (char_length("code") <= 2000 and "code" <> ''),
  "key" text not null default '' check (char_length("key") <= 2000 and "key" <> ''),
  "points_cost" double precision not null default 0 check ("points_cost" >= 0),
  "cost" double precision not null default 0 check ("cost" >= 0),
  "status" text not null default '' check ("status" in ('', 'available', 'used', 'reversed')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "station_id" text not null default '' check (char_length("station_id") <= 15),
  "offer_place" text not null default '' check (char_length("offer_place") <= 1500),
  "offer_terms" text not null default '' check (char_length("offer_terms") <= 800),
  "merchant_id" text not null default '' check (char_length("merchant_id") <= 15),
  "offer_until" text not null default '' check (char_length("offer_until") <= 10),
  "offer_financier" text not null default '' check (char_length("offer_financier") <= 200),
  "settlement" text not null default '' check (char_length("settlement") <= 16),
  "offer_settle" boolean not null default false,
  "seq" bigint generated always as identity
);

create trigger touch before update on public."redemptions" for each row execute function private.touch();

create table public."referrals" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "referrer" text not null,
  "referred" text not null,
  "session" text,
  "status" text not null default '' check ("status" in ('', 'pending', 'approved', 'rejected')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."referrals" for each row execute function private.touch();

create table public."participations" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "campaign" text not null,
  "coupon" text,
  "driver" text not null,
  "session" text,
  "status" text not null default '' check ("status" in ('', 'pending', 'converted')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."participations" for each row execute function private.touch();

create table public."missions" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "program" text not null,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "description" text not null default '' check (char_length("description") <= 2000),
  "target_sessions" double precision not null default 0 check ("target_sessions" >= 0),
  "points" double precision not null default 0 check ("points" >= 0),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."missions" for each row execute function private.touch();

create table public."notifications" (
  "id" text primary key default private.new_id(),
  "company" text,
  "user" text not null,
  "title" text not null default '' check (char_length("title") <= 2000 and "title" <> ''),
  "body" text not null default '' check (char_length("body") <= 2000),
  "read" boolean not null default false,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "kind" text not null default '' check (char_length("kind") <= 20),
  "target" text not null default '' check (char_length("target") <= 60),
  "seen" text not null default '' check (char_length("seen") <= 30),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."notifications" for each row execute function private.touch();

create table public."integrations" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "provider" text not null default '' check (char_length("provider") <= 2000),
  "status" text not null default '' check ("status" in ('', 'not_configured', 'configured')),
  "description" text not null default '' check (char_length("description") <= 2000),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."integrations" for each row execute function private.touch();

create table public."audit_logs" (
  "id" text primary key default private.new_id(),
  "company" text,
  "actor" text,
  "action" text not null default '' check (char_length("action") <= 2000 and "action" <> ''),
  "entity" text not null default '' check (char_length("entity") <= 2000),
  "entity_id" text not null default '' check (char_length("entity_id") <= 2000),
  "details" jsonb,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."audit_logs" for each row execute function private.touch();

create table public."settings" (
  "id" text primary key default private.new_id(),
  "name" text not null default '' check (char_length("name") <= 2000 and "name" <> ''),
  "value" text not null default '' check (char_length("value") <= 2000),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."settings" for each row execute function private.touch();

create table public."map_stations" (
  "id" text primary key default private.new_id(),
  "name" text not null default '' check (char_length("name") <= 300 and "name" <> ''),
  "operator_name" text not null default '' check (char_length("operator_name") <= 200),
  "operator_color" text not null default '' check (char_length("operator_color") <= 32),
  "operator" text,
  "address" text not null default '' check (char_length("address") <= 400),
  "city" text not null default '' check (char_length("city") <= 120),
  "state" text not null default '' check (char_length("state") <= 60),
  "country" text not null default '' check (char_length("country") <= 60),
  "latitude" double precision not null default 0,
  "longitude" double precision not null default 0,
  "power_kw" double precision not null default 0,
  "connector" text not null default '' check (char_length("connector") <= 400),
  "technology" text not null default '' check ("technology" in ('', 'AC', 'DC', 'AC/DC')),
  "num_chargers" double precision not null default 0,
  "available" double precision not null default 0,
  "occupied" double precision not null default 0,
  "price_per_kwh" double precision not null default 0,
  "other_fees" text not null default '' check (char_length("other_fees") <= 400),
  "status" text not null default '' check ("status" in ('', 'available', 'occupied', 'offline', 'maintenance', 'unknown')),
  "hours" text not null default '' check (char_length("hours") <= 300),
  "source" text not null default '' check (char_length("source") <= 60),
  "source_id" text not null default '' check (char_length("source_id") <= 120),
  "reliability" text not null default '' check ("reliability" in ('', 'confirmed', 'pending')),
  "sponsored" boolean not null default false,
  "featured" boolean not null default false,
  "website" text not null default '',
  "last_updated" timestamptz,
  "photos" text[] not null default '{}',
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "station_operator" text,
  "cep" text not null default '' check (char_length("cep") <= 20),
  "description" text not null default '' check (char_length("description") <= 2000),
  "phone" text not null default '' check (char_length("phone") <= 60),
  "individual_power" double precision not null default 0 check ("individual_power" >= 0),
  "num_connectors" double precision not null default 0 check ("num_connectors" >= 0),
  "available_connectors" double precision not null default 0 check ("available_connectors" >= 0),
  "occupied_connectors" double precision not null default 0 check ("occupied_connectors" >= 0),
  "unavailable_connectors" double precision not null default 0 check ("unavailable_connectors" >= 0),
  "parking_fee" text not null default '' check (char_length("parking_fee") <= 200),
  "activation_fee" text not null default '' check (char_length("activation_fee") <= 200),
  "currency" text not null default '' check (char_length("currency") <= 10),
  "is_free" boolean not null default false,
  "price_source" text not null default '' check ("price_source" in ('', 'manual', 'automatic')),
  "price_updated" timestamptz,
  "price_notes" text not null default '' check (char_length("price_notes") <= 1000),
  "observations" text not null default '' check (char_length("observations") <= 2000),
  "navigation_url" text not null default '',
  "published" boolean not null default false,
  "origin" text not null default '' check ("origin" in ('', 'manual', 'integrated', 'manual_integrated')),
  "ocpi_operator_id" text not null default '' check (char_length("ocpi_operator_id") <= 120),
  "ocpi_location_id" text not null default '' check (char_length("ocpi_location_id") <= 200),
  "ocpi_evse_uid" text not null default '' check (char_length("ocpi_evse_uid") <= 200),
  "ocpi_last_sync" timestamptz,
  "ocpi_sync_error" text not null default '' check (char_length("ocpi_sync_error") <= 1000),
  "deleted" boolean not null default false,
  "manual_overrides" jsonb,
  "charger_powers" jsonb,
  "seq" bigint generated always as identity
);

create trigger touch before update on public."map_stations" for each row execute function private.touch();

create table public."achievements" (
  "id" text primary key default private.new_id(),
  "category" text not null default '' check ("category" in ('charges', 'energy', 'explorer')),
  "level" double precision not null default 0 check ("level" >= 1),
  "threshold" double precision not null default 0 check ("threshold" >= 0),
  "name" text not null default '' check (char_length("name") <= 200 and "name" <> ''),
  "description" text not null default '' check (char_length("description") <= 2000),
  "points_reward" double precision not null default 0 check ("points_reward" >= 0),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."achievements" for each row execute function private.touch();

create table public."user_achievements" (
  "id" text primary key default private.new_id(),
  "user" text not null,
  "achievement" text not null,
  "unlocked_at" timestamptz not null,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seen" text not null default '' check (char_length("seen") <= 30),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."user_achievements" for each row execute function private.touch();

create table public."station_operators" (
  "id" text primary key default private.new_id(),
  "name" text not null default '' check (char_length("name") <= 200 and "name" <> ''),
  "slug" text not null default '' check (char_length("slug") <= 200),
  "logo" text not null default '',
  "color" text not null default '' check (char_length("color") <= 32),
  "website" text not null default '',
  "phone" text not null default '' check (char_length("phone") <= 60),
  "description" text not null default '' check (char_length("description") <= 1000),
  "status" text not null default '' check ("status" in ('', 'active', 'inactive')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."station_operators" for each row execute function private.touch();

create table public."station_price_history" (
  "id" text primary key default private.new_id(),
  "station" text not null,
  "operator" text,
  "price_per_kwh" double precision not null default 0 check ("price_per_kwh" >= 0),
  "parking_fee" text not null default '' check (char_length("parking_fee") <= 200),
  "activation_fee" text not null default '' check (char_length("activation_fee") <= 200),
  "other_fees" text not null default '' check (char_length("other_fees") <= 400),
  "source" text not null default '' check ("source" in ('', 'manual', 'automatic')),
  "notes" text not null default '' check (char_length("notes") <= 1000),
  "changed_by" text,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."station_price_history" for each row execute function private.touch();

create table public."ocpi_connections" (
  "id" text primary key default private.new_id(),
  "name" text not null default '' check (char_length("name") <= 200 and "name" <> ''),
  "provider" text not null default '' check (char_length("provider") <= 200),
  "base_url" text not null default '',
  "token" text not null default '' check (char_length("token") <= 500),
  "version" text not null default '' check ("version" in ('', '2.1.1', '2.2', '2.2.1')),
  "status" text not null default '' check ("status" in ('', 'not_configured', 'connected', 'error', 'disabled')),
  "auto_sync" boolean not null default false,
  "last_sync" timestamptz,
  "last_error" text not null default '' check (char_length("last_error") <= 1000),
  "last_sync_summary" jsonb,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "integration_type" text not null default '' check ("integration_type" in ('', 'ocpi', 'api')),
  "auth_method" text not null default '' check (char_length("auth_method") <= 60),
  "api_key" text not null default '' check (char_length("api_key") <= 500),
  "client_id" text not null default '' check (char_length("client_id") <= 300),
  "client_secret" text not null default '' check (char_length("client_secret") <= 500),
  "access_token" text not null default '' check (char_length("access_token") <= 1000),
  "refresh_token" text not null default '' check (char_length("refresh_token") <= 1000),
  "party_id" text not null default '' check (char_length("party_id") <= 60),
  "country_code" text not null default '' check (char_length("country_code") <= 10),
  "modules" jsonb,
  "sync_history" jsonb,
  "seq" bigint generated always as identity
);

create trigger touch before update on public."ocpi_connections" for each row execute function private.touch();

create table public."station_imports" (
  "id" text primary key default private.new_id(),
  "filename" text not null default '' check (char_length("filename") <= 200),
  "status" text not null default '' check ("status" in ('pending', 'completed', 'failed')),
  "total" double precision not null default 0,
  "imported" double precision not null default 0,
  "duplicates" double precision not null default 0,
  "errors" double precision not null default 0,
  "summary" jsonb,
  "actor" text,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."station_imports" for each row execute function private.touch();

create table public."ranking_prizes" (
  "id" text primary key default private.new_id(),
  "rules" text not null default '' check (char_length("rules") <= 12000 and "rules" <> ''),
  "published" boolean not null default false,
  "version" double precision not null default 0,
  "company" text,
  "series" text not null default '' check (char_length("series") <= 15),
  "closed" text not null default '' check (char_length("closed") <= 30),
  "paused" text not null default '' check (char_length("paused") <= 300),
  "seq" bigint generated always as identity
);

create table public."garage_items" (
  "id" text primary key default private.new_id(),
  "name" text not null default '' check (char_length("name") <= 60 and "name" <> ''),
  "kind" text not null default '' check (char_length("kind") <= 12 and "kind" <> ''),
  "design" text not null default '' check (char_length("design") <= 16 and "design" <> ''),
  "color" text not null default '' check (char_length("color") <= 7 and "color" <> ''),
  "cost" double precision not null default 0 check ("cost" >= 0 and "cost" = trunc("cost")),
  "active" boolean not null default false,
  "version" double precision not null default 0,
  "seq" bigint generated always as identity
);

create table public."garage_inventory" (
  "id" text primary key default private.new_id(),
  "user" text not null,
  "item" text not null,
  "paid" double precision not null default 0 check ("paid" >= 0 and "paid" = trunc("paid")),
  "equipped" boolean not null default false,
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."hub_merchants" (
  "id" text primary key default private.new_id(),
  "station" text not null,
  "name" text not null default '' check (char_length("name") <= 100 and "name" <> ''),
  "address" text not null default '' check (char_length("address") <= 200 and "address" <> ''),
  "active" boolean not null default false,
  "seq" bigint generated always as identity
);

create table public."hub_vehicles" (
  "id" text primary key default private.new_id(),
  "owner" text not null,
  "brand" text not null default '' check (char_length("brand") <= 40 and "brand" <> ''),
  "model" text not null default '' check (char_length("model") <= 60 and "model" <> ''),
  "body" text not null default '' check (char_length("body") <= 20 and "body" <> ''),
  "color" text not null default '' check (char_length("color") <= 7 and "color" <> ''),
  "seq" bigint generated always as identity
);

create table public."hub_offers" (
  "id" text primary key default private.new_id(),
  "reward" text not null,
  "merchant" text not null,
  "terms" text not null default '' check (char_length("terms") <= 800 and "terms" <> ''),
  "until" text not null default '' check (char_length("until") <= 10 and "until" <> ''),
  "theme" text not null default '' check (char_length("theme") <= 16 and "theme" <> ''),
  "photo" text not null default '' check (char_length("photo") <= 180000),
  "settle" boolean not null default false,
  "seq" bigint generated always as identity
);

create table public."vehicle_models" (
  "id" text primary key default private.new_id(),
  "model_key" text not null default '' check (char_length("model_key") <= 120 and "model_key" <> ''),
  "paint" text not null default '' check (char_length("paint") <= 160),
  "yaw" double precision not null default 0 check ("yaw" >= -180 and "yaw" <= 180),
  "asset" text not null default '' check ("asset" <> ''),
  "seq" bigint generated always as identity
);

create table public."hub_merchant_staff" (
  "id" text primary key default private.new_id(),
  "merchant" text not null,
  "user" text not null,
  "active" boolean not null default false,
  "owner" boolean not null default false,
  "seq" bigint generated always as identity
);

create table public."loyalty_cards" (
  "id" text primary key default private.new_id(),
  "company" text,
  "merchant" text,
  "rules" text not null default '' check (char_length("rules") <= 1000 and "rules" <> ''),
  "active" boolean not null default false,
  "since" text not null default '' check (char_length("since") <= 30),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."loyalty_holders" (
  "id" text primary key default private.new_id(),
  "card" text not null,
  "user" text not null,
  "round" double precision not null default 0,
  "rules" text not null default '' check (char_length("rules") <= 1000 and "rules" <> ''),
  "count" double precision not null default 0,
  "status" text not null default '' check (char_length("status") <= 10 and "status" <> ''),
  "until" text not null default '' check (char_length("until") <= 10),
  "code" text not null default '' check (char_length("code") <= 20),
  "credit" text not null default '' check (char_length("credit") <= 60),
  "finished" text not null default '' check (char_length("finished") <= 30),
  "used" text not null default '' check (char_length("used") <= 30),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."loyalty_stamps" (
  "id" text primary key default private.new_id(),
  "holder" text not null,
  "session" text,
  "place" text not null default '' check (char_length("place") <= 200),
  "at" text not null default '' check (char_length("at") <= 30),
  "key" text not null default '' check (char_length("key") <= 120 and "key" <> ''),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."loyalty_passes" (
  "id" text primary key default private.new_id(),
  "user" text not null,
  "code" text not null default '' check (char_length("code") <= 6 and "code" <> ''),
  "until" text not null default '' check (char_length("until") <= 30 and "until" <> ''),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."contest_entries" (
  "id" text primary key default private.new_id(),
  "prize" text not null,
  "user" text not null,
  "joined" text not null default '' check (char_length("joined") <= 30 and "joined" <> ''),
  "left" text not null default '' check (char_length("left") <= 30),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."contest_results" (
  "id" text primary key default private.new_id(),
  "prize" text not null,
  "user" text not null,
  "position" double precision not null default 0,
  "score" double precision not null default 0,
  "amount" double precision not null default 0,
  "tied" boolean not null default false,
  "paid" text not null default '' check (char_length("paid") <= 30),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."network_links" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "operator" text,
  "stage" text not null default '' check ("stage" in ('keys', 'test', 'live', 'off')),
  "url" text not null default '' check (char_length("url") <= 500 and "url" <> ''),
  "version" text not null default '' check (char_length("version") <= 10),
  "country" text not null default '' check (char_length("country") <= 2),
  "party" text not null default '' check (char_length("party") <= 3),
  "key_out" text not null default '' check (char_length("key_out") <= 4000),
  "key_in" text not null default '' check (char_length("key_in") <= 64),
  "endpoints" jsonb,
  "agreement" text not null default '' check (char_length("agreement") <= 30),
  "tested" text not null default '' check (char_length("tested") <= 30),
  "since" text not null default '' check (char_length("since") <= 30),
  "pushes" boolean not null default false,
  "cursor" text not null default '' check (char_length("cursor") <= 30),
  "next" text not null default '' check (char_length("next") <= 30),
  "signal" text not null default '' check (char_length("signal") <= 30),
  "failing" text not null default '' check (char_length("failing") <= 30),
  "failures" double precision not null default 0,
  "problem" text not null default '' check (char_length("problem") <= 300),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."network_links" for each row execute function private.touch();

create table public."network_clients" (
  "id" text primary key default private.new_id(),
  "driver" text not null,
  "company" text not null,
  "doc" text not null default '' check (char_length("doc") <= 64),
  "agreed" text not null default '' check (char_length("agreed") <= 30),
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."network_cdrs" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "ident" text not null default '' check (char_length("ident") <= 60 and "ident" <> ''),
  "status" text not null default '' check ("status" in ('test', 'done', 'unmatched', 'review', 'refused', 'waiting', 'credit', 'credited')),
  "reason" text not null default '' check (char_length("reason") <= 300),
  "code" text not null default '' check (char_length("code") <= 60),
  "contract" text not null default '' check (char_length("contract") <= 60),
  "location" text not null default '' check (char_length("location") <= 60),
  "place" text not null default '' check (char_length("place") <= 300),
  "started" text not null default '' check (char_length("started") <= 30),
  "ended" text not null default '' check (char_length("ended") <= 30),
  "kwh" double precision not null default 0,
  "amount" double precision not null default 0,
  "reference" text not null default '' check (char_length("reference") <= 60),
  "charge" text not null default '' check (char_length("charge") <= 60),
  "session" text,
  "original" jsonb,
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."network_live" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "user" text,
  "ident" text not null default '' check (char_length("ident") <= 60 and "ident" <> ''),
  "code" text not null default '' check (char_length("code") <= 60),
  "contract" text not null default '' check (char_length("contract") <= 60),
  "place" text not null default '' check (char_length("place") <= 300),
  "started" text not null default '' check (char_length("started") <= 30),
  "seen" text not null default '' check (char_length("seen") <= 30),
  "kwh" double precision not null default 0,
  "points" double precision not null default 0,
  "general" double precision not null default 0,
  "state" text not null default '' check ("state" in ('charging', 'ended', 'review', 'done', 'undone')),
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."network_live" for each row execute function private.touch();

create table public."network_tries" (
  "id" text primary key default private.new_id(),
  "company" text not null,
  "user" text not null,
  "driver" text,
  "kind" text not null default '' check ("kind" in ('doc', 'receipt')),
  "code" text not null default '' check (char_length("code") <= 64),
  "until" text not null default '' check (char_length("until") <= 30),
  "wrong" double precision not null default 0,
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."network_wishes" (
  "id" text primary key default private.new_id(),
  "operator" text not null,
  "user" text not null,
  "created" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create table public."invites" (
  "id" text primary key default private.new_id(),
  "owner" text not null,
  "guest" text,
  "code" text not null default '' check (char_length("code") <= 30),
  "status" text not null default '' check ("status" in ('open', 'waiting', 'done', 'void')),
  "until" text not null default '' check (char_length("until") <= 30),
  "finished" text not null default '' check (char_length("finished") <= 30),
  "session" text,
  "company" text,
  "points" double precision not null default 0,
  "created" timestamptz not null default clock_timestamp(),
  "updated" timestamptz not null default clock_timestamp(),
  "seq" bigint generated always as identity
);

create trigger touch before update on public."invites" for each row execute function private.touch();

alter table public."users" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."companies" add foreign key ("station_operator") references public."station_operators" (id) on delete set null;

alter table public."memberships" add foreign key ("company") references public."companies" (id);

alter table public."memberships" add foreign key ("user") references public."users" (id);

alter table public."units" add foreign key ("company") references public."companies" (id);

alter table public."chargers" add foreign key ("company") references public."companies" (id);

alter table public."chargers" add foreign key ("unit") references public."units" (id);

alter table public."drivers" add foreign key ("company") references public."companies" (id);

alter table public."drivers" add foreign key ("user") references public."users" (id) on delete set null;

alter table public."segments" add foreign key ("company") references public."companies" (id);

alter table public."programs" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."campaigns" add foreign key ("company") references public."companies" (id);

alter table public."campaigns" add foreign key ("unit") references public."units" (id) on delete set null;

alter table public."campaigns" add foreign key ("segment") references public."segments" (id) on delete set null;

alter table public."coupons" add foreign key ("company") references public."companies" (id);

alter table public."coupons" add foreign key ("campaign") references public."campaigns" (id);

alter table public."sessions" add foreign key ("company") references public."companies" (id);

alter table public."sessions" add foreign key ("driver") references public."drivers" (id) on delete set null;

alter table public."sessions" add foreign key ("unit") references public."units" (id) on delete set null;

alter table public."sessions" add foreign key ("campaign") references public."campaigns" (id) on delete set null;

alter table public."wallets" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."wallets" add foreign key ("user") references public."users" (id) on delete set null;

alter table public."wallets" add foreign key ("driver") references public."drivers" (id) on delete set null;

alter table public."wallets" add foreign key ("program") references public."programs" (id);

alter table public."points" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."points" add foreign key ("wallet") references public."wallets" (id);

alter table public."points" add foreign key ("session") references public."sessions" (id) on delete set null;

alter table public."rewards" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."rewards" add foreign key ("program") references public."programs" (id);

alter table public."redemptions" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."redemptions" add foreign key ("wallet") references public."wallets" (id);

alter table public."redemptions" add foreign key ("reward") references public."rewards" (id);

alter table public."redemptions" add foreign key ("user") references public."users" (id) on delete set null;

alter table public."referrals" add foreign key ("company") references public."companies" (id);

alter table public."referrals" add foreign key ("referrer") references public."drivers" (id);

alter table public."referrals" add foreign key ("referred") references public."drivers" (id);

alter table public."referrals" add foreign key ("session") references public."sessions" (id) on delete set null;

alter table public."participations" add foreign key ("company") references public."companies" (id);

alter table public."participations" add foreign key ("campaign") references public."campaigns" (id);

alter table public."participations" add foreign key ("coupon") references public."coupons" (id) on delete set null;

alter table public."participations" add foreign key ("driver") references public."drivers" (id);

alter table public."participations" add foreign key ("session") references public."sessions" (id) on delete set null;

alter table public."missions" add foreign key ("company") references public."companies" (id);

alter table public."missions" add foreign key ("program") references public."programs" (id);

alter table public."notifications" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."notifications" add foreign key ("user") references public."users" (id);

alter table public."integrations" add foreign key ("company") references public."companies" (id);

alter table public."audit_logs" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."audit_logs" add foreign key ("actor") references public."users" (id) on delete set null;

alter table public."map_stations" add foreign key ("operator") references public."companies" (id) on delete set null;

alter table public."map_stations" add foreign key ("station_operator") references public."station_operators" (id) on delete set null;

alter table public."user_achievements" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."user_achievements" add foreign key ("achievement") references public."achievements" (id) on delete cascade;

alter table public."station_price_history" add foreign key ("station") references public."map_stations" (id) on delete cascade;

alter table public."station_price_history" add foreign key ("operator") references public."station_operators" (id) on delete set null;

alter table public."station_price_history" add foreign key ("changed_by") references public."users" (id) on delete set null;

alter table public."station_imports" add foreign key ("actor") references public."users" (id) on delete set null;

alter table public."ranking_prizes" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."garage_inventory" add foreign key ("user") references public."users" (id);

alter table public."garage_inventory" add foreign key ("item") references public."garage_items" (id);

alter table public."hub_merchants" add foreign key ("station") references public."map_stations" (id);

alter table public."hub_vehicles" add foreign key ("owner") references public."users" (id);

alter table public."hub_offers" add foreign key ("reward") references public."rewards" (id);

alter table public."hub_offers" add foreign key ("merchant") references public."hub_merchants" (id);

alter table public."hub_merchant_staff" add foreign key ("merchant") references public."hub_merchants" (id);

alter table public."hub_merchant_staff" add foreign key ("user") references public."users" (id);

alter table public."loyalty_cards" add foreign key ("company") references public."companies" (id) on delete set null;

alter table public."loyalty_cards" add foreign key ("merchant") references public."hub_merchants" (id) on delete set null;

alter table public."loyalty_holders" add foreign key ("card") references public."loyalty_cards" (id) on delete cascade;

alter table public."loyalty_holders" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."loyalty_stamps" add foreign key ("holder") references public."loyalty_holders" (id) on delete cascade;

alter table public."loyalty_stamps" add foreign key ("session") references public."sessions" (id) on delete set null;

alter table public."loyalty_passes" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."contest_entries" add foreign key ("prize") references public."ranking_prizes" (id) on delete cascade;

alter table public."contest_entries" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."contest_results" add foreign key ("prize") references public."ranking_prizes" (id) on delete cascade;

alter table public."contest_results" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."network_links" add foreign key ("company") references public."companies" (id) on delete cascade;

alter table public."network_links" add foreign key ("operator") references public."station_operators" (id) on delete set null;

alter table public."network_clients" add foreign key ("driver") references public."drivers" (id) on delete cascade;

alter table public."network_clients" add foreign key ("company") references public."companies" (id) on delete cascade;

alter table public."network_cdrs" add foreign key ("company") references public."companies" (id) on delete cascade;

alter table public."network_cdrs" add foreign key ("session") references public."sessions" (id) on delete set null;

alter table public."network_live" add foreign key ("company") references public."companies" (id) on delete cascade;

alter table public."network_live" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."network_tries" add foreign key ("company") references public."companies" (id) on delete cascade;

alter table public."network_tries" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."network_tries" add foreign key ("driver") references public."drivers" (id) on delete cascade;

alter table public."network_wishes" add foreign key ("operator") references public."station_operators" (id) on delete cascade;

alter table public."network_wishes" add foreign key ("user") references public."users" (id) on delete cascade;

alter table public."invites" add foreign key ("owner") references public."users" (id) on delete cascade;

alter table public."invites" add foreign key ("guest") references public."users" (id) on delete cascade;

alter table public."invites" add foreign key ("session") references public."sessions" (id) on delete set null;

alter table public."invites" add foreign key ("company") references public."companies" (id) on delete set null;

create unique index "idx_email__pb_users_auth_" on public."users" ("email") where "email" <> '';

create index "idx_WPAhfnyyQ7" on public."_integratedAiMessages" ("userId");

create unique index "idx_membership" on public."memberships" ("company", "user") nulls not distinct;

create unique index "idx_driver_email" on public."drivers" ("company", "email") where "email" <> '';

create unique index "idx_driver_external" on public."drivers" ("company", "external_id") where "external_id" <> '';

create unique index "idx_referral_code" on public."drivers" ("referral_code") where "referral_code" <> '';

create index "idx_driver_company_user" on public."drivers" ("company", "user");

create index "idx_campaigns_company_status" on public."campaigns" ("company", "status");

create unique index "idx_coupon_code" on public."coupons" ("code");

create unique index "idx_session_unique" on public."sessions" ("company", "external_id") nulls not distinct;

create index "idx_sessions_company_occurred" on public."sessions" ("company", "occurred");

create unique index "idx_wallet_driver" on public."wallets" ("driver", "program") where "driver" is not null;

create unique index "idx_wallet_user" on public."wallets" ("user", "program") where "user" is not null;

create unique index "idx_point_key" on public."points" ("key");

create index "idx_points_wallet_created" on public."points" ("wallet", "created");

create unique index "idx_redemption_key" on public."redemptions" ("key");

create index "redemption_merchant_code" on public."redemptions" ("merchant_id", "code");

create unique index "idx_referred" on public."referrals" ("referred") nulls not distinct;

create unique index "idx_participation" on public."participations" ("campaign", "driver") nulls not distinct;

create index "notification_user" on public."notifications" ("user", "read");

create index "idx_audit_company_created" on public."audit_logs" ("company", "created");

create unique index "idx_setting_name" on public."settings" ("name");

create unique index "idx_achievement_cat_level" on public."achievements" ("category", "level");

create index "idx_achievements_category" on public."achievements" ("category");

create unique index "idx_user_achievement" on public."user_achievements" ("user", "achievement") nulls not distinct;

create index "idx_user_ach_user" on public."user_achievements" ("user");

create unique index "idx_station_operator_slug" on public."station_operators" ("slug") where "slug" <> '';

create index "idx_price_history_station" on public."station_price_history" ("station", "created");

create index "idx_station_imports_created" on public."station_imports" ("created" desc);

create unique index "garage_design" on public."garage_items" ("kind", "design", "color");

create unique index "garage_owned" on public."garage_inventory" ("user", "item") nulls not distinct;

create unique index "merchant_at" on public."hub_merchants" ("station", lower("name")) nulls not distinct;

create unique index "vehicle_owner" on public."hub_vehicles" ("owner") nulls not distinct;

create unique index "hub_reward" on public."hub_offers" ("reward") nulls not distinct;

create unique index "vehicle_model_key" on public."vehicle_models" ("model_key");

create unique index "merchant_user" on public."hub_merchant_staff" ("merchant", "user") nulls not distinct;

create unique index "loyalty_owner" on public."loyalty_cards" ("company", "merchant") nulls not distinct;

create unique index "loyalty_round" on public."loyalty_holders" ("card", "user", "round") nulls not distinct;

create unique index "loyalty_code" on public."loyalty_holders" ("code") where "code" <> '';

create unique index "loyalty_stamp_key" on public."loyalty_stamps" ("key");

create index "loyalty_stamp_session" on public."loyalty_stamps" ("session");

create unique index "loyalty_pass_user" on public."loyalty_passes" ("user") nulls not distinct;

create unique index "loyalty_pass_code" on public."loyalty_passes" ("code");

create unique index "contest_entry_active" on public."contest_entries" ("prize", "user") where "left" = '';

create unique index "contest_result_user" on public."contest_results" ("prize", "user") nulls not distinct;

create unique index "network_link_company" on public."network_links" ("company") nulls not distinct;

create unique index "network_link_party" on public."network_links" ("country", "party") where "party" <> '';

create unique index "network_link_key" on public."network_links" ("key_in") where "key_in" <> '';

create unique index "network_client_driver" on public."network_clients" ("driver") nulls not distinct;

create unique index "network_client_doc" on public."network_clients" ("company", "doc") where "doc" <> '';

create unique index "network_cdr_ident" on public."network_cdrs" ("company", "ident") nulls not distinct;

create index "network_cdr_status" on public."network_cdrs" ("company", "status", "ended");

create index "network_cdr_session" on public."network_cdrs" ("session");

create unique index "network_live_ident" on public."network_live" ("company", "ident") nulls not distinct;

create index "network_live_user" on public."network_live" ("user", "updated");

create index "network_try_user" on public."network_tries" ("user", "company", "kind", "created");

create unique index "network_wish_user" on public."network_wishes" ("operator", "user") nulls not distinct;

create unique index "invite_code" on public."invites" ("code") where "code" <> '';

create unique index "invite_open" on public."invites" ("owner") where "status" = 'open';

create unique index "invite_guest" on public."invites" ("guest") where "guest" is not null;

create index "invite_owner" on public."invites" ("owner", "created");

create index "invite_session" on public."invites" ("session");

create index "fk_users_company" on public."users" ("company");

create index "fk_companies_station_operator" on public."companies" ("station_operator");

create index "fk_memberships_user" on public."memberships" ("user");

create index "fk_units_company" on public."units" ("company");

create index "fk_chargers_company" on public."chargers" ("company");

create index "fk_chargers_unit" on public."chargers" ("unit");

create index "fk_drivers_user" on public."drivers" ("user");

create index "fk_segments_company" on public."segments" ("company");

create index "fk_programs_company" on public."programs" ("company");

create index "fk_campaigns_unit" on public."campaigns" ("unit");

create index "fk_campaigns_segment" on public."campaigns" ("segment");

create index "fk_coupons_company" on public."coupons" ("company");

create index "fk_coupons_campaign" on public."coupons" ("campaign");

create index "fk_sessions_driver" on public."sessions" ("driver");

create index "fk_sessions_unit" on public."sessions" ("unit");

create index "fk_sessions_campaign" on public."sessions" ("campaign");

create index "fk_wallets_company" on public."wallets" ("company");

create index "fk_wallets_user" on public."wallets" ("user");

create index "fk_wallets_driver" on public."wallets" ("driver");

create index "fk_wallets_program" on public."wallets" ("program");

create index "fk_points_company" on public."points" ("company");

create index "fk_points_session" on public."points" ("session");

create index "fk_rewards_company" on public."rewards" ("company");

create index "fk_rewards_program" on public."rewards" ("program");

create index "fk_redemptions_company" on public."redemptions" ("company");

create index "fk_redemptions_wallet" on public."redemptions" ("wallet");

create index "fk_redemptions_reward" on public."redemptions" ("reward");

create index "fk_redemptions_user" on public."redemptions" ("user");

create index "fk_referrals_company" on public."referrals" ("company");

create index "fk_referrals_referrer" on public."referrals" ("referrer");

create index "fk_referrals_session" on public."referrals" ("session");

create index "fk_participations_company" on public."participations" ("company");

create index "fk_participations_coupon" on public."participations" ("coupon");

create index "fk_participations_driver" on public."participations" ("driver");

create index "fk_participations_session" on public."participations" ("session");

create index "fk_missions_company" on public."missions" ("company");

create index "fk_missions_program" on public."missions" ("program");

create index "fk_notifications_company" on public."notifications" ("company");

create index "fk_integrations_company" on public."integrations" ("company");

create index "fk_audit_logs_actor" on public."audit_logs" ("actor");

create index "fk_map_stations_operator" on public."map_stations" ("operator");

create index "fk_map_stations_station_operator" on public."map_stations" ("station_operator");

create index "fk_user_achievements_achievement" on public."user_achievements" ("achievement");

create index "fk_station_price_history_operator" on public."station_price_history" ("operator");

create index "fk_station_price_history_changed_by" on public."station_price_history" ("changed_by");

create index "fk_station_imports_actor" on public."station_imports" ("actor");

create index "fk_ranking_prizes_company" on public."ranking_prizes" ("company");

create index "fk_garage_inventory_item" on public."garage_inventory" ("item");

create index "fk_hub_offers_merchant" on public."hub_offers" ("merchant");

create index "fk_hub_merchant_staff_user" on public."hub_merchant_staff" ("user");

create index "fk_loyalty_cards_merchant" on public."loyalty_cards" ("merchant");

create index "fk_loyalty_holders_user" on public."loyalty_holders" ("user");

create index "fk_loyalty_stamps_holder" on public."loyalty_stamps" ("holder");

create index "fk_contest_entries_prize" on public."contest_entries" ("prize");

create index "fk_contest_entries_user" on public."contest_entries" ("user");

create index "fk_contest_results_user" on public."contest_results" ("user");

create index "fk_network_links_operator" on public."network_links" ("operator");

create index "fk_network_clients_company" on public."network_clients" ("company");

create index "fk_network_tries_company" on public."network_tries" ("company");

create index "fk_network_tries_driver" on public."network_tries" ("driver");

create index "fk_network_wishes_user" on public."network_wishes" ("user");

create index "fk_invites_guest" on public."invites" ("guest");

create index "fk_invites_company" on public."invites" ("company");

-- Who is asking.
create function private.me() returns text language sql stable security definer set search_path = '' as $$ select id from public.users where auth_id = (select auth.uid()) $$;
create function private.my_role() returns text language sql stable security definer set search_path = '' as $$ select role from public.users where auth_id = (select auth.uid()) $$;
create function private.my_company() returns text language sql stable security definer set search_path = '' as $$ select company from public.users where auth_id = (select auth.uid()) $$;

create function private.memberships_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.units_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.chargers_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.drivers_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.segments_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.programs_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.campaigns_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.coupons_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.coupons_campaign_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."campaigns" t1 where t1.id = target $$;
create function private.sessions_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.sessions_driver_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."user" from public."drivers" t1 where t1.id = target $$;
create function private.wallets_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.wallets_driver_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."user" from public."drivers" t1 where t1.id = target $$;
create function private.points_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.points_wallet_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."user" from public."wallets" t1 where t1.id = target $$;
create function private.points_wallet_driver_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t2."user" from public."wallets" t1 join public."drivers" t2 on t2.id = t1."driver" where t1.id = target $$;
create function private.rewards_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.rewards_program_scope(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."scope" from public."programs" t1 where t1.id = target $$;
create function private.redemptions_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.redemptions_wallet_driver_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t2."user" from public."wallets" t1 join public."drivers" t2 on t2.id = t1."driver" where t1.id = target $$;
create function private.referrals_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.referrals_referrer_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."user" from public."drivers" t1 where t1.id = target $$;
create function private.referrals_referred_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."user" from public."drivers" t1 where t1.id = target $$;
create function private.participations_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.participations_driver_user(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."user" from public."drivers" t1 where t1.id = target $$;
create function private.missions_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.integrations_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;
create function private.audit_logs_company_status(target text) returns text language sql stable security definer set search_path = '' as $$ select t1."status" from public."companies" t1 where t1.id = target $$;

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

alter table public."users" enable row level security;
grant select ("id", "email", "verified", "name", "avatar", "created", "updated", "role", "phone", "company", "public_profile", "city", "state") on public."users" to authenticated;
create policy "read" on public."users" for select to authenticated using ("id" = (select private.me()) or (select private.my_role()) = 'admin');
alter table public."_integratedAiMessages" enable row level security;
grant select ("id", "userId", "role", "content", "created", "updated") on public."_integratedAiMessages" to authenticated;
create policy "read" on public."_integratedAiMessages" for select to authenticated using ((select private.me()) is not null and "userId" = (select private.me()));
alter table public."_integratedAiImages" enable row level security;
alter table public."companies" enable row level security;
grant select ("id", "name", "document", "contact_email", "status", "general_rewards", "created", "updated", "station_operator") on public."companies" to authenticated;
create policy "read" on public."companies" for select to authenticated using ((select private.my_role()) = 'admin' or "id" = (select private.my_company()));
alter table public."memberships" enable row level security;
grant select ("id", "company", "user", "role", "created", "updated") on public."memberships" to authenticated;
create policy "read" on public."memberships" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.memberships_company_status("company") = 'active'));
alter table public."units" enable row level security;
grant select ("id", "company", "name", "address", "description", "chargers", "power", "hours", "status", "created", "updated") on public."units" to authenticated;
create policy "read" on public."units" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.units_company_status("company") = 'active'));
alter table public."chargers" enable row level security;
grant select ("id", "company", "unit", "name", "power", "connector", "status", "created", "updated") on public."chargers" to authenticated;
create policy "read" on public."chargers" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.chargers_company_status("company") = 'active'));
alter table public."drivers" enable row level security;
grant select ("id", "company", "user", "name", "email", "phone", "external_id", "tags", "referral_code", "created", "updated") on public."drivers" to authenticated;
create policy "read" on public."drivers" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.drivers_company_status("company") = 'active') or ("user" = (select private.me()) and (select private.me()) is not null));
alter table public."segments" enable row level security;
grant select ("id", "company", "name", "type", "days", "min_sessions", "min_value", "tag", "created", "updated") on public."segments" to authenticated;
create policy "read" on public."segments" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.segments_company_status("company") = 'active'));
alter table public."programs" enable row level security;
grant select ("id", "company", "name", "scope", "points_per_kwh", "validity_days", "referral_points", "tiers", "status", "created", "updated") on public."programs" to authenticated;
create policy "read" on public."programs" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.programs_company_status("company") = 'active') or ((select private.me()) is not null and "scope" = 'general') or ((select private.my_role()) = 'driver' and "status" = 'active' and private.programs_company_status("company") = 'active'));
alter table public."campaigns" enable row level security;
grant select ("id", "company", "unit", "segment", "name", "description", "objective", "audience", "starts", "ends", "budget", "spent", "participant_limit", "max_uses", "reward_points", "incentive_cost", "eligibility", "status", "created", "updated") on public."campaigns" to authenticated;
create policy "read" on public."campaigns" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.campaigns_company_status("company") = 'active') or ((select private.my_role()) = 'driver' and (select private.me()) is not null and "status" = 'active' and private.campaigns_company_status("company") = 'active'));
alter table public."coupons" enable row level security;
grant select ("id", "company", "campaign", "code", "expires", "limit", "uses", "status", "created", "updated") on public."coupons" to authenticated;
create policy "read" on public."coupons" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.coupons_company_status("company") = 'active') or ((select private.my_role()) = 'driver' and (select private.me()) is not null and "status" = 'active' and private.coupons_campaign_status("campaign") = 'active' and private.coupons_company_status("company") = 'active'));
alter table public."sessions" enable row level security;
grant select ("id", "company", "driver", "unit", "campaign", "external_id", "occurred", "kwh", "amount", "status", "reactivated", "created", "updated", "campaign_cost") on public."sessions" to authenticated;
create policy "read" on public."sessions" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.sessions_company_status("company") = 'active') or (private.sessions_driver_user("driver") = (select private.me()) and (select private.me()) is not null));
alter table public."wallets" enable row level security;
grant select ("id", "company", "user", "driver", "program", "scope", "balance", "created", "updated") on public."wallets" to authenticated;
create policy "read" on public."wallets" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.wallets_company_status("company") = 'active') or ((select private.me()) is not null and ("user" = (select private.me()) or private.wallets_driver_user("driver") = (select private.me()))));
alter table public."points" enable row level security;
grant select ("id", "company", "wallet", "session", "amount", "reason", "key", "expires", "created", "updated") on public."points" to authenticated;
create policy "read" on public."points" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.points_company_status("company") = 'active') or ((select private.me()) is not null and (private.points_wallet_user("wallet") = (select private.me()) or private.points_wallet_driver_user("wallet") = (select private.me()))));
alter table public."rewards" enable row level security;
grant select ("id", "company", "program", "name", "description", "points_cost", "cost", "stock", "financier", "status", "created", "updated", "station_id") on public."rewards" to authenticated;
create policy "read" on public."rewards" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.rewards_company_status("company") = 'active') or ((select private.my_role()) = 'driver' and (select private.me()) is not null and "status" = 'active' and (private.rewards_program_scope("program") = 'general' or private.rewards_company_status("company") = 'active')));
alter table public."redemptions" enable row level security;
grant select ("id", "company", "wallet", "reward", "user", "code", "key", "points_cost", "cost", "status", "created", "updated", "station_id", "offer_place", "offer_terms", "merchant_id", "offer_until", "offer_financier", "settlement", "offer_settle") on public."redemptions" to authenticated;
create policy "read" on public."redemptions" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.redemptions_company_status("company") = 'active') or ((select private.me()) is not null and ("user" = (select private.me()) or private.redemptions_wallet_driver_user("wallet") = (select private.me()))));
alter table public."referrals" enable row level security;
grant select ("id", "company", "referrer", "referred", "session", "status", "created", "updated") on public."referrals" to authenticated;
create policy "read" on public."referrals" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.referrals_company_status("company") = 'active') or ((select private.me()) is not null and (private.referrals_referrer_user("referrer") = (select private.me()) or private.referrals_referred_user("referred") = (select private.me()))));
alter table public."participations" enable row level security;
grant select ("id", "company", "campaign", "coupon", "driver", "session", "status", "created", "updated") on public."participations" to authenticated;
create policy "read" on public."participations" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.participations_company_status("company") = 'active') or (private.participations_driver_user("driver") = (select private.me()) and (select private.me()) is not null));
alter table public."missions" enable row level security;
grant select ("id", "company", "program", "name", "description", "target_sessions", "points", "status", "created", "updated") on public."missions" to authenticated;
create policy "read" on public."missions" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.missions_company_status("company") = 'active') or ((select private.my_role()) = 'driver' and (select private.me()) is not null and "status" = 'active' and private.missions_company_status("company") = 'active'));
alter table public."notifications" enable row level security;
grant select ("id", "company", "user", "title", "body", "read", "created", "updated", "kind", "target", "seen") on public."notifications" to authenticated;
create policy "read" on public."notifications" for select to authenticated using ("user" = (select private.me()) or (select private.my_role()) = 'admin');
alter table public."integrations" enable row level security;
grant select ("id", "company", "name", "provider", "status", "description", "created", "updated") on public."integrations" to authenticated;
create policy "read" on public."integrations" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.integrations_company_status("company") = 'active'));
alter table public."audit_logs" enable row level security;
grant select ("id", "company", "actor", "action", "entity", "entity_id", "details", "created", "updated") on public."audit_logs" to authenticated;
create policy "read" on public."audit_logs" for select to authenticated using ((select private.my_role()) = 'admin' or ((select private.my_role()) = 'operator' and "company" = (select private.my_company()) and private.audit_logs_company_status("company") = 'active'));
alter table public."settings" enable row level security;
grant select ("id", "name", "value", "created", "updated") on public."settings" to authenticated;
create policy "read" on public."settings" for select to authenticated using ((select private.my_role()) = 'admin');
alter table public."map_stations" enable row level security;
grant select ("id", "name", "operator_name", "operator_color", "operator", "address", "city", "state", "country", "latitude", "longitude", "power_kw", "connector", "technology", "num_chargers", "available", "occupied", "price_per_kwh", "other_fees", "status", "hours", "source", "source_id", "reliability", "sponsored", "featured", "website", "last_updated", "photos", "created", "updated", "station_operator", "cep", "description", "phone", "individual_power", "num_connectors", "available_connectors", "occupied_connectors", "unavailable_connectors", "parking_fee", "activation_fee", "currency", "is_free", "price_source", "price_updated", "price_notes", "observations", "navigation_url", "published", "origin", "ocpi_operator_id", "ocpi_location_id", "ocpi_evse_uid", "ocpi_last_sync", "ocpi_sync_error", "deleted", "manual_overrides", "charger_powers") on public."map_stations" to anon, authenticated;
create policy "read" on public."map_stations" for select to anon, authenticated using (true);
alter table public."achievements" enable row level security;
grant select ("id", "category", "level", "threshold", "name", "description", "points_reward", "status", "created", "updated") on public."achievements" to anon, authenticated;
create policy "read" on public."achievements" for select to anon, authenticated using (true);
alter table public."user_achievements" enable row level security;
grant select ("id", "user", "achievement", "unlocked_at", "created", "updated", "seen") on public."user_achievements" to authenticated;
create policy "read" on public."user_achievements" for select to authenticated using ("user" = (select private.me()));
alter table public."station_operators" enable row level security;
grant select ("id", "name", "slug", "logo", "color", "website", "phone", "description", "status", "created", "updated") on public."station_operators" to anon, authenticated;
create policy "read" on public."station_operators" for select to anon, authenticated using (true);
alter table public."station_price_history" enable row level security;
grant select ("id", "station", "operator", "price_per_kwh", "parking_fee", "activation_fee", "other_fees", "source", "notes", "changed_by", "created", "updated") on public."station_price_history" to authenticated;
create policy "read" on public."station_price_history" for select to authenticated using ((select private.my_role()) = 'admin');
alter table public."ocpi_connections" enable row level security;
alter table public."station_imports" enable row level security;
grant select ("id", "filename", "status", "total", "imported", "duplicates", "errors", "summary", "actor", "created", "updated") on public."station_imports" to authenticated;
create policy "read" on public."station_imports" for select to authenticated using ((select private.my_role()) = 'admin');
alter table public."ranking_prizes" enable row level security;
alter table public."garage_items" enable row level security;
alter table public."garage_inventory" enable row level security;
alter table public."hub_merchants" enable row level security;
alter table public."hub_vehicles" enable row level security;
alter table public."hub_offers" enable row level security;
alter table public."vehicle_models" enable row level security;
grant select ("id", "model_key", "paint", "yaw", "asset") on public."vehicle_models" to authenticated;
create policy "read" on public."vehicle_models" for select to authenticated using ((select private.me()) is not null);
alter table public."hub_merchant_staff" enable row level security;
alter table public."loyalty_cards" enable row level security;
alter table public."loyalty_holders" enable row level security;
alter table public."loyalty_stamps" enable row level security;
alter table public."loyalty_passes" enable row level security;
alter table public."contest_entries" enable row level security;
alter table public."contest_results" enable row level security;
alter table public."network_links" enable row level security;
alter table public."network_clients" enable row level security;
alter table public."network_cdrs" enable row level security;
alter table public."network_live" enable row level security;
grant select ("id", "company", "user", "ident", "place", "started", "seen", "kwh", "points", "general", "state", "created", "updated") on public."network_live" to authenticated;
create policy "read" on public."network_live" for select to authenticated using ((select private.me()) is not null and "user" = (select private.me()));
alter table public."network_tries" enable row level security;
alter table public."network_wishes" enable row level security;
alter table public."invites" enable row level security;

-- Files. Photos open by their address; the car models only for who is signed in. Only the server writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('fotos', 'fotos', true, 8000000, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']),
  ('modelos', 'modelos', false, 12000000, null),
  ('copilot', 'copilot', false, 20971520, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "signed in people open the car models" on storage.objects for select to authenticated using (bucket_id = 'modelos');

create policy "people open what they sent to the assistant" on storage.objects for select to authenticated using (bucket_id = 'copilot' and split_part(name, '/', 2) = (select private.me()));

-- What the screens follow while it happens. Each person only receives the rows they may read.
alter publication supabase_realtime add table public."network_live", public."sessions", public."notifications", public."user_achievements";
