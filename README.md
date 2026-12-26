# にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)

公式サイト（`https://n-ista.org/`）の静的サイトソースです。フレームワーク不要の HTML / CSS / Vanilla JS で構成され、GitHub Pages でそのまま公開できます。

## 主な構成
- `index.html` — 概要・沿革（旧ロゴ併置）・現在の主な活動・代表記事ピックアップ・過去のコンテンツ
- `blog/` — 記録ブログ（旧 `blog.n-ista.org` から移行した全148記事＋記事一覧）
- `community/index.html` — LINE MONACOINER 案内・QRコード
- `team/index.html` — 局員・関係
- `policy/index.html` — サイトポリシー（プライバシー・免責・著作権・お問い合わせ）
- `feed.xml` / `feed.json` — RSS 2.0 / JSON Feed 1.1（`The Monacoinic Times` 等からの取得用）
- `data/posts.json` — ブログ全記事データ（編集・追加の元データ）
- `scripts/build-blog.js` — 静的HTML・一覧・代表記事枠・フィード一括生成スクリプト
- `scripts/new-post.js` — 新規記事の追加＋自動ビルドスクリプト

## ローカル確認
```powershell
npx --yes serve -l 8000 .
```
ブラウザで `http://localhost:8000/` を開きます。

## 新しいブログ記事の追加方法（手動 / Gemini対応）
Markdown ファイル（または `--text`）を用意し、以下を実行します。

```powershell
# Markdownファイルから追加
node scripts/new-post.js --title "記事タイトル" --date 2027-01-01 --category "告知" --body article.md

# 短い本文を直接指定して追加
node scripts/new-post.js --title "お知らせ" --date 2027-01-01 --category "告知" --text "本文をここに書きます。"
```

実行すると以下がすべて自動更新されます。
1. `data/posts.json` への記事追加
2. `blog/YYYY/MM/<slug>.html` の生成
3. `blog/index.html`（最新順）の更新
4. `index.html` の代表記事ピックアップ（`--featured` 指定時）
5. `feed.xml` / `feed.json` の更新

記事の本文や日付を直接修正した場合は、`data/posts.json` を編集して `node scripts/build-blog.js` を実行してください。

## GitHub Pages 公開手順（2027年1月1日切替用）
1. GitHub にリポジトリを作成し、このフォルダを push（`.gitignore` により `*.zip` は除外されます）
2. リポジトリの **Settings → Pages** で **Branch: `main` / `/ (root)`** を選択して保存
3. **Custom domain** に `n-ista.org` を設定（`CNAME` 同梱済み）
4. ドメイン管理画面で DNS を GitHub Pages へ向け、反映後に **Enforce HTTPS** を有効化
