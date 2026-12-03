-- ============================================================
--  ANA Aircraft Fleet Database - Supabase セットアップ SQL
--  使い方: Supabase ダッシュボード > SQL Editor に
--          このファイル全体を貼り付けて「Run」を押してください。
--  何度実行しても大丈夫なように作ってあります（冪等）。
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- 1. aircraft テーブル
--    日付は "2006/05" のような年月表記も扱えるよう text にしています。
-- ------------------------------------------------------------
create table if not exists public.aircraft (
  id                   uuid primary key default gen_random_uuid(),
  registration         text not null unique,
  aircraft_type        text not null,
  variant              text,
  engine               text,
  msn                  text,
  line_number          text,
  first_flight         text,
  ana_registration_date text,
  status               text not null default '運用中',
  notes                text,
  seat_count             integer,
  first_class_seats      integer,
  business_class_seats   integer,
  premium_economy_seats  integer,
  economy_class_seats    integer,
  operation_type         text,
  retirement_date        text,
  wifi                   boolean,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

-- 既存環境向けの追加カラム（新規作成時は上の定義に含まれています。
-- 既存テーブルに対しても安全に実行できます）
alter table public.aircraft
  add column if not exists seat_count integer,
  add column if not exists first_class_seats integer,
  add column if not exists business_class_seats integer,
  add column if not exists premium_economy_seats integer,
  add column if not exists economy_class_seats integer,
  add column if not exists operation_type text,
  add column if not exists retirement_date text,
  add column if not exists wifi boolean;

-- updated_at 自動更新
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists aircraft_set_updated_at on public.aircraft;
create trigger aircraft_set_updated_at
  before update on public.aircraft
  for each row execute function public.set_updated_at();

-- ------------------------------------------------------------
-- 2. aircraft_photos テーブル（機体1件に写真を複数枚）
-- ------------------------------------------------------------
create table if not exists public.aircraft_photos (
  id          uuid primary key default gen_random_uuid(),
  aircraft_id uuid not null references public.aircraft(id) on delete cascade,
  file_path   text not null,
  public_url  text not null,
  created_at  timestamptz not null default now()
);
create index if not exists aircraft_photos_aircraft_id_idx
  on public.aircraft_photos (aircraft_id);

-- ------------------------------------------------------------
-- 3. RLS（Row Level Security）
--    一般ユーザー（anon含む）: SELECT のみ
--    ログイン済みユーザー（= 管理者）: INSERT / UPDATE / DELETE 可
--    ※ 管理者アカウントだけを作成し、一般のサインアップは
--      ダッシュボードで無効化してください（README参照）。
-- ------------------------------------------------------------
alter table public.aircraft enable row level security;
alter table public.aircraft_photos enable row level security;

-- テーブル権限（RLSポリシーとは別に必要です）
grant usage on schema public to anon, authenticated;
grant select on public.aircraft, public.aircraft_photos to anon;
grant select, insert, update, delete on public.aircraft, public.aircraft_photos to authenticated;
grant select, insert, update, delete on public.aircraft, public.aircraft_photos to service_role;

drop policy if exists "aircraft_public_read"   on public.aircraft;
drop policy if exists "aircraft_admin_insert"  on public.aircraft;
drop policy if exists "aircraft_admin_update"  on public.aircraft;
drop policy if exists "aircraft_admin_delete"  on public.aircraft;

create policy "aircraft_public_read" on public.aircraft
  for select to anon, authenticated using (true);
create policy "aircraft_admin_insert" on public.aircraft
  for insert to authenticated with check (true);
create policy "aircraft_admin_update" on public.aircraft
  for update to authenticated using (true) with check (true);
create policy "aircraft_admin_delete" on public.aircraft
  for delete to authenticated using (true);

drop policy if exists "photos_public_read"   on public.aircraft_photos;
drop policy if exists "photos_admin_insert"  on public.aircraft_photos;
drop policy if exists "photos_admin_update"  on public.aircraft_photos;
drop policy if exists "photos_admin_delete"  on public.aircraft_photos;

create policy "photos_public_read" on public.aircraft_photos
  for select to anon, authenticated using (true);
create policy "photos_admin_insert" on public.aircraft_photos
  for insert to authenticated with check (true);
create policy "photos_admin_update" on public.aircraft_photos
  for update to authenticated using (true) with check (true);
create policy "photos_admin_delete" on public.aircraft_photos
  for delete to authenticated using (true);

-- ------------------------------------------------------------
-- 4. Storage バケット aircraft-photos（公開読み取り）
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('aircraft-photos', 'aircraft-photos', true)
on conflict (id) do update set public = true;

drop policy if exists "aircraft_photos_public_read"   on storage.objects;
drop policy if exists "aircraft_photos_admin_insert"  on storage.objects;
drop policy if exists "aircraft_photos_admin_update"  on storage.objects;
drop policy if exists "aircraft_photos_admin_delete"  on storage.objects;

create policy "aircraft_photos_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'aircraft-photos');
create policy "aircraft_photos_admin_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'aircraft-photos');
create policy "aircraft_photos_admin_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'aircraft-photos') with check (bucket_id = 'aircraft-photos');
create policy "aircraft_photos_admin_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'aircraft-photos');

-- ------------------------------------------------------------
-- 5. 初期データ（現在のサイトに登録されている8機）
--    すでに同じ機体番号がある場合は上書きしません。
-- ------------------------------------------------------------
insert into public.aircraft
  (registration, aircraft_type, variant, engine, msn, line_number, ana_registration_date, status)
values
  ('JA715A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4090',  '32646', '563',  '2006/05', '運用中'),
  ('JA716A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4090',  '33414', '574',  '2006/06', '運用中'),
  ('JA717A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4090',  '33415', '580',  '2006/08', '運用中'),
  ('JA741A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4074D', '40900', '1005', '2012/04', '運用中'),
  ('JA742A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4074D', '40901', '1016', '2012/05', '運用中'),
  ('JA743A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4074D', '40902', '1090', '2013/03', '運用中'),
  ('JA744A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4074D', '40903', '1102', '2013/05', '運用中'),
  ('JA745A', 'Boeing 777-200ER', 'Boeing 777-281/ER', 'PW4074D', '40904', '1112', '2013/06', '運用中')
on conflict (registration) do nothing;
