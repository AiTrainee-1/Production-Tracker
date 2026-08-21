-- =====================================================================
-- Migration 003 — order number repeats per colour, lines get a category
--
-- Run ONCE in the Supabase Dashboard > SQL Editor. Safe to re-run.
--
--   1. An order number is no longer unique on its own. The same number may
--      appear again with a different colour; the same number *and* colour
--      may not.
--   2. Production lines are filed under one of the four stages, so the
--      admin can manage them separately per stage.
-- =====================================================================

-- 1. Order number + colour ---------------------------------------------
alter table public.orders drop constraint if exists orders_order_number_key;

-- COALESCE + lower so "Navy", "navy" and a blank colour each behave
-- predictably rather than slipping past the constraint.
create unique index if not exists orders_number_colour_key
  on public.orders (order_number, lower(coalesce(color, '')));

-- 2. Line category ------------------------------------------------------
alter table public.production_lines
  add column if not exists category public.production_stage not null default 'production';

-- Existing lines were named by hand; file them by the obvious code prefix.
update public.production_lines set category = 'checking'
  where category = 'production'
    and (code ilike 'chk%' or name ilike '%check%');

update public.production_lines set category = 'ironing'
  where category = 'production'
    and (code ilike 'irn%' or name ilike '%iron%');

update public.production_lines set category = 'packing'
  where category = 'production'
    and (code ilike 'pck%' or name ilike '%pack%');

create index if not exists idx_production_lines_category
  on public.production_lines (category, code);
