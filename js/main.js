/**
 * にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)
 * 共通スクリプト (Vanilla JS) — n-ista.org
 * - スマホ用ナビゲーション開閉
 * - 記録一覧カテゴリ絞り込み
 * - 記事詳細ページ SNS共有ボタン / リンクコピー
 */

document.addEventListener("DOMContentLoaded", () => {
  initMobileNav();
  initBlogFilter();
  initShareButtons();
  initMpurseRedaction();
  initStampMode();
  initArticleTips();
});

/* --------------------------------------------------------------------------
   Mobile Navigation Toggle
   -------------------------------------------------------------------------- */
function initMobileNav() {
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".site-nav");
  if (!toggle || !nav) return;

  const closeMenu = () => {
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "メニューを開く");
    nav.classList.remove("is-open");
  };

  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    if (isOpen) {
      closeMenu();
    } else {
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "メニューを閉じる");
      nav.classList.add("is-open");
    }
  });

  // Close when clicking a link
  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMenu);
  });

  // Close on Escape key
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMenu();
    }
  });

  // Reset state when resizing back to desktop
  window.addEventListener("resize", () => {
    if (window.innerWidth >= 768) {
      closeMenu();
    }
  });
}

/* --------------------------------------------------------------------------
   Blog Category Filter
   -------------------------------------------------------------------------- */
function initBlogFilter() {
  const pills = document.querySelectorAll("[data-filter]");
  const cards = document.querySelectorAll("[data-category]");
  if (!pills.length || !cards.length) return;

  pills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const target = pill.getAttribute("data-filter");

      pills.forEach((p) => p.classList.remove("is-active"));
      pill.classList.add("is-active");

      cards.forEach((card) => {
        const categories = (card.getAttribute("data-category") || "").split("|").filter(Boolean);
        if (target === "all" || categories.includes(target)) {
          card.classList.remove("is-hidden");
        } else {
          card.classList.add("is-hidden");
        }
      });
    });
  });
}

/* --------------------------------------------------------------------------
   SNS Share & Copy Link Buttons
   -------------------------------------------------------------------------- */
function initShareButtons() {
  const shareUrlObj = new URL(window.location.href);
  shareUrlObj.searchParams.delete("stamp");
  const shareUrl = shareUrlObj.toString();
  const pageTitle = document.title;

  const xBtn = document.querySelector("[data-share='x']");
  if (xBtn) {
    const intentUrl =
      "https://twitter.com/intent/tweet?text=" +
      encodeURIComponent(pageTitle) +
      "&url=" +
      encodeURIComponent(shareUrl);
    xBtn.setAttribute("href", intentUrl);
  }

  const hatenaBtn = document.querySelector("[data-share='hatena']");
  if (hatenaBtn) {
    const hatenaUrl =
      "https://b.hatena.ne.jp/entry/panel/?url=" +
      encodeURIComponent(shareUrl) +
      "&btitle=" +
      encodeURIComponent(pageTitle);
    hatenaBtn.setAttribute("href", hatenaUrl);
  }

  const copyBtn = document.querySelector("[data-share='copy']");
  if (copyBtn) {
    const defaultLabel = copyBtn.textContent.trim();

    copyBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(shareUrl);
        } else {
          fallbackCopyText(shareUrl);
        }

        copyBtn.classList.add("is-copied");
        copyBtn.textContent = "コピーしました";
        showToast("リンクをクリップボードにコピーしました");

        window.setTimeout(() => {
          copyBtn.classList.remove("is-copied");
          copyBtn.textContent = defaultLabel;
        }, 2200);
      } catch (_err) {
        showToast("コピーに失敗しました");
      }
    });
  }
}

function fallbackCopyText(text) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.left = "-9999px";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  document.body.removeChild(textarea);
}

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.classList.add("is-visible");

  window.clearTimeout(showToast._timer);
  showToast._timer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2400);
}

/* --------------------------------------------------------------------------
   Mpurse / Monakeys Redaction Unlock & Wallet Modal (ウォレット連携)
   -------------------------------------------------------------------------- */
const WALLET_STORAGE_KEY = "mms_mpurse_addr";
const WALLET_COOKIE_NAME = "mms_wallet";
const CLEARANCE_STORAGE_KEY = "mms_clearance_granted_at";

function readClearanceGrantedAt() {
  try {
    const raw = window.localStorage ? localStorage.getItem(CLEARANCE_STORAGE_KEY) : null;
    const num = raw ? Number(raw) : NaN;
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch (_err) {
    return null;
  }
}

function ensureClearanceGrantedAt() {
  const existing = readClearanceGrantedAt();
  if (existing) return existing;
  const now = Date.now();
  try {
    if (window.localStorage) localStorage.setItem(CLEARANCE_STORAGE_KEY, String(now));
  } catch (_err) {}
  return now;
}

function isNistaDomain() {
  const host = window.location.hostname || "";
  return host === "n-ista.org" || host.endsWith(".n-ista.org");
}

function getCookie(name) {
  const prefix = `${name}=`;
  const parts = (document.cookie || "").split(";");
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(prefix)) {
      try {
        return decodeURIComponent(trimmed.slice(prefix.length)) || null;
      } catch (_err) {
        return null;
      }
    }
  }
  return null;
}

function saveWalletState(addr) {
  try {
    if (window.sessionStorage) sessionStorage.setItem(WALLET_STORAGE_KEY, addr);
  } catch (_err) {}
  let cookie = `${WALLET_COOKIE_NAME}=${encodeURIComponent(addr)}; path=/; SameSite=Lax`;
  if (isNistaDomain()) cookie += "; domain=.n-ista.org";
  if (window.location.protocol === "https:") cookie += "; Secure";
  document.cookie = cookie;
}

