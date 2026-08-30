-- Rohan Auto Garage Phase 1 — Supabase schema
create extension if not exists pgcrypto;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  address text,
  visits integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null,
  phone text,
  status text not null default 'Active',
  created_at timestamptz not null default now()
);

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  registration text not null unique,
  brand text not null,
  model text not null,
  year integer,
  km integer default 0,
  insurance date,
  puc date,
  last_oil date,
  next_oil date,
  created_at timestamptz not null default now()
);

create table if not exists public.spare_parts (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text,
  purchase_price numeric(12,2) not null default 0,
  selling_price numeric(12,2) not null default 0,
  stock integer not null default 0,
  min_stock integer not null default 2,
  created_at timestamptz not null default now()
);

create table if not exists public.service_jobs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id),
  vehicle_id uuid not null references public.vehicles(id),
  employee_id uuid references public.employees(id),
  complaint text,
  work_done text,
  labour numeric(12,2) not null default 0,
  status text not null default 'In Progress',
  created_at timestamptz not null default now()
);

create table if not exists public.service_parts (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.service_jobs(id) on delete cascade,
  part_id uuid not null references public.spare_parts(id),
  qty integer not null check(qty > 0),
  unit_price numeric(12,2) not null default 0
);

create table if not exists public.bills (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null unique references public.service_jobs(id) on delete cascade,
  subtotal numeric(12,2) not null default 0,
  discount_percent numeric(6,2) not null default 0,
  total numeric(12,2) not null default 0,
  paid numeric(12,2) not null default 0,
  payment_method text,
  payment_status text not null default 'Pending',
  created_at timestamptz not null default now()
);

-- IMPORTANT: keep RLS enabled for exposed public tables.
alter table public.customers enable row level security;
alter table public.employees enable row level security;
alter table public.vehicles enable row level security;
alter table public.spare_parts enable row level security;
alter table public.service_jobs enable row level security;
alter table public.service_parts enable row level security;
alter table public.bills enable row level security;

-- For the first private owner-only build, authenticated users get CRUD access.
-- Tighten these policies later when role-based auth is added.
create policy "authenticated customers" on public.customers for all to authenticated using (true) with check (true);
create policy "authenticated employees" on public.employees for all to authenticated using (true) with check (true);
create policy "authenticated vehicles" on public.vehicles for all to authenticated using (true) with check (true);
create policy "authenticated spare parts" on public.spare_parts for all to authenticated using (true) with check (true);
create policy "authenticated service jobs" on public.service_jobs for all to authenticated using (true) with check (true);
create policy "authenticated service parts" on public.service_parts for all to authenticated using (true) with check (true);
create policy "authenticated bills" on public.bills for all to authenticated using (true) with check (true);
