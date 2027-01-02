/**
 * にすた史料編纂局 (MMS)
 * data/LORE_MONAMESHI.md から monameshi/index.html を生成するスクリプト
 *
 * 使い方:
 *   node scripts/build-monameshi.js
 */
const fs = require("fs");
const path = require("path");

const SITE_ROOT = path.resolve(__dirname, "..");
const SITE_URL = "https://n-ista.org";
const LORE_PATH = path.join(SITE_ROOT, "data", "LORE_MONAMESHI.md");
const EPISODES_META_PATH = path.join(SITE_ROOT, "data", "monameshi-episodes.json");
const MONAMESHI_DIR = path.join(SITE_ROOT, "monameshi");
const OUT_PATH = path.join(MONAMESHI_DIR, "index.html");

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function inlineMd(line) {
  return escapeHtml(line)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function redactLabelled(html) {
  const m = String(html || "").match(/^(<strong>[^<]+<\/strong>(?:（[^）]*）)?\s*[：:])([\s\S]+)$/);
  if (m) {
    return `${m[1]}<span class="lore-redact">${m[2].trim()}</span>`;
  }
  return `<span class="lore-redact">${html}</span>`;
}

function redactHeading(rawText) {
  const html = inlineMd(rawText);
  const idx = html.indexOf("：");
  if (idx > 0 && idx < html.length - 1) {
    return `${html.slice(0, idx + 1)}<span class="lore-redact">${html.slice(idx + 1).trim()}</span>`;
  }
  return html;
}

function mdToHtml(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inList = false;
  let inQuote = false;
  let inTable = false;

  const closeAll = () => {
    if (inList) { out.push("</ul>"); inList = false; }
    if (inQuote) { out.push("</blockquote>"); inQuote = false; }
    if (inTable) { out.push("</tbody></table>"); inTable = false; }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { closeAll(); continue; }
    if (/^---+$/.test(line)) { closeAll(); out.push("<hr>"); continue; }

    if (line.startsWith("|") && line.endsWith("|")) {
      if (inList) { out.push("</ul>"); inList = false; }
      if (inQuote) { out.push("</blockquote>"); inQuote = false; }
      const cells = line.slice(1, -1).split("|").map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      if (!inTable) {
        out.push("<table><thead><tr>" + cells.map((c) => `<th>${inlineMd(c)}</th>`).join("") + "</tr></thead><tbody>");
        inTable = true;
      } else {
        const rendered = cells.map((c, idx) => {
          const isCardCode = idx === cells.length - 1 && /^`[^`]+`(\s*\/\s*`[^`]+`)*$/.test(c);
          const keepVisible = idx === 0 || (cells.length >= 4 && idx === 1) || isCardCode;
          return `<td>${keepVisible ? inlineMd(c) : `<span class="lore-redact">${inlineMd(c)}</span>`}</td>`;
        });
        out.push("<tr>" + rendered.join("") + "</tr>");
      }
      continue;
    }

    if (inTable) { out.push("</tbody></table>"); inTable = false; }

    if (line.startsWith("# ")) { closeAll(); continue; }
    if (line.startsWith("## ")) { closeAll(); out.push(`<h3>${redactHeading(line.slice(3))}</h3>`); }
    else if (line.startsWith("### ")) { closeAll(); out.push(`<h3>${redactHeading(line.slice(4))}</h3>`); }
    else if (line.startsWith("#### ")) { closeAll(); out.push(`<h4>${redactHeading(line.slice(5))}</h4>`); }
    else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (inQuote) { out.push("</blockquote>"); inQuote = false; }
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`  <li>${redactLabelled(inlineMd(line.slice(2)))}</li>`);
    } else if (/^\d+\.\s+/.test(line)) {
      if (inQuote) { out.push("</blockquote>"); inQuote = false; }
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`  <li>${redactLabelled(inlineMd(line.replace(/^\d+\.\s+/, "")))}</li>`);
    } else if (line.startsWith("> ")) {
      if (inList) { out.push("</ul>"); inList = false; }
      const q = line.slice(2).replace(/^\[!(WARNING|NOTE|IMPORTANT)\]\s*/i, "");
      if (!q) continue;
      if (!inQuote) { out.push("<blockquote>"); inQuote = true; }
      out.push(`  <p><span class="lore-redact">${inlineMd(q)}</span></p>`);
    } else {
      closeAll();
      out.push(`<p><span class="lore-redact">${inlineMd(line)}</span></p>`);
    }
  }
  closeAll();
  return out.join("\n");
}

