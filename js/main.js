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
  const shareUrl = window.location.href;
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

function ensureAgentModal() {
  let modal = document.getElementById("agent-mode-modal");
  if (modal) return modal;

  modal = document.createElement("div");
  modal.id = "agent-mode-modal";
  modal.className = "agent-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "agent-modal-title");
  modal.innerHTML = `
    <div class="agent-modal__dialog">
      <p class="agent-modal__eyebrow">MMS / ACCESS CONTROL</p>
      <h2 id="agent-modal-title" class="agent-modal__title">ウォレット連携（黒塗り解除）</h2>
      <div class="agent-modal__body">
        <p style="margin: 0 0 10px;">
          サイト内の過去組織名・旧ロゴ・年代・追伸・ブロック高などの黒塗り（検閲）箇所を解除して閲覧できるモードです。
        </p>
        <p style="margin: 0 0 12px; font-size: 0.84rem; padding: 10px 12px; background-color: var(--color-surface); border-left: 2px solid var(--color-primary);">
          ※ この黒塗りは<strong>「史料編纂局」の世界観を楽しむための演出（ジョーク）</strong>です。Mpurse / Monakeys を連携しても、<strong>送金・秘密鍵の取得・外部サーバーへの情報送信や保存は一切行いません</strong>。ブラウザ上で公開アドレスの確認のみを行い、安心してご利用いただけます。
        </p>
        <p style="margin: 0; font-weight: 700; color: var(--color-primary);">移行方法：</p>
        <ul>
          <li>ブラウザ拡張機能 <strong>Mpurse</strong> または <strong>Monakeys</strong> を導入した状態で、下の認証ボタンを押してください。</li>
          <li>接続が承認されると、現在のブラウザセッション中（閉じるとリセット）に黒塗りが解除され、<code>n-ista.org</code> と <code>portal.n-ista.org</code> 間で連携状態が引き継がれます（セッションCookie <code>mms_wallet</code> 使用）。</li>
        </ul>
      </div>
      <p class="agent-modal__status">状態: <span data-mpurse-status>黒塗り中（未認証）</span> <span data-mpurse-addr></span></p>
      <div class="agent-modal__actions">
        <button type="button" class="btn btn--primary btn--sm" data-mpurse-login>Mpurse / Monakeys で解除</button>
        <button type="button" class="btn btn--outline btn--sm" data-mpurse-logout style="display: none;">通常表示（再検閲）に戻す</button>
        <button type="button" class="btn btn--outline btn--sm" data-agent-close>閉じる</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);

  const closeModal = () => modal.classList.remove("is-open");
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  modal.querySelector("[data-agent-close]").addEventListener("click", closeModal);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeModal();
  });

  return modal;
}

function initMpurseRedaction() {
  const modal = ensureAgentModal();

  // Inject 「ウォレット連携」 button into header nav if not already present
  const nav = document.querySelector(".site-nav");
  if (nav && !nav.querySelector("[data-agent-open]")) {
    const navBtn = document.createElement("button");
    navBtn.type = "button";
    navBtn.className = "nav-agent-btn";
    navBtn.setAttribute("data-agent-open", "");
    navBtn.textContent = "ウォレット連携";
    nav.appendChild(navBtn);
  }

  document.querySelectorAll("[data-agent-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const toggle = document.querySelector(".nav-toggle");
      const siteNav = document.querySelector(".site-nav");
      if (toggle && siteNav) {
        toggle.setAttribute("aria-expanded", "false");
        toggle.setAttribute("aria-label", "メニューを開く");
        siteNav.classList.remove("is-open");
      }
      modal.classList.add("is-open");
    });
  });

  const loginBtns = document.querySelectorAll("[data-mpurse-login]");
  const logoutBtns = document.querySelectorAll("[data-mpurse-logout]");
  const addrEls = document.querySelectorAll("[data-mpurse-addr]");
  const statusEls = document.querySelectorAll("[data-mpurse-status]");
  const navAgentBtns = document.querySelectorAll("[data-agent-open]");

  const applyState = (addr) => {
    const shortAddr = addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";
    if (addr) {
      document.body.classList.add("is-mpurse-verified");
      loginBtns.forEach((b) => (b.style.display = "none"));
      logoutBtns.forEach((b) => (b.style.display = "inline-flex"));
      addrEls.forEach((el) => (el.textContent = `(${shortAddr})`));
      statusEls.forEach((el) => (el.textContent = "黒塗り解除済み"));
      navAgentBtns.forEach((b) => (b.textContent = "ウォレット連携済"));
    } else {
      document.body.classList.remove("is-mpurse-verified");
      loginBtns.forEach((b) => (b.style.display = "inline-flex"));
      logoutBtns.forEach((b) => (b.style.display = "none"));
      addrEls.forEach((el) => (el.textContent = ""));
      statusEls.forEach((el) => (el.textContent = "黒塗り中（未認証）"));
      navAgentBtns.forEach((b) => (b.textContent = "ウォレット連携"));
    }
  };

  // Restore from shared *.n-ista.org session cookie or sessionStorage
  const saved = readWalletState();
  if (saved) applyState(saved);

  loginBtns.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const mpurseProvider = window.mpurse && typeof window.mpurse.getAddress === "function" ? window.mpurse : null;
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
          addr = await mpurseProvider.getAddress();
          walletName = "Mpurse";
        } else if (monakeysProvider) {
          if (typeof monakeysProvider.getAddress === "function") {
            addr = await monakeysProvider.getAddress();
          } else {
            const res = await monakeysProvider.enable();
            addr = Array.isArray(res) ? res[0] : String(res || "");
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
    btn.addEventListener("click", () => {
      clearWalletState();
      applyState("");
      showToast("再検閲（黒塗り）状態に戻しました");
    });
  });
}
