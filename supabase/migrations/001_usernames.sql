-- =====================================================================
-- Migration 001 — sign in with a username instead of an email address
--
-- Run this ONCE in the Supabase Dashboard > SQL Editor if your project was
-- created with the original schema.sql. Fresh installs of schema.sql already
-- include everything below. Safe to re-run.
-- =====================================================================

-- 1. The column ------------------------------------------------------
alter table public.profiles add column if not exists username text;

-- 2. Backfill existing rows from the email local-part -----------------
update public.profiles
set username = nullif(lower(regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9._-]', '', 'g')), '')
where username is null or username = '';

-- Anything still empty (no email) falls back to a stable id-based name.
update public.profiles
set username = 'user-' || left(replace(id::text, '-', ''), 8)
where username is null or username = '';

-- Too short after cleaning? Pad it so it satisfies the app's 3-char rule.
update public.profiles
set username = username || '-' || left(replace(id::text, '-', ''), 4)
where length(username) < 3;

-- 3. Resolve any duplicates the backfill produced ---------------------
with ranked as (
  select id,
         username,
         row_number() over (partition by lower(username) order by created_at, id) as rn
  from public.profiles
)
update public.profiles p
set username = p.username || '-' || left(replace(p.id::text, '-', ''), 4)
from ranked r
where p.id = r.id and r.rn > 1;

-- 4. Constraints ------------------------------------------------------
create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));

alter table public.profiles alter column username set not null;

-- 5. New accounts carry their username through from auth metadata -----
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

-- 6. Username -> auth email, for the sign-in screen -------------------
-- The caller is anonymous at that point, so this has to bypass RLS. It only
-- ever returns the synthetic address the app signs in with; no other column
-- of the profile is exposed.
create or replace function public.auth_email_for_username(p_username text)
returns text language sql stable security definer set search_path = public as $fn$
  select email
  from public.profiles
  where lower(username) = lower(trim(p_username))
  limit 1;
$fn$;

revoke all on function public.auth_email_for_username(text) from public;
grant execute on function public.auth_email_for_username(text) to anon, authenticated;