function splitLoreSections(md) {
  const normalized = String(md || "").replace(/\r\n/g, "\n");
  const parts = normalized.split(/(?=^## )/m);
  const sections = [];
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed.startsWith("## ")) continue;
    const firstNewline = trimmed.indexOf("\n");
    const heading = (firstNewline === -1 ? trimmed : trimmed.slice(0, firstNewline)).replace(/^##\s+/, "").trim();
    const bodyMd = firstNewline === -1 ? "" : trimmed.slice(firstNewline + 1).trim();

    // Arc 1 readers unlock sections 1, 4, 5, 6 (常夏群島の地理・企業・生活・基本前提)
    // Deep timeline / global governance (2, 3) stay redacted as "locked" until later arcs
    const isArc1 = /^[1456]\./.test(heading);
    sections.push({
      heading,
      arc: isArc1 ? "1" : "locked",
      badgeText: isArc1 ? "第1編 読了で解放" : "深層資料（未解放）",
      bodyHtml: mdToHtml(bodyMd),
    });
  }
  return sections;
}

function getTodayJstDate() {
  const jst = new Date(Date.now() + 9 * 3600 * 1000);
  const y = jst.getUTCFullYear();
  const m = String(jst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(jst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveCoverFile(ep) {
  if (!ep || ep.id === "ep00" || Number(ep.arc) === 0) {
    return "monameshi_cover_ep00.jpg";
  }
  const arcNum = Math.min(5, Math.max(1, Number(ep.arc) || 1));
  return `monameshi_cover_arc${arcNum}.jpg`;
}

function buildEpisodeRelayHtml(ep) {
  const epId = String(ep.id || "").trim();
  const epPrefix = ep.ep ? `${ep.ep}『${ep.title}』` : `『${ep.title}』`;
  const pageTitle = `${epPrefix} | もなめし年代記`;
  const desc = String(ep.excerpt || `連載小説『もなめし年代記』${epPrefix}（にすた史料編纂局）`).trim();
  const pageUrl = `${SITE_URL}/monameshi/${epId}/`;
  const ogImage = `${SITE_URL}/assets/monameshi/${resolveCoverFile(ep)}`;
  const targetRel = `../?ep=${encodeURIComponent(epId)}`;

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <meta name="theme-color" content="#0B0C0E">

  <!-- OGP -->
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${escapeHtml(pageUrl)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:site_name" content="にすた史料編纂局">
  <meta name="twitter:card" content="summary_large_image">

  <link rel="canonical" href="${escapeHtml(pageUrl)}">
  <link rel="icon" type="image/png" href="../../assets/mms-logo.png">
  <meta http-equiv="refresh" content="0; url=${escapeHtml(targetRel)}">
</head>
<body>
  <script>location.replace(${JSON.stringify(targetRel)});</script>
  <p><a href="${escapeHtml(targetRel)}">${escapeHtml(pageTitle)} を開く</a></p>
</body>
</html>
`;
}

function buildEpisodeRelayPages() {
  if (!fs.existsSync(EPISODES_META_PATH)) {
    console.warn(`Skipped episode relay pages: ${EPISODES_META_PATH} not found.`);
    return { generated: 0, skippedFuture: 0 };
  }
  const episodes = JSON.parse(fs.readFileSync(EPISODES_META_PATH, "utf8"));
  if (!Array.isArray(episodes)) return { generated: 0, skippedFuture: 0 };

  const todayJst = getTodayJstDate();
  let generated = 0;
  let skippedFuture = 0;

  for (const ep of episodes) {
    if (!ep || !ep.id || !/^ep\d+$/i.test(String(ep.id))) continue;
    const pub = String(ep.publishDate || "").trim();
    if (pub && /^\d{4}-\d{2}-\d{2}$/.test(pub) && pub > todayJst) {
      skippedFuture += 1;
      continue;
    }
    const dir = path.join(MONAMESHI_DIR, String(ep.id));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "index.html"), buildEpisodeRelayHtml(ep), "utf8");
    generated += 1;
  }

  console.log(
    `Generated ${generated} monameshi episode OGP relay pages (skipped ${skippedFuture} future episodes; todayJst=${todayJst}).`
  );
  return { generated, skippedFuture };
}

function main() {
  const episodesOnly = process.argv.includes("--episodes-only");
  if (!episodesOnly) {
    const loreMd = fs.readFileSync(LORE_PATH, "utf8");
    const sections = splitLoreSections(loreMd);
    const sectionsHtml = sections
      .map(
        (sec) => `        <section class="lore-section is-lore-locked" data-lore-arc="${sec.arc}">
          <div class="lore-section__head">
            <h3 class="lore-section__title">${escapeHtml(sec.heading)}</h3>
            <span class="lore-badge" data-lore-badge>${escapeHtml(sec.badgeText)}</span>
          </div>
          <div class="lore-section__body">
${sec.bodyHtml}
          </div>
        </section>`
      )
      .join("\n\n");

    const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>もなめし年代記 アーカイブ | にすた史料編纂局 (MMS)</title>
  <meta name="description" content="連載小説『もなめし年代記』の本編・ビジュアル資料・正史年表（世界観バイブル）を保管するにすた史料編纂局のアーカイブページです。">
  <meta name="theme-color" content="#0B0C0E">

  <!-- OGP -->
  <meta property="og:title" content="もなめし年代記 アーカイブ | にすた史料編纂局 (MMS)">
  <meta property="og:description" content="『もなめし年代記』の本編先行公開・常夏群島マップ・第1〜5編カバー・正史年表（原則黒塗り・読了署名で解放）。">
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://n-ista.org/monameshi/">
  <meta property="og:image" content="https://n-ista.org/assets/monameshi/monameshi_island_map.jpg">
  <meta property="og:site_name" content="にすた史料編纂局">
  <meta name="twitter:card" content="summary_large_image">

  <link rel="icon" type="image/png" href="../assets/mms-logo.png">

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho:wght@500;600;700&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Zen+Antique&text=%E3%81%AB%E3%81%99%E3%81%9F%E5%8F%B2%E6%96%99%E7%B7%A8%E7%BA%82%E5%B1%80%E5%8D%B0&display=swap" rel="stylesheet">

  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-id.css">
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-header.css">
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-notify.css">
  <script src="https://monacoinista.github.io/mms-shared/mms-id.js"></script>
  <script src="https://monacoinista.github.io/mms-shared/mms-notify.js"></script>
  <link rel="stylesheet" href="../css/style.css">
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a href="../index.html" class="site-brand">
        <img src="../assets/mms-logo.png" alt="MMS ロゴ" class="brand-mark" width="52" height="52">
        <span class="site-brand__labels">
          <span class="site-brand__ja">にすた史料編纂局</span>
          <span class="site-brand__en">Monacoin-ista Memorial Seeker</span>
        </span>
      </a>

      <div class="header-right">
        <nav id="site-nav" class="site-nav" aria-label="グローバルナビゲーション">
          <a href="../index.html" class="site-nav__link">概要</a>
          <a href="../blog/index.html" class="site-nav__link">記録ブログ</a>
          <a href="index.html" class="site-nav__link is-active" aria-current="page">連載小説</a>
          <a href="https://portal.n-ista.org/" class="site-nav__link">日刊情報紙</a>
          <a href="https://drop.n-ista.org/" class="site-nav__link">配布所</a>
          <a href="../team/index.html" class="site-nav__link">局員・関係</a>
          <a href="../policy/index.html" class="site-nav__link">方針・規程</a>
        </nav>

        <div class="header-actions">
          <div id="mms-notif-slot" class="mms-notif-slot"></div>
          <button type="button" class="nav-agent-btn header-wallet-btn" data-agent-open aria-label="ウォレット連携" title="ウォレット連携">ウォレット連携</button>
          <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="メニューを開く">
            <span class="nav-toggle__bar"></span>
            <span class="nav-toggle__bar"></span>
            <span class="nav-toggle__bar"></span>
          </button>
        </div>
      </div>
    </div>
  </header>

  <main>
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="パンくずリスト">
          <a href="../index.html">INDEX</a>
          <span aria-hidden="true">/</span>
          <span>MONAMESHI</span>
        </nav>
        <h1 class="page-hero__title">もなめし年代記 アーカイブ</h1>
        <p class="page-hero__desc">
          架空世界設定シリーズ『もなめし年代記』の本編・ビジュアル資料・正史年表を保管する編纂局アーカイブです。実在の出来事とは区別されたフィクションとして記録しています。
        </p>
      </div>
    </section>

    <section class="section section--paper">
      <div class="container">
        <div class="section-heading">
          <span class="section-heading__index">01 / Visual Records</span>
          <h2 class="section-heading__title">地図・編別ビジュアル</h2>
          <p class="section-heading__lead">第一部『常夏群島物語』の舞台地図および第0話（プロローグ）・第1〜5編のカバーアートです。各カバーをクリックすると、下の本編リーダーへ切り替わります。</p>
        </div>

        <figure class="monameshi-map">
          <img src="../assets/monameshi/monameshi_island_map.jpg" alt="常夏群島マップ">
          <figcaption>FIG. 01 — 常夏群島（本島・波見島）参考地図</figcaption>
        </figure>

        <div class="monameshi-gallery" role="group" aria-label="編別カバー選択">
          <button type="button" class="monameshi-cover monameshi-cover--btn" data-arc-select="0" aria-pressed="false">
            <img src="../assets/monameshi/monameshi_cover_ep00.jpg" alt="第0話プロローグカバー">
            <span class="monameshi-cover__cap">
              <span>PROLOGUE</span>
              <span class="monameshi-cover__state" data-arc-state="0">第0話（公開中）</span>
            </span>
          </button>
          <button type="button" class="monameshi-cover monameshi-cover--btn is-active" data-arc-select="1" aria-pressed="true">
            <img src="../assets/monameshi/monameshi_cover_arc1.jpg" alt="第1編カバー">
            <span class="monameshi-cover__cap">
              <span>ARC 01</span>
              <span class="monameshi-cover__state" data-arc-state="1">第1編・公開中</span>
            </span>
          </button>
          <button type="button" class="monameshi-cover monameshi-cover--btn is-unreleased" data-arc-select="2" aria-pressed="false">
            <img src="../assets/monameshi/monameshi_cover_arc2.jpg" alt="第2編カバー">
            <span class="monameshi-cover__cap">
              <span>ARC 02</span>
              <span class="monameshi-cover__state" data-arc-state="2">第2編（未公開）</span>
            </span>
          </button>
          <button type="button" class="monameshi-cover monameshi-cover--btn is-unreleased" data-arc-select="3" aria-pressed="false">
            <img src="../assets/monameshi/monameshi_cover_arc3.jpg" alt="第3編カバー">
            <span class="monameshi-cover__cap">
              <span>ARC 03</span>
              <span class="monameshi-cover__state" data-arc-state="3">第3編（未公開）</span>
            </span>
          </button>
          <button type="button" class="monameshi-cover monameshi-cover--btn is-unreleased" data-arc-select="4" aria-pressed="false">
            <img src="../assets/monameshi/monameshi_cover_arc4.jpg" alt="第4編カバー">
            <span class="monameshi-cover__cap">
              <span>ARC 04</span>
              <span class="monameshi-cover__state" data-arc-state="4">第4編（未公開）</span>
            </span>
          </button>
          <button type="button" class="monameshi-cover monameshi-cover--btn is-unreleased" data-arc-select="5" aria-pressed="false">
            <img src="../assets/monameshi/monameshi_cover_arc5.jpg" alt="第5編カバー">
            <span class="monameshi-cover__cap">
              <span>ARC 05</span>
              <span class="monameshi-cover__state" data-arc-state="5">第5編（未公開）</span>
            </span>
          </button>
        </div>
      </div>
    </section>

    <section class="section" id="monameshi-stories">
      <div class="container">
        <div class="section-heading">
          <span class="section-heading__index">02 / Stories</span>
          <h2 class="section-heading__title">本編・公開アーカイブ</h2>
          <p class="section-heading__lead">公開済みのエピソードはどなたでもそのままお読みいただけます。最新話の先読みはウォレット連携（<a href="https://monakeys.org/" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Monakeys</a> / Mpurse）にて先行公開しています（<a href="../blog/2026/12/monapartywebmonakeys.html" style="text-decoration:underline;">Monakeys の始め方</a>）。</p>
        </div>
        <div class="monameshi-reader" id="monameshi-story-root">
          <p class="mono" style="font-size:0.82rem;color:var(--color-secondary);margin:0;">読み込み中...</p>
        </div>
        <div data-tip-anchor data-tip-id="monameshi" data-tip-subject="この連載作品"></div>
      </div>
    </section>

    <section class="section section--paper">
      <div class="container">
        <div class="section-heading">
          <span class="section-heading__index">03 / Lore Bible</span>
          <h2 class="section-heading__title">正史年表・世界観バイブル（ネタバレ黒塗り）</h2>
          <p class="section-heading__lead">
            見出し・項目名・年代枠のみを残し、物語のネタバレにあたる記述を黒塗り検閲しています。第1編を読了された方は、ウォレット署名で第1編関連の資料を開示できます（送金・手数料・サーバー保存は一切ありません）。
          </p>
        </div>

        <div class="lore-unlock-bar">
          <div class="lore-unlock-bar__info">
            <strong>読了確認・黒塗り解除</strong>
            <p class="lore-unlock-bar__status" id="lore-unlock-status">状態：全項目を黒塗り中（未署名）</p>
          </div>
          <div class="lore-unlock-bar__actions">
            <button type="button" class="btn btn--primary btn--sm" id="btn-lore-sign-arc1">第1編 読了署名を送信して解放</button>
            <button type="button" class="btn btn--outline btn--sm" id="btn-lore-relock" style="display:none;">再検閲（黒塗りに戻す）</button>
          </div>
        </div>

${sectionsHtml}

        <div class="policy-seal">
          <p class="policy-meta" style="margin: 0;">
            ARCHIVE / MONAMESHI<br>にすた史料編纂局
          </p>
          <img src="../assets/seal-director.jpg" alt="にすた史料編纂局 編纂局長之印" width="128" height="128">
        </div>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-inner">
        <div class="footer-brand">
          <img src="../assets/mms-logo.png" alt="MMS ロゴ" class="brand-mark brand-mark--footer" width="36" height="36">
          <div>
            <p class="footer-brand__title">にすた史料編纂局</p>
            <p class="footer-brand__en">Monacoin-ista Memorial Seeker (MMS)</p>
            <p class="footer-brand__desc">モナコイン周辺の記録・資料・系譜を整理し、後世へ引き継ぐための静的アーカイブ。</p>
            <p class="footer-brand__motto" lang="en">A truly small coin is about to enter its age of enlightenment.</p>
          </div>
        </div>

        <nav class="footer-nav" aria-label="フッターナビゲーション">
          <a href="../index.html">概要</a>
          <a href="../blog/index.html">記録ブログ</a>
          <a href="index.html">もなめし年代記</a>
          <a href="../team/index.html">局員・関係</a>
          <a href="../policy/index.html">方針・規程</a>
          <a href="../classified/index.html">機密史料</a>
        </nav>
      </div>

      <div class="footer-bottom">
        <span>&copy; 2013–2026 にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)</span>
        <span>n-ista.org</span>
      </div>
    </div>
  </footer>

  <script src="../js/main.js" defer></script>
  <script src="../js/monameshi.js" defer></script>
</body>
</html>
`;

    fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
    fs.writeFileSync(OUT_PATH, html, "utf8");
    console.log(`Generated ${OUT_PATH} (${sections.length} lore sections, ${html.length} chars)`);
  }

  buildEpisodeRelayPages();
}

main();
