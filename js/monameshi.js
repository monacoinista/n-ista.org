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
      const out = (document.cookie || "").match(/(?:^|;\s*)mms_wallet_out=([^;]+)/);
      if (out && decodeURIComponent(out[1]).trim() === "1") {
        try { sessionStorage.removeItem("mms_mpurse_addr"); } catch (_err) {}
        return "";
      }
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

  function isSameEpisode(a, b) {
    if (!a || !b) return false;
    const aId = String(a.id || "").trim();
    const bId = String(b.id || "").trim();
    if (aId && bId && aId === bId) return true;
    const aEp = String(a.ep || "").trim();
    const bEp = String(b.ep || "").trim();
    if (aEp && bEp && aEp === bEp) return true;
    return false;
  }

  function buildUnifiedEpisodes(publicStories, gasData) {
    const archiveList = Array.isArray(gasData && gasData.archiveList) ? gasData.archiveList : [];
    const episodes = [];
    const findIndex = (cand) => episodes.findIndex((e) => isSameEpisode(e, cand));

    const upsertPublicEpisode = (item) => {
      if (!item) return;
      const idx = findIndex(item);
      if (idx >= 0) {
        episodes[idx] = {
          ...episodes[idx],
          ...item,
          body: item.body || item.text || item.content || episodes[idx].body || "",
          archiveUrl: episodes[idx].archiveUrl || item.archiveUrl || "",
          isEarlyAccess: false,
          locked: false,
        };
      } else {
        episodes.push({
          ...item,
          isEarlyAccess: false,
          locked: false,
        });
      }
    };

    for (const p of Array.isArray(publicStories) ? publicStories : []) {
      upsertPublicEpisode(p);
    }

    const loggedIn = Boolean(gasData && gasData.ok && !gasData.loginRequired);
    if (loggedIn) {
      const stories = Array.isArray(gasData.publishedStories)
        ? [...gasData.publishedStories]
        : Array.isArray(gasData.stories)
          ? [...gasData.stories]
          : [];
      const latestItem = gasData.latest || gasData.story || null;
      if (latestItem && !stories.some((x) => isSameEpisode(x, latestItem))) {
        stories.push(latestItem);
      }
      const effectiveLatest = latestItem || (stories.length ? stories[stories.length - 1] : null);
      for (const s of stories) {
        if (!s) continue;
        const isLatest = Boolean(effectiveLatest && isSameEpisode(s, effectiveLatest));
        // 先読みは「現在公開中の最新1話」のみ。それ以前の公開済みエピソードは自動的に一般公開扱い
        const isPub = !isLatest || isEpisodeInArchive(s, archiveList, publicStories);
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
    } else {
      const gasPublicStories = Array.isArray(gasData && gasData.publicStories)
        ? gasData.publicStories
        : [];
      for (const p of gasPublicStories) {
        upsertPublicEpisode(p);
      }
      if (gasData && gasData.teaser && gasData.teaser.title) {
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

  function resolveEpisodeImage(s) {
    if (!s) return null;
    if (s.id === "ep00" || /第0話|プロローグ/.test(`${s.ep || ""} ${s.title || ""}`)) {
      return {
        src: "../assets/monameshi/monameshi_cover_ep00.jpg",
        alt: `第0話 ${String(s.title || "プロローグ＆案内編")}`,
      };
    }
    const arcNum = getEpisodeArcNumber(s);
    return {
      src: `../assets/monameshi/monameshi_cover_arc${arcNum}.jpg`,
      alt: `第${arcNum}編 ${String(s.title || s.ep || "挿絵")}`,
    };
  }

  function getEpisodeArcNumber(item) {
    if (!item) return 1;
    const epStr = String(item.ep || "");
    const m = epStr.match(/第([1-5])編/);
    if (m) return Number(m[1]);
    if (item.id === "ep00" || /第0話|プロローグ/.test(`${epStr} ${item.title || ""}`)) {
      return 0;
    }
    return 1;
  }

  const SITE_MONAMESHI_BASE = "https://n-ista.org/monameshi";
  let selectedArc = 1;
  let currentEpisodes = [];
  let currentNext = null;
  let currentLoggedIn = false;
  let activeEpId = (() => {
    try {
      const raw = new URLSearchParams(window.location.search).get("ep") || "";
      return raw.trim();
    } catch (_err) {
      return "";
    }
  })();
  let hasHandledInitialDeepLink = false;

  function syncEpisodeQueryParam(epId) {
    if (!epId) return;
    activeEpId = String(epId);
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.get("ep") !== activeEpId) {
        url.searchParams.set("ep", activeEpId);
        window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
      }
    } catch (_err) {}
  }

  function buildEpisodeShareUrl(ep) {
    const id = ep && ep.id ? String(ep.id).trim() : "";
    if (id && /^ep\d+$/i.test(id)) {
      return `${SITE_MONAMESHI_BASE}/${encodeURIComponent(id)}/`;
    }
    return `${SITE_MONAMESHI_BASE}/`;
  }

  function buildEpisodeTweetIntent(ep, shareUrl) {
    const epLabel = ep && ep.ep ? `${ep.ep}「${ep.title || ""}」` : `「${(ep && ep.title) || ""}」`;
    const suffix = ep && ep.isEarlyAccess ? "（ウォレット連携で先読み公開中）" : "";
    const text = `『もなめし年代記』${epLabel}${suffix}\n#もなめし年代記 #モナコイン`;
    return `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl)}`;
  }

  function copyTextToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise((resolve, reject) => {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function updateArcCoverStates(episodes) {
    document.querySelectorAll("[data-arc-select]").forEach((btn) => {
      const arcNum = Number(btn.getAttribute("data-arc-select"));
      const isActive = arcNum === selectedArc;
      btn.classList.toggle("is-active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
      const stateEl = btn.querySelector("[data-arc-state]");
      const arcEps = (episodes || []).filter((e) => getEpisodeArcNumber(e) === arcNum);
      btn.classList.toggle("is-unreleased", arcEps.length === 0);
      if (stateEl) {
        if (arcNum === 0) {
          stateEl.textContent = arcEps.length > 0 ? "第0話（公開中）" : "第0話（未公開）";
        } else if (arcEps.length > 0) {
          const hasEarly = arcEps.some((e) => e.isEarlyAccess);
          stateEl.textContent = hasEarly
            ? `第${arcNum}編（${arcEps.length}話・先読みあり）`
            : `第${arcNum}編（${arcEps.length}話）`;
        } else {
          stateEl.textContent = `第${arcNum}編（未公開）`;
        }
      }
    });
  }

  function renderArc(arcNum, shouldScroll = false, preferredEpId = "") {
    selectedArc = Number.isInteger(arcNum) && arcNum >= 0 ? arcNum : 1;
    updateArcCoverStates(currentEpisodes);

    const arcEpisodes = currentEpisodes.filter((e) => getEpisodeArcNumber(e) === selectedArc);
    const scrollTarget = document.getElementById("monameshi-stories") || elRoot;

    if (!arcEpisodes.length) {
      elRoot.innerHTML = `
        <div class="monameshi-ep-list">
          <button type="button" class="monameshi-ep-btn is-active"><span>第${selectedArc}編・第1話</span><span class="monameshi-badge">未公開</span></button>
        </div>
        <article>
          <div class="monameshi-ep-meta">
            <span class="monameshi-badge">未公開・検閲中</span>
            <span>第${selectedArc}編</span>
          </div>
          <h3 style="margin:0 0 16px;font-size:1.3rem;">第${selectedArc}編「<span class="monameshi-redact-inline">████████████</span>」</h3>
          <figure class="monameshi-story-figure monameshi-story-figure--unreleased">
            <img src="../assets/monameshi/monameshi_cover_arc${selectedArc}.jpg" alt="第${selectedArc}編カバー（未公開）" loading="lazy">
            <figcaption class="monameshi-story-figure__cap">ARC 0${selectedArc} — 未公開アーカイブ（検閲中）</figcaption>
          </figure>
          <div class="monameshi-redact-block" aria-label="未公開のため黒塗り中">
            <p><span class="monameshi-redact-inline">████████████████████████████████████████████</span> <span class="monameshi-redact-inline">██████████████████████████</span></p>
            <p><span class="monameshi-redact-inline">████████████████████████████████████</span> <span class="monameshi-redact-inline">██████████████████████████████████████</span> <span class="monameshi-redact-inline">██████████████</span></p>
            <p><span class="monameshi-redact-inline">████████████████████████████████████████</span> <span class="monameshi-redact-inline">██████████████████████</span></p>
          </div>
          <p class="archive-note" style="margin:16px 0;">
            ※ 第${selectedArc}編の本編は未公開のため、現在は全文が黒塗り（検閲状態）です。公開開始と同時に順次開示されます。
          </p>
          <button type="button" class="btn btn--outline btn--sm" data-back-arc1>第1編へ戻る</button>
        </article>
      `;
      const backBtn = elRoot.querySelector("[data-back-arc1]");
      if (backBtn) {
        backBtn.addEventListener("click", () => renderArc(1, false));
      }
      if (shouldScroll) {
        scrollTarget.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      return;
    }

    let initialIdx = 0;
    const matchedPrefIdx = preferredEpId
      ? arcEpisodes.findIndex((e) => e && String(e.id || "").toLowerCase() === String(preferredEpId).toLowerCase())
      : -1;
    if (matchedPrefIdx >= 0) {
      initialIdx = matchedPrefIdx;
    } else if (currentLoggedIn) {
      initialIdx = arcEpisodes.length - 1;
    } else {
      for (let i = arcEpisodes.length - 1; i >= 0; i--) {
        if (!arcEpisodes[i].locked) {
          initialIdx = i;
          break;
        }
      }
    }

    const showEpisode = (idx, syncUrl = true) => {
      const s = arcEpisodes[idx] || arcEpisodes[0];
      if (syncUrl && s && s.id) {
        syncEpisodeQueryParam(s.id);
      }
      const buttonsHtml = arcEpisodes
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
        currentNext && currentNext.title
          ? `<p class="mono" style="font-size:0.76rem;color:var(--color-accent);margin:14px 0 0;">次回予定：${escapeHtml(currentNext.ep || "")}「${escapeHtml(currentNext.title)}」（${escapeHtml(currentNext.publishDate || "")}）</p>`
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
        `;
      }

      const imgInfo = resolveEpisodeImage(s);
      let figureHtml = "";
      if (imgInfo && imgInfo.src) {
        const capHtml =
          s.cardName && s.cardUrl
            ? `<figcaption class="monameshi-story-figure__cap">関連モナカード：<a href="${escapeHtml(s.cardUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.cardName)}</a></figcaption>`
            : s.cardName
              ? `<figcaption class="monameshi-story-figure__cap">関連モナカード：${escapeHtml(s.cardName)}</figcaption>`
              : "";
        figureHtml = `
          <figure class="monameshi-story-figure">
            <img src="${escapeHtml(imgInfo.src)}" alt="${escapeHtml(imgInfo.alt)}" loading="lazy">
            ${capHtml}
          </figure>
        `;
      }

      const prevEp = idx > 0 ? arcEpisodes[idx - 1] : null;
      const nextEp = idx < arcEpisodes.length - 1 ? arcEpisodes[idx + 1] : null;
      const hasPrevArc =
        selectedArc > 0 && currentEpisodes.some((e) => getEpisodeArcNumber(e) === selectedArc - 1);
      const hasNextArc =
        selectedArc < 5 && currentEpisodes.some((e) => getEpisodeArcNumber(e) === selectedArc + 1);
      const prevBtnHtml = prevEp
        ? `<button type="button" class="btn btn--outline btn--sm" data-ep-nav="${idx - 1}">&larr; 前の話（${escapeHtml(prevEp.ep || `第${idx}話`)}）</button>`
        : hasPrevArc
          ? `<button type="button" class="btn btn--outline btn--sm" data-prev-arc="${selectedArc - 1}">&larr; ${selectedArc === 1 ? "第0話（プロローグ）へ" : `第${selectedArc - 1}編へ`}</button>`
          : "";
      const nextBtnHtml = nextEp
        ? `<button type="button" class="btn btn--primary btn--sm monameshi-ep-pager__next" data-ep-nav="${idx + 1}"><span>次の話へ（${escapeHtml(nextEp.ep || `第${idx + 2}話`)}） &rarr;</span>${nextEp.isEarlyAccess ? '<span class="monameshi-badge monameshi-badge--early">先読み</span>' : ""}</button>`
        : hasNextArc
          ? `<button type="button" class="btn btn--outline btn--sm monameshi-ep-pager__next" data-next-arc="${selectedArc + 1}">第${selectedArc + 1}編へ &rarr;</button>`
          : currentNext && currentNext.ep
            ? `<span class="mono monameshi-ep-pager__upcoming">次回：${escapeHtml(currentNext.ep)}${currentNext.publishDate ? `（${escapeHtml(currentNext.publishDate)} 公開予定）` : ""}</span>`
            : "";
      const pagerHtml =
        prevBtnHtml || nextBtnHtml
          ? `<nav class="monameshi-ep-pager" aria-label="エピソード移動">${prevBtnHtml}${nextBtnHtml}</nav>`
          : "";

      const shareUrl = buildEpisodeShareUrl(s);
      const tweetHref = buildEpisodeTweetIntent(s, shareUrl);
      const shareBarHtml = `
        <div class="monameshi-ep-share" aria-label="この話を共有">
          <span class="monameshi-ep-share__url" title="${escapeHtml(shareUrl)}">${escapeHtml(shareUrl)}</span>
          <div class="monameshi-ep-share__actions">
            <a href="${escapeHtml(tweetHref)}" target="_blank" rel="noopener noreferrer" class="btn btn--primary btn--sm">X でこの話を共有</a>
            <button type="button" class="btn btn--outline btn--sm" data-copy-ep-url="${escapeHtml(shareUrl)}">URLをコピー</button>
          </div>
        </div>
      `;

      elRoot.innerHTML = `
        <div class="monameshi-ep-list">${buttonsHtml}</div>
        <article>
          <div class="monameshi-ep-meta">${metaParts}</div>
          <h3 style="margin:0 0 16px;font-size:1.3rem;">${escapeHtml(s.title || "")}</h3>
          ${figureHtml}
          ${bodySection}
          ${shareBarHtml}
          ${pagerHtml}
        </article>
      `;

      elRoot.querySelectorAll("[data-ep-idx]").forEach((btn) => {
        btn.addEventListener("click", () => showEpisode(Number(btn.getAttribute("data-ep-idx")), true));
      });
      elRoot.querySelectorAll("[data-ep-nav]").forEach((btn) => {
        btn.addEventListener("click", () => {
          showEpisode(Number(btn.getAttribute("data-ep-nav")), true);
          scrollTarget.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
      const copyBtn = elRoot.querySelector("[data-copy-ep-url]");
      if (copyBtn) {
        copyBtn.addEventListener("click", () => {
          const urlToCopy = copyBtn.getAttribute("data-copy-ep-url") || shareUrl;
          copyTextToClipboard(urlToCopy)
            .then(() => {
              const prev = copyBtn.textContent;
              copyBtn.textContent = "コピーしました";
              setTimeout(() => {
                copyBtn.textContent = prev || "URLをコピー";
              }, 1800);
            })
            .catch(() => {
              copyBtn.textContent = "コピー失敗";
            });
        });
      }
      const prevArcBtn = elRoot.querySelector("[data-prev-arc]");
      if (prevArcBtn) {
        prevArcBtn.addEventListener("click", () => {
          renderArc(Number(prevArcBtn.getAttribute("data-prev-arc")), true);
        });
      }
      const nextArcBtn = elRoot.querySelector("[data-next-arc]");
      if (nextArcBtn) {
        nextArcBtn.addEventListener("click", () => {
          renderArc(Number(nextArcBtn.getAttribute("data-next-arc")), true);
        });
      }
      const openBtn = elRoot.querySelector("[data-open-wallet-modal]");
      if (openBtn) {
        openBtn.addEventListener("click", () => {
          const modal = document.getElementById("agent-mode-modal");
          if (modal) modal.classList.add("is-open");
        });
      }
    };

    showEpisode(initialIdx, Boolean(preferredEpId));
    if (shouldScroll) {
      scrollTarget.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  async function loadStories() {
    const addr = getSavedAddr();
    elRoot.innerHTML = `<p class="mono" style="font-size:0.82rem;color:var(--color-secondary);margin:0;">アーカイブを読み込み中...</p>`;

    const [publicStories, gasData] = await Promise.all([
      fetch(PUBLIC_STORIES_URL, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : []))
        .then((d) => (Array.isArray(d) ? d : []))
        .catch(() => []),
      fetch(`${GAS_API_URL}?action=monameshi_story&address=${encodeURIComponent(addr)}&_t=${Date.now()}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch((err) => {
          console.warn("[monameshi] GAS fetch failed:", err);
          return null;
        }),
    ]);

    const { episodes, loggedIn } = buildUnifiedEpisodes(publicStories, gasData);
    currentEpisodes = episodes;
    currentLoggedIn = loggedIn;
    currentNext =
      (gasData && gasData.nextSchedule) ||
      (gasData && gasData.teaser && gasData.teaser.nextSchedule) ||
      null;

    if (!episodes.length) {
      updateArcCoverStates([]);
      elRoot.innerHTML = `<p style="margin:0;color:var(--color-secondary);">表示できる本編データが取得できませんでした。しばらくしてから再読み込みしてください。</p>`;
      return;
    }

    let targetArc = selectedArc;
    let targetEpId = activeEpId;
    let shouldScrollToStory = false;

    if (targetEpId) {
      const matched = episodes.find(
        (e) => e && String(e.id || "").toLowerCase() === String(targetEpId).toLowerCase()
      );
      if (matched) {
        targetArc = getEpisodeArcNumber(matched);
        if (!hasHandledInitialDeepLink) {
          shouldScrollToStory = true;
        }
      } else {
        const numMatch = String(targetEpId).match(/^ep(\d+)$/i);
        if (numMatch) {
          const epNum = Number(numMatch[1]);
          if (epNum >= 1 && epNum <= 25) {
            targetArc = Math.min(5, Math.max(1, Math.ceil(epNum / 5)));
          }
        }
        targetEpId = "";
      }
      hasHandledInitialDeepLink = true;
    }

    renderArc(targetArc, shouldScrollToStory, targetEpId);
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
    document.querySelectorAll("[data-arc-select]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const arcNum = Number(btn.getAttribute("data-arc-select"));
        if (arcNum >= 0 && arcNum <= 5) {
          renderArc(arcNum, true);
        }
      });
    });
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
