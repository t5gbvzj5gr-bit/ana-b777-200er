# ANA Aircraft Fleet Database（Supabase版）

ANAの機体データベースです。GitHub Pagesで公開し、データは **Supabase Database**、
写真は **Supabase Storage** に保存します。ブラウザの localStorage には保存しません。

公開サイト: https://t5gbvzj5gr-bit.github.io/ana-b777-200er/

## ファイル構成

| ファイル | 内容 |
|---|---|
| `index.html` | ページ本体 |
| `css/style.css` | デザイン |
| `js/supabase.js` | **Supabase接続設定（URLとanon keyを書くのはここだけ）** |
| `js/app.js` | 一覧・検索・追加・編集・削除・写真・ログインの処理 |
| `supabase.sql` | テーブル / RLS / Storage / 初期データ8機をまとめて作るSQL |

## セットアップ手順（初回のみ）

### 1. Supabaseプロジェクト作成

1. https://supabase.com を開き、GitHubアカウントなどでサインインします。
2. 「New project」を押し、プロジェクト名（例：`ana-fleet-database`）と
   データベースパスワード（自分で保管してください）を入力して作成します。
3. 作成が終わるまで数分待ちます。

### 2. SQL実行

1. Supabaseダッシュボード左メニューの「SQL Editor」を開きます。
2. このリポジトリの `supabase.sql` の内容を全部コピーして貼り付け、「Run」を押します。
3. これだけで以下が作成されます。
   - `aircraft` テーブル（初期データ8機入り）
   - `aircraft_photos` テーブル
   - RLSポリシー（一般ユーザーは閲覧のみ、管理者は追加・編集・削除可）
   - Storageバケット `aircraft-photos` とそのポリシー

### 3. Storage設定

- 上記SQLでバケット `aircraft-photos`（公開バケット）が自動作成されます。
- ダッシュボードの「Storage」で `aircraft-photos` が表示されればOKです。
  表示されない場合は「New bucket」で同名のバケットを作り、Publicにしてください。

### 4. Supabase Auth設定（管理者ログイン用）

1. ダッシュボード「Authentication」>「Providers」>「Email」が有効なことを確認します。
2. **一般の新規登録を止める（重要）**：
   「Authentication」>「Settings」で「Allow new users to sign up」をオフにします。
   ログインできるのは、次項で作成する管理者アカウントだけになります。
   ※ このサイトのRLSは「ログイン済みユーザー＝管理者」として設計されています。

### 5. Supabase URL確認

- ダッシュボード「Project Settings（歯車）」>「API」を開きます。
- **Project URL** が Supabase URL です。

### 6. anon key確認

- 同じ「API」画面の **anon / public** キーが anon key です。
- ⚠ **service_role key は秘密鍵です。サイトやGitHubには絶対に書かないでください。**
  サイトで使うのは anon key だけです（アクセス制御はRLSが行います）。

### 7. GitHubのファイル更新

1. `js/supabase.js` の先頭を、確認した値に書き換えます。

```js
const SUPABASE_URL = "https://xxxxxxxxxxxx.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOi...（anon key）";
```

2. このリポジトリの全ファイルをGitHubへ反映します（既存ファイルは置き換え）。

### 8. GitHub Pages公開

1. リポジトリの「Settings」>「Pages」を開きます。
2. Source:「Deploy from a branch」、Branch:「main」/「/ (root)」で保存します。
3. 数分後に https://t5gbvzj5gr-bit.github.io/ana-b777-200er/ で公開されます。

### 9. 管理者アカウント作成

1. Supabaseダッシュボード「Authentication」>「Users」>「Add user」>「Create new user」を押します。
2. 管理者のメールアドレスとパスワードを入力し、
   「Auto Confirm User」をオンにして作成します。
3. サイト右上の「管理者ログイン」から、このメールアドレスとパスワードでログインできます。

## 動作確認チェックリスト

1. サイトを開くと、Supabaseから取得した8機（JA715A〜JA745A）が表示される
2. 管理者ログインすると「＋ 機体を追加」ボタンが出る
3. 機体を追加して保存 → ページを再読み込みしても表示される（＝DBに保存されている）
4. 機体詳細から写真をアップロード → 再読み込み後もギャラリーに表示される
5. ログアウトした状態では追加・編集・削除ボタンが出ない

## 機能追加（座席数・運用区分・機齢）

- 機体ごとに座席数（総数 / F / C / PY / Y）と運用区分（国内線 / 国際線 / 国内線・国際線 / その他）を登録できます。
  F+C+PY+Y と総座席数の一致チェック付き（総座席数が空なら合計を自動設定）。
- 機齢は初飛行日（なければANA登録日）から自動計算され、一覧・詳細・ダッシュボード（平均機齢・機種別平均機齢）に表示されます。
- 既存の Supabase にカラムを追加する場合は、`supabase_migration_seats_operation.sql` を
  SQL Editor で実行してください（ALTER TABLE でカラムを追加するだけで、既存データは保持されます）。

## 補足

- Supabase未設定（`js/supabase.js` が初期状態）の間は、サイト上部に黄色い案内が出て、
  初期8機が表示専用で表示されます。データの保存は一切されません。
- 日付（初飛行日・ANA登録日）は `2006/05` のような年月表記も使えるよう文字列で保存しています。
