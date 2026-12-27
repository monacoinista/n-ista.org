/**
 * にすた史料編纂局 / Monacoin-ista Memorial Seeker (MMS)
 * 機密史料 (/classified/) 段階的黒塗り自動解除カウントダウン
 * - localStorage("mms_clearance_granted_at") を基準に 5 段階で自動解除
 * - requestAnimationFrame による小数点以下 2 桁の高速カウントダウン
 * - デバッグ用クエリ ?debug_sec=<秒数> で現在時刻に加算して確認可能
 */

document.addEventListener("DOMContentLoaded", () => {
  initClassifiedCountdown();
});

function initClassifiedCountdown() {
  const CLEARANCE_STORAGE_KEY = "mms_clearance_granted_at";
  const redactedEls = Array.from(document.querySelectorAll(".redacted[data-unlock-sec]"));
  if (!redactedEls.length) return;

  const params = new URLSearchParams(window.location.search);
  const debugRaw = params.get("debug_sec");
  const parsedDebug = debugRaw !== null && debugRaw.trim() !== "" ? Number(debugRaw) : NaN;
  const debugSec = Number.isFinite(parsedDebug) && parsedDebug >= 0 ? parsedDebug : null;

  const debugBadgeEl = document.querySelector("[data-clearance-debug]");
  const statusEl = document.querySelector("[data-clearance-status]");
  const grantedEl = document.querySelector("[data-clearance-granted]");
  const tierEls = Array.from(document.querySelectorAll(".classified-tier[data-tier]"));

  if (debugSec !== null && debugBadgeEl) {
    debugBadgeEl.textContent = `DEBUG: +${debugSec.toLocaleString("en-US")}s`;
    debugBadgeEl.classList.add("is-active");
  }

  // Wrap existing content and overlay countdown timer directly inside each redaction bar
  const items = redactedEls.map((el) => {
    const unlockSec = Number(el.getAttribute("data-unlock-sec")) || 0;
    let textWrap = el.querySelector(":scope > .redacted__text");
    if (!textWrap) {
      textWrap = document.createElement("span");
      textWrap.className = "redacted__text";
      while (el.firstChild) {
        textWrap.appendChild(el.firstChild);
      }
      el.appendChild(textWrap);
    }

    let timerEl = el.querySelector(":scope > .redacted-timer");
    if (!timerEl) {
      timerEl = document.createElement("span");
      timerEl.className = "redacted-timer";
      timerEl.setAttribute("aria-hidden", "true");
      el.appendChild(timerEl);
    }
    return { el, timerEl, unlockSec, revealed: false };
  });

  const readStoredGrantedAt = () => {
    try {
      const raw = window.localStorage ? localStorage.getItem(CLEARANCE_STORAGE_KEY) : null;
      const num = raw ? Number(raw) : NaN;
      return Number.isFinite(num) && num > 0 ? num : null;
    } catch (_err) {
      return null;
    }
  };

  const ensureStoredGrantedAt = () => {
    const existing = readStoredGrantedAt();
    if (existing) return existing;
    const now = Date.now();
    try {
      if (window.localStorage) localStorage.setItem(CLEARANCE_STORAGE_KEY, String(now));
    } catch (_err) {}
    return now;
  };

  const formatTimestamp = (ms) => {
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return "—";
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  const formatRemaining = (sec) => {
    const clamped = Math.max(0, sec);
    const totalWhole = Math.floor(clamped);
    const frac = Math.floor((clamped - totalWhole) * 100);
    const days = Math.floor(totalWhole / 86400);
    const hours = Math.floor((totalWhole % 86400) / 3600);
    const minutes = Math.floor((totalWhole % 3600) / 60);
    const seconds = totalWhole % 60;
    const pad2 = (n) => String(n).padStart(2, "0");
    if (days > 0) {
      return `${days}日${pad2(hours)}時間${pad2(minutes)}分${pad2(seconds)}.${pad2(frac)}秒`;
    }
    if (hours > 0) {
      return `${pad2(hours)}時間${pad2(minutes)}分${pad2(seconds)}.${pad2(frac)}秒`;
    }
    if (minutes > 0) {
      return `${pad2(minutes)}分${pad2(seconds)}.${pad2(frac)}秒`;
    }
    return `${pad2(seconds)}.${pad2(frac)}秒`;
  };

  let rafId = null;
  let debugBaseMs = null;

  const stopLoop = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const updateTierChips = (unlockedTiers) => {
    tierEls.forEach((chip) => {
      const tier = Number(chip.getAttribute("data-tier"));
      if (unlockedTiers.has(tier)) {
        chip.classList.add("is-unlocked");
      } else {
        chip.classList.remove("is-unlocked");
      }
    });
  };

  const tick = () => {
    const verified = document.body.classList.contains("is-mpurse-verified");
    const isDebugActive = debugSec !== null;

    if (!verified && !isDebugActive) {
      items.forEach((item) => {
        item.revealed = false;
        item.el.classList.remove("is-revealed");
        item.timerEl.classList.remove("is-hidden");
        item.timerEl.textContent = `[要認証 / ${formatRemaining(item.unlockSec)}]`;
      });
      if (statusEl) {
        statusEl.textContent = `未認証（全 ${items.length} 件 検閲中）`;
      }
      if (grantedEl) {
        const stored = readStoredGrantedAt();
        grantedEl.textContent = stored ? formatTimestamp(stored) : "未記録";
      }
      updateTierChips(new Set());
      stopLoop();
      return;
    }

    let grantedAt = readStoredGrantedAt();
    if (!grantedAt) {
      if (verified) {
        grantedAt = ensureStoredGrantedAt();
      } else {
        if (debugBaseMs === null) debugBaseMs = Date.now();
        grantedAt = debugBaseMs;
      }
    }

    if (grantedEl) {
      grantedEl.textContent = readStoredGrantedAt()
        ? formatTimestamp(grantedAt)
        : `未記録（DEBUG基準 ${formatTimestamp(grantedAt)}）`;
    }

    const effectiveNow = Date.now() + (isDebugActive ? debugSec * 1000 : 0);
    const elapsedSec = Math.max(0, (effectiveNow - grantedAt) / 1000);

    let hasPending = false;
    let unlockedCount = 0;
    const unlockedTiers = new Set();

    items.forEach((item) => {
      const remaining = item.unlockSec - elapsedSec;
      if (remaining <= 0) {
        if (!item.revealed) {
          item.el.classList.add("is-revealed");
          item.timerEl.classList.add("is-hidden");
          item.revealed = true;
        }
        unlockedCount += 1;
        unlockedTiers.add(item.unlockSec);
      } else {
        hasPending = true;
        if (item.revealed) {
          item.el.classList.remove("is-revealed");
          item.timerEl.classList.remove("is-hidden");
          item.revealed = false;
        }
        item.timerEl.textContent = `[開示まで ${formatRemaining(remaining)}]`;
      }
    });

    updateTierChips(unlockedTiers);

    if (statusEl) {
      if (unlockedCount === items.length) {
        statusEl.textContent = `全件開示完了（${unlockedCount} / ${items.length}）`;
      } else {
        statusEl.textContent = `段階的開示中（${unlockedCount} / ${items.length} 解除済）`;
      }
    }

    if (hasPending) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  };

  const startLoop = () => {
    stopLoop();
    tick();
  };

  document.addEventListener("mms:wallet-state-change", () => {
    startLoop();
  });

  startLoop();
}
