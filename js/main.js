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
    if (window.innerWidth > 1020) {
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
const WALLET_OUT_COOKIE_NAME = "mms_wallet_out";
const CLEARANCE_STORAGE_KEY = "mms_clearance_granted_at";
const MONAKEYS_SHIM_SRC = "https://monakeys.org/shim/0.2.0/pseudo-mpurse.js";
const MONAKEYS_SHIM_SRI = "sha384-JWwJOXY4HsigrM7SejfCTcuSE8fh6VBSt3mNSU86oGXUkaLzBSB7gGBTYY+88+oG";
let monakeysShimPromise = null;

function ensureMonakeysShim() {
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
}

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
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${WALLET_OUT_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax${secure}`;
  if (isNistaDomain()) {
    document.cookie = `${WALLET_OUT_COOKIE_NAME}=; domain=.n-ista.org; path=/; max-age=0; SameSite=Lax${secure}`;
  }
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
    document.cookie = `${WALLET_OUT_COOKIE_NAME}=1; domain=.n-ista.org; path=/; max-age=2592000; SameSite=Lax${secure}`;
  }
}

function readWalletState() {
  const fromCookie = getCookie(WALLET_COOKIE_NAME);
  if (fromCookie) return fromCookie;
  if (getCookie(WALLET_OUT_COOKIE_NAME) === "1") {
    try {
      if (window.sessionStorage) sessionStorage.removeItem(WALLET_STORAGE_KEY);
    } catch (_err) {}
    return null;
  }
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
    jan1Years: [],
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
      jan1Years: Array.isArray(parsed.jan1Years) ? parsed.jan1Years.map(String) : [],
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
    const grantedAt = readClearanceGrantedAt();
    let monameshiArc1 = false;
    try {
      monameshiArc1 = Boolean(window.localStorage && localStorage.getItem(`mms_monameshi_arc1_${addr}`));
    } catch (_err) {}
    const compact = JSON.stringify({
      m: profile.mmsVisits,
      d: profile.mmsDays.length,
      b: profile.articlesRead.length,
      mt: profile.matomeRead.length,
      tip: profile.tipCount,
      f: profile.featuredRead.length,
      ga: grantedAt ? Math.floor(grantedAt / 1000) : 0,
      mn: monameshiArc1 ? 1 : 0,
      j1: Array.isArray(profile.jan1Years) && profile.jan1Years.length
        ? profile.jan1Years.length
        : profile.jan1Visited
          ? 1
          : 0,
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
  if (!Array.isArray(profile.jan1Years)) profile.jan1Years = [];
  for (const d of profile.mmsDays) {
    if (typeof d === "string" && /-01-0[123]$/.test(d)) {
      const y = d.slice(0, 4);
      if (y && !profile.jan1Years.includes(y)) profile.jan1Years.push(y);
    }
  }
  if (/-01-0[123]$/.test(today)) {
    profile.jan1Visited = true;
    const y = today.slice(0, 4);
    if (y && !profile.jan1Years.includes(y)) profile.jan1Years.push(y);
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

function ensureAgentModal() {
  let modal = document.getElementById("agent-mode-modal");
  if (modal) return modal;

  const brandHref = document.querySelector(".site-brand")?.getAttribute("href") || "";
  const rootPrefix = brandHref ? brandHref.replace(/index\.html$/, "") : "/";
  const classifiedHref = `${rootPrefix}classified/index.html`;
  const monameshiHref = `${rootPrefix}monameshi/index.html`;
  const monakeysGuideHref = `${rootPrefix}blog/2026/12/monapartywebmonakeys.html`;
  const mpurseGuideHref = `${rootPrefix}blog/2019/06/mpursegoogle-chromefirefox.html`;
  const MmsId = window.MmsId || null;
  const guestIconSvg = MmsId ? MmsId.generateIdenticonSvg(MmsId.DEFAULT_GUEST_HASH, "agent-modal__guest-icon") : "";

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
          <div class="wallet-guide">
            <p class="wallet-guide__title">初めての方へ：Webウォレット「Monakeys」でログイン（推奨）</p>
            <p class="wallet-guide__lead">
              PC・スマホどちらでも、いつものブラウザのまま<strong>拡張機能不要・無料・残高 0 MONA</strong>で作成してログインできます。
            </p>
            <ol class="wallet-guide__steps">
              <li>
                <a href="https://monakeys.org/" target="_blank" rel="noopener noreferrer"><strong>Monakeys（monakeys.org）</strong></a> を開いてウォレットを作成する
                <span class="wallet-guide__sub">（<a href="${monakeysGuideHref}">スクリーンショット付きの始め方・解説記事</a>）</span>
              </li>
              <li>この画面に戻り、下の<strong>「Monakeys / Mpurse で解除」</strong>ボタンを押す</li>
              <li>接続を承認すると黒塗りが解除され、IDカードが発行されます（<code>portal.n-ista.org</code> ともセッション自動連携）</li>
            </ol>
            <p class="wallet-guide__alt">
              ※ PC 拡張機能 <strong>Mpurse</strong> をお使いの方もそのまま連携できます（<a href="${mpurseGuideHref}">Mpurse 開設方法</a>）。
            </p>
          </div>
          <p style="margin: 0 0 10px; font-size: 0.82rem; padding: 9px 12px; background-color: var(--color-surface); border-left: 2px solid var(--color-primary);">
            ※ 黒塗りは<strong>「史料編纂局」の世界観を楽しむ演出</strong>です。連携しても<strong>秘密鍵の取得や無断送金は一切行いません</strong>（セッションCookie <code>mms_wallet</code> 使用・ブラウザを閉じるとリセット）。
          </p>
          <p style="margin: 0 0 12px; font-size: 0.82rem; padding: 9px 12px; border: 1px solid var(--rule-light); background-color: var(--color-bg);">
            <strong style="color: var(--color-primary);">機密史料アーカイブ（限定記録）</strong>：
            連携を起点に 5 段階（10秒〜1,000万秒）で自動開示する <a href="${classifiedHref}" style="text-decoration: underline; font-weight: 500;">機密史料（/classified/）</a> も閲覧できます。
          </p>
        </div>
        <p class="agent-modal__status">状態: <span data-mpurse-status>黒塗り中（未認証）</span> <span data-mpurse-addr></span></p>
        <div class="agent-modal__actions">
          <button type="button" class="btn btn--primary btn--sm" data-mpurse-login>Monakeys / Mpurse で解除</button>
          <a href="https://monakeys.org/" target="_blank" rel="noopener noreferrer" class="btn btn--outline btn--sm">Monakeys を開く</a>
          <button type="button" class="btn btn--outline btn--sm" data-agent-close>閉じる</button>
        </div>
      </div>

      <div data-modal-idcard style="display: none;">
        <div class="mms-id-card-slot" data-id-card-slot></div>
        <div class="id-card__links">
          <a href="${classifiedHref}">機密史料（/classified/）</a>
          <a href="${monameshiHref}">もなめし年代記（/monameshi/）</a>
        </div>
        <div class="agent-modal__actions">
          <button type="button" class="btn btn--outline btn--sm" data-mpurse-logout style="display: none;">ログアウト（再検閲）</button>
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
  const MmsId = window.MmsId || null;
  const modal = ensureAgentModal();
  const guestView = modal.querySelector("[data-modal-guest]");
  const idCardView = modal.querySelector("[data-modal-idcard]");
  const idCardSlot = modal.querySelector("[data-id-card-slot]");

  // Wire existing header 「ウォレット連携」 button, or inject if missing
  const nav = document.querySelector(".site-nav");
  const existingAgentBtn = document.querySelector(".site-header [data-agent-open]");
  if (existingAgentBtn) {
    if (MmsId) {
      MmsId.renderHeaderButton(existingAgentBtn, {
        connected: false,
        mode: "icon-text",
        iconClass: "nav-agent-btn__icon",
        guestLabel: "ウォレット連携",
      });
    } else {
      existingAgentBtn.textContent = "ウォレット連携";
    }
  } else if (nav) {
    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.className = "nav-agent-btn";
    navBtn.setAttribute("data-agent-open", "");
    if (MmsId) {
      MmsId.renderHeaderButton(navBtn, {
        connected: false,
        mode: "icon-text",
        iconClass: "nav-agent-btn__icon",
        guestLabel: "ウォレット連携",
      });
    } else {
      navBtn.textContent = "ウォレット連携";
    }
    nav.appendChild(navBtn);
  }

  const loginBtns = document.querySelectorAll("[data-mpurse-login]");
  const logoutBtns = document.querySelectorAll("[data-mpurse-logout]");
  const addrEls = document.querySelectorAll("[data-mpurse-addr]");
  const statusEls = document.querySelectorAll("[data-mpurse-status]");
  const navAgentBtns = document.querySelectorAll("[data-agent-open]");

  let lastTimesStats = null;
  let lastMpCounts = null;
  let lastDropStats = null;

  const paintCard = (addr, hex, profile, grantedAt, timesStats, mpCounts, dropStatsArg, loadingRemote) => {
    if (!MmsId || !idCardSlot) return;
    const portalCookieDays = MmsId.readPortalStats().d;
    const timesDays = timesStats && Number.isFinite(timesStats.loginDays) ? timesStats.loginDays : 0;
    const portalDays = Math.max(portalCookieDays, timesDays);
    const heldCount = mpCounts && typeof mpCounts.heldCount === "number" ? mpCounts.heldCount : null;
    const issuedCount = mpCounts && typeof mpCounts.issuedCount === "number" ? mpCounts.issuedCount : null;
    const jan1Attended = Boolean(profile.jan1Visited || (profile.jan1Years && profile.jan1Years.length > 0) || MmsId.checkAndRecordJan1Attendance(hex));
    const jan1Count = Math.max(
      Array.isArray(profile.jan1Years) ? profile.jan1Years.length : 0,
      jan1Attended ? 1 : 0
    );

    let monameshiArc1 = false;
    try {
      monameshiArc1 = Boolean(addr && window.localStorage && localStorage.getItem(`mms_monameshi_arc1_${addr}`));
    } catch (_err) {}
    const ctx = {
      addr,
      portalDays,
      archiveDays: profile.mmsDays.length,
      blogCount: profile.articlesRead.length,
      matomeCount: profile.matomeRead.length,
      featuredCount: profile.featuredRead.length,
      clearanceGrantedAt: grantedAt || 0,
      monameshiArc1,
      tipCount: profile.tipCount,
      heldCount,
      issuedCount,
      eventEligible: Boolean(timesStats && timesStats.eventEligible),
      jan1Attended,
      jan1Count,
    };
    const dropStats = dropStatsArg || (typeof MmsId.readDropStats === "function" ? MmsId.readDropStats() : null);
    const extraSlots = typeof MmsId.buildDropAchievementSlots === "function" ? MmsId.buildDropAchievementSlots(dropStats) : [];
    const ach = MmsId.evaluateAllAchievements(ctx, extraSlots);

    const portalVal =
      portalDays > 0
        ? `${portalDays} 日`
        : loadingRemote
          ? "照会中…"
          : timesStats && Number.isFinite(timesStats.loginDays)
            ? `${timesStats.loginDays} 日`
            : "—";
    const cardVal =
      heldCount !== null || issuedCount !== null
        ? `${heldCount !== null ? heldCount.toLocaleString("ja-JP") : "—"} 種 / ${issuedCount !== null ? issuedCount.toLocaleString("ja-JP") : "—"} 件`
        : loadingRemote
          ? "照会中…"
          : "—";

    idCardSlot.innerHTML = MmsId.renderIdCardHtml({
      addr,
      hex,
      ctx,
      achievements: ach,
      extraSlots,
      showLogout: true,
      statsCells: [
        { label: "史料編纂局 (n-ista.org)", value: `${profile.mmsVisits} 回（${profile.mmsDays.length} 日）` },
        { label: "モナタイムズ (portal)", value: portalVal },
        { label: "記録ブログ / まとめ", value: `${profile.articlesRead.length} 記事（まとめ ${profile.matomeRead.length}/8）` },
        { label: "モナカード保有 / 発行", value: cardVal },
      ],
    });

    navAgentBtns.forEach((b) => {
      MmsId.renderHeaderButton(b, {
        connected: true,
        mode: "icon-only",
        hex,
        iconClass: "nav-agent-btn__icon",
        dynamicClass: ach.dynamicClass,
      });
    });
  };

  const renderIdCard = async (addr, fetchRemote = false) => {
    if (!addr || !idCardView || !MmsId) return;
    const hex = await MmsId.sha256HexShort(addr);
    const profile = readAgentProfile(addr);
    const grantedAt = readClearanceGrantedAt();

    if (fetchRemote) {
      paintCard(addr, hex, profile, grantedAt, lastTimesStats, lastMpCounts, lastDropStats, true);
      const portalCookieDays = MmsId.readPortalStats().d;
      const [freshTimes, freshMp, freshDrop] = await Promise.all([
        portalCookieDays > 0 && lastTimesStats ? Promise.resolve(lastTimesStats) : fetchMonatimesStats(addr),
        MmsId.fetchMonapartyV2Counts(addr, hex),
        typeof MmsId.fetchDropStats === "function" ? MmsId.fetchDropStats(addr) : Promise.resolve(null),
      ]);
      if (readWalletState() === addr) {
        lastTimesStats = freshTimes;
        lastMpCounts = freshMp;
        if (freshDrop) lastDropStats = freshDrop;
        paintCard(addr, hex, profile, grantedAt, freshTimes, freshMp, lastDropStats, false);
      }
    } else {
      paintCard(addr, hex, profile, grantedAt, lastTimesStats, lastMpCounts, lastDropStats, false);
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
      if (MmsId) {
        renderIdCard(addr, false);
      }
    } else {
      lastTimesStats = null;
      lastMpCounts = null;
      lastDropStats = null;
      document.body.classList.remove("is-mpurse-verified");
      if (guestView) guestView.style.display = "block";
      if (idCardView) idCardView.style.display = "none";
      if (idCardSlot) idCardSlot.innerHTML = "";
      loginBtns.forEach((b) => (b.style.display = "inline-flex"));
      logoutBtns.forEach((b) => (b.style.display = "none"));
      addrEls.forEach((el) => (el.textContent = ""));
      statusEls.forEach((el) => (el.textContent = "黒塗り中（未認証）"));
      navAgentBtns.forEach((b) => {
        if (MmsId) {
          MmsId.renderHeaderButton(b, {
            connected: false,
            mode: "icon-text",
            iconClass: "nav-agent-btn__icon",
            guestLabel: "ウォレット連携",
          });
        } else {
          b.textContent = "ウォレット連携";
        }
      });
    }
    document.dispatchEvent(
      new CustomEvent("mms:wallet-state-change", {
        bubbles: true,
        detail: { verified: Boolean(addr), addr: addr || "", grantedAt },
      })
    );
  };

  // Restore from shared *.n-ista.org session cookie or sessionStorage
  const saved = readWalletState();
  if (saved) applyState(saved);

  window.addEventListener("mms:monameshi-updated", () => {
    const activeAddr = readWalletState();
    if (!activeAddr) return;
    saveAgentProfile(activeAddr, readAgentProfile(activeAddr));
    if (MmsId) renderIdCard(activeAddr, false);
  });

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

  const performLogout = async () => {
    clearWalletState();
    if (MmsId && typeof MmsId.clearDropStats === "function") {
      try { MmsId.clearDropStats(); } catch (_err) {}
    }
    applyState("");
    if (window.MmsNotify && typeof window.MmsNotify.logout === "function") {
      try { await window.MmsNotify.logout(); } catch (_err) {}
    }
    try {
      if (window.mpurse && typeof window.mpurse.pseudoDisconnect === "function") {
        await window.mpurse.pseudoDisconnect();
      } else if (window.pseudoMpurse && typeof window.pseudoMpurse.pseudoDisconnect === "function") {
        await window.pseudoMpurse.pseudoDisconnect();
      }
    } catch (_err) {}
    showToast("ログアウトし、再検閲（黒塗り）状態に戻しました");
  };

  // Mount unified cross-site notification widget (mms-shared)
  const notifSlot = document.getElementById("mms-notif-slot");
  if (notifSlot && window.MmsNotify && typeof window.MmsNotify.mount === "function") {
    window.MmsNotify.mount({
      container: notifSlot,
      siteId: "archive",
      showToast: (msg) => showToast(msg),
      onWalletLogin: (addr) => {
        if (addr) {
          saveWalletState(addr);
          applyState(addr);
        }
      },
      onBeforeOpen: () => {
        const toggle = document.querySelector(".nav-toggle");
        const siteNav = document.querySelector(".site-nav");
        if (toggle && siteNav) {
          toggle.setAttribute("aria-expanded", "false");
          toggle.setAttribute("aria-label", "メニューを開く");
          siteNav.classList.remove("is-open");
        }
      },
    });
  }

  logoutBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      performLogout();
    });
  });

  document.addEventListener("mms:logout-request", () => {
    performLogout();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && document.body.classList.contains("is-mpurse-verified") && !readWalletState()) {
      applyState("");
    }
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

  // Floating sticky stamp bar (shown when .seal-box is scrolled out of view)
  const floatBar = document.createElement("div");
  floatBar.className = "stamp-float-bar";
  floatBar.setAttribute("role", "region");
  floatBar.setAttribute("aria-label", "検閲モード クイック刻印");

  const floatLabel = document.createElement("span");
  floatLabel.className = "stamp-float-bar__label";
  floatLabel.textContent = existingTxid ? "検閲済み" : "未刻印";

  const floatJumpBtn = document.createElement("button");
  floatJumpBtn.type = "button";
  floatJumpBtn.className = "btn btn--outline btn--sm stamp-float-bar__jump";
  floatJumpBtn.textContent = "印欄へ";
  floatJumpBtn.addEventListener("click", () => {
    sealBox.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  const floatStampBtn = document.createElement("button");
  floatStampBtn.type = "button";
  floatStampBtn.className = "btn btn--primary btn--sm stamp-float-bar__btn";
  floatStampBtn.textContent = existingTxid ? "再刻印する" : "検閲済みに刻印";

  floatBar.appendChild(floatLabel);
  floatBar.appendChild(floatJumpBtn);
  floatBar.appendChild(floatStampBtn);
  document.body.appendChild(floatBar);

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((e) => e.isIntersecting);
        floatBar.classList.toggle("is-hidden", isVisible);
      },
      { threshold: 0.1 }
    );
    io.observe(sealBox);
  }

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

  const setStampBusy = (busy, labelText) => {
    btnStamp.disabled = busy;
    floatStampBtn.disabled = busy;
    if (labelText) floatStampBtn.textContent = labelText;
  };

  floatStampBtn.addEventListener("click", () => {
    btnStamp.click();
  });

  const updateSealBoxUi = (txHash, blockHeight) => {
    const stampImgWrap = sealBox.querySelector(".seal-stamp");
    if (stampImgWrap) stampImgWrap.classList.remove("seal-stamp--pending");
    const titleEl = sealInfo.querySelector(".seal-info__title");
    if (titleEl) titleEl.textContent = "検閲記録 / 検閲済み";
    floatLabel.textContent = "検閲済み";
    floatStampBtn.textContent = "再刻印する";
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
    setStampBusy(true, "保存中...");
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
      setStampBusy(false);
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
    setStampBusy(true, "確認中...");
    statusEl.textContent = "Mpurse / Monakeys を確認中...";
    await ensureMonakeysShim();
    const provider = window.mpurse || window.pseudoMpurse;
    if (
      !provider ||
      typeof provider.getAddress !== "function" ||
      typeof provider.sendAsset !== "function"
    ) {
      setStampBusy(false, lastTxid || existingTxid ? "再刻印する" : "検閲済みに刻印");
      statusEl.textContent = "Mpurse / Monakeys が検出されませんでした。右上の「IDカード」から連携するか、拡張機能を有効化してください。";
      sealBox.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    try {
      setStampBusy(true, "承認待ち...");
      statusEl.textContent = "Mpurse / Monakeys で承認待ち...";
      const selfAddr = await provider.getAddress();
      const txHash = await provider.sendAsset(selfAddr, "MONA", 0.001, "plain", memo);
      if (!txHash || typeof txHash !== "string") {
        statusEl.textContent = "TXID を取得できませんでした。ウォレットの履歴を確認してください。";
        sealBox.scrollIntoView({ behavior: "smooth", block: "center" });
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
        sealBox.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      statusEl.textContent = `刻印を中断または失敗しました: ${msg}`;
      sealBox.scrollIntoView({ behavior: "smooth", block: "center" });
    } finally {
      setStampBusy(false, lastTxid || existingTxid ? "再刻印する" : "検閲済みに刻印");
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
const TIP_RECORD_QUEUE_KEY = "mms_tip_record_queue_v1";
const ARTICLE_TIPS_CACHE_KEY = "mms_article_tips_cache_v1";
const ARTICLE_TIPS_CACHE_TTL_MS = 60 * 1000;
const TIP_MIN_TIMESTAMP_MS = Date.parse("2027-01-01T00:00:00+09:00");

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

function readTipRecordQueue() {
  try {
    const raw = localStorage.getItem(TIP_RECORD_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - 7 * 24 * 3600 * 1000;
    return parsed.filter((x) => x && x.txid && x.articleId && Number(x.queuedAt || Date.now()) >= cutoff);
  } catch (_err) {
    return [];
  }
}

function writeTipRecordQueue(list) {
  try {
    if (!list || !list.length) {
      localStorage.removeItem(TIP_RECORD_QUEUE_KEY);
    } else {
      localStorage.setItem(TIP_RECORD_QUEUE_KEY, JSON.stringify(list.slice(-30)));
    }
  } catch (_err) {}
}

async function postRecordTipToGas(entry) {
  // GAS Web App は CORS preflight(OPTIONS) 非対応のため text/plain で送信する
  const res = await fetch(MMS_GAS_API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      action: "record_tip",
      txid: entry.txid,
      articleId: entry.articleId,
      sender: entry.sender || "",
    }),
  });
  return res.json();
}

async function flushPendingTipRecords() {
  const queue = readTipRecordQueue();
  if (!queue.length) return {};
  const remaining = [];
  const syncedByArticle = {};

  for (const item of queue) {
    try {
      const data = await postRecordTipToGas(item);
      if (data && (data.ok || data.duplicate)) {
        if (data.article && item.articleId) {
          syncedByArticle[item.articleId] = data.article;
        }
        continue;
      }
      const errMsg = String((data && data.error) || "").toLowerCase();
      const isRetryable = Boolean(data && data.retryable) || errMsg.includes("method not allowed");
      if (isRetryable) {
        remaining.push(item);
      }
    } catch (_err) {
      remaining.push(item);
    }
  }
  writeTipRecordQueue(remaining);
  return syncedByArticle;
}

function enqueueAndSyncTipRecord(entry, onSynced) {
  const queue = readTipRecordQueue().filter((x) => x.txid !== entry.txid);
  const queued = {
    txid: entry.txid,
    articleId: entry.articleId,
    sender: entry.sender || "",
    amount: Number(entry.amount || 0),
    queuedAt: Date.now(),
  };
  queue.push(queued);
  writeTipRecordQueue(queue);

  const attempt = (isRetry) => {
    postRecordTipToGas(queued)
      .then((data) => {
        if (data && (data.ok || data.duplicate)) {
          writeTipRecordQueue(readTipRecordQueue().filter((x) => x.txid !== queued.txid));
          try { sessionStorage.removeItem(ARTICLE_TIPS_CACHE_KEY); } catch (_err) {}
          if (typeof onSynced === "function" && data.article) {
            onSynced(data.article);
          }
          return;
        }
        const errMsg = String((data && data.error) || "").toLowerCase();
        const isRetryable = Boolean(data && data.retryable) || errMsg.includes("method not allowed");
        if (!isRetryable) {
          writeTipRecordQueue(readTipRecordQueue().filter((x) => x.txid !== queued.txid));
        } else if (!isRetry && !errMsg.includes("method not allowed")) {
          setTimeout(() => attempt(true), 5000);
        }
      })
      .catch(() => {
        if (!isRetry) setTimeout(() => attempt(true), 5000);
      });
  };
  attempt(false);
}

async function fetchArticleTipSummary(articleId) {
  if (!articleId) return null;
  try {
    const rawCache = sessionStorage.getItem(ARTICLE_TIPS_CACHE_KEY);
    if (rawCache) {
      const cached = JSON.parse(rawCache);
      if (
        cached &&
        cached.articleId === articleId &&
        Date.now() - Number(cached.savedAt || 0) < ARTICLE_TIPS_CACHE_TTL_MS &&
        cached.article &&
        typeof cached.article.count === "number"
      ) {
        return cached.article;
      }
    }
  } catch (_err) {}

  try {
    const url = `${MMS_GAS_API_URL}?action=article_tips&articleId=${encodeURIComponent(articleId)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.ok !== true || !data.article || typeof data.article.count !== "number") {
      return null;
    }
    try {
      sessionStorage.setItem(
        ARTICLE_TIPS_CACHE_KEY,
        JSON.stringify({ articleId, savedAt: Date.now(), article: data.article })
      );
    } catch (_err) {}
    return data.article;
  } catch (_err) {
    return null;
  }
}

