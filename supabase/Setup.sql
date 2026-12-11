-- Tourist Guide: database setup record
-- Run in the Supabase SQL Editor. Safe to re-run (IF NOT EXISTS / OR REPLACE / DROP POLICY IF EXISTS).
--
-- NOT included here:
--   * the "destinations" table itself and its read policy "anon_select_destinations"
--   * the Storage bucket "destination-audio" (create it in the dashboard, mark it Public)
--   * the Edge Function "destination-recorder" (keep its code in supabase/functions/)

-- 1. Nearby hotels and restaurants -------------------------------------------
create table if not exists public.nearby_recommendations (
  id uuid primary key default gen_random_uuid(),
  destination_id uuid not null
    references public.destinations(id) on delete cascade,
  category text not null
    check (category in ('hotel', 'restaurant')),
  name text not null,
  tags text,
  latitude float8,
  longitude float8,
  distance_km float8,
  maps_url text
);

alter table public.nearby_recommendations enable row level security;

drop policy if exists "Public can read nearby recommendations" on public.nearby_recommendations;
create policy "Public can read nearby recommendations"
  on public.nearby_recommendations
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can insert nearby recommendations" on public.nearby_recommendations;


-- 2. Table privileges (policies alone are not enough) ------------------------
grant select on public.destinations to anon, authenticated;
grant select on public.nearby_recommendations to anon, authenticated;

-- 3. Which state each destination belongs to ---------------------------------
alter table public.destinations
  add column if not exists state text not null default 'Karnataka';

create index if not exists destinations_state_idx on public.destinations (state);

-- 4. List of states for the state picker -------------------------------------
create or replace view public.destination_states
with (security_invoker = true) as
select state, count(*)::int as destination_count
from public.destinations
group by state;

grant select on public.destination_states to anon, authenticated;