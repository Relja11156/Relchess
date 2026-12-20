-- RelChess part 2: app data table (run in Supabase SQL Editor)
create table if not exists public.app_records (
  id uuid primary key default gen_random_uuid(),
  collection text not null,
  value jsonb not null,
  created_at timestamptz default now()
);
create index if not exists app_records_collection_idx on public.app_records(collection);
alter table public.app_records enable row level security;
drop policy if exists "app records viewable" on public.app_records;
create policy "app records viewable" on public.app_records for select using (true);
drop policy if exists "logged in insert" on public.app_records;
create policy "logged in insert" on public.app_records for insert with check (auth.role() = 'authenticated');
drop policy if exists "logged in update" on public.app_records;
create policy "logged in update" on public.app_records for update using (auth.role() = 'authenticated');
drop policy if exists "logged in delete" on public.app_records;
create policy "logged in delete" on public.app_records for delete using (auth.role() = 'authenticated');
