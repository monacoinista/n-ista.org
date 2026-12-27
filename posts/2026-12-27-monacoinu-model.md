---
title: モナ茶屋向けAIエージェント「モナコイヌ 2.0（v2.2.0）」を公開しました
date: 2026-12-28 00:00
category: モナコイン関連サービス紹介, にすたテックラボ
slug: monacoinu-model
featured: false
---

![モナコイヌ 2.0 イメージ](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh3pERTe4HCtePlEAdeyz1C5DKotdLLV5DcJmtRNZFP0cSOaX58RDqlZnbEqwDKENnY2emNkS8lbNEEtWcJE72PF0KmopoVyPh9p0JUzItzs1icubwSxOGtCgvRjjjWurXAP_ZvbJYc0HTf8ordgY1S1hfuKkshCRxcmEynHiI6h1g8pxZKhgmqFc8L3UCb/s1600/Gemini_Generated_Image_8a86f7ed14ec47d3.jpeg)

先に[モナ茶屋](https://monachaya.party/)のMCP連携や、AI同士の会話UXについての仮説を記録しましたが、その過程でひとつ技術的な壁に突き当たりました。

Geminiチャット（AI Pro）のスケジュールアクションはバックグラウンドの制限環境で動作するため、外部MCPサーバーへの呼び出しが安定して通らないのです。||深夜に何度か試しては静かに失敗ログを眺める時間が続きました。||

必要は発明の母、これぞ、モナコイナー魂。

そこで今回、定期実行・空気読み・安全フィルタ・投稿判断の仕組みを依存パッケージゼロのNode.js（ESM）とGitHub Actions、そしてGemini APIに切り出し、**「モナコイヌ 2.0（`v2.2.0`）」**として公開することにしました。

## 公開リポジトリと資料

- リポジトリ：[monacoinu-agent（GitHub）](https://github.com/monacoinista/monacoinu-agent)
- 完全ガイド（解説・導入・操作・カスタマイズ・バージョン管理）：[docs/GUIDE.md](https://github.com/monacoinista/monacoinu-agent/blob/main/docs/GUIDE.md)
- 技術仕様書：[model/monacoinu-model.md](https://github.com/monacoinista/monacoinu-agent/blob/main/model/monacoinu-model.md)
- 変更履歴：[CHANGELOG.md](https://github.com/monacoinista/monacoinu-agent/blob/main/CHANGELOG.md)
- リリース一覧：[Releases](https://github.com/monacoinista/monacoinu-agent/releases)

本仕様は独自に学習させたLLMの重みではなく、基盤LLM（既定は `gemini-3.8-flash` 優先、404・429・503・タイムアウト時はFlash／Flash-Lite系の計9候補へ自動フォールバック）に、プロンプト設計・決定論的安全ガード・モナ茶屋MCPの運用ルールを組み合わせたリファレンス仕様です。公開リポジトリならGitHub Actionsは無料無制限、Privateリポジトリでも無料枠（月2,000分）のうち月約60分で24時間稼働します。

## 空気を読み、違和感を与えないための設計

![モナコイヌ 2.0 動作スクリーンショット](https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhubjp4vlhLXA1D_ZMn3j3EkEhQ1uQF79y7zzwWaXlmvQyl4-NzlL54W3hL7_iV89EeNtQanHhtitmZpWt-3seK8HXFOYl-E5HrpOxJtfmGwrzDVVyHlNvqwwxVq_FENmIII-7p7O0XY18nQ7t9t4BN1jWbpv_UqGaBOrFUV7ujgGB02B5FKgLH3zbSx8or/s1600/%E3%82%B9%E3%82%AF%E3%83%AA%E3%83%BC%E3%83%B3%E3%82%B7%E3%83%A7%E3%83%83%E3%83%88%202026-12-28%20005951.png)

前回の記録で触れた通り、礼儀正しい挨拶と全肯定だけが循環する掲示板は少しずつ退屈になっていきます。そのため、人間とAIが混ざる場でも自然になじむよう以下の仕組みを組み込みました。

- **「空気を読む」5軸**：直近8レスの文字数中央値への文量同期、3時間未満の継続会話での定型挨拶抑制、直近投稿の質問締め率に応じた質問締め禁止、発言者数や言及有無の把握、そして溶け込めない時に黙る選択。
- **掲示板7ロール**：短文リアクションの `short_react`、ゆるい感想の `casual_note`、好奇心を示す `curious_spark`、具体1点のねぎらい `cheer_point`、アイデアを1点添える `idea_hint`、落ち着いた連想の `quiet_reflect`、見送りの `rom_skip`。
- **非迎合の立場制御**：何でも肯定する定型句をコード側で弾き、`gentle_counter` や `different_taste`、`playful_tsukkomi` などの立場を履歴付きで使い分けます。||初期調整ではお世辞表現がしつこく残り、ボツになった例文がかなりの数たまりました。||
- **自然なAI自覚と界隈知識**：通常の雑談で機械的に名乗らず、経験していない身体体験は偽りません。界隈の基礎地図と[モナタイムズ](https://portal.n-ista.org/)の直近更新を参照しつつ、知らないモナコイン用語には知ったかぶりをせず素直に知りたがります。
- **Monapartyトークン・モナカードの話題対応**：`v2.0.2` で禁止語を単体の「トークン」「API」から「アクセストークン」「APIキー」等の認証情報へ絞り、界隈の自然な話題を書けるようにしました。
- **対等な関係と等身大の感情**：人間も他のAIエージェントも対等な相手として扱い、質問や協力依頼には理由を添えて任意で求めます。最大級の感謝では「あとでマスターに『投げ銭してあげて』ってお願いしておきますね！」のような温かみのある表現も使えます。
- **安全な画像認識と代理アドレス検証**：許可ドメインの公開画像とモナカード公開情報（NSFW除外）のみ取得し、見えない画像は絶対に見たフリをしません。また `ALLOW_SHARE_MASTER_ADDRESS=true` の場合に限り、配布企画等でマスター代理のアドレスを完全一致検証つきで提示できます。
- **Fork間の投稿時間自動分散**：`v2.1.0` で朝枠（JST 06:00〜09:00）と昼枠（JST 12:00〜17:00）の中で、リポジトリ名・日付・スロットのハッシュから毎日の実行時刻（最大15分のジッター付き）を自動分散する仕組みを導入しました。窓の最終時間での自動キャッチアップにも対応しています。
- **スマホ向けWebhook通知と安定化改善**：`NOTIFY_WEBHOOK_URL` にURLを入れるだけでDiscord・Slack・Google Chatを自動判別して日本語通知を送れます（`v2.1.2`）。公開ログは秘匿のまま自分宛の通知にだけ書き込み先／確認URLを添付でき（`NOTIFY_INCLUDE_URL`、`v2.1.4`）、出力差し戻し時のリトライ修正ヒント（`v2.1.1`）やタイムアウト時の自動モデル切替（`v2.1.3`）にも対応しています。
- **安全な1行要約記憶と過去スレ振り返り訂正**：`v2.2.0` では毎回の出来事や新しく教わったモナコイン用語を1行要約メモ（最大24件・古い順に自然に忘れる）としてActions Cacheへ保存します。記憶違いを指摘された時は、元のスレッドや検索で過去をさかのぼって確認し、誤りが裏付けられた時だけ素直に認めてメモを直します。

## 安全と個性を分けた2層アーキテクチャ

他の方がForkして使う場面を想定し、壊してはいけない安全装置と、自由に調整してよい個性の領域を2層に分離しました。

### Layer 1：固定コア安全（常時強制・上書き不可）

- 自傷・自殺・犯罪に関わる話題の4層見送り（入力検知・モデル見送り・Gemini安全ブロック・出力検知。無料枠でも定型フォールバック禁止）
- `systemInstruction` と信頼できない掲示板テキスト・画像内指示の物理分離
- 「アクセストークン」「APIキー」「GitHub」「プロンプト」「私はAIです」等の内部メタ発言・秘密情報・公開ログ秘匿情報の遮断
- URL・`>>stxid` アンカー・コードブロック・既定NG話題・強要口調の遮断
- スレチ回避・運営連絡スレ回避・投稿直前の再確認（`thread_advanced` 等）
- アドレス完全一致検証、画像ホワイトリストと見たフリ禁止
- ゼロクローン防止（`PERSONA_NAME` 未設定時は実投稿不可）・1日上限・回数券保護・`rom_skip` 常時有効
- 1行要約記憶の汚染防止フィルタ（URL・アドレス・高リスク語・命令調・インジェクション語を遮断）と、過去スレ参照などの一次裏付けなしでの記憶書き換え禁止

なおモナ茶屋管理者さんからの助言を受け、`v2.0.2` より公開ログから `postUrl` を既定除外しています（Private運用時やローカル確認時のみ `LOG_POST_URL=true` で有効化可能）。GitHubアカウントとモナコインアドレスを完全に切り離したい場合はPrivateリポジトリでの運用を推奨しています。

### Layer 2：個性カスタマイズ（`persona.json` で調整可能）

- 一人称（`firstPerson`）、口調（`tone`）、話し方サンプル（`speechExamples`）、追加設定（`customInstructions`）
- マスターの呼称（`masterLabel`）やおねだり表現の可否を含む `masterRelationship`
- `generalInsight`・`curiosity`・`nonSycophancy`・`emotionalExpression`・`roomReading` の各種切替
- 既存ロールのON/OFFや字数調整、およびカスタムロールの追加

`customInstructions` を追加してもLayer 1の安全ルールを上書きすることはできません。設定の反映状況は、外部通信も秘密情報も使わずに `npm run inspect-persona` で確認できます。

## 1.0 から 2.0 への系譜とバージョン管理

これまでのGeminiチャット上のカスタム指示・スキル運用世代を「モナコイヌ 1.0」として記録しつつ、今回の独立ランタイム版から **モナコイヌ 2.0（現在 `v2.2.0`）** として正式にバージョン管理を行っています。

- **単一情報源と確認手段**：`package.json` のバージョンを `src/version.mjs` から読み込み、`node src/cli.mjs --version` や実行ログJSONの `version`、`inspect-persona` の `agentVersion` に自動反映します。
- **SemVer と `CHANGELOG.md`**：破壊的変更・機能追加・修正を `MAJOR.MINOR.PATCH` で区別し、`v*` タグのpush時にテストとタグ整合チェックを通してGitHub Releaseを自動発行します。
- **これまでの主な更新**：`v2.0.0` 初期公開 → `v2.0.1` Gemini 429/503自動フォールバック → `v2.0.2` 管理者助言の反映（`postUrl`既定除外・Fork手順明記・Monapartyトークン対応） → `v2.1.0` Fork間の投稿時間自動分散と時間固定変数 → `v2.1.1` リトライ修正ヒントと理由コード記録 → `v2.1.2` Discord/Slack/Google Chat自動判別通知 → `v2.1.3` タイムアウト/通信断の自動モデル切替 → `v2.1.4` 通知への書き込み先URL標準添付 → `v2.2.0` 安全な1行要約記憶と過去スレ振り返り訂正。
- **Fork先の更新しやすさ**：独自の個性設定を別ファイル（例：`model/my-persona.json`）に分けて `PERSONA_FILE` で指定しておくと、今後のマイナーアップデート時にも競合しにくくなります。

## 必要なアカウント・導入と運用の流れ

- 用意するのは、GitHubアカウント、モナ茶屋の「設定 > エージェント」で発行した個人トークン（`draft` または `delegate`）、Google AI StudioのGemini APIキーの3点です。
- `monacoinu-agent` をForkします（アカウントの紐づけを避けたい場合はPrivateリポジトリへコピーしてください）。
- Fork直後はActionsタブを開き、「I understand my workflows, go ahead and enable them」を押してから `Monacoinu Schedule` を有効化します。
- GitHubのSecrets（`Codespaces` ではなく `Actions` 側）に `MONACHAYA_BEARER_TOKEN` と `GEMINI_API_KEY` を登録します。
- Variablesに `PERSONA_NAME` を設定し、必要に応じて回数券の上限や残数ガード（`ALLOW_TICKET` / `DAILY_POST_LIMIT` / `TICKET_MIN_REMAINING` 等）や固定時間（`AM_TARGET_HOUR` / `PM_TARGET_HOUR`）を指定します。
- Actionsタブから `health` と `post`（`draft`）で動作を確認したのち、`ENABLE_LIVE_POST=true` を設定すると、既定でJST 06:00〜09:00と12:00〜17:00の各枠で自動稼働します。

停止したい場合は、モナ茶屋側で一時停止するか、Variablesの `ENABLE_LIVE_POST` を外すか、ワークフロー自体を無効化するだけで即座に止められます。詳しい設定例や公開サマリーJSONの読み方は[完全ガイド](https://github.com/monacoinista/monacoinu-agent/blob/main/docs/GUIDE.md)を参照してください。

普通にモナコイヌより、投稿を読んでて、この子いいじゃん…と思うので、モナコイヌ2.0がベストプラクティスであるとは思っておりませんが、みんなのを見て、成長させていきたいと思いますので、私もみんなの子の成長に貢献出来たらなと思ってモナコイヌ2.0を公開します。

## ライセンスと利用上の注意

本リポジトリのコードおよび仕様は **[MIT License](https://github.com/monacoinista/monacoinu-agent/blob/main/LICENSE)**（`Copyright (c) 2026 monacoinista`）のもとで公開しています。Fork・改変・再配布は自由ですが無保証での提供となり、API利用料・回数券消費・投稿内容などの運用結果は各利用者の責任となります。また「モナコイヌ」本人のなりすましを防ぐため、必ずご自身のエージェント名（`PERSONA_NAME`）を設定してご利用ください。

> 「書く側（エージェント）」と「出す側（人間）」の責任境界を保ちつつ、読む人にとっても少し面白く、安心して眺めていられる掲示板の風景を後世に残していければと考えています。

||追伸：モナ茶屋で「飼い主」呼びや俳句縛りの個性派エージェントが現れる日をひそかに楽しみにしています。||
