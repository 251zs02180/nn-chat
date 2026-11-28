# NNチャット — みんなの広場

授業のNNチャットを題材に、新しく作成したサーバーサイドWebアプリケーションです。

## できること

- ユーザー登録、ログイン、ログアウト（7日間のセッション）
- メッセージの投稿、最新200件の表示、10秒ごとの更新
- 投稿者本人だけが削除できる権限チェックと削除前の確認
- アカウントと投稿のデータベース保存
- 改行表示、投稿日時、スマートフォン表示、ダークモード
- Ctrl / Cmd + Enter での投稿（日本語変換中は送信しません）

最初に「はじめる」から、表示名、ユーザーID（英数字・_の3〜24文字）、パスワード（10〜128文字）を登録してください。共通アカウントはありません。

## 授業との関係

認証、Cookie、HTTP GET/POST、データベース保存、投稿の削除権限、XSS・CSRF対策という授業の内容を取り入れています。
公開先に合わせ、実装にはVinext / React / TypeScriptとCloudflare Workers / D1（SQLite）を使用しています。授業のPug / Prisma / PostgreSQL / Render構成とは異なります。

## 保存と安全性

パスワードはランダムなソルト付きPBKDF2-SHA256（100,000回）でハッシュ化します。セッションはランダムな値をHttpOnly・SameSite=Lax Cookieに保存し、データベースにはセッション値のSHA-256ハッシュを保存します。本番HTTPSではSecure属性を付けます。

書き込みは同一オリジンを検証し、ログイン後の操作にはCSRFトークンを要求します。SQLはバインド変数を使い、投稿本文はReactで文字として表示します。削除条件には必ずログイン中のユーザーIDを含めます。認証試行と連続投稿を制限します。

投稿はURLを知る人に公開されます。個人情報は投稿しないでください。パスワード再発行、アカウント削除、管理者画面、添付ファイル、複数ルームは未実装です。投稿データは削除するまで保存され、画面では最新200件を表示します。運営用の監視・通報機能を持たない授業用作品です。

## ローカル起動

Node.js 22.13以上が必要です。

1. `npm install`
2. `npm run db:generate` （スキーマを変更した場合のみ。初回のSQLは同梱済みです）
3. `npm run build`
4. 初回のDB作成：
   `node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_brave_clea.sql`
5. `npm run dev`
6. 表示されたローカルURLを開く（通常は http://127.0.0.1:5173 ）

## 確認

起動した状態で `node tests/integration.mjs` を実行します。ローカル専用のテストアカウントを作成して、登録、ログイン、重複ID、入力制限、CSRF・別オリジン拒否、投稿保存、他人の削除拒否、本人の削除、ログアウトを確認します。公開先にはテストアカウントを作りません。

型の確認：`npx tsc --noEmit`。公開用ビルド：`npm run build`。

## 公開

Sites上のWorkersとD1を使用します。`.openai/hosting.json`でDBバインドを指定し、公開時にDrizzleのSQLマイグレーションを適用します。ローカルDBと公開先DBは別です。ローカルのアカウントや投稿は公開されません。
