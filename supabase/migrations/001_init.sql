-- ============================================================
-- Hybrid Athlete · migración inicial
-- Ejecutar en Supabase (SQL Editor o `supabase db push`).
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- daily_health
-- ------------------------------------------------------------
create table if not exists public.daily_health (
  id uuid primary key default gen_random_uuid(),
  date date not null unique default ((now() at time zone 'Europe/Madrid')::date),
  resting_hr integer,
  hrv_ms integer,
  sleep_hours numeric(4, 1),
  quad_soreness integer check (quad_soreness between 1 and 5),
  readiness_status text check (readiness_status in ('green', 'yellow', 'red')),
  ai_analysis jsonb,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- workouts
-- ------------------------------------------------------------
create table if not exists public.workouts (
  id uuid primary key default gen_random_uuid(),
  date timestamptz not null default now(),
  type text not null check (type in ('cycling', 'strength')),
  source text not null default 'manual' check (source in ('apple_watch', 'strava', 'manual')),
  duration_min integer not null default 0,
  active_kcal integer not null default 0,
  distance_km numeric(7, 2),
  elevation_m integer,
  avg_hr integer,
  max_hr integer,
  terrain text check (terrain in ('road', 'gravel', 'indoor')),
  notes text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- strength_logs
-- ------------------------------------------------------------
create table if not exists public.strength_logs (
  id uuid primary key default gen_random_uuid(),
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_name text not null,
  set_number integer not null,
  weight_kg numeric(6, 2) not null default 0,
  reps integer not null,
  rir integer check (rir between 0 and 5),
  unique (workout_id, exercise_name, set_number)
);

-- ------------------------------------------------------------
-- bike_maintenance
-- ------------------------------------------------------------
create table if not exists public.bike_maintenance (
  id uuid primary key default gen_random_uuid(),
  bike_name text not null default 'Guerciotti Greto',
  total_km numeric(10, 2) not null default 0,
  km_since_lube numeric(10, 2) not null default 0,
  chain_km_total numeric(10, 2) not null default 0,
  lube_type text not null default 'Cycle Ceramic Oil',
  last_cleaned_at timestamptz,
  pressure_presets jsonb not null default '{"road": {"front": 3.4, "rear": 3.6}, "gravel": {"front": 2.6, "rear": 2.8}}'::jsonb
);

-- ------------------------------------------------------------
-- Índices
-- ------------------------------------------------------------
create index if not exists daily_health_date_idx on public.daily_health (date desc);
create index if not exists workouts_date_idx on public.workouts (date desc);
create index if not exists workouts_type_date_idx on public.workouts (type, date desc);
create index if not exists strength_logs_workout_idx on public.strength_logs (workout_id);

-- ------------------------------------------------------------
-- RLS: usuario único autenticado. El service_role omite RLS.
-- ------------------------------------------------------------
alter table public.daily_health enable row level security;
alter table public.workouts enable row level security;
alter table public.strength_logs enable row level security;
alter table public.bike_maintenance enable row level security;

drop policy if exists "daily_health_authenticated_all" on public.daily_health;
create policy "daily_health_authenticated_all"
  on public.daily_health for all to authenticated
  using (true) with check (true);

drop policy if exists "workouts_authenticated_all" on public.workouts;
create policy "workouts_authenticated_all"
  on public.workouts for all to authenticated
  using (true) with check (true);

drop policy if exists "strength_logs_authenticated_all" on public.strength_logs;
create policy "strength_logs_authenticated_all"
  on public.strength_logs for all to authenticated
  using (true) with check (true);

drop policy if exists "bike_maintenance_authenticated_all" on public.bike_maintenance;
create policy "bike_maintenance_authenticated_all"
  on public.bike_maintenance for all to authenticated
  using (true) with check (true);

-- ------------------------------------------------------------
-- Grants
-- ------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.daily_health to authenticated;
grant select, insert, update, delete on public.workouts to authenticated;
grant select, insert, update, delete on public.strength_logs to authenticated;
grant select, insert, update, delete on public.bike_maintenance to authenticated;

grant all privileges on public.daily_health to service_role;
grant all privileges on public.workouts to service_role;
grant all privileges on public.strength_logs to service_role;
grant all privileges on public.bike_maintenance to service_role;

-- ------------------------------------------------------------
-- Incremento atómico de kilómetros de bici (usado por el webhook)
-- ------------------------------------------------------------
create or replace function public.add_bike_distance(p_km numeric)
returns void
language sql
security definer
set search_path = public
as $$
  update public.bike_maintenance
  set total_km = total_km + greatest(coalesce(p_km, 0), 0),
      km_since_lube = km_since_lube + greatest(coalesce(p_km, 0), 0),
      chain_km_total = chain_km_total + greatest(coalesce(p_km, 0), 0)
  where id = (select id from public.bike_maintenance order by id limit 1);
$$;

revoke all on function public.add_bike_distance(numeric) from public;
revoke all on function public.add_bike_distance(numeric) from anon;
revoke all on function public.add_bike_distance(numeric) from authenticated;
grant execute on function public.add_bike_distance(numeric) to service_role;

-- ------------------------------------------------------------
-- Seed: una única bici
-- ------------------------------------------------------------
insert into public.bike_maintenance (bike_name)
select 'Guerciotti Greto'
where not exists (select 1 from public.bike_maintenance);
