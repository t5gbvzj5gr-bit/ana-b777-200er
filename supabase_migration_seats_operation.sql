-- ============================================================
--  ANA Aircraft Fleet Database - 追加マイグレーション
--  座席数・運用区分カラムの追加（2026-12-03）
--
--  使い方: Supabase ダッシュボード > SQL Editor に
--          このファイル全体を貼り付けて「Run」を押してください。
--
--  ★ 既存データは一切削除・初期化しません。
--    ALTER TABLE でカラムを追加するだけです。
--    何度実行しても大丈夫です（IF NOT EXISTS）。
-- ============================================================

alter table public.aircraft
  add column if not exists seat_count             integer,
  add column if not exists first_class_seats      integer,
  add column if not exists business_class_seats   integer,
  add column if not exists premium_economy_seats  integer,
  add column if not exists economy_class_seats    integer,
  add column if not exists operation_type         text;

-- operation_type の想定値（アプリ側の選択肢）:
--   '国内線' / '国際線' / '国内線・国際線' / 'その他' / NULL（未設定）
-- 既存の行は NULL（未設定）のまま保持されます。