function clearWalletState() {
  try {
    if (window.sessionStorage) sessionStorage.removeItem(WALLET_STORAGE_KEY);
  } catch (_err) {}
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${WALLET_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${secure}`;
  if (isNistaDomain()) {
    document.cookie = `${WALLET_COOKIE_NAME}=; domain=.n-ista.org; path=/; max-age=0; SameSite=Lax${secure}`;
  }
}

function readWalletState() {
  const fromCookie = getCookie(WALLET_COOKIE_NAME);
  if (fromCookie) return fromCookie;
  try {
    return window.sessionStorage ? sessionStorage.getItem(WALLET_STORAGE_KEY) : null;
  } catch (_err) {
    return null;
  }
}

const PROFILE_STORAGE_PREFIX = "mms_agent_profile_v1_";
const STATS_COOKIE_NAME = "mms_stats";
const TIMES_STATS_CACHE_KEY = "mms_times_stats_cache_v1";
const TIMES_STATS_CACHE_TTL_MS = 5 * 60 * 1000;
const MONAPARTY_API_BASE = "https://mb.monachaya.party/v2";
const MONAPARTY_CACHE_KEY = "mms_monaparty_stats_cache_v1";
const MONAPARTY_CACHE_TTL_MS = 5 * 60 * 1000;
const DEFAULT_GUEST_HASH = "5a3c9e71b2408f6d1a2b3c4d5e6f7081";

function getTodayJstDate() {
  const jst = new Date(Date.now() + 9 * 3600 * 1000);
  return `${jst.getUTCFullYear()}-${String(jst.getUTCMonth() + 1).padStart(2, "0")}-${String(jst.getUTCDate()).padStart(2, "0")}`;
}

function readAgentProfile(addr) {
  const empty = {
    mmsVisits: 0,
    mmsDays: [],
    articlesRead: [],
    matomeRead: [],
    featuredRead: [],
    jan1Visited: false,
    tipCount: 0,
    tipTotalMona: 0,
    firstSeen: null,
  };
  if (!addr) return empty;
  try {
    const raw = window.localStorage ? localStorage.getItem(PROFILE_STORAGE_PREFIX + addr) : null;
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      mmsVisits: Number(parsed.mmsVisits) || 0,
      mmsDays: Array.isArray(parsed.mmsDays) ? parsed.mmsDays : [],
      articlesRead: Array.isArray(parsed.articlesRead) ? parsed.articlesRead : [],
      matomeRead: Array.isArray(parsed.matomeRead) ? parsed.matomeRead : [],
      featuredRead: Array.isArray(parsed.featuredRead) ? parsed.featuredRead : [],
      jan1Visited: Boolean(parsed.jan1Visited),
      tipCount: Number(parsed.tipCount) || 0,
      tipTotalMona: Number(parsed.tipTotalMona) || 0,
      firstSeen: Number(parsed.firstSeen) || null,
    };
  } catch (_err) {
    return empty;
  }
}

function saveAgentProfile(addr, profile) {
  if (!addr) return;
  try {
    if (window.localStorage) {
      localStorage.setItem(PROFILE_STORAGE_PREFIX + addr, JSON.stringify(profile));
    }
  } catch (_err) {}
  try {
    const compact = JSON.stringify({
      m: profile.mmsVisits,
      d: profile.mmsDays.length,
      b: profile.articlesRead.length,
      mt: profile.matomeRead.length,
      tip: profile.tipCount,
    });
    let cookie = `${STATS_COOKIE_NAME}=${encodeURIComponent(compact)}; max-age=31536000; path=/; SameSite=Lax`;
    if (isNistaDomain()) cookie += "; domain=.n-ista.org";
    if (window.location.protocol === "https:") cookie += "; Secure";
    document.cookie = cookie;
  } catch (_err) {}
}

function recordMmsActivity(addr) {
  if (!addr) return readAgentProfile("");
  const profile = readAgentProfile(addr);
  if (!profile.firstSeen) {
    profile.firstSeen = readClearanceGrantedAt() || Date.now();
  }
  const sessionFlag = `mms_visit_counted_${addr}`;
  let alreadyCounted = false;
  try {
    alreadyCounted = Boolean(window.sessionStorage && sessionStorage.getItem(sessionFlag));
  } catch (_err) {}
  if (!alreadyCounted) {
    profile.mmsVisits += 1;
    try {
      if (window.sessionStorage) sessionStorage.setItem(sessionFlag, "1");
    } catch (_err) {}
  }
  const today = getTodayJstDate();
  if (!profile.mmsDays.includes(today)) {
    profile.mmsDays.push(today);
  }
  if (today.endsWith("-01-01")) {
    profile.jan1Visited = true;
  }
  const sealBox = document.querySelector(".seal-box[data-post-slug]");
  const slug = sealBox ? (sealBox.getAttribute("data-post-slug") || "").trim() : "";
  if (slug) {
    if (!profile.articlesRead.includes(slug)) {
      profile.articlesRead.push(slug);
    }
    const tags = Array.from(document.querySelectorAll(".article-meta .tag")).map((el) => el.textContent.trim());
    if (tags.includes("まとめスレ") && !profile.matomeRead.includes(slug)) {
      profile.matomeRead.push(slug);
    }
    if (tags.includes("代表記事") && !profile.featuredRead.includes(slug)) {
      profile.featuredRead.push(slug);
    }
  }
  saveAgentProfile(addr, profile);
  return profile;
}

function recordTipActivity(addr, amountMona) {
  if (!addr) return;
  const profile = readAgentProfile(addr);
  const amt = Number(amountMona) || 0;
  profile.tipCount += 1;
  profile.tipTotalMona = Math.round((profile.tipTotalMona + amt) * 1000000) / 1000000;
  saveAgentProfile(addr, profile);
}

async function fetchMonatimesStats(addr) {
  if (!addr) return null;
  try {
    const rawCache = window.sessionStorage ? sessionStorage.getItem(TIMES_STATS_CACHE_KEY) : null;
    if (rawCache) {
      const cached = JSON.parse(rawCache);
      if (
        cached &&
        cached.address === addr &&
        Date.now() - Number(cached.savedAt || 0) < TIMES_STATS_CACHE_TTL_MS &&
        cached.stats
      ) {
        return cached.stats;
      }
    }
  } catch (_err) {}

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
  try {
    const url = `${MMS_GAS_API_URL}?action=events&address=${encodeURIComponent(addr)}`;
    const res = await fetch(url, {
      cache: "no-store",
      signal: controller ? controller.signal : undefined,
    });
    if (!res.ok) return null;
    const data = await res.json();
    const stats = {
      loginDays: Number.isFinite(Number(data && data.loginDays)) ? Number(data.loginDays) : 0,
      anonId: String((data && data.anonId) || ""),
      heldAssets: data && data.heldAssets !== undefined ? data.heldAssets : null,
      eventEligible: Boolean(data && data.eventEligible),
    };
    try {
      if (window.sessionStorage) {
        sessionStorage.setItem(TIMES_STATS_CACHE_KEY, JSON.stringify({ address: addr, savedAt: Date.now(), stats }));
      }
    } catch (_err) {}
    return stats;
  } catch (_err) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function getIdenticonMeta(hexHash) {
  const h = String(hexHash || DEFAULT_GUEST_HASH).replace(/[^0-9a-f]/gi, "").padEnd(32, "0");
  const idx = (25 * 2) % (h.length - 1);
  const roleByte = parseInt(h.slice(idx, idx + 2), 16) || 0;
  const roles = ["史料調査員", "記録編纂員", "観測補助員", "電信照合員", "特務記録員"];
  return {
    cardNo: `MMS-${h.slice(0, 4).toUpperCase()}-${h.slice(4, 8).toUpperCase()}`,
    roleClass: roles[roleByte % roles.length],
  };
}

async function fetchMonapartyStats(addr) {
  if (!addr) return null;
  try {
    const rawCache = window.sessionStorage ? sessionStorage.getItem(MONAPARTY_CACHE_KEY) : null;
    if (rawCache) {
      const cached = JSON.parse(rawCache);
      if (
        cached &&
        cached.address === addr &&
        Date.now() - Number(cached.savedAt || 0) < MONAPARTY_CACHE_TTL_MS &&
        cached.stats
      ) {
        return cached.stats;
      }
    }
  } catch (_err) {}

  const controller = typeof AbortController === "function" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
  try {
    const sig = controller ? controller.signal : undefined;
    const encoded = encodeURIComponent(addr);
    const [balRes, issRes] = await Promise.all([
      fetch(`${MONAPARTY_API_BASE}/addresses/${encoded}/balances?limit=1`, { cache: "no-store", signal: sig }),
      fetch(`${MONAPARTY_API_BASE}/addresses/${encoded}/issuances?limit=1`, { cache: "no-store", signal: sig }),
    ]);
    if (!balRes.ok || !issRes.ok) return null;
    const [balData, issData] = await Promise.all([balRes.json(), issRes.json()]);
    const stats = {
      heldCount: Number.isFinite(Number(balData && balData.result_count)) ? Number(balData.result_count) : 0,
      issuedCount: Number.isFinite(Number(issData && issData.result_count)) ? Number(issData.result_count) : 0,
    };
    try {
      if (window.sessionStorage) {
        sessionStorage.setItem(MONAPARTY_CACHE_KEY, JSON.stringify({ address: addr, savedAt: Date.now(), stats }));
      }
    } catch (_err) {}
    return stats;
  } catch (_err) {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function computeTieredAchievements(profile, timesStats, mpStats, addr, grantedAt) {
  let monameshiArc1 = false;
  try {
    monameshiArc1 = Boolean(addr && window.localStorage && localStorage.getItem(`mms_monameshi_arc1_${addr}`));
  } catch (_err) {}
  const mmsDays = profile.mmsDays.length;
  const timesDays = timesStats && Number.isFinite(timesStats.loginDays) ? timesStats.loginDays : 0;
  const totalDays = mmsDays + timesDays;
  const artN = profile.articlesRead.length;
  const matN = profile.matomeRead.length;
  const featN = profile.featuredRead.length;
  const elapsedSec = grantedAt ? Math.floor((Date.now() - grantedAt) / 1000) : 0;
  const held = mpStats && Number.isFinite(mpStats.heldCount) ? mpStats.heldCount : null;
  const issued = mpStats && Number.isFinite(mpStats.issuedCount) ? mpStats.issuedCount : null;
  const tips = profile.tipCount;
  const tipMona = profile.tipTotalMona;

  const visitSlot =
    totalDays >= 30
      ? { tier: 3, label: "累計30日", desc: `来訪継続 [金] 現在 ${totalDays} 日（達成）` }
      : totalDays >= 7
        ? { tier: 2, label: "累計7日", desc: `来訪継続 [銀] 現在 ${totalDays} 日（金: 30日）` }
        : totalDays >= 1
          ? { tier: 1, label: "初連携", desc: `来訪継続 [銅] 現在 ${totalDays} 日（銀: 7日 / 金: 30日）` }
          : { tier: 0, label: "来訪継続", desc: "銅: 1日 / 銀: 7日 / 金: 30日" };

  const crossSlot =
    mmsDays >= 3 && timesDays >= 3
      ? { tier: 3, label: "両拠点常連", desc: `両拠点巡回 [金] 編纂局 ${mmsDays}日 / タイムズ ${timesDays}日` }
      : profile.mmsVisits >= 1 && timesDays >= 1
        ? { tier: 2, label: "両拠点巡回", desc: `両拠点巡回 [銀] 編纂局 ${mmsDays}日 / タイムズ ${timesDays}日（金: 各3日）` }
        : profile.mmsVisits >= 1
          ? { tier: 1, label: "編纂局訪問", desc: `両拠点巡回 [銅] 編纂局 ${mmsDays}日（銀: 両拠点訪問）` }
          : { tier: 0, label: "両拠点巡回", desc: "銅: 編纂局訪問 / 銀: 両拠点 / 金: 各3日" };

  const artSlot =
    artN >= 50
      ? { tier: 3, label: "史料博士", desc: `史料探索 [金] 現在 ${artN} 記事（達成）` }
      : artN >= 15
        ? { tier: 2, label: "史料精読", desc: `史料探索 [銀] 現在 ${artN} 記事（金: 50記事）` }
        : artN >= 3
          ? { tier: 1, label: "史料探索", desc: `史料探索 [銅] 現在 ${artN} 記事（銀: 15記事 / 金: 50記事）` }
          : { tier: 0, label: "史料探索", desc: `現在 ${artN} 記事（銅: 3 / 銀: 15 / 金: 50）` };

  const matomeSlot =
    matN >= 8
      ? { tier: 3, label: "まとめ制覇", desc: `まとめスレ [金] ${matN} / 8 記事（達成）` }
      : matN >= 4
        ? { tier: 2, label: "まとめ踏破", desc: `まとめスレ [銀] ${matN} / 8 記事（金: 8記事）` }
        : matN >= 1
          ? { tier: 1, label: "まとめ発掘", desc: `まとめスレ [銅] ${matN} / 8 記事（銀: 4 / 金: 8）` }
          : { tier: 0, label: "まとめスレ", desc: "銅: 1 / 銀: 4 / 金: 8記事" };

  const featSlot =
    featN >= 5
      ? { tier: 3, label: "代表読破", desc: `代表史料 [金] ${featN} / 5 記事（達成）` }
      : featN >= 3
        ? { tier: 2, label: "代表精読", desc: `代表史料 [銀] ${featN} / 5 記事（金: 5記事）` }
        : featN >= 1
          ? { tier: 1, label: "代表閲覧", desc: `代表史料 [銅] ${featN} / 5 記事（銀: 3 / 金: 5）` }
          : { tier: 0, label: "代表史料", desc: "銅: 1 / 銀: 3 / 金: 5記事" };

  const secretSlot =
    elapsedSec >= 10000000
      ? { tier: 3, label: "全機密開示", desc: "機密史料 [金] 連携から1,000万秒（約116日）経過・全段階解除" }
      : elapsedSec >= 100000
        ? { tier: 2, label: "機密上級", desc: `機密史料 [銀] Stage 3 到達（金: 約116日 / 1,000万秒）` }
        : elapsedSec >= 10
          ? { tier: 1, label: "機密初級", desc: "機密史料 [銅] Stage 1 到達（銀: 10万秒 / 金: 1,000万秒）" }
          : { tier: 0, label: "機密開示", desc: "銅: 10秒 / 銀: 10万秒 / 金: 1,000万秒（約116日）" };

  const cardSlot =
    held !== null && held >= 128
      ? { tier: 3, label: "カード128種", desc: `モナカード保有 [金] 現在 ${held} 種（達成）` }
      : held !== null && held >= 32
        ? { tier: 2, label: "カード32種", desc: `モナカード保有 [銀] 現在 ${held} 種（金: 128種）` }
        : held !== null && held >= 1
          ? { tier: 1, label: "カード所持", desc: `モナカード保有 [銅] 現在 ${held} 種（銀: 32種 / 金: 128種）` }
          : { tier: 0, label: "カード32種", desc: held === null ? "Monaparty 保有数を照会中または未取得" : "銅: 1種 / 銀: 32種 / 金: 128種" };

  const issueSlot =
    issued !== null && issued >= 20
      ? { tier: 3, label: "発行職人", desc: `カード発行 [金] 現在 ${issued} 件（達成）` }
      : issued !== null && issued >= 5
        ? { tier: 2, label: "発行常連", desc: `カード発行 [銀] 現在 ${issued} 件（金: 20件）` }
        : issued !== null && issued >= 1
          ? { tier: 1, label: "カード発行者", desc: `カード発行 [銅] 現在 ${issued} 件（銀: 5件 / 金: 20件）` }
          : { tier: 0, label: "カード発行", desc: issued === null ? "Monaparty 発行履歴を照会中または未取得" : "銅: 1件 / 銀: 5件 / 金: 20件" };

  const tipSlot =
    tipMona >= 39
      ? { tier: 3, label: "大口支援", desc: `投げ銭支援 [金] 累計 ${tipMona} MONA（達成）` }
      : tips >= 3 || tipMona >= 5
        ? { tier: 2, label: "支援常連", desc: `投げ銭支援 [銀] ${tips} 回 / ${tipMona} MONA（金: 39 MONA）` }
        : tips >= 1
          ? { tier: 1, label: "初支援", desc: `投げ銭支援 [銅] ${tips} 回 / ${tipMona} MONA（銀: 3回または5 MONA）` }
          : { tier: 0, label: "支援者", desc: "銅: 1回 / 銀: 3回・5 MONA / 金: 39 MONA" };

  const monameshiSlot = monameshiArc1
    ? { tier: 2, label: "第1編読了", desc: "もなめし年代記 [銀] 第1編の読了署名を完了（金: 今後の全編読了で解放予定）" }
    : { tier: 0, label: "年代記読了", desc: "銀: 第1編の読了署名完了（/monameshi/）" };

  const jan1Slot = profile.jan1Visited
    ? { tier: 3, label: "1月1日参列", desc: "生誕記念日 [金] モナコイン生誕記念日（1月1日）に参列" }
    : { tier: 0, label: "1月1日参列", desc: "金: 1月1日（モナコイン生誕記念日）にアクセス" };

  return [
    { id: "visit", ...visitSlot },
    { id: "cross", ...crossSlot },
    { id: "articles", ...artSlot },
    { id: "matome", ...matomeSlot },
    { id: "featured", ...featSlot },
    { id: "secret", ...secretSlot },
    { id: "card", ...cardSlot },
    { id: "issue", ...issueSlot },
    { id: "tip", ...tipSlot },
    { id: "monameshi", ...monameshiSlot },
    { id: "jan1", ...jan1Slot },
  ];
}

const DIRECTOR_ADDRESSES = new Set([
  "MHkDkfafPVGFEzNgzuqMAEBWGB8W4rokar",
  "MCSRdPZ8ts73rBqB6HcoNiB2DrCT4TmiX7",
]);

function computeDynamicClass(achs, addr) {
  if (addr && DIRECTOR_ADDRESSES.has(String(addr).trim())) {
    return "史料編纂局長";
  }
  const priority = ["jan1", "issue", "card", "tip", "matome", "articles", "cross", "visit"];
  const titles = {
    jan1: ["", "", "", "生誕日特別主任"],
    issue: ["", "ジュニア発行員", "シニア発行員", "発行主任"],
    card: ["", "ジュニア蒐集員", "シニア蒐集員", "蒐集主任"],
    tip: ["", "ジュニア支援員", "シニア支援員", "支援主任"],
    matome: ["", "ジュニア発掘員", "シニア発掘員", "発掘主任"],
    articles: ["", "ジュニア閲覧員", "シニア閲覧員", "閲覧主任"],
    cross: ["", "ジュニア巡回員", "シニア巡回員", "巡回主任"],
    visit: ["", "ジュニア調査員", "シニア調査員", "調査主任"],
  };
  const byId = new Map((achs || []).map((a) => [a.id, a]));
  let bestTier = 0;
  let bestTitle = "仮登録閲覧員";
  for (const id of priority) {
    const a = byId.get(id);
    if (!a || !a.tier) continue;
    const label = (titles[id] && titles[id][a.tier]) || "";
    if (!label) continue;
    if (a.tier > bestTier) {
      bestTier = a.tier;
      bestTitle = label;
    }
  }
  return bestTitle;
}

function formatIssuedDate(ms) {
  const d = new Date(ms || Date.now());
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

function ensureAgentModal() {
  let modal = document.getElementById("agent-mode-modal");
  if (modal) return modal;

  const brandHref = document.querySelector(".site-brand")?.getAttribute("href") || "";
  const classifiedHref = brandHref ? brandHref.replace(/index\.html$/, "classified/index.html") : "/classified/";
  const monameshiHref = brandHref ? brandHref.replace(/index\.html$/, "monameshi/index.html") : "/monameshi/";
  const guestIconSvg = generateIdenticonSvg(DEFAULT_GUEST_HASH, "agent-modal__guest-icon");

  modal = document.createElement("div");
  modal.id = "agent-mode-modal";
  modal.className = "agent-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "agent-modal-title");
  modal.innerHTML = `
    <div class="agent-modal__dialog">
      <div data-modal-guest>
        <div class="agent-modal__guest-head">
          ${guestIconSvg}
          <div>
            <p class="agent-modal__eyebrow" style="margin-bottom: 4px;">MMS / ACCESS CONTROL</p>
            <h2 id="agent-modal-title" class="agent-modal__title" style="border-bottom: none; padding-bottom: 0; margin-bottom: 0;">ウォレット連携（黒塗り解除・ID発行）</h2>
          </div>
        </div>
        <div class="agent-modal__body">
          <p style="margin: 0 0 10px;">
            サイト内の過去組織名・旧ロゴ・年代・追伸・ブロック高などの黒塗り（検閲）箇所を解除し、あなた専用の<strong>「にすた史料編纂局 IDカード」</strong>を発行できるモードです。
          </p>
          <p style="margin: 0 0 12px; font-size: 0.84rem; padding: 10px 12px; background-color: var(--color-surface); border-left: 2px solid var(--color-primary);">
            ※ この黒塗りは<strong>「史料編纂局」の世界観を楽しむための演出（ジョーク）</strong>です。Mpurse / Monakeys を連携しても、<strong>秘密鍵の取得や無断送金は一切行いません</strong>。活動記録はブラウザ内に保存され、IDカード表示時のみ公開アドレスでモナタイムズ API（累計来訪日数）および Monaparty API（<code>mb.monachaya.party</code>／保有・発行数）を読み取り専用照会します。
          </p>
          <p style="margin: 0 0 12px; font-size: 0.84rem; padding: 10px 12px; border: 1px solid var(--rule-light); background-color: var(--color-bg);">
            <strong style="color: var(--color-primary);">機密史料アーカイブ（限定記録）</strong><br>
            連携を起点に、組織名称変遷の調査記録・過去の対外事案調書・追伸を 5 段階（10秒〜1,000万秒）で自動開示する隠しページ <a href="${classifiedHref}" style="text-decoration: underline; font-weight: 500;">機密史料（/classified/）</a> も閲覧できます。
          </p>
          <p style="margin: 0; font-weight: 700; color: var(--color-primary);">移行方法：</p>
          <ul>
            <li>ブラウザ拡張機能 <strong>Mpurse</strong> または Webウォレット <strong>Monakeys</strong> を利用して、下の認証ボタンを押してください。</li>
            <li>接続が承認されると、現在のブラウザセッション中（閉じるとリセット）に黒塗りが解除され、<code>n-ista.org</code> と <code>portal.n-ista.org</code> 間で連携状態が引き継がれます（セッションCookie <code>mms_wallet</code> 使用）。</li>
          </ul>
        </div>
        <p class="agent-modal__status">状態: <span data-mpurse-status>黒塗り中（未認証）</span> <span data-mpurse-addr></span></p>
        <div class="agent-modal__actions">
          <button type="button" class="btn btn--primary btn--sm" data-mpurse-login>Mpurse / Monakeys で解除</button>
          <button type="button" class="btn btn--outline btn--sm" data-agent-close>閉じる</button>
        </div>
      </div>

      <div data-modal-idcard style="display: none;">
        <div class="id-card" aria-label="にすた史料編纂局 IDカード">
          <div class="id-card__band">
            <span>にすた史料編纂局 / ARCHIVE ID</span>
            <span data-id-no>NO. MMS-0000-0000</span>
          </div>
          <div class="id-card__main">
            <div data-id-photo>${guestIconSvg}</div>
            <dl class="id-card__specs">
              <dt>ADDRESS</dt>
              <dd data-id-addr>—</dd>
              <dt>CLASS</dt>
              <dd data-id-role>—</dd>
              <dt>CLEARANCE</dt>
              <dd data-id-clearance>黒塗り解除済</dd>
              <dt>ISSUED</dt>
              <dd data-id-issued>—</dd>
            </dl>
          </div>
          <div class="id-card__stats">
            <div class="id-card__stat">
              <span class="id-card__stat-label">史料編纂局 (n-ista.org)</span>
              <span class="id-card__stat-val" data-id-stat-mms>—</span>
            </div>
            <div class="id-card__stat">
              <span class="id-card__stat-label">モナタイムズ (portal)</span>
              <span class="id-card__stat-val" data-id-stat-times>照会中…</span>
            </div>
            <div class="id-card__stat">
              <span class="id-card__stat-label">記録ブログ / まとめ</span>
              <span class="id-card__stat-val" data-id-stat-articles>—</span>
            </div>
            <div class="id-card__stat">
              <span class="id-card__stat-label">モナカード保有 / 発行</span>
              <span class="id-card__stat-val" data-id-stat-monacard>照会中…</span>
            </div>
          </div>
          <div class="id-card__achievements">
            <p class="id-card__ach-label" data-id-ach-label>実績（銅→銀→金） 0 / 11</p>
            <div class="id-card__ach-grid" data-id-ach-grid></div>
          </div>
          <div class="id-card__foot">
            <span data-id-hash>SHA-256: —</span>
            <span>STATUS: VERIFIED</span>
          </div>
        </div>
        <div class="id-card__links">
          <a href="${classifiedHref}">機密史料（/classified/）</a>
          <a href="${monameshiHref}">もなめし年代記（/monameshi/）</a>
        </div>
        <div class="agent-modal__actions">
          <button type="button" class="btn btn--outline btn--sm" data-mpurse-logout style="display: none;">通常表示（再検閲）に戻す</button>
          <button type="button" class="btn btn--outline btn--sm" data-agent-close>閉じる</button>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const closeModal = () => modal.classList.remove("is-open");
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  modal.querySelectorAll("[data-agent-close]").forEach((btn) => {
    btn.addEventListener("click", closeModal);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  return modal;
}

function initMpurseRedaction() {
  const modal = ensureAgentModal();
  const guestView = modal.querySelector("[data-modal-guest]");
  const idCardView = modal.querySelector("[data-modal-idcard]");

  // Inject 「ウォレット連携」 button into header nav if not already present
  const nav = document.querySelector(".site-nav");
  if (nav && !nav.querySelector("[data-agent-open]")) {
    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.className = "nav-agent-btn";
    navBtn.setAttribute("data-agent-open", "");
    navBtn.innerHTML = `<span class="nav-agent-btn__icon-wrap">${generateIdenticonSvg(DEFAULT_GUEST_HASH, "nav-agent-btn__icon")}</span><span>ウォレット連携</span>`;
    nav.appendChild(navBtn);
  }

  const loginBtns = document.querySelectorAll("[data-mpurse-login]");
  const logoutBtns = document.querySelectorAll("[data-mpurse-logout]");
  const addrEls = document.querySelectorAll("[data-mpurse-addr]");
  const statusEls = document.querySelectorAll("[data-mpurse-status]");
  const navAgentBtns = document.querySelectorAll("[data-agent-open]");

  let lastTimesStats = null;
  let lastMpStats = null;

  const renderIdCard = async (addr, fetchRemote = false) => {
    if (!addr || !idCardView) return;
    const hex = await sha256HexShort(addr);
    const meta = getIdenticonMeta(hex);
    const profile = readAgentProfile(addr);
    const grantedAt = readClearanceGrantedAt();
    const shortAddr = `${addr.slice(0, 6)}…${addr.slice(-4)}`;

    const elCard = idCardView.querySelector(".id-card");
    const elNo = idCardView.querySelector("[data-id-no]");
    const elPhoto = idCardView.querySelector("[data-id-photo]");
    const elAddr = idCardView.querySelector("[data-id-addr]");
    const elRole = idCardView.querySelector("[data-id-role]");
    const elIssued = idCardView.querySelector("[data-id-issued]");
    const elClearance = idCardView.querySelector("[data-id-clearance]");
    const elHash = idCardView.querySelector("[data-id-hash]");
    const elMms = idCardView.querySelector("[data-id-stat-mms]");
    const elTimes = idCardView.querySelector("[data-id-stat-times]");
    const elArticles = idCardView.querySelector("[data-id-stat-articles]");
    const elMonacard = idCardView.querySelector("[data-id-stat-monacard]");
    const elAchLabel = idCardView.querySelector("[data-id-ach-label]");
    const elAchGrid = idCardView.querySelector("[data-id-ach-grid]");

    if (elNo) elNo.textContent = `NO. ${meta.cardNo}`;
    if (elPhoto) elPhoto.innerHTML = generateIdenticonSvg(hex, "id-card__photo");
    if (elAddr) {
      elAddr.textContent = shortAddr;
      elAddr.title = addr;
    }
    if (elIssued) elIssued.textContent = formatIssuedDate(profile.firstSeen || grantedAt);
    if (elHash) elHash.textContent = `SHA-256: ${hex.slice(0, 16)}`;
    if (elMms) elMms.textContent = `${profile.mmsVisits} 回（${profile.mmsDays.length} 日）`;
    if (elArticles) elArticles.textContent = `${profile.articlesRead.length} 記事（まとめ ${profile.matomeRead.length}/8）`;

    const applyRemoteAndAch = (timesStats, mpStats) => {
      if (elTimes) {
        if (timesStats && Number.isFinite(timesStats.loginDays)) {
          elTimes.textContent = `${timesStats.loginDays} 日`;
        } else if (!fetchRemote) {
          elTimes.textContent = "—";
        }
      }
      if (elMonacard) {
        if (mpStats && Number.isFinite(mpStats.heldCount)) {
          elMonacard.textContent = `${mpStats.heldCount.toLocaleString("ja-JP")}種 / ${mpStats.issuedCount.toLocaleString("ja-JP")}件`;
        } else if (!fetchRemote) {
          elMonacard.textContent = "—";
        }
      }

      const achs = computeTieredAchievements(profile, timesStats, mpStats, addr, grantedAt);
      const earnedCount = achs.filter((a) => a.tier > 0).length;
      const totalPts = achs.reduce((sum, a) => sum + a.tier, 0);
      const cardRank = totalPts >= 16 ? "gold" : totalPts >= 8 ? "silver" : totalPts >= 1 ? "bronze" : "";
      const rankLabel = cardRank ? cardRank.toUpperCase() : "STANDARD";

      if (elRole) elRole.textContent = computeDynamicClass(achs, addr);
      if (elCard) {
        elCard.classList.remove("id-card--bronze", "id-card--silver", "id-card--gold");
        if (cardRank) elCard.classList.add(`id-card--${cardRank}`);
      }
      if (elClearance) elClearance.textContent = `RANK: ${rankLabel} (PT:${totalPts})`;
      if (elAchLabel) elAchLabel.textContent = `実績（銅→銀→金） ${earnedCount} / ${achs.length}`;
      if (elAchGrid) {
        const tierCls = ["", " id-ach--bronze", " id-ach--silver", " id-ach--gold"];
        const tierMark = ["—", "銅", "銀", "金"];
        elAchGrid.innerHTML = achs
          .map(
            (a) =>
              `<span class="id-ach${tierCls[a.tier] || ""}" title="${a.desc}"><span class="id-ach__tier">${tierMark[a.tier] || "—"}</span>${a.label}</span>`
          )
          .join("");
      }
    };

    if (fetchRemote) {
      if (elTimes && !lastTimesStats) elTimes.textContent = "照会中…";
      if (elMonacard && !lastMpStats) elMonacard.textContent = "照会中…";
      applyRemoteAndAch(lastTimesStats, lastMpStats);
      const [freshTimes, freshMp] = await Promise.all([
        fetchMonatimesStats(addr),
        fetchMonapartyStats(addr),
      ]);
      if (readWalletState() === addr) {
        lastTimesStats = freshTimes;
        lastMpStats = freshMp;
        if (elTimes && !freshTimes) elTimes.textContent = "—";
        if (elMonacard && !freshMp) elMonacard.textContent = "—";
        applyRemoteAndAch(freshTimes, freshMp);
      }
    } else {
      applyRemoteAndAch(lastTimesStats, lastMpStats);
    }
  };

  document.querySelectorAll("[data-agent-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const toggle = document.querySelector(".nav-toggle");
      const siteNav = document.querySelector(".site-nav");
      if (toggle && siteNav) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "メニューを開く");
        siteNav.classList.remove("is-open");
      }
      const activeAddr = readWalletState();
      if (activeAddr) renderIdCard(activeAddr, true);
      modal.classList.add("is-open");
    });
  });

  const applyState = (addr) => {
    const shortAddr = addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";
    let grantedAt = readClearanceGrantedAt();
    if (addr) {
      grantedAt = ensureClearanceGrantedAt();
      recordMmsActivity(addr);
      document.body.classList.add("is-mpurse-verified");
      if (guestView) guestView.style.display = "none";
      if (idCardView) idCardView.style.display = "block";
      loginBtns.forEach((b) => (b.style.display = "none"));
      logoutBtns.forEach((b) => (b.style.display = "inline-flex"));
      addrEls.forEach((el) => (el.textContent = `(${shortAddr})`));
      statusEls.forEach((el) => (el.textContent = "黒塗り解除済み"));
      navAgentBtns.forEach((b) => {
        b.setAttribute("title", `にすた史料編纂局 IDカード (${shortAddr})`);
        b.innerHTML = `<span class="nav-agent-btn__icon-wrap">${generateIdenticonSvg(DEFAULT_GUEST_HASH, "nav-agent-btn__icon")}</span><span>IDカード</span>`;
      });
      sha256HexShort(addr).then((hex) => {
        if (readWalletState() !== addr) return;
        navAgentBtns.forEach((b) => {
          b.innerHTML = `<span class="nav-agent-btn__icon-wrap">${generateIdenticonSvg(hex, "nav-agent-btn__icon")}</span><span>IDカード</span>`;
        });
      });
      renderIdCard(addr, false);
    } else {
      lastTimesStats = null;
      lastMpStats = null;
      document.body.classList.remove("is-mpurse-verified");
      if (guestView) guestView.style.display = "block";
      if (idCardView) idCardView.style.display = "none";
      loginBtns.forEach((b) => (b.style.display = "inline-flex"));
      logoutBtns.forEach((b) => (b.style.display = "none"));
      addrEls.forEach((el) => (el.textContent = ""));
      statusEls.forEach((el) => (el.textContent = "黒塗り中（未認証）"));
      navAgentBtns.forEach((b) => {
        b.removeAttribute("title");
        b.innerHTML = `<span class="nav-agent-btn__icon-wrap">${generateIdenticonSvg(DEFAULT_GUEST_HASH, "nav-agent-btn__icon")}</span><span>ウォレット連携</span>`;
      });
    }
    document.dispatchEvent(
      new CustomEvent("mms:wallet-state-change", {
        detail: { verified: Boolean(addr), addr: addr || "", grantedAt },
      })
    );
  };

  // Restore from shared *.n-ista.org session cookie or sessionStorage
  const saved = readWalletState();
  if (saved) applyState(saved);

  const MONAKEYS_SHIM_SRC = "https://monakeys.org/shim/0.2.0/pseudo-mpurse.js";
  const MONAKEYS_SHIM_SRI = "sha384-JWwJOXY4HsigrM7SejfCTcuSE8fh6VBSt3mNSU86oGXUkaLzBSB7gGBTYY+88+oG";
  let monakeysShimPromise = null;

  const ensureMonakeysShim = () => {
    if (window.mpurse || window.pseudoMpurse || window.monakeys) {
      return Promise.resolve();
    }
    if (monakeysShimPromise) return monakeysShimPromise;
    monakeysShimPromise = new Promise((resolve) => {
      const existing = document.querySelector(`script[src="${MONAKEYS_SHIM_SRC}"]`);
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => resolve(), { once: true });
        setTimeout(resolve, 2500);
        return;
      }
      const script = document.createElement("script");
      script.src = MONAKEYS_SHIM_SRC;
      script.integrity = MONAKEYS_SHIM_SRI;
      script.crossOrigin = "anonymous";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => resolve();
      document.head.appendChild(script);
    });
    return monakeysShimPromise;
  };

  // Preload shim quietly when user opens the wallet modal
  document.querySelectorAll("[data-agent-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      ensureMonakeysShim();
    });
  });

  loginBtns.forEach((btn) => {
    btn.addEventListener("click", async () => {
      await ensureMonakeysShim();
      const mpurseProvider = window.mpurse || window.pseudoMpurse || null;
      const monakeysProvider = window.monakeys && (typeof window.monakeys.getAddress === "function" || typeof window.monakeys.enable === "function")
        ? window.monakeys
        : null;

      if (!mpurseProvider && !monakeysProvider) {
        showToast("Mpurse / Monakeys が検出されませんでした");
        return;
      }

      try {
        let addr = "";
        let walletName = "";
        if (mpurseProvider) {
          if (typeof mpurseProvider.getAddress === "function") {
            addr = await mpurseProvider.getAddress();
          } else if (typeof mpurseProvider.request === "function") {
            const res = await mpurseProvider.request({ method: "getAddress" });
            addr = typeof res === "string" ? res : (res && res.address ? res.address : "");
          }
          walletName = window.pseudoMpurse && mpurseProvider === window.pseudoMpurse ? "Monakeys" : "Mpurse / Monakeys";
        } else if (monakeysProvider) {
          if (typeof monakeysProvider.getAddress === "function") {
            addr = await monakeysProvider.getAddress();
          } else {
            const res = await monakeysProvider.enable();
            addr = typeof res === "string" ? res : (Array.isArray(res) ? res[0] : (res && res.address ? res.address : ""));
          }
          walletName = "Monakeys";
        }

        if (addr) {
          saveWalletState(addr);
          applyState(addr);
          showToast(`ウォレット連携（${walletName} 認証完了）：黒塗りを解除しました`);
        }
      } catch (_err) {
        showToast("認証がキャンセルされました");
      }
    });
  });

  logoutBtns.forEach((btn) => {
    btn.addEventListener("click", async () => {
      clearWalletState();
      applyState("");
      try {
        if (window.mpurse && typeof window.mpurse.pseudoDisconnect === "function") {
          await window.mpurse.pseudoDisconnect();
        } else if (window.pseudoMpurse && typeof window.pseudoMpurse.pseudoDisconnect === "function") {
          await window.pseudoMpurse.pseudoDisconnect();
        }
      } catch (_err) {}
      showToast("再検閲（黒塗り）状態に戻しました");
    });
  });
}

