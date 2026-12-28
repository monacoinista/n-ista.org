/**
 * もなめし年代記 アーカイブ (/monameshi/) 動的リーダー & 本編取得スクリプト
 * - GAS_API_URL (?action=monameshi_story) から最新話ティーザー・本編・もなとーく公開アーカイブを取得
 * - ウォレット連携済み (mms_wallet Cookie / sessionStorage) の場合のみ最新話本編を表示
 */
(function () {
  const GAS_API_URL =
    "https://script.google.com/macros/s/AKfycbz3mA7vy5xVjY6789870DnpZhR0-IfaOujjy19RN7fzN3JYSYLB_65zSuY9Gy68P-iHOg/exec";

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

  function renderArchiveLinks(list) {
    if (!Array.isArray(list) || !list.length) return "";
    const items = list
      .map(
        (it) =>
          `<li><a href="${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">${escapeHtml(it.title)}</a> <span class="mono" style="font-size:0.74rem;color:var(--color-accent);">(${escapeHtml(it.ep || "もなとーく")})</span></li>`
      )
      .join("\n");
    return `<div style="margin-top:20px;padding-top:16px;border-top:1px solid var(--rule-light);">
      <p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:0 0 8px;">公開済みアーカイブ（ログイン不要・もなとーく）</p>
      <ul style="margin:0;padding-left:1.3em;line-height:1.9;">${items}</ul>
    </div>`;
  }

  async function loadStories() {
    const addr = getSavedAddr();
    elRoot.innerHTML = `<p class="mono" style="font-size:0.82rem;color:var(--color-secondary);margin:0;">アーカイブを読み込み中...</p>`;
    try {
      const res = await fetch(`${GAS_API_URL}?action=monameshi_story&address=${encodeURIComponent(addr)}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.loginRequired || !data.ok) {
        const t = data.teaser || {};
        const next = data.nextSchedule || t.nextSchedule || null;
        elRoot.innerHTML = `
          <div>
            ${
              t.title
                ? `<p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:0 0 6px;">${escapeHtml(t.ep || "最新話")} / ${escapeHtml(t.publishDate || "")}</p>
                   <h3 style="margin:0 0 12px;font-size:1.22rem;">${escapeHtml(t.title)}</h3>
                   <p style="margin:0 0 14px;color:var(--color-secondary);">${escapeHtml(t.excerpt || "")}</p>`
                : ""
            }
            <p class="archive-note" style="margin:12px 0;">
              <strong>先行公開中</strong>最新話の本編全文はウォレット連携（Mpurse / Monakeys）後にこの場で閲覧できます。ログインなしで読む場合は下の「もなとーく」公開アーカイブをご利用ください。
            </p>
            <div style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px;">
              <button type="button" class="btn btn--primary btn--sm" data-open-wallet-modal>ウォレット連携して本編を読む</button>
              <a href="https://monatalk.com/article.php?id=49" class="btn btn--outline btn--sm" target="_blank" rel="noopener noreferrer">もなとーくで読む</a>
            </div>
            ${
              next && next.title
                ? `<p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:14px 0 0;">次回予定：${escapeHtml(next.ep || "")}「${escapeHtml(next.title)}」（${escapeHtml(next.publishDate || "")}）</p>`
                : ""
            }
            ${renderArchiveLinks(data.archiveList)}
          </div>
        `;
        const openBtn = elRoot.querySelector("[data-open-wallet-modal]");
        if (openBtn) {
          openBtn.addEventListener("click", () => {
            const modal = document.getElementById("agent-mode-modal");
            if (modal) modal.classList.add("is-open");
          });
        }
        return;
      }

      // Logged-in state: show episode selector & full text
      const stories = Array.isArray(data.stories)
        ? data.stories
        : data.story
          ? [data.story]
          : [];
      if (!stories.length) {
        elRoot.innerHTML = `<p style="margin:0;color:var(--color-secondary);">表示できる本編データがありませんでした。</p>${renderArchiveLinks(data.archiveList)}`;
        return;
      }

      const showEpisode = (idx) => {
        const s = stories[idx] || stories[0];
        const buttonsHtml = stories
          .map(
            (item, i) =>
              `<button type="button" class="tip-preset-btn${i === idx ? " is-active" : ""}" data-ep-idx="${i}">${escapeHtml(item.ep || `第${i + 1}話`)}</button>`
          )
          .join("");
        elRoot.innerHTML = `
          <div class="monameshi-ep-list">${buttonsHtml}</div>
          <article>
            <p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:0 0 6px;">${escapeHtml(s.ep || "")}${s.publishDate ? ` / ${escapeHtml(s.publishDate)}` : ""}${s.company ? ` / ${escapeHtml(s.company)}` : ""}</p>
            <h3 style="margin:0 0 16px;font-size:1.3rem;">${escapeHtml(s.title || "")}</h3>
            <div style="color:var(--color-secondary);line-height:1.95;">${renderStoryParagraphs(s.body || s.text || s.content || s.excerpt || "")}</div>
          </article>
          ${renderArchiveLinks(data.archiveList)}
        `;
        elRoot.querySelectorAll("[data-ep-idx]").forEach((btn) => {
          btn.addEventListener("click", () => showEpisode(Number(btn.getAttribute("data-ep-idx"))));
        });
      };

      showEpisode(0);
    } catch (err) {
      elRoot.innerHTML = `<p class="mono" style="font-size:0.82rem;color:var(--color-secondary);margin:0;">取得に失敗しました (${escapeHtml(err.message || err)})。<a href="https://monatalk.com/article.php?id=49" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;">もなとーく</a>でご覧いただけます。</p>`;
    }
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
        statusEl.textContent = "先にウォレット連携（Mpurse / Monakeys）を完了してください。";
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
    document.querySelectorAll("[data-mpurse-login], [data-mpurse-logout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTimeout(refreshFromStorage, 800);
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadStories();
    initLoreUnlock();
    // Reload when wallet login/logout completes
    document.querySelectorAll("[data-mpurse-login], [data-mpurse-logout]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTimeout(loadStories, 800);
      });
    });
  });
})();