function initArticleTips() {
  const sealBox = document.querySelector(".seal-box[data-post-slug]");
  const tipAnchor = sealBox || document.querySelector("[data-tip-anchor]");
  if (!tipAnchor) return;

  let hashPart = "";
  let subject = "この記事";
  if (sealBox) {
    const slug = (sealBox.getAttribute("data-post-slug") || "").trim();
    const opReturn = (sealBox.getAttribute("data-op-return") || "").trim();
    hashPart = (opReturn.split(":")[2] || slug).slice(0, 12);
  } else {
    hashPart = (tipAnchor.getAttribute("data-tip-id") || "monameshi").trim().slice(0, 12);
    subject = (tipAnchor.getAttribute("data-tip-subject") || "このページ").trim();
  }
  const tipMemo = `MMS:TIP:${hashPart}`;
  const targetNoun = subject === "この記事" ? "記事" : "作品";

  const box = document.createElement("aside");
  box.className = "tip-box";
  box.setAttribute("aria-label", "モナコイン投げ銭");

  const configured = Boolean(TIP_RECEIVE_ADDRESS && /^M[a-km-zA-HJ-NP-Z1-9]{25,34}$|^mona1[0-9a-z]{20,60}$/.test(TIP_RECEIVE_ADDRESS));

  const brandHref = document.querySelector(".site-brand")?.getAttribute("href") || "";
  const rootPrefix = brandHref ? brandHref.replace(/index\.html$/, "") : "/";
  const monakeysGuideHref = `${rootPrefix}blog/2026/12/monapartywebmonakeys.html`;

  box.innerHTML = `
    <div class="tip-box__head">
      <h2 class="tip-box__title">投げ銭（MONA）</h2>
      <span class="tip-box__total" data-tip-total-wrap>${subject}への応援: <strong data-tip-total>—</strong></span>
    </div>
    <p class="tip-box__desc">
      ${subject}が参考になった・面白かったと感じた方は、ウォレット連携（<a href="https://monakeys.org/" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">Monakeys</a> / Mpurse）からモナコインで投げ銭できます（<a href="${monakeysGuideHref}" style="text-decoration:underline;">Monakeys の始め方</a>）。ご支援いただくと、送っていただいた方のアドレスから生成したアイコンとともに謝辞欄へ記録を表示します。
    </p>
    <div class="tip-controls">
      <div class="tip-presets" role="group" aria-label="投げ銭プリセット数量">
        <span class="tip-presets__label">クイック入力</span>
        <button type="button" class="tip-preset-btn" data-tip-preset="3.939">3.939</button>
        <button type="button" class="tip-preset-btn is-active" data-tip-preset="1.4114">1.4114</button>
        <button type="button" class="tip-preset-btn" data-tip-preset="0.8888">0.8888</button>
        <button type="button" class="tip-preset-btn" data-tip-preset="0.114114">0.114114</button>
      </div>
      <div class="tip-action-row">
        <label class="tip-amount-wrap">
          <span class="tip-amount-label">送金額</span>
          <input type="number" class="tip-amount-input" data-tip-amount min="0.0001" step="0.0001" value="1.4114" aria-label="投げ銭数量（MONA）">
          <span class="tip-amount-unit">MONA</span>
        </label>
        <button type="button" class="btn btn--primary btn--sm tip-send-btn" data-tip-send>モナコインで投げ銭</button>
      </div>
    </div>
    <p class="tip-status" data-tip-status role="status" aria-live="polite"></p>
    <div class="tip-senders" data-tip-senders style="display:none;">
      <p class="tip-senders__label" data-tip-senders-label>謝辞</p>
      <p class="tip-senders__note">ご支援ありがとうございます。以下は投げ銭の記録です。<span class="tip-senders__redact-hint">（アドレス等の個人要素はウォレット連携で黒塗り解除されます）</span></p>
      <ul class="tip-senders__list" data-tip-list></ul>
    </div>
  `;

  tipAnchor.insertAdjacentElement("afterend", box);

  const elTotal = box.querySelector("[data-tip-total]");
  const elTotalWrap = box.querySelector("[data-tip-total-wrap]");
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
      const ts = Number(t.timestamp || 0);
      if (!Number.isFinite(ts) || ts < TIP_MIN_TIMESTAMP_MS) return false;
      const amt = Number(t.amount || 0);
      if (!Number.isFinite(amt) || amt <= 0) return false;
      const cp = String(t.counterparty || "");
      return !cp.startsWith("OP_RETURN");
    });

    const seenTx = new Set();
    const allIncoming = [];
    for (const t of [...localPending, ...incomingAll]) {
      const id = String(t.txid || "");
      if (id && seenTx.has(id)) continue;
      if (id) seenTx.add(id);
      allIncoming.push(t);
    }

    if (!allIncoming.length) {
      elSendersWrap.style.display = "none";
      return;
    }

    // Aggregate supporters across all articles (1 card per address)
    const supporterMap = new Map();
    for (const t of allIncoming) {
      const sender = String(t.counterparty || t.from || "unknown").trim() || "unknown";
      const amt = Number(t.amount || 0);
      const ts = Number(t.timestamp || 0);
      const prev = supporterMap.get(sender);
      if (!prev) {
        supporterMap.set(sender, {
          sender,
          total: amt,
          count: 1,
          latestTs: ts,
          latestTxid: String(t.txid || ""),
        });
      } else {
        prev.total += amt;
        prev.count += 1;
        if (ts >= prev.latestTs) {
          prev.latestTs = ts;
          prev.latestTxid = String(t.txid || "");
        }
      }
    }

    const allSupporters = Array.from(supporterMap.values());
    const totalSupporterCount = allSupporters.length;
    const currentAddr = String(readWalletState() || "").trim();
    const supporters = allSupporters
      .slice()
      .sort((a, b) => {
        const aSelf = Boolean(currentAddr && a.sender === currentAddr);
        const bSelf = Boolean(currentAddr && b.sender === currentAddr);
        if (aSelf !== bSelf) return aSelf ? -1 : 1;
        if (b.total !== a.total) return b.total - a.total;
        return b.latestTs - a.latestTs;
      })
      .slice(0, 12);

    elSendersLabel.textContent = "謝辞";

    const getTipCountBadge = (count) => {
      if (count >= 30) return { rank: 4, tier: "gold", tierLabel: "金", name: "永世の灯守", tip: "継続支援の通り名（金）" };
      if (count >= 10) return { rank: 3, tier: "silver", tierLabel: "銀", name: "常夜の伴走者", tip: "継続支援の通り名（銀）" };
      if (count >= 3) return { rank: 2, tier: "bronze", tierLabel: "銅", name: "灯火の守", tip: "継続支援の通り名（銅）" };
      return { rank: 1, tier: "white", tierLabel: "白", name: "一灯の客", tip: "継続支援の通り名（白）" };
    };

    const getTipAmountBadge = (total) => {
      const higherCount = allSupporters.filter((x) => x.total > total).length;
      const pct = totalSupporterCount > 0 ? higherCount / totalSupporterCount : 1;
      if (pct < 0.1 && total >= 39.39) {
        return { rank: 4, tier: "gold", tierLabel: "金", name: "史料局の黒幕", tip: "送金額 上位10%（39.39 MONA以上）" };
      }
      if (pct < 0.25 && total >= 10) {
        return { rank: 3, tier: "silver", tierLabel: "銀", name: "書庫の後見人", tip: "送金額 上位25%（10 MONA以上）" };
      }
      if (pct < 0.5 && total >= 3.939) {
        return { rank: 2, tier: "bronze", tierLabel: "銅", name: "粋な賛助者", tip: "送金額 上位50%（3.939 MONA以上）" };
      }
      return { rank: 1, tier: "white", tierLabel: "白", name: "名もなき寄進", tip: "寄進の通り名（送金あり）" };
    };

    const MmsId = window.MmsId || null;
    const supporterEntries = await Promise.all(
      supporters.map(async (s) => {
        const sender = s.sender;
        const isSelf = Boolean(currentAddr && sender === currentAddr);
        const hash = MmsId ? await MmsId.sha256HexShort(sender || s.latestTxid || "mona") : "";
        const iconSvg = MmsId ? MmsId.generateIdenticonSvg(hash, "tip-sender__icon") : "";
        const senderLabel = MmsId ? MmsId.shortAddr(sender) : sender;
        const amtStr = s.total.toLocaleString("ja-JP", { maximumFractionDigits: 4 });
        const countBadge = getTipCountBadge(s.count);
        const amountBadge = getTipAmountBadge(s.total);
        const topTier = amountBadge.rank >= countBadge.rank ? amountBadge.tier : countBadge.tier;
        const safeTx = s.latestTxid.replace(/[^a-zA-Z0-9]/g, "");
        return { s, isSelf, hash, iconSvg, senderLabel, amtStr, countBadge, amountBadge, topTier, safeTx };
      })
    );

    const renderBadgePill = (b, extraClass = "") =>
      `<span class="id-badge ${extraClass} is-${b.tier}" title="${b.tip}"><span class="id-badge-tier">${b.tierLabel}</span><span>${b.name}</span></span>`;

    const openSupporterModal = (entry) => {
      let modal = document.getElementById("supporter-id-modal");
      if (!modal) {
        modal = document.createElement("div");
        modal.id = "supporter-id-modal";
        modal.className = "agent-modal supporter-modal";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");
        modal.setAttribute("aria-label", "支援者ミニIDカード");
        modal.addEventListener("click", (ev) => {
          if (ev.target === modal) modal.classList.remove("is-open");
        });
        document.addEventListener("keydown", (ev) => {
          if (ev.key === "Escape" && modal.classList.contains("is-open")) {
            modal.classList.remove("is-open");
          }
        });
        document.body.appendChild(modal);
      }

      const isVerified = Boolean(readWalletState()) || document.body.classList.contains("is-mpurse-verified");
      const idNo = entry.hash
        ? `NO. MMS-${entry.hash.slice(0, 4).toUpperCase()}-${entry.hash.slice(4, 8).toUpperCase()}`
        : "NO. MMS-GUEST";
      const avatarSvg = MmsId ? MmsId.generateIdenticonSvg(entry.hash, "id-card-avatar") : entry.iconSvg;
      const safeAddrAttr = entry.s.sender.replace(/"/g, "&quot;");
      const badgesHtml = `<span class="tip-sender__badges">${renderBadgePill(entry.countBadge)}${renderBadgePill(entry.amountBadge)}</span>`;
      const selfSuffix = entry.isSelf ? ' <span class="tip-sender__self-tag">あなた</span>' : "";
      const modalNote = isVerified
        ? "※ オンチェーンの公開送金情報のみを表示しています（閲覧履歴や資産残高は表示されません）。"
        : "※ アドレス・識別番号などの個人要素はウォレット連携で黒塗り解除されます（オンチェーンの公開送金情報のみを表示しています）。";

      modal.innerHTML = `
        <div class="agent-modal__dialog supporter-modal__dialog">
          <div class="id-card rank-${entry.topTier}">
            <div class="id-card-header">
              <span class="id-card-header-title">にすた史料編纂局 / SUPPORTER ID</span>
              <span class="id-card-header-no"><span class="redacted" title="ウォレット連携で解除">${idNo}</span></span>
            </div>
            <div class="id-card-profile">
              ${avatarSvg}
              <div class="id-card-meta">
                <div class="id-card-meta-row">
                  <span class="id-card-label">ADDRESS</span>
                  <span class="id-card-value is-mono"${isVerified ? ` title="${safeAddrAttr}"` : ""}><span class="redacted" title="ウォレット連携で解除">${entry.senderLabel}</span>${selfSuffix}</span>
                </div>
                <div class="id-card-meta-row">
                  <span class="id-card-label">SUPPORT</span>
                  <span class="id-card-value is-mono">+${entry.amtStr} MONA</span>
                </div>
                <div class="id-card-meta-row">
                  <span class="id-card-label">TITLES</span>
                  <span class="id-card-value">${badgesHtml}</span>
                </div>
              </div>
            </div>
            <div class="id-card-footer">
              <span class="id-card-sha">SHA-256: <span class="redacted" title="ウォレット連携で解除">${entry.hash || "—"}</span></span>
            </div>
          </div>
          <p class="supporter-modal__note">${modalNote}</p>
          <div class="agent-modal__actions" style="margin-top: 12px;">
            <button type="button" class="btn btn--outline btn--sm" data-supporter-copy>アドレスをコピー</button>
            <button type="button" class="btn btn--primary btn--sm" data-supporter-close>閉じる</button>
          </div>
        </div>
      `;

      const btnClose = modal.querySelector("[data-supporter-close]");
      const btnCopy = modal.querySelector("[data-supporter-copy]");
      if (btnClose) {
        btnClose.addEventListener("click", () => modal.classList.remove("is-open"));
      }
      if (btnCopy) {
        if (!isVerified || !entry.s.sender || entry.s.sender === "unknown") {
          btnCopy.style.display = "none";
        } else {
          btnCopy.addEventListener("click", async () => {
            try {
              if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(entry.s.sender);
              } else {
                fallbackCopyText(entry.s.sender);
              }
              showToast("支援者アドレスをコピーしました");
            } catch (_err) {
              showToast("コピーに失敗しました");
            }
          });
        }
      }
      modal.classList.add("is-open");
    };

    elList.innerHTML = "";
    supporterEntries.forEach((entry) => {
      const li = document.createElement("li");
      li.className = `tip-sender tip-sender--clickable${entry.isSelf ? " tip-sender--self" : ""}`;
      li.setAttribute("role", "button");
      li.setAttribute("tabindex", "0");
      li.setAttribute("aria-label", "支援者ミニIDカードを表示");
      const selfBadge = entry.isSelf ? '<span class="tip-sender__self-tag">あなた</span>' : "";
      li.innerHTML = `
        ${entry.iconSvg}
        <div class="tip-sender__meta">
          <span class="tip-sender__addr-row">
            <span class="tip-sender__addr"><span class="redacted" title="ウォレット連携で解除">${entry.senderLabel}</span></span>
            ${selfBadge}
          </span>
          <span class="tip-sender__badges">${renderBadgePill(entry.countBadge, "tip-sender__badge")}${renderBadgePill(entry.amountBadge, "tip-sender__badge")}</span>
        </div>
        <span class="tip-sender__amount">+${entry.amtStr} MONA</span>
      `;
      li.addEventListener("click", () => openSupporterModal(entry));
      li.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          openSupporterModal(entry);
        }
      });
      elList.appendChild(li);
    });
    elSendersWrap.style.display = "block";
  };

  if (!configured) {
    elSend.disabled = true;
    elStatus.textContent = "※ 受取用 Monacoin アドレスが未設定のため、現在投げ銭機能は準備中です。";
    return;
  }

  let loadedTxs = [];
  const localSent = [];
  const syncedTxids = new Set();
  let articleSummary = null;

  const renderArticleSupportCount = (summary, localPending = []) => {
    const unsynced = (localPending || []).filter((t) => t && t.txid && !syncedTxids.has(t.txid));
    if (summary && typeof summary.count === "number") {
      const count = Number(summary.count || 0) + unsynced.length;
      const totalAmt = Number(summary.totalAmount || 0) + unsynced.reduce((a, t) => a + (Number(t.amount) || 0), 0);
      elTotal.textContent = `${count.toLocaleString("ja-JP")}件`;
      if (elTotalWrap) {
        elTotalWrap.title =
          count > 0
            ? `${subject}へのご支援: ${count}件（計 ${totalAmt.toLocaleString("ja-JP", { maximumFractionDigits: 4 })} MONA）`
            : `${subject}への応援を受け付けています`;
      }
      return;
    }
    if (unsynced.length > 0) {
      elTotal.textContent = `${unsynced.length}件`;
    } else {
      elTotal.textContent = "応援受付中";
      if (elTotalWrap) {
        elTotalWrap.title = "記事別の応援集計を準備中です";
      }
    }
  };

  flushPendingTipRecords()
    .then((syncedMap) => {
      if (syncedMap && syncedMap[hashPart]) {
        articleSummary = syncedMap[hashPart];
        renderArticleSupportCount(articleSummary, localSent);
      }
    })
    .catch(() => {})
    .finally(() => {
      fetchArticleTipSummary(hashPart).then((summary) => {
        if (summary) articleSummary = summary;
        renderArticleSupportCount(articleSummary, localSent);
      });
    });

  fetchTipHistory(TIP_RECEIVE_ADDRESS)
    .then((txs) => {
      loadedTxs = txs;
      return renderIncomingTips(loadedTxs, localSent);
    })
    .catch(() => {
      if (!articleSummary) elTotal.textContent = "応援受付中";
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

    elSend.disabled = true;
    elStatus.textContent = "Mpurse / Monakeys を確認中...";
    await ensureMonakeysShim();
    const provider = window.mpurse || window.pseudoMpurse;
    if (!provider || typeof provider.sendAsset !== "function") {
      elSend.disabled = false;
      elStatus.textContent = "Mpurse / Monakeys が読み込まれていません。右上の「ウォレット連携」を実行してください。";
      return;
    }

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
      try { sessionStorage.removeItem(ARTICLE_TIPS_CACHE_KEY); } catch (_err) {}
      renderArticleSupportCount(articleSummary, localSent);
      enqueueAndSyncTipRecord(
        { txid: txHash, articleId: hashPart, sender: loggedInAddr, amount },
        (updatedArticle) => {
          syncedTxids.add(txHash);
          articleSummary = updatedArticle;
          renderArticleSupportCount(articleSummary, localSent);
        }
      );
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

