/* ==========================================================================
   STUDIO LAS — PRZEWODNIK V6 EMBEDDED READER ENGINE
   Works for BOTH Variant A (52-page Full Local) & Variant B (Public Excerpt)
   Zero tracking · Zero external CDN · LocalStorage only
   ========================================================================== */
(function () {
  "use strict";

  const REDUCED_MOTION = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const SVG = {
    topo: `<svg class="sl-cover__topo" viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 90 Q100 40 200 85 T400 65" fill="none" stroke="currentColor" stroke-width="1"/>
      <path d="M0 112 Q100 62 200 107 T400 87" fill="none" stroke="currentColor" stroke-width="1"/>
      <path d="M0 134 Q100 84 200 129 T400 109" fill="none" stroke="currentColor" stroke-width="1"/>
      <path d="M0 156 Q100 106 200 151 T400 131" fill="none" stroke="currentColor" stroke-width="1"/>
    </svg>`,
    botanical: `<svg class="sl-cover__botanical" viewBox="0 0 180 240" fill="none" aria-hidden="true">
      <path d="M90 230 C88 180 86 120 92 20" stroke="#1E3B2C" stroke-width="1.4"/>
      <path d="M90 185 C65 170 42 156 28 134 C54 140 74 156 90 185Z" stroke="#1E3B2C" stroke-width="1.1"/>
      <path d="M90 160 C118 145 142 128 156 104 C128 112 106 130 90 160Z" stroke="#1E3B2C" stroke-width="1.1"/>
      <path d="M90 128 C66 112 48 92 38 68 C62 78 78 96 90 128Z" stroke="#1E3B2C" stroke-width="1.1"/>
      <path d="M91 96 C114 82 132 62 142 40 C118 50 102 68 91 96Z" stroke="#1E3B2C" stroke-width="1.1"/>
    </svg>`,
    backTopo: `<svg class="sl-back-cover__topo" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 30 Q90 5 190 40 T400 22" fill="none" stroke="#A7C4B1" stroke-width="0.9"/>
      <path d="M0 52 Q90 27 190 62 T400 44" fill="none" stroke="#A7C4B1" stroke-width="0.9"/>
      <path d="M0 74 Q90 49 190 84 T400 66" fill="none" stroke="#A7C4B1" stroke-width="0.9"/>
      <path d="M0 96 Q90 71 190 106 T400 88" fill="none" stroke="#A7C4B1" stroke-width="0.9"/>
    </svg>`,
    leafMark: `<svg width="24" height="20" viewBox="0 0 28 24" fill="none" aria-hidden="true">
      <path d="M3 21 C8 14 16 7 24 3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M11 14 C8 10 8 6 12 4 C14 7 14 11 11 14Z" stroke="currentColor" stroke-width="1.1"/>
      <path d="M16 10 C19 13 23 13 26 9 C22 7 18 7 16 10Z" stroke="currentColor" stroke-width="1.1"/>
    </svg>`
  };

  const RPE_EXPLAINER = {
    7: { rir: "około 3 powtórzeń w zapasie", desc: "Solidna, kontrolowana seria. Czujesz wyraźny wysiłek, ale ruch pozostaje pewny i zostawiasz orientacyjnie 3 powtórzenia w zapasie. To szacunek, nie test." },
    8: { rir: "około 2 powtórzeń w zapasie", desc: "Wyraźnie trudniejsza seria — w zapasie zostają orientacyjnie 2 powtórzenia. Tempo może naturalnie zwolnić przy ostatnich powtórzeniach." },
    9: { rir: "około 1 powtórzenia w zapasie", desc: "Bardzo wymagająca seria, w której orientacyjnie pozostałoby już tylko 1 powtórzenie w zapasie. Nie wymuszaj kolejnych powtórzeń." },
    10: { rir: "0 powtórzeń w zapasie", desc: "Brak dalszych powtórzeń do wykonania z zachowaniem kontroli. W Studio Las pamiętamy: RPE nie jest skalą bólu ani oceną zaangażowania." }
  };

  const state = {
    data: null,
    storagePrefix: "sl_pv6_",
    mode: "book",
    currentPage: 1,
    coverVariant: "forest",
    fontScale: 1,
    bookZoom: 1,
    bookmarks: [],
    pageFlip: null,
    bibMap: {},
    lastWidth: window.innerWidth,
    toastTimer: null
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  }
  function normPL(s) {
    return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function load(k, fb) { try { const r = localStorage.getItem(state.storagePrefix + k); return r ? JSON.parse(r) : fb; } catch (_) { return fb; } }
  function save(k, v) { try { localStorage.setItem(state.storagePrefix + k, JSON.stringify(v)); } catch (_) {} }
  function toast(msg) {
    const el = $("#slToast"); if (!el) return;
    el.textContent = msg; el.classList.add("is-visible");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => el.classList.remove("is-visible"), 2200);
  }

  function coverHTML(variant, d) {
    if (variant === "editorial") {
      return `<div class="sl-cover sl-cover--editorial">
        <img class="sl-cover__photo" src="przewodnik-v6/images/cover-editorial-forest.webp" alt="Autentyczna fotografia lasu Studio Las">
        <div class="sl-cover__scrim" aria-hidden="true"></div>
        <div class="sl-cover__content">
          <div class="sl-cover__top"><span class="sl-cover__brand">Studio Las</span><span class="sl-cover__issue">Wydanie 2026 · B5</span></div>
          <div>
            <div class="sl-cover__title"><span>Sztuka</span><span>dbania</span><span>o siebie</span></div>
            <p class="sl-cover__motto">${esc(d.motto)}</p>
            <div class="sl-cover__meta"><span>${esc(d.author.name)}</span><span>30 lekcji · 52 str.</span></div>
          </div>
        </div>
      </div>`;
    }
    if (variant === "paper") {
      return `<div class="sl-cover sl-cover--paper">
        <div class="sl-cover__border" aria-hidden="true"></div>${SVG.botanical}
        <div class="sl-cover__brand">Studio Las</div>
        <div class="sl-cover__center">
          <div class="sl-cover__title"><span>Sztuka</span><span>dbania</span><span>o siebie</span></div>
          <div class="sl-cover__rule" aria-hidden="true"></div>
          <p class="sl-cover__motto">${esc(d.motto)}</p>
        </div>
        <div class="sl-cover__footer">
          <div><div class="sl-cover__author">${esc(d.author.name)}</div><div class="sl-cover__edition">Przewodnik Studio Las · 2026</div></div>
          <div style="color:var(--accent-forest);">${SVG.leafMark}</div>
        </div>
      </div>`;
    }
    if (variant === "original") {
      return `<div class="sl-cover sl-cover--original">
        <img class="sl-cover__img" src="przewodnik-v6/images/cover-original-art.webp" alt="Oryginalna ilustracja okładkowa pilotażowego wydania Przewodnika Studio Las 2026">
        <div class="sl-cover__divider" aria-hidden="true"></div>
        <div style="display:flex;justify-content:space-between;align-items:center;"><span class="sl-cover__brand">Studio Las</span><span style="color:var(--accent-forest);">${SVG.leafMark}</span></div>
        <div class="sl-cover__title">Sztuka dbania o siebie</div>
        <div class="sl-cover__bottom">
          <p class="sl-cover__motto">${esc(d.motto)}</p>
          <div class="sl-cover__gold-rule" aria-hidden="true"></div>
          <div class="sl-cover__edition">PRZEWODNIK STUDIO LAS · 2026</div>
        </div>
      </div>`;
    }
    return `<div class="sl-cover sl-cover--forest">
      <div class="sl-cover__frame" aria-hidden="true"></div>${SVG.topo}
      <div class="sl-cover__brand">Studio Las</div>
      <div class="sl-cover__center">
        <div class="sl-cover__eyebrow">Przewodnik · 2026</div>
        <div class="sl-cover__title"><span>Sztuka</span><span>dbania</span><span>o siebie</span></div>
        <div class="sl-cover__rule" aria-hidden="true"></div>
        <p class="sl-cover__motto">${esc(d.motto)}</p>
      </div>
      <div class="sl-cover__footer">
        <div><div class="sl-cover__author">${esc(d.author.name)}</div><div class="sl-cover__edition">${d.variant === "public" ? "Fragment publiczny · 2026" : "Edycja pilotażowa · 52 str."}</div></div>
        <div style="color:var(--accent-gold);">${SVG.leafMark}</div>
      </div>
    </div>`;
  }

  function renderBookPage(p) {
    const head = (r) => `<div class="sl-running-head"><span>STUDIO LAS</span><span class="sl-running-head__right">${esc(r)}</span></div>`;
    const foot = (pg) => `<div class="sl-running-foot"><span>Studio Las · Sztuka dbania o siebie</span><span class="sl-page-num">${pad2(p.origPage || pg)}</span></div>`;

    if (p.type === "cover") return `<div class="sl-cover-mount" data-cover-mount="true">${coverHTML(state.coverVariant, state.data)}</div>`;
    if (p.type === "back-cover") return `<div class="sl-back-cover"><div class="sl-back-cover__brand">${esc(p.brand)}</div><div><p class="sl-back-cover__motto">${esc(p.motto)}</p><div class="sl-back-cover__rule"></div></div>${SVG.backTopo}<div><div class="sl-back-cover__title">${esc(p.title)}</div><div class="sl-back-cover__pillars">${esc(p.pillars)}</div></div></div>`;

    if (p.type === "chapter-opener") {
      return `<div class="sl-ch-opener"><div class="sl-ch-opener__ghost">${esc(p.chapterNumber)}</div>
        <div style="font-size:0.54rem;letter-spacing:0.16em;text-transform:uppercase;color:var(--accent-sage);display:flex;justify-content:space-between;"><span>STUDIO LAS</span><span>${pad2(p.origPage || p.page)}</span></div>
        <div class="sl-ch-opener__kicker">ROZDZIAŁ ${esc(p.chapterNumber)}</div>
        <h3 class="sl-ch-opener__title">${esc(p.title)}</h3>
        <div class="sl-ch-opener__rule"></div>
        <div class="sl-ch-opener__list-label">W TYM ROZDZIALE</div>
        <ul class="sl-ch-opener__list">${p.inThisChapter.map(i => `<li>${esc(i)}</li>`).join("")}</ul>
      </div>`;
    }

    if (p.type === "letter") {
      return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
        <h3 class="sl-page-title">${esc(p.title)}</h3>
        ${p.paragraphs.map((t, i) => `<p class="sl-body-text${i===0?" sl-body-text--drop":""}">${esc(t)}</p>`).join("")}
        <p class="sl-signature">${esc(p.signature)}</p>${foot(p.page)}</div>`;
    }

    if (p.type === "toc") {
      const rows = p.items.map(it => {
        const isPub = state.data.variant === "public";
        const target = isPub ? it.publicPage : it.page;
        const disabled = isPub && !it.publicAvailable;
        const badge = isPub ? (it.publicAvailable ? "Fragment" : "Pełne wyd.") : String(it.page);
        return `<li><button type="button" class="sl-toc-btn" ${disabled ? "disabled" : `data-jump-page="${target}"`}>
          <span class="sl-toc-btn__num">${esc(it.num)}</span>
          <span class="sl-toc-btn__title">${esc(it.title)}</span>
          <span class="sl-toc-btn__pg">${esc(badge)}</span>
        </button></li>`;
      }).join("");
      return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
        <h3 class="sl-page-title">${esc(p.title)}</h3><ul class="sl-toc-list">${rows}</ul>
        <p class="sl-essay-note" style="color:var(--text-secondary);">${esc(p.note)}</p>${foot(p.page)}</div>`;
    }

    if (p.type === "lesson-index") {
      return `<div class="sl-page-inner">${head(p.runningTitle)}<h3 class="sl-page-title" style="font-size:1.25rem;">${esc(p.title)}</h3>
        <p class="sl-lead" style="font-size:0.72rem;">${esc(p.subtitle)}</p>
        <div class="sl-idx-grid">${p.lessons.map(l => `<button type="button" class="sl-idx-btn" data-jump-page="${l.page}"><span class="sl-idx-btn__num">${esc(l.num)}</span><span class="sl-idx-btn__title">${esc(l.title)}</span><span class="sl-idx-btn__pg">${l.page}</span></button>`).join("")}</div>
        ${foot(p.page)}</div>`;
    }

    if (p.type === "essay") {
      return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
        <h3 class="sl-page-title">${esc(p.title)}</h3>${p.lead ? `<p class="sl-lead">${esc(p.lead)}</p>` : ""}
        ${p.paragraphs.map((t, i) => `<p class="sl-body-text${i===0?" sl-body-text--drop":""}">${esc(t)}</p>`).join("")}
        ${p.note ? `<p class="sl-essay-note">${esc(p.note)}</p>` : ""}${foot(p.page)}</div>`;
    }

    if (p.type === "bibliography") {
      return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
        <h3 class="sl-page-title" style="font-size:1.2rem;">${esc(p.title)}</h3>
        <div class="sl-bib-list">${p.entries.map(e => `<div class="sl-bib-item"><div class="sl-bib-item__num">[${e.num}]</div><div><div>${esc(e.citation)}</div>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">otwórz źródło online ↗</a>` : ""}</div></div>`).join("")}</div>
        ${foot(p.page)}</div>`;
    }

    if (p.type === "return-map") {
      return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
        <h3 class="sl-page-title">${esc(p.title)}</h3><p class="sl-body-text">${esc(p.subtitle)}</p>
        <div class="sl-map-list">${p.items.map(it => `<button type="button" class="sl-map-card" data-jump-page="${it.page}"><div><div class="sl-map-card__sit">${esc(it.situation)}</div><div class="sl-map-card__les">${esc(it.lessonTitle)}</div></div><span class="sl-map-card__pg">s. ${it.page}</span></button>`).join("")}</div>
        ${foot(p.page)}</div>`;
    }

    if (p.type === "colophon") {
      return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
        <h3 class="sl-page-title">${esc(p.title)}</h3>${p.paragraphs.map(t => `<p class="sl-body-text">${esc(t)}</p>`).join("")}
        ${p.credits.map(c => `<div class="sl-colophon-credit"><div class="sl-colophon-credit__label">${esc(c.label)}</div><p class="sl-colophon-credit__val">${esc(c.value)}</p></div>`).join("")}
        <p class="sl-essay-note">${esc(p.motto)}</p>${foot(p.page)}</div>`;
    }

    // Lesson
    const rpe = p.rpeTable ? `<div class="sl-rpe-box"><div class="sl-callout__label">RPE · POWTÓRZENIA W ZAPASIE (RIR)</div>
      <div class="sl-rpe-grid">${p.rpeTable.rows.map(([r, rir]) => `<div class="sl-rpe-cell"><div class="sl-rpe-cell__num">${esc(r)}</div><div class="sl-rpe-cell__rir">${esc(rir)}</div></div>`).join("")}</div>
      <div style="font-size:0.5rem;color:var(--text-muted);margin-top:3px;">${esc(p.rpeTable.note)}</div></div>` : "";

    const callout = p.callout ? (p.illustration
      ? `<div class="sl-callout sl-callout--illustrated"><div><img class="sl-callout__img" src="${esc(p.illustration.src)}" alt="${esc(p.illustration.alt)}" loading="lazy"><div class="sl-fig-caption">${esc(p.illustration.caption)}</div></div><div><div class="sl-callout__label">${esc(p.callout.label)}</div><p class="sl-callout__text">${esc(p.callout.text)}</p></div></div>`
      : `<div class="sl-callout"><div class="sl-callout__label">${esc(p.callout.label)}</div><p class="sl-callout__text">${esc(p.callout.text)}</p></div>`) : "";

    const prompt = p.prompt ? `<div class="sl-prompt${p.prompt.emergency ? " sl-prompt--emergency" : ""}"><div class="sl-prompt__label">${esc(p.prompt.label)}</div><p class="sl-prompt__text">${esc(p.prompt.text)}</p></div>` : "";
    const srcs = p.sources && p.sources.length ? `<div class="sl-sources-row"><span>Źródła:</span>${p.sources.map(n => `<button type="button" class="sl-src-btn" data-cite="${n}">[${n}]</button>`).join("")}</div>` : "";

    return `<div class="sl-page-inner">${head(p.runningTitle)}<div class="sl-kicker">${esc(p.kicker)}</div>
      <h3 class="sl-page-title">${esc(p.title)}</h3>${p.lead ? `<p class="sl-lead">${esc(p.lead)}</p>` : ""}
      ${p.paragraphs.map(t => `<p class="sl-body-text">${esc(t)}</p>`).join("")}${rpe}${callout}${prompt}${srcs}${foot(p.page)}</div>`;
  }

  function getFlipDims() {
    const shell = $("#pvReaderShell");
    const cw = shell ? shell.clientWidth : window.innerWidth;
    const ratio = 176 / 250;
    if (cw < 840) {
      const w = Math.min(cw - 32, 410);
      return { width: Math.round(w), height: Math.round(w / ratio), portrait: true };
    }
    const maxSpread = Math.min(cw - 88, 940);
    const maxPageW = maxSpread / 2;
    const h = Math.min(620, maxPageW / ratio);
    return { width: Math.round(h * ratio), height: Math.round(h), portrait: false };
  }

  let touchGuardBound = false;
  let gesture = { active: false, startX: 0, startY: 0, lock: null, inner: null, multi: false };

  function bindFlipbookTouchGuard() {
    if (touchGuardBound) return;
    const host = $("#pvBookStage");
    if (!host) return;
    touchGuardBound = true;

    host.addEventListener("touchstart", (e) => {
      if (e.touches && e.touches.length > 1) {
        gesture = { active: false, startX: 0, startY: 0, lock: "pinch", inner: null, multi: true };
        e.stopImmediatePropagation();
        return;
      }
      const inner = e.target && e.target.closest ? e.target.closest(".sl-page-inner") : null;
      if (!inner || !e.touches || !e.touches.length) {
        gesture = { active: false, startX: 0, startY: 0, lock: null, inner: null, multi: false };
        return;
      }
      const t = e.touches[0];
      gesture = {
        active: true,
        startX: t.clientX,
        startY: t.clientY,
        lock: null,
        inner,
        multi: false
      };
    }, { capture: true, passive: true });

    host.addEventListener("touchmove", (e) => {
      if (gesture.multi || (e.touches && e.touches.length > 1)) {
        gesture.lock = "pinch";
        e.stopImmediatePropagation();
        return;
      }
      if (!gesture.active || !gesture.inner || !e.touches || !e.touches.length) return;
      const t = e.touches[0];
      const dx = Math.abs(t.clientX - gesture.startX);
      const dy = Math.abs(t.clientY - gesture.startY);
      const canScrollY = gesture.inner.scrollHeight > gesture.inner.clientHeight + 1;

      if (!gesture.lock && (dx >= 6 || dy >= 6)) {
        if (canScrollY && dy > dx * 1.15) {
          gesture.lock = "vertical";
        } else if (dx > dy * 1.15) {
          gesture.lock = "horizontal";
        }
      }

      if (gesture.lock === "vertical") {
        // Let the browser perform native vertical scrolling inside .sl-page-inner;
        // prevent StPageFlip from hijacking the gesture into a page turn.
        e.stopImmediatePropagation();
      }
    }, { capture: true, passive: true });

    const endGesture = (e) => {
      if (gesture.lock === "vertical" || gesture.lock === "pinch") {
        e.stopImmediatePropagation();
      } else if (gesture.lock === "horizontal" && state.pageFlip && e.changedTouches && e.changedTouches.length) {
        const endX = e.changedTouches[0].clientX;
        const deltaX = endX - gesture.startX;
        const startPageIdx = state.pageFlip.getCurrentPageIndex();
        if (Math.abs(deltaX) >= 48) {
          setTimeout(() => {
            if (state.pageFlip && state.pageFlip.getCurrentPageIndex() === startPageIdx) {
              if (deltaX < 0) state.pageFlip.flipNext();
              else state.pageFlip.flipPrev();
            }
          }, 90);
        }
      }
      gesture = { active: false, startX: 0, startY: 0, lock: null, inner: null, multi: false };
    };
    host.addEventListener("touchend", endGesture, { capture: true, passive: true });
    host.addEventListener("touchcancel", endGesture, { capture: true, passive: true });
  }

  function updateHeaderOffset() {
    const hdrBar = $(".hud-bar") || $("#hudHeader");
    const bottom = hdrBar ? Math.ceil(hdrBar.getBoundingClientRect().bottom) : 72;
    document.documentElement.style.setProperty("--pv-header-offset", bottom + "px");
    return bottom;
  }

  function scrollReadingTargetIntoView(targetEl) {
    if (!targetEl) return;
    const stage = $("#pvReadingStage");
    const headerBottom = updateHeaderOffset();
    const gap = 16;

    // 1. Align outer window so #pvReadingStage starts comfortably below fixed .hud-header
    if (stage) {
      const stageRect = stage.getBoundingClientRect();
      if (stageRect.top < headerBottom + gap || stageRect.top > window.innerHeight * 0.45) {
        const nextWinY = Math.max(0, window.scrollY + stageRect.top - (headerBottom + gap));
        window.scrollTo({ top: nextWinY, behavior: "instant" });
      }
      // 2. Scroll the inner .pv-reading-stage container so targetEl sits at top + gap
      const sr = stage.getBoundingClientRect();
      const tr = targetEl.getBoundingClientRect();
      const nextStageTop = Math.max(0, stage.scrollTop + (tr.top - sr.top) - gap);
      stage.scrollTo({ top: nextStageTop, behavior: "instant" });
    }

    // 3. Final live guarantee: heading never sits behind .hud-header
    const liveHdrBottom = updateHeaderOffset();
    const finalTop = targetEl.getBoundingClientRect().top;
    if (finalTop < liveHdrBottom + gap) {
      window.scrollBy({ top: finalTop - (liveHdrBottom + gap), behavior: "instant" });
    }
  }

  function initPageFlip() {
    if (typeof St === "undefined" || !St.PageFlip) return;
    const container = $("#slFlipbook");
    if (state.pageFlip) { try { state.pageFlip.destroy(); } catch (_) {} state.pageFlip = null; }

    container.innerHTML = state.data.pages.map(p => {
      const hard = p.type === "cover" || p.type === "back-cover";
      const paper = (!hard && p.type !== "chapter-opener") ? " sl-page--paper" : "";
      return `<div class="sl-page${paper}" ${hard ? 'data-density="hard"' : ""}>${renderBookPage(p)}</div>`;
    }).join("");

    const dims = getFlipDims();
    const flip = new St.PageFlip(container, {
      width: dims.width, height: dims.height, size: "fixed",
      minWidth: 250, maxWidth: 500, minHeight: 355, maxHeight: 710,
      drawShadow: true, maxShadowOpacity: 0.4, showCover: true,
      mobileScrollSupport: true, usePortrait: dims.portrait,
      flippingTime: REDUCED_MOTION ? 40 : 680,
      startPage: Math.max(0, state.currentPage - 1),
      autoSize: false, showPageCorners: !REDUCED_MOTION, swipeDistance: 28,
      clickEventForward: true, useMouseEvents: true
    });
    flip.loadFromHTML($$(".sl-page", container));
    bindFlipbookTouchGuard();
    flip.on("flip", (e) => {
      state.currentPage = e.data + 1;
      updateUI();
      save("lastPage", state.currentPage);
    });
    state.pageFlip = flip;
    updateShadow();
  }

  function updateShadow() {
    const wrap = $("#slBookShadow"); if (!wrap) return;
    const onCover = state.currentPage === 1;
    const onBack = state.currentPage >= state.data.totalPages;
    wrap.classList.toggle("is-closed-front", onCover);
    wrap.classList.toggle("is-closed-back", onBack);
    wrap.classList.toggle("is-open", !onCover && !onBack);
  }

  function buildReadingView() {
    const root = $("#slReadingInner");
    const d = state.data;
    let out = "";
    d.pages.forEach(p => {
      if (p.type === "cover" || p.type === "back-cover") return;
      if (p.type === "chapter-opener") {
        out += `<section class="sl-read-page sl-read-page--opener" id="read-p-${p.page}">
          <div class="sl-read-kicker"><span>ROZDZIAŁ ${esc(p.chapterNumber)}</span><span>s. ${p.origPage || p.page}</span></div>
          <h3 class="sl-read-h2">${esc(p.title)}</h3>
          <ul style="list-style:none;padding:0;margin:12px 0 0;display:grid;gap:4px;font-size:0.9em;color:rgba(245,242,234,0.86);">${p.inThisChapter.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
        </section>`;
        return;
      }
      if (p.type === "letter") {
        out += `<article class="sl-read-page" id="read-p-${p.page}">
          <div class="sl-read-kicker"><span>${esc(p.kicker)}</span><span>s. ${p.origPage || p.page}</span></div>
          <h3 class="sl-read-h2">${esc(p.title)}</h3>
          ${p.paragraphs.map(t => `<p class="sl-read-p">${esc(t)}</p>`).join("")}
          <p style="font-family:var(--font-serif);font-style:italic;color:var(--accent-forest);">${esc(p.signature)}</p>
        </article>`;
        return;
      }
      if (p.type === "toc" || p.type === "lesson-index" || p.type === "return-map") {
        return; // Shown cleanly as dedicated page sections / drawer without repetition
      }
      if (p.type === "essay") {
        out += `<article class="sl-read-page" id="read-p-${p.page}">
          <div class="sl-read-kicker"><span>${esc(p.kicker)}</span><span>s. ${p.origPage || p.page}</span></div>
          <h3 class="sl-read-h2">${esc(p.title)}</h3>${p.lead ? `<p class="sl-read-lead">${esc(p.lead)}</p>` : ""}
          ${p.paragraphs.map(t => `<p class="sl-read-p">${esc(t)}</p>`).join("")}
          ${p.note ? `<p style="font-family:var(--font-serif);font-style:italic;color:var(--accent-wood);">${esc(p.note)}</p>` : ""}
        </article>`;
        return;
      }
      if (p.type === "bibliography") {
        out += `<section class="sl-read-page" id="read-p-${p.page}">
          <div class="sl-read-kicker"><span>${esc(p.kicker)}</span><span>s. ${p.origPage || p.page}</span></div>
          <h3 class="sl-read-h2">${esc(p.title)}</h3>
          ${p.entries.map(e => `<div class="sl-read-bib-item"><div class="sl-read-bib-item__num">[${e.num}]</div><div><div>${esc(e.citation)}</div>${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener noreferrer">otwórz źródło online ↗</a>` : ""}</div></div>`).join("")}
        </section>`;
        return;
      }
      if (p.type === "colophon") {
        out += `<section class="sl-read-page" id="read-p-${p.page}">
          <div class="sl-read-kicker"><span>${esc(p.kicker)}</span><span>s. ${p.origPage || p.page}</span></div>
          <h3 class="sl-read-h2">${esc(p.title)}</h3>${p.paragraphs.map(t => `<p class="sl-read-p">${esc(t)}</p>`).join("")}
          <p style="font-family:var(--font-serif);font-style:italic;color:var(--accent-forest);">${esc(p.motto)}</p>
        </section>`;
        return;
      }

      // Lesson
      const rpeUI = p.rpeTable ? `<div class="sl-rpe-interactive">
        <p class="sl-rpe-interactive__title">Sprawdź orientacyjne znaczenie RPE (wybierz wartość)</p>
        <div class="sl-rpe-tabs">${["7","8","9","10"].map((v, idx) => `<button type="button" class="sl-rpe-tab" data-rpe="${v}" aria-pressed="${idx===0}"><span class="sl-rpe-tab__num">RPE ${v}</span><span class="sl-rpe-tab__sub">${esc(RPE_EXPLAINER[v].rir)}</span></button>`).join("")}</div>
        <div class="sl-rpe-detail" id="rpeDetail">${esc(RPE_EXPLAINER["7"].desc)}</div>
      </div>` : "";
      const fig = p.illustration ? `<figure class="sl-read-figure"><img src="${esc(p.illustration.src)}" alt="${esc(p.illustration.alt)}" loading="lazy"><figcaption>${esc(p.illustration.caption)}</figcaption></figure>` : "";
      const call = p.callout ? `<div class="sl-read-callout"><div class="sl-read-callout__label">${esc(p.callout.label)}</div><p>${esc(p.callout.text)}</p></div>` : "";
      const pr = p.prompt ? `<div class="sl-read-prompt${p.prompt.emergency ? " sl-read-prompt--emergency" : ""}"><div class="sl-read-prompt__label">${esc(p.prompt.label)}</div><p>${esc(p.prompt.text)}</p></div>` : "";
      const sr = p.sources && p.sources.length ? `<div style="margin-top:8px;font-size:0.78em;color:var(--text-muted);display:flex;gap:6px;flex-wrap:wrap;align-items:center;"><span>Źródła:</span>${p.sources.map(n => `<button type="button" class="sl-src-btn" style="font-size:0.9em;padding:3px 8px;" data-cite="${n}">[${n}]</button>`).join("")}</div>` : "";

      out += `<article class="sl-read-page" id="read-p-${p.page}">
        <div class="sl-read-kicker"><span>${esc(p.runningTitle)} · ${esc(p.kicker)}</span><span>s. ${p.origPage || p.page}</span></div>
        <h3 class="sl-read-h2">${esc(p.title)}</h3>${p.lead ? `<p class="sl-read-lead">${esc(p.lead)}</p>` : ""}
        ${p.paragraphs.map(t => `<p class="sl-read-p">${esc(t)}</p>`).join("")}${rpeUI}${fig}${call}${pr}${sr}
      </article>`;
    });
    root.innerHTML = out;

    $$("[data-rpe]", root).forEach(btn => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.rpe;
        $$("[data-rpe]", root).forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
        const det = $("#rpeDetail", root);
        if (det && RPE_EXPLAINER[val]) det.textContent = RPE_EXPLAINER[val].desc;
      });
    });
  }

  function setMode(mode) {
    state.mode = mode === "reading" ? "reading" : "book";
    $("#pvBookStage").hidden = state.mode !== "book";
    $("#pvReadingStage").hidden = state.mode !== "reading";
    $("#pvReaderFoot").hidden = state.mode !== "book";
    $("#btnModeBook").setAttribute("aria-pressed", String(state.mode === "book"));
    $("#btnModeReading").setAttribute("aria-pressed", String(state.mode === "reading"));

    if (state.mode === "book") {
      if (!state.pageFlip) initPageFlip();
      else if (state.pageFlip.getCurrentPageIndex() !== state.currentPage - 1) state.pageFlip.turnToPage(state.currentPage - 1);
      updateShadow();
    } else {
      const el = document.getElementById("read-p-" + state.currentPage);
      if (el) requestAnimationFrame(() => scrollReadingTargetIntoView(el));
    }
    save("mode", state.mode);
    updateUI();
  }

  function jumpToPage(pg, { scrollToReader = true, closeDrawer = true } = {}) {
    const p = Math.max(1, Math.min(state.data.totalPages, parseInt(pg, 10) || 1));
    state.currentPage = p;
    if (closeDrawer) closeDrawers();
    if (state.mode === "book") {
      if (scrollToReader) {
        const sec = $("#czytnik");
        if (sec) sec.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "start" });
      }
      if (!state.pageFlip) initPageFlip();
      state.pageFlip.turnToPage(p - 1);
    } else {
      const el = document.getElementById("read-p-" + p);
      if (el) {
        requestAnimationFrame(() => scrollReadingTargetIntoView(el));
      } else if (scrollToReader) {
        const sec = $("#czytnik");
        if (sec) sec.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "start" });
      }
    }
    updateUI();
    save("lastPage", p);
  }

  function setCover(variant) {
    state.coverVariant = variant;
    save("coverVariant", variant);
    $$("[data-cover-variant]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.coverVariant === variant)));
    $$("[data-cover-mount]").forEach(m => { m.innerHTML = coverHTML(variant, state.data); });
    const c = state.data.covers.find(x => x.id === variant);
    if (c) toast("Okładka: " + c.label);
  }

  function updateUI() {
    const p = state.currentPage, total = state.data.totalPages;
    const inp = $("#slPageInput"), scrub = $("#slScrubber");
    if (inp) inp.value = String(p);
    if (scrub) scrub.value = String(p);
    const bm = $("#btnBookmark");
    if (bm) {
      const has = state.bookmarks.includes(p);
      bm.setAttribute("aria-pressed", String(has));
      bm.classList.toggle("is-active", has);
    }
    if ($("#btnPrevPage")) $("#btnPrevPage").disabled = p <= 1;
    if ($("#btnNextPage")) $("#btnNextPage").disabled = p >= total;
    $$(".sl-thumb").forEach(t => t.classList.toggle("is-current", parseInt(t.dataset.jumpPage, 10) === p));
    updateShadow();
  }

  function openDrawer(tab = "toc") {
    $("#slDrawerLeft").classList.add("is-open");
    $("#slDrawerBackdrop").classList.add("is-open");
    $$(".sl-drawer__tab").forEach(b => b.setAttribute("aria-selected", String(b.dataset.drawerTab === tab)));
    $$("[data-drawer-panel]").forEach(p => { p.hidden = p.dataset.drawerPanel !== tab; });
    if (tab === "search") setTimeout(() => $("#slSearchInput")?.focus(), 160);
    if (tab === "bookmarks") renderBookmarks();
  }
  function closeDrawers() {
    $("#slDrawerLeft").classList.remove("is-open");
    $("#slDrawerRight").classList.remove("is-open");
    $("#slDrawerBackdrop").classList.remove("is-open");
  }

  function buildDrawers() {
    const d = state.data;
    $("#panelToc").innerHTML = `<div style="display:grid;gap:2px;">${d.pages.filter(p => p.type === "lesson" || p.type === "letter" || p.type === "bibliography").map(p =>
      `<button type="button" class="sl-toc-btn" data-jump-page="${p.page}">
        <span class="sl-toc-btn__num">${p.lessonNum ? esc(p.lessonNum) : "·"}</span>
        <span class="sl-toc-btn__title">${esc(p.title)}</span>
        <span class="sl-toc-btn__pg">s. ${p.origPage || p.page}</span>
      </button>`).join("")}</div>`;

    $("#panelThumbs").innerHTML = `<div class="sl-thumbs-grid">${d.pages.map(p => {
      const dark = p.type === "chapter-opener" || p.type === "back-cover" || p.type === "cover";
      const lbl = p.type === "cover" ? "Okładka" : (p.type === "back-cover" ? "Tył" : (p.title || p.runningTitle || "Strona"));
      return `<button type="button" class="sl-thumb${dark ? " sl-thumb--dark" : ""}" data-jump-page="${p.page}"><span class="sl-thumb__num">${pad2(p.origPage || p.page)}</span><span class="sl-thumb__title">${esc(lbl)}</span></button>`;
    }).join("")}</div>`;
  }

  function renderBookmarks() {
    const m = $("#panelBookmarks");
    if (!state.bookmarks.length) {
      m.innerHTML = `<p style="font-size:0.88rem;color:var(--text-secondary);">Brak zakładek. Kliknij ikonę zakładki w pasku czytnika, aby zapisać wybraną stronę lokalnie.</p>`;
      return;
    }
    m.innerHTML = state.bookmarks.map(pg => {
      const p = state.data.pages[pg - 1];
      return `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(20,35,27,0.1);padding:8px 0;">
        <button type="button" class="sl-toc-btn" data-jump-page="${pg}" style="border:0;padding:0;grid-template-columns:42px 1fr;">
          <span class="sl-toc-btn__num">s. ${p?.origPage || pg}</span><span class="sl-toc-btn__title">${esc(p?.title || "Strona")}</span>
        </button>
        <button type="button" class="sl-icon-btn" data-del-bm="${pg}" aria-label="Usuń zakładkę">✕</button>
      </div>`;
    }).join("");
    $$("[data-del-bm]", m).forEach(b => b.addEventListener("click", () => {
      const pg = parseInt(b.dataset.delBm, 10);
      state.bookmarks = state.bookmarks.filter(x => x !== pg);
      save("bookmarks", state.bookmarks);
      renderBookmarks(); updateUI();
    }));
  }

  function runSearch(q) {
    const out = $("#slSearchResults");
    const nq = normPL(q.trim());
    if (nq.length < 2) { out.innerHTML = `<p style="font-size:0.84rem;color:var(--text-muted);">Wpisz co najmniej 2 znaki (np. sen, RPE, postęp).</p>`; return; }
    const hits = [];
    state.data.pages.forEach(p => {
      const hay = [p.title, p.lead, ...(p.paragraphs || []), p.callout?.text || "", p.prompt?.text || "", ...(p.entries ? p.entries.map(e => e.citation) : [])].join(" ");
      const idx = normPL(hay).indexOf(nq);
      if (idx !== -1) {
        hits.push({ page: p.page, orig: p.origPage || p.page, title: p.title || p.runningTitle || "Strona", snip: hay.slice(Math.max(0, idx - 36), idx + nq.length + 60) });
      }
    });
    if (!hits.length) { out.innerHTML = `<p style="font-size:0.86rem;">Brak wyników.</p>`; return; }
    out.innerHTML = hits.map(h => `<button type="button" class="sl-search-result" data-jump-page="${h.page}"><div class="sl-search-result__meta">s. ${h.orig}</div><div class="sl-search-result__title">${esc(h.title)}</div><div class="sl-search-result__snip">…${esc(h.snip)}…</div></button>`).join("");
  }

  function init() {
    const d = window.STUDIO_LAS_BOOK_DATA; if (!d) return;
    state.data = d;
    state.storagePrefix = d.variant === "public" ? "sl_pv6_pub_" : "sl_pv6_full_";
    d.bibliography.forEach(b => { state.bibMap[b.num] = b; });

    state.bookmarks = load("bookmarks", []);
    state.coverVariant = load("coverVariant", "forest");
    state.fontScale = load("fontScale", 1);
    const savedPg = load("lastPage", 1);

    document.documentElement.style.setProperty("--reader-font-scale", String(state.fontScale));
    updateHeaderOffset();
    if (window.ResizeObserver) {
      const hb = $(".hud-bar") || $("#hudHeader");
      if (hb) new ResizeObserver(() => updateHeaderOffset()).observe(hb);
    }
    $("#slScrubber").max = String(d.totalPages);
    $("#slPageInput").max = String(d.totalPages);
    $("#slTotalPages").textContent = "/ " + d.totalPages;

    buildReadingView();
    buildDrawers();

    // Render hero book cover
    $$("[data-cover-mount]").forEach(m => { m.innerHTML = coverHTML(state.coverVariant, d); });
    $$("[data-cover-variant]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.coverVariant === state.coverVariant)));

    const initialMode = load("mode", window.innerWidth <= 767 ? "reading" : "book");
    setMode(initialMode);

    if (savedPg > 1 && savedPg <= d.totalPages) {
      const rb = $("#pvResume");
      if (rb) {
        $("#pvResumeText").textContent = `Ostatnio czytano: strona ${savedPg} w czytniku`;
        rb.hidden = false;
        $("#pvResumeGo").addEventListener("click", () => { rb.hidden = true; jumpToPage(savedPg); });
      }
    }

    // Mobile nav toggle
    const mt = $("#mobileMenuToggle"), md = $("#mobileMenuDrawer");
    if (mt && md) {
      mt.addEventListener("click", () => {
        const open = mt.getAttribute("aria-expanded") === "true";
        mt.setAttribute("aria-expanded", String(!open));
        md.hidden = open;
      });
      $$("a", md).forEach(a => a.addEventListener("click", () => { mt.setAttribute("aria-expanded", "false"); md.hidden = true; }));
    }

    // Delegated clicks
    document.addEventListener("click", (e) => {
      const jp = e.target.closest("[data-jump-page]");
      if (jp) { e.preventDefault(); jumpToPage(jp.dataset.jumpPage); return; }
      const cv = e.target.closest("[data-cover-variant]");
      if (cv) { e.preventDefault(); setCover(cv.dataset.coverVariant); return; }
      const ct = e.target.closest("[data-cite]");
      if (ct) {
        e.preventDefault();
        const b = state.bibMap[parseInt(ct.dataset.cite, 10)];
        if (b) {
          $("#slCiteNum").textContent = `Źródło [${b.num}]`;
          $("#slCiteText").textContent = b.citation;
          const a = $("#slCiteLink"); a.href = b.url || "#"; a.hidden = !b.url;
          $("#slCiteDialog").showModal();
        }
        return;
      }
      const dt = e.target.closest("[data-drawer-tab]");
      if (dt) openDrawer(dt.dataset.drawerTab);
    });

    $("#heroOpenBook").addEventListener("click", () => jumpToPage(2));
    $("#heroBookCoverBtn").addEventListener("click", () => jumpToPage(2));
    $("#btnModeBook").addEventListener("click", () => setMode("book"));
    $("#btnModeReading").addEventListener("click", () => setMode("reading"));
    $("#btnOpenToc").addEventListener("click", () => openDrawer("toc"));
    $("#btnSearch").addEventListener("click", () => openDrawer("search"));
    $("#btnBookmark").addEventListener("click", () => {
      const p = state.currentPage;
      const idx = state.bookmarks.indexOf(p);
      if (idx === -1) { state.bookmarks.push(p); state.bookmarks.sort((a,b) => a-b); toast(`Dodano zakładkę (str. ${p})`); }
      else { state.bookmarks.splice(idx, 1); toast(`Usunięto zakładkę (str. ${p})`); }
      save("bookmarks", state.bookmarks); updateUI();
    });
    $("#btnSettings").addEventListener("click", () => { $("#slDrawerRight").classList.add("is-open"); $("#slDrawerBackdrop").classList.add("is-open"); });
    $("#slDrawerBackdrop").addEventListener("click", closeDrawers);
    $$("[data-close-drawer]").forEach(b => b.addEventListener("click", closeDrawers));
    $("#btnPrevPage").addEventListener("click", () => state.pageFlip?.flipPrev());
    $("#btnNextPage").addEventListener("click", () => state.pageFlip?.flipNext());
    $("#slScrubber").addEventListener("input", (e) => jumpToPage(e.target.value, { scrollToReader: false, closeDrawer: false }));
    $("#slPageInput").addEventListener("change", (e) => jumpToPage(e.target.value, { scrollToReader: false, closeDrawer: false }));
    $("#slSearchInput").addEventListener("input", (e) => runSearch(e.target.value));
    $("#btnFontDec").addEventListener("click", () => { state.fontScale = Math.max(0.85, state.fontScale - 0.1); document.documentElement.style.setProperty("--reader-font-scale", String(state.fontScale)); $("#fontScaleVal").textContent = Math.round(state.fontScale * 100) + "%"; save("fontScale", state.fontScale); });
    $("#btnFontInc").addEventListener("click", () => { state.fontScale = Math.min(2.0, state.fontScale + 0.1); document.documentElement.style.setProperty("--reader-font-scale", String(state.fontScale)); $("#fontScaleVal").textContent = Math.round(state.fontScale * 100) + "%"; save("fontScale", state.fontScale); });
    $("#btnZoomDec").addEventListener("click", () => { state.bookZoom = Math.max(0.8, state.bookZoom - 0.1); document.documentElement.style.setProperty("--book-zoom", String(state.bookZoom)); $("#zoomScaleVal").textContent = Math.round(state.bookZoom * 100) + "%"; });
    $("#btnZoomInc").addEventListener("click", () => { state.bookZoom = Math.min(1.5, state.bookZoom + 0.1); document.documentElement.style.setProperty("--book-zoom", String(state.bookZoom)); $("#zoomScaleVal").textContent = Math.round(state.bookZoom * 100) + "%"; });
    $("#btnFullscreen").addEventListener("click", () => {
      const sh = $("#pvReaderShell");
      if (!document.fullscreenElement) sh.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    });
    $("#btnCiteClose").addEventListener("click", () => $("#slCiteDialog").close());

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDrawers();
    });

    let rt;
    window.addEventListener("resize", () => {
      updateHeaderOffset();
      clearTimeout(rt);
      rt = setTimeout(() => {
        updateHeaderOffset();
        if (state.mode === "book" && state.pageFlip && Math.abs(window.innerWidth - state.lastWidth) > 36) {
          state.lastWidth = window.innerWidth;
          initPageFlip();
        }
      }, 220);
    });
    window.addEventListener("orientationchange", () => {
      setTimeout(() => updateHeaderOffset(), 120);
    });

    updateUI();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
