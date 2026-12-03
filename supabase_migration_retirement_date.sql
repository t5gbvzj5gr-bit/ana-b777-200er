-- ANA Fleet Database 追加マイグレーション（退役日）
-- 既存データは保持されます。カラム追加のみで、削除・初期化は行いません。
-- Supabase の SQL Editor で実行してください。

alter table public.aircraft
  add column if not exists retirement_date text;
