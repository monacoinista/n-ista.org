/**
 * にすた史料編纂局 (MMS) — 新規ブログ記事追加スクリプト
 *
 * 使い方（例）:
 *   node scripts/new-post.js --title "改称のお知らせ" --date 2027-01-01 --category "告知" --body posts/2027-01-01.md
 *   node scripts/new-post.js --title "テスト記事" --category "記録" --text "本文テキスト"
 *
 * オプション:
 *   --title     記事タイトル（必須）
 *   --date      公開日 YYYY-MM-DD（省略時は今日）
 *   --category  カテゴリ（カンマ区切りで複数可。省略時は「記録」）
 *   --slug      ファイル名スラッグ（省略時は日付ベースで自動生成）
 *   --body      Markdown または HTML ファイルのパス
 *   --text      本文を直接指定する場合のテキスト
 *   --featured  代表記事（トップページのピックアップ）に含める場合指定
 *
 * 実行すると data/posts.json に追記し、scripts/build-blog.js を自動実行して
 * 個別HTML・blog/index.html・feed.xml・feed.json を一括更新します。
 */

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const SITE_ROOT = path.resolve(__dirname, "..");
const DATA_PATH = path.join(SITE_ROOT, "data", "posts.json");
const BUILD_SCRIPT = path.join(__dirname, "build-blog.js");

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--featured") {
      args.featured = true;
    } else if (token.startsWith("--")) {
      const key = token.slice(2);
      const val = argv[i + 1];
      if (val && !val.startsWith("--")) {
        args[key] = val;
        i++;
      } else {
        args[key] = true;
      }
    }
  }
  return args;
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineMarkdown(line) {
  return escapeHtml(line)
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function markdownToHtml(md) {
  const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let inList = false;
  let inQuote = false;

  const closeBlocks = () => {
    if (inList) {
      out.push("</ul>");
      inList = false;
    }
    if (inQuote) {
      out.push("</blockquote>");
      inQuote = false;
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      closeBlocks();
      continue;
    }
    if (line.startsWith("### ")) {
      closeBlocks();
      out.push(`<h3>${inlineMarkdown(line.slice(4))}</h3>`);
    } else if (line.startsWith("## ")) {
      closeBlocks();
      out.push(`<h2>${inlineMarkdown(line.slice(3))}</h2>`);
    } else if (line.startsWith("# ")) {
      closeBlocks();
      out.push(`<h2>${inlineMarkdown(line.slice(2))}</h2>`);
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      if (inQuote) { out.push("</blockquote>"); inQuote = false; }
      if (!inList) { out.push("<ul>"); inList = true; }
      out.push(`  <li>${inlineMarkdown(line.slice(2))}</li>`);
    } else if (line.startsWith("> ")) {
      if (inList) { out.push("</ul>"); inList = false; }
      if (!inQuote) { out.push("<blockquote>"); inQuote = true; }
      out.push(`  <p>${inlineMarkdown(line.slice(2))}</p>`);
    } else {
      closeBlocks();
      out.push(`<p>${inlineMarkdown(line)}</p>`);
    }
  }
  closeBlocks();
  return out.join("\n");
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function makeSlug(dateStr, customSlug, existingSlugs) {
  const [yyyy, mm, dd] = dateStr.split("-");
  const base = customSlug
    ? customSlug.replace(/[^a-zA-Z0-9_-]/g, "-").replace(/-+/g, "-").toLowerCase()
    : `post-${dd}`;
  let candidate = `${yyyy}/${mm}/${base}.html`;
  let n = 2;
  while (existingSlugs.has(candidate)) {
    candidate = `${yyyy}/${mm}/${base}-${n}.html`;
    n++;
  }
  return candidate;
}

function main() {
  const args = parseArgs(process.argv);
  if (!args.title) {
    console.error('使い方: node scripts/new-post.js --title "記事タイトル" [--date YYYY-MM-DD] [--category "告知"] [--body file.md | --text "本文"]');
    process.exit(1);
  }

  const today = new Date();
  const defaultDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(args.date || "") ? args.date : defaultDate;
  const categories = args.category
    ? String(args.category).split(",").map((c) => c.trim()).filter(Boolean)
    : ["記録"];

  let contentHtml = "";
  if (args.body) {
    const bodyPath = path.resolve(process.cwd(), args.body);
    const raw = fs.readFileSync(bodyPath, "utf8");
    contentHtml = /\.html?$/i.test(bodyPath) ? raw : markdownToHtml(raw);
  } else if (args.text) {
    contentHtml = markdownToHtml(args.text);
  } else {
    contentHtml = "<p>本文をここに記載してください。</p>";
  }

  const posts = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  const existingSlugs = new Set(posts.map((p) => p.slug));
  const slug = makeSlug(dateStr, args.slug, existingSlugs);

  const plain = stripHtml(contentHtml);
  const excerpt = plain.length > 120 ? plain.slice(0, 120).trim() + "…" : plain;
  const published = `${dateStr}T00:00:00+09:00`;

  const newPost = {
    slug,
    legacyUrl: `https://n-ista.org/blog/${slug}`,
    title: String(args.title).trim(),
    published,
    updated: published,
    date: dateStr,
    categories,
    featured: Boolean(args.featured),
    featuredOrder: args.featured ? 0 : 999,
    excerpt,
    contentHtml,
  };

  posts.unshift(newPost);
  fs.writeFileSync(DATA_PATH, JSON.stringify(posts, null, 2), "utf8");
  console.log(`Added post: blog/${slug}`);

  // Rebuild static HTML pages & feeds
  execFileSync(process.execPath, [BUILD_SCRIPT], { stdio: "inherit" });
}

main();
