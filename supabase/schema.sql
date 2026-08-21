-- =====================================================================
-- ProductionTracker - Supabase / PostgreSQL schema
-- Run once in the Supabase Dashboard > SQL Editor.
-- Safe to re-run: guarded with IF NOT EXISTS / OR REPLACE / DROP POLICY.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------
do $enum$ begin
  create type public.user_role as enum ('admin', 'md', 'line_incharge');
exception when duplicate_object then null; end $enum$;

do $enum$ begin
  create type public.production_stage as enum ('production', 'checking', 'ironing', 'packing');
exception when duplicate_object then null; end $enum$;

do $enum$ begin
  create type public.input_method as enum ('hourly', 'shift');
exception when duplicate_object then null; end $enum$;

do $enum$ begin
  create type public.order_status as enum ('planned', 'in_progress', 'completed', 'on_hold');
exception when duplicate_object then null; end $enum$;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  -- Login identifier. Users never sign in with an email address.
  username    text not null,
  email       text not null default '',
  phone       text,
  role        public.user_role not null default 'line_incharge',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.production_lines (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  name        text not null,
  -- Which stage this line is filed under on the admin page.
  category    public.production_stage not null default 'production',
  description text,
  capacity    integer,
  hourly_cost numeric(12,2),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- A line can have one or more in-charges; an in-charge can cover several lines.
create table if not exists public.line_incharges (
  line_id     uuid not null references public.production_lines (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (line_id, profile_id)
);

create table if not exists public.shift_templates (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  is_default  boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.shift_slots (
  id          uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.shift_templates (id) on delete cascade,
  label       text not null,
  start_time  time not null,
  end_time    time not null,
  sort_order  integer not null default 0
);

create table if not exists public.orders (
  id             uuid primary key default gen_random_uuid(),
  -- Not unique on its own: the same order number may repeat for a
  -- different colour. See the (order_number, colour) index below.
  order_number   text not null,
  order_name     text not null,
  color          text,
  style          text,
  image_url      text,
  quantity       integer not null check (quantity > 0),
  rate_per_piece numeric(12,2),
  delivery_date  date,
  status         public.order_status not null default 'planned',
  notes          text,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- One row per (order, line, stage). Carries input method + working window.
create table if not exists public.order_assignments (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete cascade,
  line_id           uuid not null references public.production_lines (id) on delete restrict,
  stage             public.production_stage not null default 'production',
  method            public.input_method not null default 'hourly',
  shift_template_id uuid references public.shift_templates (id) on delete set null,
  work_start        time not null default '08:30',
  work_end          time not null default '20:00',
  target_quantity   integer,
  -- Admin-owned targets. Single source of truth for the in-charge's entry
  -- screen and for every MD calculation.
  daily_target      integer check (daily_target is null or daily_target >= 0),
  hourly_target     integer check (hourly_target is null or hourly_target >= 0),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (order_id, line_id, stage)
);

-- Line In-charge planning: one row per assignment per day.
create table if not exists public.daily_plans (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.order_assignments (id) on delete cascade,
  plan_date     date not null,
  target_qty    integer not null default 0 check (target_qty >= 0),
  per_slot_qty  integer,
  notes         text,
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (assignment_id, plan_date)
);

-- Planned quantity per hour / per shift.
create table if not exists public.plan_slots (
  id         uuid primary key default gen_random_uuid(),
  plan_id    uuid not null references public.daily_plans (id) on delete cascade,
  slot_key   text not null,
  label      text not null,
  start_time time not null,
  end_time   time not null,
  target_qty integer not null default 0 check (target_qty >= 0),
  sort_order integer not null default 0,
  unique (plan_id, slot_key)
);

-- Actual output: one row per assignment per day per slot.
create table if not exists public.production_entries (
  id            uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.order_assignments (id) on delete cascade,
  entry_date    date not null,
  slot_key      text not null,
  label         text not null,
  start_time    time not null,
  end_time      time not null,
  qty           integer not null default 0 check (qty >= 0),
  rejected_qty  integer not null default 0 check (rejected_qty >= 0),
  remarks       text,
  entered_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (assignment_id, entry_date, slot_key)
);

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

-- One row per order number + colour.
create unique index if not exists orders_number_colour_key
  on public.orders (order_number, lower(coalesce(color, '')));

create index if not exists idx_production_lines_category
  on public.production_lines (category, code);

create index if not exists idx_assignments_order  on public.order_assignments (order_id, stage);
create index if not exists idx_assignments_line   on public.order_assignments (line_id);
create index if not exists idx_plans_assignment   on public.daily_plans (assignment_id, plan_date desc);
create index if not exists idx_entries_assignment on public.production_entries (assignment_id, entry_date desc);
create index if not exists idx_entries_date       on public.production_entries (entry_date desc);
create index if not exists idx_shift_slots_tpl    on public.shift_slots (template_id, sort_order);

-- ---------------------------------------------------------------------
-- 3. updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $fn$
begin
  new.updated_at = now();
  return new;
end $fn$;

do $blk$
declare t text;
begin
  foreach t in array array['profiles','orders','daily_plans','production_entries'] loop
    execute format('drop trigger if exists trg_touch_%1$s on public.%1$I', t);
    execute format(
      'create trigger trg_touch_%1$s before update on public.%1$I
       for each row execute function public.touch_updated_at()', t);
  end loop;
end $blk$;

-- ---------------------------------------------------------------------
-- 4. Auto-create a profile whenever an auth user is created
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $fn$
declare
  v_username text;
begin
  v_username := coalesce(
    nullif(lower(new.raw_user_meta_data ->> 'username'), ''),
    nullif(lower(regexp_replace(split_part(coalesce(new.email, ''), '@', 1),
                                '[^a-zA-Z0-9._-]', '', 'g')), ''),
    'user-' || left(replace(new.id::text, '-', ''), 8)
  );

  insert into public.profiles (id, email, username, full_name, phone, role)
  values (
    new.id,
    coalesce(new.email, ''),
    v_username,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone',
    coalesce((new.raw_user_meta_data ->> 'role')::public.user_role, 'line_incharge')
  )
  on conflict (id) do update
    set email     = excluded.email,
        username  = coalesce(nullif(excluded.username, ''), public.profiles.username),
        full_name = coalesce(nullif(excluded.full_name, ''), public.profiles.full_name),
        role      = excluded.role;
  return new;
end $fn$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 5. Role helpers (security definer, so profile lookups skip RLS)
-- ---------------------------------------------------------------------
create or replace function public.auth_role()
returns public.user_role language sql stable security definer set search_path = public as $fn$
  select role from public.profiles where id = auth.uid();
$fn$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false);
$fn$;

create or replace function public.is_md()
returns boolean language sql stable security definer set search_path = public as $fn$
  select coalesce((select role = 'md' from public.profiles where id = auth.uid()), false);
$fn$;

-- Username -> auth email, used by the sign-in screen while still anonymous.
-- Returns nothing but the synthetic address the app authenticates with.
create or replace function public.auth_email_for_username(p_username text)
returns text language sql stable security definer set search_path = public as $fn$
  select email
  from public.profiles
  where lower(username) = lower(trim(p_username))
  limit 1;
$fn$;

revoke all on function public.auth_email_for_username(text) from public;
grant execute on function public.auth_email_for_username(text) to anon, authenticated;

-- Does the current user run this production line?
create or replace function public.runs_line(target_line uuid)
returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (
    select 1 from public.line_incharges
    where line_id = target_line and profile_id = auth.uid()
  );
$fn$;

-- Does the current user run the line behind this assignment?
create or replace function public.runs_assignment(target_assignment uuid)
returns boolean language sql stable security definer set search_path = public as $fn$
  select exists (
    select 1
    from public.order_assignments a
    join public.line_incharges li on li.line_id = a.line_id
    where a.id = target_assignment and li.profile_id = auth.uid()
  );
$fn$;

-- ---------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.production_lines   enable row level security;
alter table public.line_incharges     enable row level security;
alter table public.shift_templates    enable row level security;
alter table public.shift_slots        enable row level security;
alter table public.orders             enable row level security;
alter table public.order_assignments  enable row level security;
alter table public.daily_plans        enable row level security;
alter table public.plan_slots         enable row level security;
alter table public.production_entries enable row level security;

-- profiles ------------------------------------------------------------
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or public.is_md());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_admin_all on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- reference data: every signed-in user reads, admin writes -------------
do $blk$
declare t text;
begin
  foreach t in array array[
    'production_lines','shift_templates','shift_slots',
    'orders','order_assignments','line_incharges'
  ] loop
    execute format('drop policy if exists %1$s_read on public.%1$I', t);
    execute format('create policy %1$s_read on public.%1$I for select to authenticated using (true)', t);
    execute format('drop policy if exists %1$s_admin on public.%1$I', t);
    execute format('create policy %1$s_admin on public.%1$I for all to authenticated
                    using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $blk$;

-- Line in-charges may retune the shift timings they work to.
drop policy if exists shift_templates_incharge_write on public.shift_templates;
create policy shift_templates_incharge_write on public.shift_templates for all to authenticated
  using (public.auth_role() = 'line_incharge')
  with check (public.auth_role() = 'line_incharge');

drop policy if exists shift_slots_incharge_write on public.shift_slots;
create policy shift_slots_incharge_write on public.shift_slots for all to authenticated
  using (public.auth_role() = 'line_incharge')
  with check (public.auth_role() = 'line_incharge');

-- daily_plans ---------------------------------------------------------
drop policy if exists daily_plans_read on public.daily_plans;
create policy daily_plans_read on public.daily_plans for select to authenticated using (true);

drop policy if exists daily_plans_write on public.daily_plans;
create policy daily_plans_write on public.daily_plans for all to authenticated
  using (public.is_admin() or public.runs_assignment(assignment_id))
  with check (public.is_admin() or public.runs_assignment(assignment_id));

-- plan_slots ----------------------------------------------------------
drop policy if exists plan_slots_read on public.plan_slots;
create policy plan_slots_read on public.plan_slots for select to authenticated using (true);

drop policy if exists plan_slots_write on public.plan_slots;
create policy plan_slots_write on public.plan_slots for all to authenticated
  using (
    public.is_admin() or exists (
      select 1 from public.daily_plans p
      where p.id = plan_id and public.runs_assignment(p.assignment_id)
    )
  )
  with check (
    public.is_admin() or exists (
      select 1 from public.daily_plans p
      where p.id = plan_id and public.runs_assignment(p.assignment_id)
    )
  );

-- production_entries --------------------------------------------------
-- An entry is final once recorded: in-charges insert, only admins amend.
drop policy if exists production_entries_read on public.production_entries;
create policy production_entries_read on public.production_entries for select to authenticated using (true);

drop policy if exists production_entries_write on public.production_entries;

drop policy if exists production_entries_insert on public.production_entries;
create policy production_entries_insert on public.production_entries for insert to authenticated
  with check (public.is_admin() or public.runs_assignment(assignment_id));

drop policy if exists production_entries_update on public.production_entries;
create policy production_entries_update on public.production_entries for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists production_entries_delete on public.production_entries;
create policy production_entries_delete on public.production_entries for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 7. Storage bucket for order images
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('order-images', 'order-images', true)
on conflict (id) do nothing;

drop policy if exists order_images_read on storage.objects;
create policy order_images_read on storage.objects for select
  using (bucket_id = 'order-images');

drop policy if exists order_images_write on storage.objects;
create policy order_images_write on storage.objects for all to authenticated
  using (bucket_id = 'order-images' and public.is_admin())
  with check (bucket_id = 'order-images' and public.is_admin());
