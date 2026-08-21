-- =====================================================================
-- ProductionTracker - starter data
-- Run AFTER schema.sql, in the Supabase SQL Editor.
-- =====================================================================

-- Production lines ----------------------------------------------------
insert into public.production_lines (code, name, description, capacity, hourly_cost)
values
  ('L1', 'Line 1', 'Stitching line 1', 40, 1800),
  ('L2', 'Line 2', 'Stitching line 2', 40, 1800),
  ('L3', 'Line 3', 'Stitching line 3', 36, 1650),
  ('CHK', 'Checking Section', 'Quality checking', 20, 900),
  ('IRN', 'Ironing Section', 'Ironing / pressing', 16, 800),
  ('PCK', 'Packing Section', 'Final packing', 14, 700)
on conflict (code) do nothing;

-- Default shift template ----------------------------------------------
insert into public.shift_templates (name, description, is_default)
select 'Standard 5-Shift Day', '08:30 - 20:00 factory day', true
where not exists (select 1 from public.shift_templates where name = 'Standard 5-Shift Day');

insert into public.shift_slots (template_id, label, start_time, end_time, sort_order)
select t.id, v.label, v.start_time::time, v.end_time::time, v.sort_order
from public.shift_templates t
cross join (values
  ('Shift 1', '08:30', '10:30', 0),
  ('Shift 2', '10:40', '12:30', 1),
  ('Shift 3', '13:20', '15:00', 2),
  ('Shift 4', '15:10', '17:30', 3),
  ('Shift 5', '17:40', '20:00', 4)
) as v(label, start_time, end_time, sort_order)
where t.name = 'Standard 5-Shift Day'
  and not exists (select 1 from public.shift_slots s where s.template_id = t.id);

-- ---------------------------------------------------------------------
-- Promote your first admin.
-- 1. Create the user in Supabase Dashboard > Authentication > Users
--    ("Add user" > "Create new user", tick Auto Confirm User).
-- 2. Replace the email below and run this statement.
-- ---------------------------------------------------------------------
-- update public.profiles set role = 'admin', full_name = 'System Admin'
-- where email = 'you@example.com';