/* --------------------------------------------------------------------------
   Stamp Mode (?stamp=1) — One-click Mpurse Stamp & GitHub data/stamps.json Save
   -------------------------------------------------------------------------- */
function utf8ToBase64(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64) {
  const cleaned = String(b64 || "").replace(/\s+/g, "");
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function initStampMode() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("stamp") !== "1") return;

  const sealBox = document.querySelector(".seal-box[data-post-slug]");
  const sealInfo = sealBox ? sealBox.querySelector(".seal-info") : null;
  if (!sealBox || !sealInfo) return;

  const slug = (sealBox.getAttribute("data-post-slug") || "").trim();
  const memo = (sealBox.getAttribute("data-op-return") || "").trim();
  const existingTxid = (sealBox.getAttribute("data-txid") || "").trim();
  if (!slug || !memo) return;

  const brandHref = document.querySelector(".site-brand")?.getAttribute("href") || "";
  const adminHref = brandHref ? brandHref.replace(/index\.html$/, "admin/index.html") : "/admin/";

  const repo = (localStorage.getItem("mms_gh_repo") || "").trim();
  const branch = (localStorage.getItem("mms_gh_branch") || "main").trim();
  const token = (localStorage.getItem("mms_gh_token") || "").trim();
  const hasGh = Boolean(repo && repo.includes("/") && token);

  const panel = document.createElement("div");
  panel.className = "stamp-mode-panel";
  panel.style.cssText =
    "margin-top:12px;padding:12px 14px;border:1px solid var(--rule-strong);background:var(--color-bg);font-size:0.82rem;";

  const headerRow = document.createElement("div");
  headerRow.style.cssText =
    "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px;";

  const label = document.createElement("span");
  label.style.cssText = "font-family:var(--font-mono);font-size:0.74rem;letter-spacing:0.06em;color:var(--color-primary);font-weight:500;";
  label.textContent = "検閲モード (?stamp=1)";

  const backLink = document.createElement("a");
  backLink.href = adminHref;
  backLink.textContent = "管理画面に戻る";
  backLink.style.cssText = "font-family:var(--font-mono);font-size:0.74rem;color:var(--color-secondary);text-decoration:underline;";

  headerRow.appendChild(label);
  headerRow.appendChild(backLink);

  const actions = document.createElement("div");
  actions.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;";

  const btnStamp = document.createElement("button");
  btnStamp.type = "button";
  btnStamp.className = "btn btn--primary btn--sm";
  btnStamp.textContent = hasGh
    ? existingTxid
      ? "Mpurseで再刻印してGitHubへ反映"
      : "Mpurseで刻印してGitHubへ反映"
    : "Mpurseで刻印（TXID取得）";

  const btnRetryGh = document.createElement("button");
  btnRetryGh.type = "button";
  btnRetryGh.className = "btn btn--outline btn--sm";
  btnRetryGh.textContent = "GitHubへ再保存";
  btnRetryGh.style.display = "none";

  const btnCopyTx = document.createElement("button");
  btnCopyTx.type = "button";
  btnCopyTx.className = "btn btn--outline btn--sm";
  btnCopyTx.textContent = "TXIDをコピー";
  btnCopyTx.style.display = "none";

  actions.appendChild(btnStamp);
  actions.appendChild(btnRetryGh);
  actions.appendChild(btnCopyTx);

  const statusEl = document.createElement("p");
  statusEl.setAttribute("role", "status");
  statusEl.setAttribute("aria-live", "polite");
  statusEl.style.cssText =
    "margin:8px 0 0;font-family:var(--font-mono);font-size:0.75rem;color:var(--color-secondary);word-break:break-all;min-height:1.2em;";
  if (!hasGh) {
    statusEl.textContent =
      "※ GitHub自動保存を使うには管理画面でリポジトリとPATを保存してください（刻印のみでも実行できます）。";
  }

  panel.appendChild(headerRow);
  panel.appendChild(actions);
  panel.appendChild(statusEl);
  sealInfo.appendChild(panel);

  let lastTxid = "";
  let lastBlock = "";

  const fetchMonacoinBlockHeight = async () => {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const res = await fetch("https://api.monacoin.web4u.jp/info", {
        cache: "no-store",
        signal: controller ? controller.signal : undefined,
      });
      if (!res.ok) return "";
      const data = await res.json();
      const blocks = data && data.result ? Number(data.result.blocks) : NaN;
      return Number.isInteger(blocks) && blocks > 0 ? String(blocks) : "";
    } catch (_err) {
      return "";
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const updateSealBoxUi = (txHash, blockHeight) => {
    const stampImgWrap = sealBox.querySelector(".seal-stamp");
    if (stampImgWrap) stampImgWrap.classList.remove("seal-stamp--pending");
    const titleEl = sealInfo.querySelector(".seal-info__title");
    if (titleEl) titleEl.textContent = "検閲記録 / 検閲済み";
    const rows = sealInfo.querySelectorAll(".seal-info__row");
    if (rows.length >= 2) {
      const txRowEl = rows[1];
      const existingBlock = txRowEl.querySelector(".redacted");
      const safeBlock = String(blockHeight || "").replace(/[^0-9]/g, "");
      const blockHtml = safeBlock
        ? ` <span class="redacted" title="Mpurseで解除">(BLOCK #${safeBlock})</span>`
        : existingBlock
          ? ` ${existingBlock.outerHTML}`
          : "";
      const safeTx = txHash.replace(/[^a-zA-Z0-9]/g, "");
      txRowEl.innerHTML = `MONACOIN TX: <a href="https://insight.electrum-mona.org/insight/tx/${safeTx}" target="_blank" rel="noopener noreferrer">${safeTx}</a>${blockHtml}`;
    }
    sealBox.setAttribute("data-txid", txHash);
  };

  const saveStampToGithub = async (targetSlug, txHash, targetMemo, targetBlock, retryCount = 0) => {
    const headers = {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
    };
    const apiUrl = `https://api.github.com/repos/${repo}/contents/data/stamps.json`;
    const getRes = await fetch(`${apiUrl}?ref=${encodeURIComponent(branch)}`, {
      headers,
      cache: "no-store",
    });

    let stamps = {};
    let sha = null;
    if (getRes.status === 404) {
      stamps = {};
      sha = null;
    } else if (!getRes.ok) {
      const errBody = await getRes.json().catch(() => ({}));
      throw new Error(`GET ${getRes.status}: ${errBody.message || "取得に失敗しました"}`);
    } else {
      const data = await getRes.json();
      sha = data.sha || null;
      const decoded = base64ToUtf8(data.content || "").trim();
      stamps = decoded ? JSON.parse(decoded) : {};
    }

    const entry = {
      txid: txHash,
      memo: targetMemo,
      stampedAt: new Date().toISOString(),
    };
    if (targetBlock) entry.block = String(targetBlock);
    stamps[targetSlug] = entry;

    const payload = {
      message: `chore(stamp): ${targetSlug}`,
      content: utf8ToBase64(JSON.stringify(stamps, null, 2) + "\n"),
      branch,
    };
    if (sha) payload.sha = sha;

    const putRes = await fetch(apiUrl, {
      method: "PUT",
      headers: {
        ...headers,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (putRes.status === 409 && retryCount < 1) {
      return saveStampToGithub(targetSlug, txHash, targetMemo, targetBlock, retryCount + 1);
    }
    if (!putRes.ok) {
      const errBody = await putRes.json().catch(() => ({}));
      throw new Error(`PUT ${putRes.status}: ${errBody.message || "保存に失敗しました"}`);
    }
    return putRes.json();
  };

  const attemptSaveGh = async (txHash, blockHeight) => {
    btnRetryGh.disabled = true;
    btnStamp.disabled = true;
    statusEl.textContent = "GitHub (data/stamps.json) へ保存中...";
    try {
      await saveStampToGithub(slug, txHash, memo, blockHeight);
      btnRetryGh.style.display = "none";
      const blockNote = blockHeight ? ` / BLOCK #${blockHeight}` : "";
      statusEl.textContent =
        `保存完了: data/stamps.json を更新しました${blockNote}（約30秒後に自動ビルドで反映されます）。`;
      showToast("検閲済みとしてGitHubへ保存しました");
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      statusEl.textContent = `GitHub保存に失敗しました (${msg})。TXID: ${txHash}`;
      btnRetryGh.style.display = "inline-flex";
    } finally {
      btnRetryGh.disabled = false;
      btnStamp.disabled = false;
    }
  };

  btnRetryGh.addEventListener("click", () => {
    if (!lastTxid) return;
    attemptSaveGh(lastTxid, lastBlock);
  });

  btnCopyTx.addEventListener("click", async () => {
    if (!lastTxid) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(lastTxid);
      } else {
        fallbackCopyText(lastTxid);
      }
      showToast("TXIDをクリップボードにコピーしました");
    } catch (_err) {
      showToast("コピーに失敗しました");
    }
  });

  btnStamp.addEventListener("click", async () => {
    if (
      !window.mpurse ||
      typeof window.mpurse.getAddress !== "function" ||
      typeof window.mpurse.sendAsset !== "function"
    ) {
      statusEl.textContent = "Mpurse 拡張機能が検出されませんでした。導入・有効化したブラウザで実行してください。";
      return;
    }
    btnStamp.disabled = true;
    try {
      statusEl.textContent = "Mpurse で承認待ち...";
      const selfAddr = await window.mpurse.getAddress();
      const txHash = await window.mpurse.sendAsset(selfAddr, "MONA", 0.0001, "plain", memo);
      if (!txHash || typeof txHash !== "string") {
        statusEl.textContent = "TXID を取得できませんでした。Mpurse の履歴を確認してください。";
        return;
      }
      lastTxid = txHash;
      statusEl.textContent = "現在のブロック高を取得中...";
      lastBlock = await fetchMonacoinBlockHeight();
      btnCopyTx.style.display = "inline-flex";
      updateSealBoxUi(txHash, lastBlock);
      if (hasGh) {
        await attemptSaveGh(txHash, lastBlock);
      } else {
        const blockNote = lastBlock ? ` / BLOCK #${lastBlock}` : "";
        statusEl.textContent = `刻印完了: TXID = ${txHash}${blockNote}（コピーして管理画面または data/stamps.json に記録してください）`;
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      statusEl.textContent = `刻印を中断または失敗しました: ${msg}`;
    } finally {
      btnStamp.disabled = false;
    }
  });
}

/* --------------------------------------------------------------------------
   Article Tipping (Monacoin) + Hash-based Monochrome Identicon
   -------------------------------------------------------------------------- */
const TIP_RECEIVE_ADDRESS = "MCSRdPZ8ts73rBqB6HcoNiB2DrCT4TmiX7";
const MMS_GAS_API_URL = "https://script.google.com/macros/s/AKfycbz3mA7vy5xVjY6789870DnpZhR0-IfaOujjy19RN7fzN3JYSYLB_65zSuY9Gy68P-iHOg/exec";
const TIP_TX_CACHE_KEY = "mms_tip_tx_cache_v1";
const TIP_TX_CACHE_TTL_MS = 120 * 1000;

async function sha256HexShort(text) {
  const input = String(text || "");
  if (window.crypto && crypto.subtle && typeof TextEncoder === "function") {
    try {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
      return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
    } catch (_err) {}
  }
  // Deterministic fallback hash (FNV-1a 32-bit repeated)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
  }
  const part = (n) => (n >>> 0).toString(16).padStart(8, "0");
  return part(h1) + part(h2) + part(h1 ^ h2) + part(h1 + h2);
}

function generateIdenticonSvg(hexHash, cssClass = "tip-sender__icon") {
  const h = String(hexHash || "0000000000000000").replace(/[^0-9a-f]/gi, "").padEnd(32, "0");
  const byteAt = (i) => {
    const idx = (i * 2) % (h.length - 1);
    return parseInt(h.slice(idx, idx + 2), 16) || 0;
  };

  // Varying silhouette traits (S4: 70% hatless, 30% rare hat across 5 styles evenly)
  const headType = byteAt(0) % 3;
  const hatType = (byteAt(1) % 10 < 7) ? 0 : 1 + (byteAt(26) % 5);
  const sw = 12 + (byteAt(2) % 4);
  const ringDash = `${5 + (byteAt(3) % 9)} ${3 + (byteAt(4) % 5)}`;
  const rot = (byteAt(5) * 1.4) | 0;

  const head = headType === 0
    ? '<circle cx="24" cy="18.5" r="7.2"/>'
    : headType === 1
      ? '<rect x="17" y="11.5" width="14" height="14" rx="4"/>'
      : '<rect x="17.5" y="12" width="13" height="13" rx="1.5"/>';

  let hat = "";
  if (hatType === 1) {
    // Fedora / detective hat
    hat = '<path d="M12,13.5 L36,13.5 L35,12 L30.5,12 L29.5,6.5 L24,7.5 L18.5,6.5 L17.5,12 L13,12 Z" fill="#0B0C0E"/>';
  } else if (hatType === 2) {
    // Top hat
    hat = '<rect x="13" y="12" width="22" height="2" fill="#0B0C0E"/><rect x="17" y="4.5" width="14" height="7.5" fill="#0B0C0E"/>';
  } else if (hatType === 3) {
    // Flat cap / hunting cap
    hat = '<path d="M15,13.5 C15,8.5 20,7.5 26,7.5 C31,7.5 34,10 34.5,12 L37,13 L35,14 L15,14 Z" fill="#0B0C0E"/>';
  } else if (hatType === 4) {
    // Bowler hat
    hat = '<rect x="13.5" y="12" width="21" height="2" rx="1" fill="#0B0C0E"/><path d="M16.5,12.5 C16.5,6.5 31.5,6.5 31.5,12.5 Z" fill="#0B0C0E"/>';
  } else if (hatType === 5) {
    // Peaked cap / officer hat
    hat = '<path d="M15,12.5 L16,7.5 L24,6.5 L32,7.5 L33,12.5 Z" fill="#0B0C0E"/><path d="M15.5,12.5 L33.5,12.5 L35,14 L15,14 Z" fill="#2B2E33"/>';
  }

  const body = `<path d="M${24 - sw},45.5 C${24 - sw},34 ${24 - sw * 0.55},28.5 24,28.5 C${24 + sw * 0.55},28.5 ${24 + sw},34 ${24 + sw},45.5 Z"/>`;
  const collar = '<polygon points="24,34 19.5,28.5 28.5,28.5" fill="#FAF9F6"/>';

  // Wide mosaic bar extending clearly beyond the face width (no barcode)
  const px = [];
  const cols = 10;
  const rows = 2;
  const mx = 10;
  const my = 15.8;
  const cw = 2.8;
  const ch = 2.6;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = ["#0B0C0E", "#2B2E33", "#8E9299", "#FAF9F6"][byteAt(6 + r * cols + c) % 4];
      px.push(`<rect x="${(mx + c * cw).toFixed(1)}" y="${(my + r * ch).toFixed(1)}" width="${cw}" height="${ch}" fill="${shade}"/>`);
    }
  }
  const faceMask = `<rect x="${mx - 0.5}" y="${my - 0.5}" width="${cols * cw + 1}" height="${rows * ch + 1}" fill="#0B0C0E"/>${px.join("")}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" class="${cssClass}" aria-hidden="true">` +
    `<rect x="2" y="2" width="44" height="44" fill="#FAF9F6" stroke="#0B0C0E" stroke-width="1.6"/>` +
    `<circle cx="24" cy="24" r="18.5" fill="none" stroke="#8E9299" stroke-width="0.8" stroke-dasharray="${ringDash}" transform="rotate(${rot} 24 24)"/>` +
    `<g fill="#0B0C0E">${head}${hat}${body}</g>` +
    collar +
    faceMask +
    `</svg>`;
}

