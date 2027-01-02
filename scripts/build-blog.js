/**
 * にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)
 * ブログ静的サイト・フィード生成スクリプト
 *
 * 使い方:
 *   node scripts/build-blog.js
 *
 * data/posts.json を読み込み、以下を一括生成します:
 *   - blog/<year>/<month>/<slug>.html (全記事の静的HTML)
 *   - blog/index.html (代表記事5件を先頭にした全記事一覧)
 *   - feed.xml (RSS 2.0)
 *   - feed.json (JSON Feed 1.1)
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const SITE_ROOT = path.resolve(__dirname, "..");
const SITE_URL = "https://n-ista.org";
const DATA_PATH = path.join(SITE_ROOT, "data", "posts.json");
const STAMPS_PATH = path.join(SITE_ROOT, "data", "stamps.json");
const POSTS_INDEX_PATH = path.join(SITE_ROOT, "data", "posts-index.json");
const BLOG_DIR = path.join(SITE_ROOT, "blog");

function loadStamps() {
  if (!fs.existsSync(STAMPS_PATH)) return {};
  const raw = fs.readFileSync(STAMPS_PATH, "utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function computePostHash(post) {
  return crypto
    .createHash("sha256")
    .update(
      `${normalizeHashPart(post.title)}\n${normalizeHashPart(post.date)}\n${normalizeHashPart(post.contentHtml)}`,
      "utf8"
    )
    .digest("hex");
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeHashPart(s) {
  return String(s || "").replace(/\r\n/g, "\n").trim();
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatDateDot(isoDate) {
  if (!isoDate || isoDate.length < 10) return "";
  return isoDate.slice(0, 10).replace(/-/g, ".");
}

function relativePrefixFromSlug(slug) {
  // e.g. slug = "2018/07/blog-post_21.html" -> file is at "blog/2018/07/blog-post_21.html"
  const depth = slug.split("/").length; // 3 -> "../../../"
  return "../".repeat(depth);
}

const WHITE_BG_VALUE_RE =
  /(?:^|[\s,])(?:white|#fff(?:fff)?(?![0-9a-f])|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\)|rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*1(?:\.0+)?\s*\))(?=$|[\s,!])/i;

function stripWhiteInlineBackgrounds(html) {
  return String(html || "").replace(
    /<style\b[\s\S]*?<\/style>|<!--[\s\S]*?-->|<[a-z][a-z0-9:-]*\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi,
    (token) => {
      if (/^<(?:style\b|!--)/i.test(token)) return token;
      return token.replace(/\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (attr, dq, sq) => {
        const quote = dq !== undefined ? '"' : "'";
        const rawStyle = dq !== undefined ? dq : sq;
        const kept = [];
        let removed = false;
        for (const decl of rawStyle.split(";")) {
          const trimmed = decl.trim();
          if (!trimmed) continue;
          const colonIdx = trimmed.indexOf(":");
          if (colonIdx === -1) {
            kept.push(trimmed);
            continue;
          }
          const prop = trimmed.slice(0, colonIdx).trim().toLowerCase();
          const val = trimmed.slice(colonIdx + 1).trim();
          if ((prop === "background" || prop === "background-color") && WHITE_BG_VALUE_RE.test(val)) {
            removed = true;
            continue;
          }
          kept.push(`${trimmed.slice(0, colonIdx).trim()}: ${val}`);
        }
        if (!removed) return attr;
        if (kept.length === 0) return "";
        return ` style=${quote}${kept.join("; ")}${quote}`;
      });
    }
  );
}

function sanitizePostHtml(html, relPrefix) {
  return stripWhiteInlineBackgrounds(
    String(html || "")
      .replace(/__ASSETS_PREFIX__/g, relPrefix)
      // Strip legacy inline font-family / font-size clutter gently only for broken fixed widths
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<img\b(?![^>]*\balt\s*=)([^>]*?)(\s*\/?)>/gi, '<img alt=""$1$2>')
  );
}

function buildHeader(relPrefix, activeBlog = true) {
  return `  <header class="site-header">
    <div class="container header-inner">
      <a href="${relPrefix}index.html" class="site-brand">
        <img src="${relPrefix}assets/mms-logo.png" alt="MMS ロゴ" class="brand-mark" width="52" height="52">
        <span class="site-brand__labels">
          <span class="site-brand__ja">にすた史料編纂局</span>
          <span class="site-brand__en">Monacoin-ista Memorial Seeker</span>
        </span>
      </a>

      <div class="header-right">
        <nav id="site-nav" class="site-nav" aria-label="グローバルナビゲーション">
          <a href="${relPrefix}index.html" class="site-nav__link">概要</a>
          <a href="${relPrefix}blog/index.html" class="site-nav__link${activeBlog ? " is-active" : ""}"${activeBlog ? ' aria-current="page"' : ""}>記録ブログ</a>
          <a href="${relPrefix}monameshi/index.html" class="site-nav__link">連載小説</a>
          <a href="https://portal.n-ista.org/" class="site-nav__link">日刊情報紙</a>
          <a href="https://drop.n-ista.org/" class="site-nav__link">配布所</a>
          <a href="${relPrefix}team/index.html" class="site-nav__link">局員・関係</a>
          <a href="${relPrefix}policy/index.html" class="site-nav__link">方針・規程</a>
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
  </header>`;
}

function buildFooter(relPrefix) {
  return `  <footer class="site-footer">
    <div class="container">
      <div class="footer-inner">
        <div class="footer-brand">
          <img src="${relPrefix}assets/mms-logo.png" alt="MMS ロゴ" class="brand-mark brand-mark--footer" width="36" height="36">
          <div>
            <p class="footer-brand__title">にすた史料編纂局</p>
            <p class="footer-brand__en">Monacoin-ista Memorial Seeker (MMS)</p>
            <p class="footer-brand__desc">モナコイン周辺の記録・資料・系譜を整理し、後世へ引き継ぐための静的アーカイブ。</p>
            <p class="footer-brand__motto" lang="en">A truly small coin is about to enter its age of enlightenment.</p>
          </div>
        </div>

        <nav class="footer-nav" aria-label="フッターナビゲーション">
          <a href="${relPrefix}index.html">概要</a>
          <a href="${relPrefix}blog/index.html">記録ブログ</a>
          <a href="${relPrefix}team/index.html">局員・関係</a>
          <a href="${relPrefix}policy/index.html">方針・規程</a>
          <a href="${relPrefix}classified/index.html">機密史料</a>
        </nav>
      </div>

      <div class="footer-bottom">
        <span>&copy; 2013–2026 にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)</span>
        <span>n-ista.org</span>
      </div>
    </div>
  </footer>`;
}

function extractThumbnail(html) {
  const regex = /<img\b[^>]*?\bsrc=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = regex.exec(String(html || ""))) !== null) {
    const src = m[1].trim();
    if (!src) continue;
    // Skip tiny tracking pixels / Amazon ad widgets
    if (/amazon-adsystem\.com|adservice\.google|1x1/i.test(src)) continue;
    return src;
  }
  return null;
}

const NOTICE_DEFAULT_THUMB = "__ASSETS_PREFIX__assets/thumb-notice.jpg";

function resolvePostThumbnail(post) {
  const bodyThumb = extractThumbnail(post.contentHtml);
  if (bodyThumb) return bodyThumb;
  if ((post.categories || []).includes("お知らせ")) {
    return NOTICE_DEFAULT_THUMB;
  }
  return null;
}

function buildPostPage(post, prevPost, nextPost) {
  const relPrefix = relativePrefixFromSlug(post.slug);
  const pageUrl = `${SITE_URL}/blog/${post.slug}`;
  const dateDot = formatDateDot(post.date);
  const desc = post.excerpt || `${post.title} — にすた史料編纂局 記録ブログ`;
  const thumbRaw = resolvePostThumbnail(post);
  const rawOgImage = thumbRaw
    ? thumbRaw.startsWith("__ASSETS_PREFIX__")
      ? `${SITE_URL}/${thumbRaw.replace("__ASSETS_PREFIX__", "")}`
      : thumbRaw
    : `${SITE_URL}/assets/mms-logo.png`;
  let ogImage = rawOgImage;
  try {
    ogImage = new URL(rawOgImage).href;
  } catch {}
  const twitterCard = thumbRaw ? "summary_large_image" : "summary";
  const postCats = (post.categories || []).length ? post.categories : ["にすた氏の雑記"];
  const tagsHtml = [
    post.featured ? '<span class="tag">代表記事</span>' : "",
    ...postCats.map((c) => `<span class="tag">${escapeHtml(c)}</span>`),
  ]
    .filter(Boolean)
    .join("\n              ");

  const bodyHtml = sanitizePostHtml(post.contentHtml, relPrefix);
  const sha256 = computePostHash(post);
  const opReturnMemo = `MMS:${post.date}:${sha256.slice(0, 16)}`;
  const txid = String(post.txid || "").trim();
  const blockHeight = String(post.block || "").trim();
  const hasRedacted = bodyHtml.includes('class="redacted"') || Boolean(blockHeight);
  const statusLabel = txid ? "検閲済み" : "検閲前（未刻印）";
  const sealStateClass = txid ? "seal-stamp" : "seal-stamp seal-stamp--pending";
  const blockPart = blockHeight
    ? ` <span class="redacted" title="Mpurseで解除">(BLOCK #${escapeHtml(blockHeight)})</span>`
    : "";
  const txRow = txid
    ? `<p class="seal-info__row">MONACOIN TX: <a href="https://insight.electrum-mona.org/insight/tx/${escapeHtml(txid)}" target="_blank" rel="noopener noreferrer">${escapeHtml(txid)}</a>${blockPart}</p>`
    : `<p class="seal-info__row">MONACOIN TX: 未刻印（OP_RETURN用 <code>${escapeHtml(opReturnMemo)}</code>）${blockPart}</p>`;
  const mpurseBar = hasRedacted
    ? `<div class="mpurse-bar">
                <button type="button" class="mpurse-btn" data-mpurse-login>ウォレット連携（黒塗り解除）</button>
                <button type="button" class="mpurse-btn" data-mpurse-logout style="display:none;">再検閲</button>
                <span data-mpurse-addr></span>
              </div>`
    : "";
  const sealBoxHtml = `          <aside class="seal-box" aria-label="編纂局長印・検閲記録" data-post-slug="${escapeHtml(post.slug)}" data-op-return="${escapeHtml(opReturnMemo)}" data-txid="${escapeHtml(txid)}">
            <div class="${sealStateClass}">
              <span class="mms-censor-seal" role="img" aria-label="にすた史料編纂局 局長 検閲済み印">
                <span class="mms-censor-seal__org" aria-hidden="true">にすた史料編纂局</span>
                <span class="mms-censor-seal__role" aria-hidden="true">局長</span>
                <span class="mms-censor-seal__status" aria-hidden="true">検閲済み</span>
              </span>
            </div>
            <div class="seal-info">
              <p class="seal-info__title">検閲記録 / ${statusLabel}</p>
              <p class="seal-info__row">SHA-256: <code>${sha256}</code></p>
              ${txRow}
              ${mpurseBar}
            </div>
          </aside>`;

  const prevLink = prevPost
    ? `<a href="${relPrefix}blog/${prevPost.slug}" class="btn btn--outline btn--sm">&larr; ${escapeHtml(prevPost.title.slice(0, 24))}${prevPost.title.length > 24 ? "…" : ""}</a>`
    : "";
  const nextLink = nextPost
    ? `<a href="${relPrefix}blog/${nextPost.slug}" class="btn btn--outline btn--sm">${escapeHtml(nextPost.title.slice(0, 24))}${nextPost.title.length > 24 ? "…" : ""} &rarr;</a>`
    : "";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(post.title)} | にすた史料編纂局 (MMS)</title>
  <meta name="description" content="${escapeHtml(desc)}">
  <meta name="theme-color" content="#0B0C0E">

  <!-- OGP -->
  <meta property="og:title" content="${escapeHtml(post.title)} | にすた史料編纂局 (MMS)">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${escapeHtml(pageUrl)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta property="og:site_name" content="にすた史料編纂局">
  <meta name="twitter:card" content="${twitterCard}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">

  <!-- Favicon -->
  <link rel="icon" type="image/png" href="${relPrefix}assets/mms-logo.png">

  <!-- Feeds -->
  <link rel="alternate" type="application/rss+xml" title="にすた史料編纂局 記録ブログ (RSS)" href="${SITE_URL}/feed.xml">
  <link rel="alternate" type="application/feed+json" title="にすた史料編纂局 記録ブログ (JSON)" href="${SITE_URL}/feed.json">

  <!-- Google Fonts: Shippori Mincho / Noto Sans JP / IBM Plex Mono -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho:wght@500;600;700&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Zen+Antique&text=%E3%81%AB%E3%81%99%E3%81%9F%E5%8F%B2%E6%96%99%E7%B7%A8%E7%BA%82%E5%B1%80%E5%8D%B0%E9%95%B7%E6%A4%9C%E9%96%B2%E6%B8%88%E3%81%BF&display=swap" rel="stylesheet">

  <!-- Styles -->
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-id.css">
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-header.css">
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-notify.css">
  <script src="https://monacoinista.github.io/mms-shared/mms-id.js"></script>
  <script src="https://monacoinista.github.io/mms-shared/mms-notify.js"></script>
  <link rel="stylesheet" href="${relPrefix}css/style.css">
</head>
<body>
${buildHeader(relPrefix, true)}

  <main>
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="パンくずリスト">
          <a href="${relPrefix}index.html">INDEX</a>
          <span aria-hidden="true">/</span>
          <a href="${relPrefix}blog/index.html">BLOG</a>
          <span aria-hidden="true">/</span>
          <span>${escapeHtml(dateDot)}</span>
        </nav>
        <p class="page-hero__desc">にすた史料編纂局 記録ブログ</p>
      </div>
    </section>

    <section class="section">
      <div class="container article-wrap">
        <article class="article-card">
          <header class="article-header">
            <div class="article-meta">
              <time datetime="${escapeHtml(post.date)}">${escapeHtml(dateDot)}</time>
              ${tagsHtml}
            </div>
            <h1 class="article-title">${escapeHtml(post.title)}</h1>
          </header>

          <div class="article-body blogger-body">
            ${bodyHtml}
          </div>

${sealBoxHtml}

          <p class="article-notice">※ 本記事の内容は執筆日（${escapeHtml(dateDot)}）時点の情報であり、サービスの終了や仕様変更などにより、現在では正確でなくなっている可能性があります。</p>

          <div class="share-box" aria-label="この記事を共有">
            <p class="share-box__title">Share</p>
            <div class="share-buttons">
              <a href="#" class="share-btn" data-share="x" target="_blank" rel="noopener noreferrer">Xで共有</a>
              <a href="#" class="share-btn" data-share="hatena" target="_blank" rel="noopener noreferrer">はてなブックマーク</a>
              <button type="button" class="share-btn share-btn--copy" data-share="copy">リンクをコピー</button>
            </div>
          </div>
        </article>

        <nav class="article-nav" aria-label="記事ナビゲーション" style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:12px;">
          <a href="${relPrefix}blog/index.html" class="btn btn--outline btn--sm">&larr; 記録一覧へ戻る</a>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${prevLink}
            ${nextLink}
          </div>
        </nav>
      </div>
    </section>
  </main>

${buildFooter(relPrefix)}

  <script src="${relPrefix}js/main.js" defer></script>
</body>
</html>
`;
}

function buildIndexPage(posts) {
  const featuredPosts = posts
    .filter((p) => p.featured)
    .sort((a, b) => a.featuredOrder - b.featuredOrder);
  const nonFeaturedPosts = posts.filter((p) => !p.featured);

  // Cover all categories: keep active/core tags upfront, collapse older/archived tags
  const ALWAYS_PRIMARY_CATS = new Set(["モナコイン史"]);
  const ARCHIVED_CATS = new Set(["インフラエンジニアLmonaブログ", "イベント"]);
  const catStats = new Map();
  for (const p of posts) {
    const d = String(p.date || "");
    for (const c of p.categories || []) {
      const entry = catStats.get(c) || { count: 0, latest: "" };
      entry.count += 1;
      if (d > entry.latest) entry.latest = d;
      catStats.set(c, entry);
    }
  }
  const latestYear = Number(String(posts[0]?.date || "2026").slice(0, 4)) || 2026;
  const cutoffDate = `${latestYear - 2}-01-01`;
  const sortedCats = [...catStats.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], "ja"));
  const primaryCats = [];
  const archivedCats = [];
  for (const [name, info] of sortedCats) {
    if (!ARCHIVED_CATS.has(name) && (info.latest >= cutoffDate || ALWAYS_PRIMARY_CATS.has(name))) {
      primaryCats.push(name);
    } else {
      archivedCats.push(name);
    }
  }

  const filterPills = [
    `<button type="button" class="filter-pill is-active" data-filter="all">すべて (${posts.length})</button>`,
    `<button type="button" class="filter-pill" data-filter="featured">代表記事 (${featuredPosts.length})</button>`,
    ...primaryCats.map(
      (c) => `<button type="button" class="filter-pill" data-filter="${escapeHtml(c)}">${escapeHtml(c)} (${catStats.get(c).count})</button>`
    ),
  ].join("\n            ");

  const archivedFilterHtml = archivedCats.length
    ? `\n          <details class="filter-archive">\n            <summary class="filter-archive__summary">過去の分類・その他のタグ (${archivedCats.length})</summary>\n            <div class="filter-pills filter-pills--archived" role="group" aria-label="過去の分類絞り込み">\n              ${archivedCats
        .map(
          (c) =>
            `<button type="button" class="filter-pill filter-pill--archived" data-filter="${escapeHtml(c)}">${escapeHtml(c)} (${catStats.get(c).count})</button>`
        )
        .join("\n              ")}\n            </div>\n          </details>`
    : "";

  function renderRow(post) {
    const dateDot = formatDateDot(post.date);
    const cats = [...(post.categories || [])];
    const filterKey = post.featured ? `featured|${cats.join("|")}` : cats.join("|");
    const displayTags = [
      ...(post.featured ? ["代表記事"] : []),
      ...(cats.length ? cats : ["にすた氏の雑記"]),
    ];
    const tagsHtml = displayTags
      .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
      .join("\n                ");
    const thumbRaw = resolvePostThumbnail(post);
    const thumbSrc = thumbRaw ? thumbRaw.replace(/__ASSETS_PREFIX__/g, "../") : null;
    const postHref = `../blog/${post.slug}`;
    const thumbHtml = thumbSrc
      ? `<a href="${escapeHtml(postHref)}" class="post-row__thumb" aria-label="${escapeHtml(post.title)}">
              <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(post.title)}" loading="lazy">
            </a>`
      : `<a href="${escapeHtml(postHref)}" class="post-row__thumb post-row__thumb--empty" aria-hidden="true">
              <span>MMS</span>
            </a>`;

    return `          <article class="post-row post-row--thumb" data-category="${escapeHtml(filterKey)}">
            ${thumbHtml}
            <div>
              <div class="post-row__meta" style="margin-bottom: 6px; padding-top: 0;">
                <time datetime="${escapeHtml(post.date)}">${escapeHtml(dateDot)}</time>
                ${tagsHtml}
              </div>
              <h2 class="post-row__title">
                <a href="${escapeHtml(postHref)}">${escapeHtml(post.title)}</a>
              </h2>
              <p class="post-row__excerpt">${escapeHtml(post.excerpt)}</p>
            </div>
            <a href="${escapeHtml(postHref)}" class="post-row__action">読む &rarr;</a>
          </article>`;
  }

  // Strictly newest-first order in blog/index.html
  const orderedRows = posts.map((p) => renderRow(p)).join("\n\n");

  return `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>記録ブログ | にすた史料編纂局 (MMS)</title>
  <meta name="description" content="にすた史料編纂局（Monacoin-ista Memorial Seeker / MMS）の記録ブログ。旧 blog.n-ista.org の全${posts.length}記事を静的アーカイブとして移行・収録しています。">
  <meta name="theme-color" content="#0B0C0E">

  <!-- OGP -->
  <meta property="og:title" content="記録ブログ | にすた史料編纂局 (MMS)">
  <meta property="og:description" content="旧 blog.n-ista.org の全${posts.length}記事を移行・収録した「にすた史料編纂局」記録ブログ。">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${SITE_URL}/blog/">
  <meta property="og:image" content="${SITE_URL}/assets/mms-logo.png">
  <meta property="og:site_name" content="にすた史料編纂局">
  <meta name="twitter:card" content="summary">

  <!-- Favicon -->
  <link rel="icon" type="image/png" href="../assets/mms-logo.png">

  <!-- Feeds (RSS / JSON Feed) -->
  <link rel="alternate" type="application/rss+xml" title="にすた史料編纂局 記録ブログ (RSS)" href="${SITE_URL}/feed.xml">
  <link rel="alternate" type="application/feed+json" title="にすた史料編纂局 記録ブログ (JSON)" href="${SITE_URL}/feed.json">

  <!-- Google Fonts: Shippori Mincho / Noto Sans JP / IBM Plex Mono -->
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Noto+Sans+JP:wght@400;500;700&family=Shippori+Mincho:wght@500;600;700&display=swap" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Zen+Antique&text=%E3%81%AB%E3%81%99%E3%81%9F%E5%8F%B2%E6%96%99%E7%B7%A8%E7%BA%82%E5%B1%80%E5%8D%B0%E9%95%B7%E6%A4%9C%E9%96%B2%E6%B8%88%E3%81%BF&display=swap" rel="stylesheet">

  <!-- Styles -->
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-id.css">
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-header.css">
  <link rel="stylesheet" href="https://monacoinista.github.io/mms-shared/mms-notify.css">
  <script src="https://monacoinista.github.io/mms-shared/mms-id.js"></script>
  <script src="https://monacoinista.github.io/mms-shared/mms-notify.js"></script>
  <link rel="stylesheet" href="../css/style.css">
</head>
<body>
${buildHeader("../", true)}

  <main>
    <section class="page-hero">
      <div class="container">
        <nav class="breadcrumb" aria-label="パンくずリスト">
          <a href="../index.html">INDEX</a>
          <span aria-hidden="true">/</span>
          <span>BLOG</span>
        </nav>
        <h1 class="page-hero__title">記録ブログ</h1>
        <p class="page-hero__desc">
          旧 <code>blog.n-ista.org</code> の移行記事を含む全 ${posts.length} 件の公開記事を収録しています（常に最新記事が先頭に並びます）。各記事の内容はいずれも執筆日時点の情報であり、サービスの終了や仕様変更などにより、現在では正確でなくなっている可能性があります。
        </p>
      </div>
    </section>

    <section class="section">
      <div class="container">
        <aside class="archive-note" aria-label="フィード配信案内">
          <strong>FEED</strong>
          <a href="../feed.xml" style="text-decoration: underline;">RSS (feed.xml)</a> /
          <a href="../feed.json" style="text-decoration: underline;">JSON Feed (feed.json)</a> に対応しています（The Monacoinic Times 等からの自動取得用）。
        </aside>

        <!-- Category Filter -->
        <div class="blog-toolbar">
          <div class="filter-pills" role="group" aria-label="分類絞り込み">
            ${filterPills}
          </div>${archivedFilterHtml}
        </div>

        <!-- Archival List -->
        <div class="blog-list">
${orderedRows}
        </div>
      </div>
    </section>
  </main>

${buildFooter("../")}

  <script src="../js/main.js" defer></script>
</body>
</html>
`;
}

function buildRss(posts) {
  const recent = posts.slice(0, 50);
  const items = recent
    .map((p) => {
      const url = `${SITE_URL}/blog/${p.slug}`;
      const pubDate = p.published ? new Date(p.published).toUTCString() : new Date().toUTCString();
      const cats = (p.categories || [])
        .map((c) => `      <category>${escapeXml(c)}</category>`)
        .join("\n");
      return `    <item>
      <title>${escapeXml(p.title)}</title>
      <link>${escapeXml(url)}</link>
      <guid isPermaLink="true">${escapeXml(url)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
${cats}
      <description>${escapeXml(p.excerpt)}</description>
    </item>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>にすた史料編纂局 記録ブログ</title>
    <link>${SITE_URL}/blog/</link>
    <description>にすた史料編纂局（Monacoin-ista Memorial Seeker / MMS）によるモナコイン周辺の記録・記事一覧。</description>
    <language>ja</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${SITE_URL}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

function buildJsonFeed(posts) {
  const recent = posts.slice(0, 50);
  return JSON.stringify(
    {
      version: "https://jsonfeed.org/version/1.1",
      title: "にすた史料編纂局 記録ブログ",
      home_page_url: `${SITE_URL}/blog/`,
      feed_url: `${SITE_URL}/feed.json`,
      description:
        "にすた史料編纂局（Monacoin-ista Memorial Seeker / MMS）によるモナコイン周辺の記録・記事一覧。",
      language: "ja",
      items: recent.map((p) => ({
        id: `${SITE_URL}/blog/${p.slug}`,
        url: `${SITE_URL}/blog/${p.slug}`,
        title: p.title,
        summary: p.excerpt,
        date_published: p.published || `${p.date}T00:00:00+09:00`,
        tags: [...(p.featured ? ["代表記事"] : []), ...(p.categories || [])],
      })),
    },
    null,
    2
  ) + "\n";
}

function updateHomeFeatured(posts) {
  const homePath = path.join(SITE_ROOT, "index.html");
  if (!fs.existsSync(homePath)) return;
  const html = fs.readFileSync(homePath, "utf8");
  const startMarker = "<!-- FEATURED_POSTS_START -->";
  const endMarker = "<!-- FEATURED_POSTS_END -->";
  if (!html.includes(startMarker) || !html.includes(endMarker)) return;

  const featuredPosts = posts
    .filter((p) => p.featured)
    .sort((a, b) => a.featuredOrder - b.featuredOrder);

  const rows = featuredPosts
    .map((post) => {
      const dateDot = formatDateDot(post.date);
      const href = `blog/${post.slug}`;
      const thumbRaw = resolvePostThumbnail(post);
      const thumbSrc = thumbRaw ? thumbRaw.replace(/__ASSETS_PREFIX__/g, "") : null;
      const thumbHtml = thumbSrc
        ? `<a href="${escapeHtml(href)}" class="post-row__thumb" aria-label="${escapeHtml(post.title)}">
              <img src="${escapeHtml(thumbSrc)}" alt="${escapeHtml(post.title)}" loading="lazy">
            </a>`
        : `<a href="${escapeHtml(href)}" class="post-row__thumb post-row__thumb--empty" aria-hidden="true">
              <span>MMS</span>
            </a>`;

      return `          <article class="post-row post-row--thumb">
            ${thumbHtml}
            <div>
              <div class="post-row__meta" style="margin-bottom: 6px; padding-top: 0;">
                <time datetime="${escapeHtml(post.date)}">${escapeHtml(dateDot)}</time>
                <span class="tag">代表記事</span>
                ${((post.categories || []).length ? post.categories : ["にすた氏の雑記"]).map((c) => `<span class="tag">${escapeHtml(c)}</span>`).join("\n                ")}
              </div>
              <h3 class="post-row__title">
                <a href="${escapeHtml(href)}">${escapeHtml(post.title)}</a>
              </h3>
              <p class="post-row__excerpt">${escapeHtml(post.excerpt)}</p>
            </div>
            <a href="${escapeHtml(href)}" class="post-row__action">読む &rarr;</a>
          </article>`;
    })
    .join("\n\n");

  const re = new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`);
  const updated = html.replace(re, `${startMarker}\n${rows}\n          ${endMarker}`);
  fs.writeFileSync(homePath, updated, "utf8");
}

function inlineMd(line) {
  return escapeHtml(line)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\|\|([^|]+)\|\|/g, '<span class="redacted" title="Mpurseで解除">$1</span>');
}

function markdownToHtml(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inList = false;
  let inQuote = false;
  const close = () => {
    if (inList) { out.push("</ul>"); inList = false; }
    if (inQuote) { out.push("</blockquote>"); inQuote = false; }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { close(); continue; }
    if (line.startsWith("### ")) { close(); out.push(`<h3>${inlineMd(line.slice(4))}</h3>`); }
    else if (line.startsWith("## ")) { close(); out.push(`<h2>${inlineMd(line.slice(3))}</h2>`); }
    else if (line.startsWith("# ")) { close(); out.push(`<h2>${inlineMd(line.slice(2))}</h2>`); }
    else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (inQuote) { out.push("</blockquote>"); inQuote = false; }
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`  <li>${inlineMd(line.slice(2))}</li>`);
    } else if (line.startsWith("> ")) {
      if (inList) { out.push("</ul>"); inList = false; }
      if (!inQuote) { out.push("<blockquote>"); inQuote = true; }
      out.push(`  <p>${inlineMd(line.slice(2))}</p>`);
    } else {
      close();
      out.push(`<p>${inlineMd(line)}</p>`);
    }
  }
  close();
  return out.join("\n");
}

function stripTags(html) {
  return String(html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function parsePublishedJst(rawDate, fallbackDate) {
  const s = String(rawDate || "").trim();
  // Match YYYY-MM-DD HH:mm(:ss) or YYYY-MM-DDTHH:mm(:ss)(+TZ/Z)?
  const m = s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?)?$/);
  if (m) {
    const dateStr = m[1];
    const hh = m[2] || "00";
    const mm = m[3] || "00";
    const ss = m[4] || "00";
    const tz = m[5] || "+09:00";
    return { dateStr, publishedIso: `${dateStr}T${hh}:${mm}:${ss}${tz}` };
  }
  const fb = fallbackDate || "2027-01-01";
  return { dateStr: fb, publishedIso: `${fb}T00:00:00+09:00` };
}

function loadMarkdownPosts() {
  const postsDir = path.join(SITE_ROOT, "posts");
  if (!fs.existsSync(postsDir)) return [];
  const results = [];
  for (const file of fs.readdirSync(postsDir)) {
    if (!/\.md$/i.test(file)) continue;
    const raw = fs.readFileSync(path.join(postsDir, file), "utf8").replace(/\r\n/g, "\n");
    const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    const meta = {};
    let bodyMd = raw;
    if (fmMatch) {
      for (const line of fmMatch[1].split("\n")) {
        const idx = line.indexOf(":");
        if (idx === -1) continue;
        meta[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
      bodyMd = fmMatch[2];
    }
    const baseName = file.replace(/\.md$/i, "");
    const dateMatch = baseName.match(/^(\d{4}-\d{2}-\d{2})-(.+)$/);
    const { dateStr, publishedIso } = parsePublishedJst(meta.date, dateMatch ? dateMatch[1] : "2027-01-01");
    const [yyyy, mm] = dateStr.split("-");
    const slugPart = (meta.slug || (dateMatch ? dateMatch[2] : baseName))
      .replace(/[^a-zA-Z0-9_-]/g, "-")
      .toLowerCase();
    const slug = `${yyyy}/${mm}/${slugPart}.html`;
    const categories = (meta.category || "にすた氏の雑記").split(/[,、]/).map((c) => c.trim()).filter(Boolean);
    const contentHtml = markdownToHtml(bodyMd);
    const plain = stripTags(contentHtml);
    const excerpt = plain.length > 120 ? plain.slice(0, 120).trim() + "…" : plain;
    const featured = String(meta.featured || "").toLowerCase() === "true";

    results.push({
      slug,
      legacyUrl: `${SITE_URL}/blog/${slug}`,
      title: meta.title || slugPart,
      published: publishedIso,
      updated: publishedIso,
      date: dateStr,
      categories,
      featured,
      featuredOrder: featured ? 0 : 999,
      excerpt,
      contentHtml,
      txid: meta.txid || "",
      block: meta.block || "",
    });
  }
  return results;
}

function main() {
  const jsonPosts = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  const mdPosts = loadMarkdownPosts();
  const stamps = loadStamps();
  const bySlug = new Map();
  for (const p of jsonPosts) bySlug.set(p.slug, p);
  for (const p of mdPosts) bySlug.set(p.slug, p); // posts/*.md overrides same slug

  for (const post of bySlug.values()) {
    const stamp = stamps[post.slug];
    if (!stamp) continue;
    const currentMemo = `MMS:${post.date}:${computePostHash(post).slice(0, 16)}`;
    if (typeof stamp === "string") {
      if (stamp.trim()) post.txid = stamp.trim();
    } else if (typeof stamp === "object") {
      const stampMemo = stamp.memo ? String(stamp.memo).trim() : "";
      if (stampMemo && stampMemo !== currentMemo) {
        continue; // Content hash changed since stamping -> revert to unstamped
      }
      if (stamp.txid && String(stamp.txid).trim()) post.txid = String(stamp.txid).trim();
      if (stamp.block && String(stamp.block).trim()) post.block = String(stamp.block).trim();
    }
  }

  const nowMs = Date.now();
  const allPosts = [...bySlug.values()];
  const posts = allPosts.filter((p) => {
    const t = Date.parse(p.published || `${p.date}T00:00:00+09:00`);
    return Number.isNaN(t) || t <= nowMs;
  });
  const scheduledCount = allPosts.length - posts.length;
  posts.sort((a, b) => (b.published || "").localeCompare(a.published || ""));

  // Generate individual article HTML pages
  for (let i = 0; i < posts.length; i++) {
    const post = posts[i];
    const prevPost = i + 1 < posts.length ? posts[i + 1] : null; // older
    const nextPost = i - 1 >= 0 ? posts[i - 1] : null; // newer
    const outPath = path.join(BLOG_DIR, post.slug);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, buildPostPage(post, prevPost, nextPost), "utf8");
  }

  // Generate lightweight posts index for admin censorship list
  const postsIndex = posts.map((post) => {
    const sha256 = computePostHash(post);
    return {
      slug: post.slug,
      title: post.title,
      date: post.date,
      featured: Boolean(post.featured),
      txid: String(post.txid || "").trim(),
      memo: `MMS:${post.date}:${sha256.slice(0, 16)}`,
    };
  });
  fs.writeFileSync(POSTS_INDEX_PATH, JSON.stringify(postsIndex, null, 2) + "\n", "utf8");

  // Generate blog/index.html
  fs.writeFileSync(path.join(BLOG_DIR, "index.html"), buildIndexPage(posts), "utf8");

  // Update featured pickup block in index.html
  updateHomeFeatured(posts);

  // Generate feed.xml & feed.json
  fs.writeFileSync(path.join(SITE_ROOT, "feed.xml"), buildRss(posts), "utf8");
  fs.writeFileSync(path.join(SITE_ROOT, "feed.json"), buildJsonFeed(posts), "utf8");

  console.log(
    `Generated ${posts.length} published article pages (${scheduledCount} scheduled for future release), data/posts-index.json, blog/index.html, index.html pickup, feed.xml, and feed.json.`
  );
}

main();
