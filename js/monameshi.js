/**
 * もなめし年代記 アーカイブ (/monameshi/) 動的リーダー & 本編取得スクリプト
 * - data/monameshi-public.json の公開済みエピソードはログイン不要でそのまま閲覧可能
 * - GAS_API_URL (?action=monameshi_story) から最新話ティーザー・先読み本編・公開状態判定を取得
 * - ウォレット連携済み (mms_wallet Cookie / sessionStorage) の場合、未公開の最新話を「先読み」として解放
 */
(function () {
  const GAS_API_URL =
    "https://script.google.com/macros/s/AKfycbz3mA7vy5xVjY6789870DnpZhR0-IfaOujjy19RN7fzN3JYSYLB_65zSuY9Gy68P-iHOg/exec";
  const PUBLIC_STORIES_URL = "../data/monameshi-public.json";

  const elRoot = document.getElementById("monameshi-story-root");
  if (!elRoot) return;

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getSavedAddr() {
    try {
      const m = (document.cookie || "").match(/(?:^|;\s*)mms_wallet=([^;]+)/);
      if (m && m[1]) return decodeURIComponent(m[1]);
    } catch (_err) {}
    try {
      return sessionStorage.getItem("mms_mpurse_addr") || "";
    } catch (_err) {
      return "";
    }
  }

  function renderStoryParagraphs(text) {
    return String(text || "")
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
      .join("\n");
  }

  function isEpisodeInArchive(item, archiveList, publicList) {
    if (!item) return false;
    if (item.isPublic) return true;
    if (item.archiveUrl) return true;
    const itemId = String(item.id || "").trim();
    const itemEp = String(item.ep || "").trim();
    const itemTitle = String(item.title || "").trim();
    if (Array.isArray(publicList)) {
      for (const p of publicList) {
        if (!p) continue;
        if (itemId && p.id === itemId) return true;
        if (itemEp && p.ep === itemEp) return true;
        if (itemTitle && p.title === itemTitle) return true;
      }
    }
    if (Array.isArray(archiveList)) {
      for (const a of archiveList) {
        const at = String((a && a.title) || "");
        if (itemEp && at.includes(itemEp)) return true;
        if (itemTitle && at.includes(itemTitle)) return true;
      }
    }
    return false;
  }

  function buildUnifiedEpisodes(publicStories, gasData) {
    const archiveList = Array.isArray(gasData && gasData.archiveList) ? gasData.archiveList : [];
    const episodes = [];
    const findIndex = (cand) =>
      episodes.findIndex(
        (e) =>
          (cand.id && e.id === cand.id) ||
          (cand.ep && e.ep === cand.ep)
      );

    for (const p of Array.isArray(publicStories) ? publicStories : []) {
      if (!p) continue;
      episodes.push({
        ...p,
        isEarlyAccess: false,
        locked: false,
      });
    }

    const loggedIn = Boolean(gasData && gasData.ok && !gasData.loginRequired);
    if (loggedIn) {
      const stories = Array.isArray(gasData.stories)
        ? gasData.stories
        : gasData.story
          ? [gasData.story]
          : [];
      for (const s of stories) {
        if (!s) continue;
        const isPub = isEpisodeInArchive(s, archiveList, publicStories);
        const idx = findIndex(s);
        if (idx >= 0) {
          episodes[idx] = {
            ...episodes[idx],
            ...s,
            body: s.body || s.text || s.content || episodes[idx].body || "",
            archiveUrl: episodes[idx].archiveUrl || s.archiveUrl || "",
            isEarlyAccess: false,
            locked: false,
          };
        } else {
          episodes.push({
            ...s,
            isEarlyAccess: !isPub,
            locked: false,
          });
        }
      }
    } else if (gasData && gasData.teaser && gasData.teaser.title) {
      const t = gasData.teaser;
      const isPub = isEpisodeInArchive(t, archiveList, publicStories);
      if (findIndex(t) < 0 && !isPub) {
        episodes.push({
          ...t,
          isEarlyAccess: true,
          locked: true,
        });
      }
    }

    let initialIdx = 0;
    if (episodes.length) {
      if (loggedIn) {
        initialIdx = episodes.length - 1;
      } else {
        for (let i = episodes.length - 1; i >= 0; i--) {
          if (!episodes[i].locked) {
            initialIdx = i;
            break;
          }
        }
      }
    }
    return { episodes, initialIdx, archiveList, loggedIn };
  }

  async function loadStories() {
    const addr = getSavedAddr();
    elRoot.innerHTML = `<p class="mono" style="font-size:0.82rem;color:var(--color-secondary);margin:0;">アーカイブを読み込み中...</p>`;

    const [publicStories, gasData] = await Promise.all([
      fetch(PUBLIC_STORIES_URL, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => (Array.isArray(d) ? d : []))
        .catch(() => []),
      fetch(`${GAS_API_URL}?action=monameshi_story&address=${encodeURIComponent(addr)}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

    const { episodes, initialIdx, archiveList } = buildUnifiedEpisodes(publicStories, gasData);
    const next =
      (gasData && gasData.nextSchedule) ||
      (gasData && gasData.teaser && gasData.teaser.nextSchedule) ||
      null;

    if (!episodes.length) {
      elRoot.innerHTML = `<p style="margin:0;color:var(--color-secondary);">表示できる本編データが取得できませんでした。しばらくしてから再読み込みしてください。</p>`;
      return;
    }

    const showEpisode = (idx) => {
      const s = episodes[idx] || episodes[0];
      const buttonsHtml = episodes
        .map((item, i) => {
          const badge = item.isEarlyAccess
            ? `<span class="monameshi-badge monameshi-badge--early">先読み</span>`
            : "";
          return `<button type="button" class="monameshi-ep-btn${i === idx ? " is-active" : ""}" data-ep-idx="${i}"><span>${escapeHtml(item.ep || `第${i + 1}話`)}</span>${badge}</button>`;
        })
        .join("");

      const statusBadge = s.isEarlyAccess
        ? `<span class="monameshi-badge monameshi-badge--early">先読み</span><span>ウォレット連携・先行公開</span>`
        : `<span class="monameshi-badge">公開済み</span>`;
      const metaParts = [
        statusBadge,
        `<span>${escapeHtml(s.ep || "")}</span>`,
        s.publishDate ? `<span>${escapeHtml(s.publishDate)}</span>` : "",
        s.company ? `<span>${escapeHtml(s.company)}</span>` : "",
      ]
        .filter(Boolean)
        .join("");

      const nextHtml =
        next && next.title
          ? `<p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:14px 0 0;">次回予定：${escapeHtml(next.ep || "")}「${escapeHtml(next.title)}」（${escapeHtml(next.publishDate || "")}）</p>`
          : "";

      let bodySection = "";
      if (s.locked) {
        bodySection = `
          ${s.excerpt ? `<p style="margin:0 0 14px;color:var(--color-secondary);line-height:1.9;">${escapeHtml(s.excerpt)}</p>` : ""}
          <p class="archive-note" style="margin:12px 0;">
            <strong>先読み（先行公開中）</strong> このエピソードの全文はウォレット連携（Monakeys / Mpurse）後にこの場で閲覧できます。
          </p>
          <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px;">
            <button type="button" class="btn btn--primary btn--sm" data-open-wallet-modal>ウォレット連携して先読みを読む</button>
            <a href="https://monakeys.org/" class="btn btn--outline btn--sm" target="_blank" rel="noopener noreferrer">Monakeys を開く</a>
          </div>
          ${nextHtml}
        `;
      } else {
        const previewNote = s.nextPreview
          ? `<p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:18px 0 0;">${escapeHtml(s.nextPreview)}</p>`
          : "";
        bodySection = `
          <div style="color:var(--color-secondary);line-height:1.95;">${renderStoryParagraphs(s.body || s.text || s.content || s.excerpt || "")}</div>
          ${previewNote}
          ${nextHtml}
        `;
      }

      elRoot.innerHTML = `
        <div class="monameshi-ep-list">${buttonsHtml}</div>
        <article>
          <div class="monameshi-ep-meta">${metaParts}</div>
          <h3 style="margin:0 0 16px;font-size:1.3rem;">${escapeHtml(s.title || "")}</h3>
          ${bodySection}
        </article>
      `;

      elRoot.querySelectorAll("[data-ep-idx]").forEach((btn) => {
        btn.addEventListener("click", () => showEpisode(Number(btn.getAttribute("data-ep-idx"))));
      });
      const openBtn = elRoot.querySelector("[data-open-wallet-modal]");
      if (openBtn) {
        openBtn.addEventListener("click", () => {
          const modal = document.getElementById("agent-mode-modal");
          if (modal) modal.classList.add("is-open");
        });
      }
    };

    showEpisode(initialIdx);
  }

  function initLoreUnlock() {
    const statusEl = document.getElementById("lore-unlock-status");
    const btnSignArc1 = document.getElementById("btn-lore-sign-arc1");
    const btnRelock = document.getElementById("btn-lore-relock");
    const arc1Sections = document.querySelectorAll('.lore-section[data-lore-arc="1"]');
    if (!statusEl || !btnSignArc1 || !btnRelock) return;

    const storageKeyFor = (addr) => `mms_monameshi_arc1_${String(addr || "guest").trim()}`;

    const applyArc1State = (unlocked, noteText) => {
      arc1Sections.forEach((sec) => {
        sec.classList.toggle("is-lore-locked", !unlocked);
        const badge = sec.querySelector("[data-lore-badge]");
        if (badge) {
          badge.textContent = unlocked ? "第1編 解放済み" : "第1編 読了で解放";
          badge.classList.toggle("lore-badge--open", unlocked);
        }
      });
      btnSignArc1.style.display = unlocked ? "none" : "inline-flex";
      btnRelock.style.display = unlocked ? "inline-flex" : "none";
      if (noteText) statusEl.textContent = noteText;
      else statusEl.textContent = unlocked
        ? "状態：第1編 読了署名済み（第1編関連資料を解放中／深層資料は未解放）"
        : "状態：全項目を黒塗り中（未署名）";
    };

    const refreshFromStorage = () => {
      const addr = getSavedAddr();
      if (!addr) {
        applyArc1State(false);
        return;
      }
      try {
        const saved = localStorage.getItem(storageKeyFor(addr));
        applyArc1State(Boolean(saved));
      } catch (_err) {
        applyArc1State(false);
      }
    };

    btnSignArc1.addEventListener("click", async () => {
      const addr = getSavedAddr();
      if (!addr) {
        const modal = document.getElementById("agent-mode-modal");
        if (modal) modal.classList.add("is-open");
        statusEl.textContent = "先にウォレット連携（Monakeys / Mpurse）を完了してください。";
        return;
      }
      const provider = window.mpurse || window.pseudoMpurse;
      const signMsg = `MMS:MONAMESHI:ARC1:COMPLETED:${addr}`;
      btnSignArc1.disabled = true;
      try {
        let sig = "";
        if (provider && typeof provider.signMessage === "function") {
          statusEl.textContent = "ウォレットで読了メッセージの署名待ち...";
          sig = await provider.signMessage(signMsg);
        } else if (provider && typeof provider.request === "function") {
          statusEl.textContent = "ウォレットで読了メッセージの署名待ち...";
          const res = await provider.request({ method: "signMessage", params: [signMsg] });
          sig = typeof res === "string" ? res : JSON.stringify(res || "signed");
        } else {
          // Fallback if provider does not expose signMessage
          sig = `declared:${new Date().toISOString()}`;
        }
        if (sig) {
          try { localStorage.setItem(storageKeyFor(addr), String(sig).slice(0, 128)); } catch (_err) {}
          window.dispatchEvent(new CustomEvent("mms:monameshi-updated"));
          applyArc1State(true, "状態：第1編 読了署名を確認しました（第1編関連資料を解放中）");
        } else {
          statusEl.textContent = "署名がキャンセルされました。";
        }
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        statusEl.textContent = `署名を中断しました: ${msg}`;
      } finally {
        btnSignArc1.disabled = false;
      }
    });

    btnRelock.addEventListener("click", () => {
      const addr = getSavedAddr();
      if (addr) {
        try { localStorage.removeItem(storageKeyFor(addr)); } catch (_err) {}
        window.dispatchEvent(new CustomEvent("mms:monameshi-updated"));
      }
      applyArc1State(false, "状態：再検閲（全項目を黒塗り）に戻しました");
    });

    refreshFromStorage();
    window.addEventListener("mms:wallet-state-change", refreshFromStorage);
    document.querySelectorAll("[data-mpurse-login], [data-mpurse-logout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTimeout(refreshFromStorage, 800);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadStories();
    initLoreUnlock();
    window.addEventListener("mms:wallet-state-change", () => {
      loadStories();
    });
    // Reload fallback when wallet login/logout buttons are clicked
    document.querySelectorAll("[data-mpurse-login], [data-mpurse-logout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTimeout(loadStories, 800);
      });
    });
  });
})();