function shortAddrLabel(addr) {
  const s = String(addr || "").trim();
  if (!s) return "unknown";
  if (s.length <= 14) return s;
  return `${s.slice(0, 6)}…${s.slice(-4)}`;
}

function formatTipDate(tsMs) {
  if (!tsMs) return "";
  const d = new Date(Number(tsMs));
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

async function fetchTipHistory(address) {
  if (!address) return [];
  try {
    const rawCache = sessionStorage.getItem(TIP_TX_CACHE_KEY);
    if (rawCache) {
      const cached = JSON.parse(rawCache);
      if (
        cached &&
        cached.address === address &&
        Date.now() - Number(cached.savedAt || 0) < TIP_TX_CACHE_TTL_MS &&
        Array.isArray(cached.txs)
      ) {
        return cached.txs;
      }
    }
  } catch (_err) {}

  const url = `${MMS_GAS_API_URL}?action=wallet_tx&address=${encodeURIComponent(address)}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const txs = Array.isArray(data && data.monaTxs) ? data.monaTxs : [];
  try {
    sessionStorage.setItem(TIP_TX_CACHE_KEY, JSON.stringify({ address, savedAt: Date.now(), txs }));
  } catch (_err) {}
  return txs;
}

function initArticleTips() {
  const sealBox = document.querySelector(".seal-box[data-post-slug]");
  if (!sealBox) return;

  const slug = (sealBox.getAttribute("data-post-slug") || "").trim();
  const opReturn = (sealBox.getAttribute("data-op-return") || "").trim();
  const hashPart = (opReturn.split(":")[2] || slug).slice(0, 12);
  const tipMemo = `MMS:TIP:${hashPart}`;

  const box = document.createElement("aside");
  box.className = "tip-box";
  box.setAttribute("aria-label", "モナコイン投げ銭");

  const configured = Boolean(TIP_RECEIVE_ADDRESS && /^M[a-km-zA-HJ-NP-Z1-9]{25,34}$|^mona1[0-9a-z]{20,60}$/.test(TIP_RECEIVE_ADDRESS));

  box.innerHTML = `
    <div class="tip-box__head">
      <h2 class="tip-box__title">投げ銭（MONA）</h2>
      <span class="tip-box__total">累計受取: <strong data-tip-total>— MONA</strong></span>
    </div>
    <p class="tip-box__desc">
      この記事が参考になった・面白かったと感じた方は、ウォレット連携（Mpurse / Monakeys）からモナコインで投げ銭できます。送金メモ（<code>${tipMemo}</code>）で記事に紐づけられ、送っていただいた方のアドレスから生成したモノクロアイコンとともに記録を表示します。
    </p>
    <div class="tip-controls">
      <button type="button" class="tip-preset-btn" data-tip-preset="3.939">3.939</button>
      <button type="button" class="tip-preset-btn is-active" data-tip-preset="1.4114">1.4114</button>
      <button type="button" class="tip-preset-btn" data-tip-preset="0.8888">0.8888</button>
      <button type="button" class="tip-preset-btn" data-tip-preset="0.114114">0.114114</button>
      <input type="number" class="tip-amount-input" data-tip-amount min="0.0001" step="0.0001" value="1.4114" aria-label="投げ銭数量（MONA）">
      <span class="mono" style="font-size:0.78rem;color:var(--color-secondary);">MONA</span>
      <button type="button" class="btn btn--primary btn--sm" data-tip-send>モナコインで投げ銭</button>
    </div>
    <p class="tip-status" data-tip-status role="status" aria-live="polite"></p>
    <div class="tip-senders" data-tip-senders style="display:none;">
      <p class="tip-senders__label" data-tip-senders-label>最近の投げ銭</p>
      <ul class="tip-senders__list" data-tip-list></ul>
    </div>
  `;

  sealBox.insertAdjacentElement("afterend", box);

  const elTotal = box.querySelector("[data-tip-total]");
  const elAmount = box.querySelector("[data-tip-amount]");
  const elSend = box.querySelector("[data-tip-send]");
  const elStatus = box.querySelector("[data-tip-status]");
  const elSendersWrap = box.querySelector("[data-tip-senders]");
  const elSendersLabel = box.querySelector("[data-tip-senders-label]");
  const elList = box.querySelector("[data-tip-list]");
  const presetBtns = box.querySelectorAll("[data-tip-preset]");

  presetBtns.forEach((b) => {
    b.addEventListener("click", () => {
      elAmount.value = b.getAttribute("data-tip-preset") || "1";
      presetBtns.forEach((x) => x.classList.toggle("is-active", x === b));
    });
  });
  elAmount.addEventListener("input", () => {
    presetBtns.forEach((x) => x.classList.toggle("is-active", x.getAttribute("data-tip-preset") === elAmount.value));
  });

  const renderIncomingTips = async (txs, localPending = []) => {
    const incomingAll = (txs || []).filter((t) => {
      if (!t || t.direction !== "in") return false;
      const amt = Number(t.amount || 0);
      if (!Number.isFinite(amt) || amt <= 0) return false;
      const cp = String(t.counterparty || "");
      return !cp.startsWith("OP_RETURN");
    });

    const tagged = incomingAll.filter((t) => {
      const hay = `${t.memo || ""} ${t.opReturn || ""} ${t.message || ""}`;
      return hay.includes(hashPart);
    });

    const isArticleScoped = tagged.length > 0;
    const rows = [...localPending, ...(isArticleScoped ? tagged : incomingAll)].slice(0, 12);
    const sumSource = [...localPending, ...(isArticleScoped ? tagged : incomingAll)];
    const total = sumSource.reduce((acc, t) => acc + (Number(t.amount) || 0), 0);

    elTotal.textContent = `${total.toLocaleString("ja-JP", { maximumFractionDigits: 4 })} MONA`;
    if (!rows.length) {
      elSendersWrap.style.display = "none";
      return;
    }

    elSendersLabel.textContent = isArticleScoped
      ? `この記事への投げ銭（${rows.length}件）`
      : `受取アドレスへの最近の着金（${rows.length}件 / 全体）`;

    const rendered = await Promise.all(
      rows.map(async (t) => {
        const sender = String(t.counterparty || t.from || "");
        const hash = await sha256HexShort(sender || t.txid || "mona");
        const iconSvg = generateIdenticonSvg(hash);
        const amtStr = Number(t.amount || 0).toLocaleString("ja-JP", { maximumFractionDigits: 4 });
        const dateStr = formatTipDate(t.timestamp);
        const safeTx = String(t.txid || "").replace(/[^a-zA-Z0-9]/g, "");
        const amountHtml = safeTx
          ? `<a href="https://insight.electrum-mona.org/insight/tx/${safeTx}" target="_blank" rel="noopener noreferrer">+${amtStr} MONA</a>`
          : `+${amtStr} MONA`;
        return `<li class="tip-sender">
          ${iconSvg}
          <div class="tip-sender__meta">
            <span class="tip-sender__addr" title="${sender.replace(/"/g, "&quot;")}">${shortAddrLabel(sender)}</span>
            <span>${dateStr || "送金済み"}</span>
          </div>
          <span class="tip-sender__amount">${amountHtml}</span>
        </li>`;
      })
    );
    elList.innerHTML = rendered.join("");
    elSendersWrap.style.display = "block";
  };

  if (!configured) {
    elSend.disabled = true;
    elStatus.textContent = "※ 受取用 Monacoin アドレスが未設定のため、現在投げ銭機能は準備中です。";
    return;
  }

  let loadedTxs = [];
  const localSent = [];
  fetchTipHistory(TIP_RECEIVE_ADDRESS)
    .then((txs) => {
      loadedTxs = txs;
      return renderIncomingTips(loadedTxs, localSent);
    })
    .catch(() => {
      elTotal.textContent = "取得待機中";
    });

  elSend.addEventListener("click", async () => {
    const loggedInAddr = readWalletState();
    if (!loggedInAddr) {
      const modal = document.getElementById("agent-mode-modal");
      if (modal) {
        modal.classList.add("is-open");
        showToast("投げ銭するにはウォレット連携をしてください");
      }
      return;
    }

    const amount = Number(elAmount.value);
    if (!Number.isFinite(amount) || amount <= 0) {
      elStatus.textContent = "正しい数量（MONA）を入力してください。";
      return;
    }

    const provider = window.mpurse || window.pseudoMpurse;
    if (!provider || typeof provider.sendAsset !== "function") {
      elStatus.textContent = "Mpurse / Monakeys が読み込まれていません。右上の「ウォレット連携」を実行してください。";
      return;
    }

    elSend.disabled = true;
    try {
      elStatus.textContent = "ウォレットで承認待ち...";
      const txHash = await provider.sendAsset(TIP_RECEIVE_ADDRESS, "MONA", amount, "plain", tipMemo);
      if (!txHash || typeof txHash !== "string") {
        elStatus.textContent = "TXID を取得できませんでした。ウォレット履歴をご確認ください。";
        return;
      }
      localSent.unshift({
        txid: txHash,
        timestamp: Date.now(),
        direction: "in",
        amount: String(amount),
        counterparty: loggedInAddr,
        memo: tipMemo,
      });
      recordTipActivity(loggedInAddr, amount);
      try { sessionStorage.removeItem(TIP_TX_CACHE_KEY); } catch (_err) {}
      await renderIncomingTips(loadedTxs, localSent);
      elStatus.textContent = `ありがとうございます！ ${amount} MONA を送信しました (TX: ${txHash.slice(0, 16)}...)`;
      showToast(`${amount} MONA の投げ銭を送信しました`);
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      elStatus.textContent = `送信を中断または失敗しました: ${msg}`;
    } finally {
      elSend.disabled = false;
    }
  });
}
