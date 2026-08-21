-- =====================================================================
-- Migration 002 — Admin-owned targets, and final production entries
--
-- Run ONCE in the Supabase Dashboard > SQL Editor. Safe to re-run.
--
-- What changes:
--   1. Targets move from the Line In-charge's daily plan to the Admin's
--      line assignment: a One Day Target and a One Hour Target. These
--      become the single source of truth for the in-charge's entry screen
--      and every MD calculation.
--   2. A recorded production entry is final. Line in-charges may insert but
--      no longer update or delete; only an admin can correct a mistake.
-- =====================================================================

-- 1. Admin targets on the assignment -----------------------------------
alter table public.order_assignments
  add column if not exists daily_target  integer,
  add column if not exists hourly_target integer;

alter table public.order_assignments
  drop constraint if exists order_assignments_daily_target_check;
alter table public.order_assignments
  add constraint order_assignments_daily_target_check
  check (daily_target is null or daily_target >= 0);

alter table public.order_assignments
  drop constraint if exists order_assignments_hourly_target_check;
alter table public.order_assignments
  add constraint order_assignments_hourly_target_check
  check (hourly_target is null or hourly_target >= 0);

-- Carry over whatever the in-charges had already planned, so nothing is
-- left without a target. 10 scheduled production hours per day.
update public.order_assignments a
set daily_target = p.target_qty,
    hourly_target = greatest(0, round(p.target_qty / 10.0))::integer
from (
  select distinct on (assignment_id) assignment_id, target_qty
  from public.daily_plans
  order by assignment_id, plan_date desc
) p
where p.assignment_id = a.id
  and a.daily_target is null
  and p.target_qty > 0;

-- 2. Production entries are final for line in-charges -------------------
drop policy if exists production_entries_write on public.production_entries;

drop policy if exists production_entries_insert on public.production_entries;
create policy production_entries_insert on public.production_entries
  for insert to authenticated
  with check (public.is_admin() or public.runs_assignment(assignment_id));

-- Only an admin can amend or remove a recorded entry.
drop policy if exists production_entries_update on public.production_entries;
create policy production_entries_update on public.production_entries
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists production_entries_delete on public.production_entries;
create policy production_entries_delete on public.production_entries
  for delete to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- `daily_plans` and `plan_slots` are no longer read or written by the app.
-- They are left in place so the planning history entered before this change
-- is not destroyed. Once you are satisfied you no longer need it, run:
--
--   drop table if exists public.plan_slots;
--   drop table if exists public.daily_plans;
-- ---------------------------------------------------------------------
