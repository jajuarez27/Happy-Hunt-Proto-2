-- Run once in the Supabase SQL editor. Safe to re-run.
-- 1) Table for "Report Incorrect Deal"
create table if not exists reports (
  report_id uuid primary key default gen_random_uuid(),
  restaurant_id uuid references restaurants(restaurant_id) on delete cascade,
  user_id uuid,
  message text not null,
  created_at timestamptz default now()
);
-- 2) Needed so saving the same restaurant twice doesn't create duplicates
create unique index if not exists saved_places_user_restaurant_uq on saved_places (user_id, restaurant_id);
-- 3) Quick check that you have data for the Browse page (all should be > 0)
select (select count(*) from restaurants) restaurants, (select count(*) from locations) locations,
       (select count(*) from happy_hours where active) active_happy_hours, (select count(*) from deals) deals;
