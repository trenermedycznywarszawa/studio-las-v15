import { clear, create } from "./common.js";

function safeHttpsHref(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || ""));
    return parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
}

function badgeText(label, status) {
  return `${label}: ${status || "brak"}`;
}

function renderCatalogItem(item, { api, onUpdated, statusEl, expanded = false, onToggle }) {
  const card = create("article", { className: "record training-library-item" }, [
    create("div", { className: "training-item-head" }, [
      create("strong", { text: item.name || item.catalogId }),
      item.reviewQueueRank ? create("span", { className: "badge", text: `Kolejka #${item.reviewQueueRank}` }) : null
    ]),
    item.nameEn ? create("p", { className: "muted", text: `${item.nameEn} · ${item.catalogId || "ręczne"}` }) : null,
    create("p", {
      className: "muted",
      text: [
        badgeText("Tekst", item.textReviewStatus),
        badgeText("Wideo", item.videoReviewStatus),
        badgeText("Prawa", item.rightsStatus),
        item.loadUnits?.length ? `Opór: ${item.loadUnits.join(", ")}` : null
      ].filter(Boolean).join(" · ")
    })
  ]);

  const nameInput = create("input", { type: "text", value: item.name || "", ariaLabel: `Nazwa ćwiczenia ${item.name || ""}` });
  const instrInput = create("textarea", { rows: 3, value: item.instruction || "", ariaLabel: `Instrukcja klienta ${item.name || ""}` });
  instrInput.value = item.instruction || "";
  const cuesInput = create("input", {
    type: "text",
    value: Array.isArray(item.cues) ? item.cues.join(" | ") : "",
    ariaLabel: "Wskazówki (rozdzielone |)"
  });

  const approveTextBtn = create("button", { type: "button", className: "primary-btn", text: "Zatwierdź wersję tekstu" });
  const resetTextBtn = create("button", { type: "button", className: "secondary-btn", text: "Wycofaj do szkicu" });
  const rejectTextBtn = create("button", { type: "button", className: "secondary-btn", text: "Odrzuć tekst" });

  async function saveTextDecision(decision) {
    statusEl.textContent = "Zapisuję kwalifikację tekstu…";
    try {
      const cues = cuesInput.value.split("|").map(s => s.trim()).filter(Boolean);
      const updated = await api.qualifyExerciseText({
        exerciseId: item.id,
        expectedHash: item.contentSha256 || null,
        decision,
        name: nameInput.value.trim(),
        clientInstruction: instrInput.value.trim(),
        cues
      });
      statusEl.textContent = `Zapisano kwalifikację tekstu (${updated.textReviewStatus}).`;
      onUpdated(updated);
    } catch (error) {
      statusEl.textContent = error.message;
    }
  }

  approveTextBtn.addEventListener("click", () => saveTextDecision("reviewed"));
  resetTextBtn.addEventListener("click", () => saveTextDecision("draft_needs_trainer_review"));
  rejectTextBtn.addEventListener("click", () => saveTextDecision("rejected"));

  const candidateLinks = create("div", { className: "training-candidate-links" },
    (item.instructionUrls || []).map((rawUrl, idx) => {
      const safe = safeHttpsHref(rawUrl);
      if (!safe) return null;
      return create("a", { href: safe, target: "_blank", rel: "noopener noreferrer", text: `Kandydat odsyłacza ${idx + 1}` });
    }).filter(Boolean)
  );

  const videoUrlInput = create("input", {
    type: "url",
    value: item.approvedVideoUrl || (item.instructionUrls && item.instructionUrls[0]) || "",
    placeholder: "https://...",
    ariaLabel: "Zatwierdzony adres wideo HTTPS"
  });
  const scopeSelect = create("select", { ariaLabel: "Zakres praw i wykorzystania" }, [
    create("option", { value: "external_link_only", text: "Wyłącznie zewnętrzny odsyłacz (link)" }),
    create("option", { value: "owned_recording", text: "Własne nagranie Studio Las" }),
    create("option", { value: "public_licensed", text: "Materiał publiczny z potwierdzoną licencją" }),
    create("option", { value: "none", text: "Brak / nie dotyczy" })
  ]);
  scopeSelect.value = item.rightsUsageScope || "external_link_only";
  const rightsNoteInput = create("input", {
    type: "text",
    value: item.rightsNote || "",
    placeholder: "Krótka notatka podstawy praw i weryfikacji",
    ariaLabel: "Notatka prawna do materiału"
  });

  const approveMediaBtn = create("button", { type: "button", className: "primary-btn", text: "Zatwierdź wideo i prawa" });
  const markNoVideoBtn = create("button", { type: "button", className: "secondary-btn", text: "Bez wideo (tylko tekst)" });

  async function saveMediaDecision(videoDecision, rightsStatus, rightsScope, urlVal) {
    statusEl.textContent = "Zapisuję kwalifikację materiału wideo i praw…";
    try {
      const updated = await api.qualifyExerciseMedia({
        exerciseId: item.id,
        expectedRevision: item.contentRevision || 1,
        videoDecision,
        videoUrl: urlVal || null,
        rightsStatus,
        rightsScope,
        rightsNote: rightsNoteInput.value.trim() || null
      });
      statusEl.textContent = `Zapisano kwalifikację materiału (${updated.videoReviewStatus} · ${updated.rightsStatus}).`;
      onUpdated(updated);
    } catch (error) {
      statusEl.textContent = error.message;
    }
  }

  approveMediaBtn.addEventListener("click", () => {
    saveMediaDecision("reviewed", "confirmed", scopeSelect.value, videoUrlInput.value.trim());
  });
  markNoVideoBtn.addEventListener("click", () => {
    saveMediaDecision("not_applicable", "not_needed", "none", null);
  });

  const details = create("details", { className: "details-card", ...(expanded ? { open: true } : {}) }, [
    create("summary", { text: "Kwalifikuj treść, wideo i prawa (wersja dokładna)" }),
    create("div", { className: "details-content" }, [
      create("label", { text: "Nazwa PL" }, [nameInput]),
      create("label", { text: "Instrukcja dla klienta" }, [instrInput]),
      create("label", { text: "Wskazówki (opcjonalne, rozdzielone |)" }, [cuesInput]),
      create("div", { className: "actions" }, [approveTextBtn, resetTextBtn, rejectTextBtn]),
      candidateLinks,
      create("label", { text: "Odsyłacz wideo do użycia (tylko po sprawdzeniu)" }, [videoUrlInput]),
      create("label", { text: "Dopuszczony zakres praw" }, [scopeSelect]),
      create("label", { text: "Uzasadnienie praw i przeglądu" }, [rightsNoteInput]),
      create("div", { className: "actions" }, [approveMediaBtn, markNoVideoBtn])
    ])
  ]);
  details.addEventListener("toggle", () => { if (onToggle) onToggle(item.id, details.open); });
  card.append(details);
  return card;
}

/** Owner library qualification panel with 30-item priority queue, search, and independent text/media gates. */
export function libraryReviewPanel(api, onCatalogChanged) {
  const box = create("details", { className: "details-card training-library-review" }, [
    create("summary", { text: "Kwalifikacja biblioteki ćwiczeń (kolejka priorytetowa i wyszukiwanie)" })
  ]);
  const content = create("div", { className: "details-content" });
  const controls = create("div", { className: "actions" });
  const searchInput = create("input", { type: "search", placeholder: "Szukaj PL/EN, wzorca, sprzętu…", ariaLabel: "Szukaj ćwiczeń w katalogu" });
  const queueOnlyInput = create("input", { type: "checkbox", checked: true });
  const queueToggle = create("label", { className: "inline-check" }, [queueOnlyInput, document.createTextNode(" Kolejka priorytetowa (30)")]);
  const loadBtn = create("button", { type: "button", className: "secondary-btn", text: "Odśwież katalog" });
  const summaryEl = create("p", { className: "muted", text: "Otwórz panel i kliknij „Odśwież katalog”, aby załadować kolejkę do kwalifikacji." });
  const statusEl = create("p", { className: "status", ariaLive: "polite" });
  const listEl = create("div", { className: "record-list" });
  const expandedIds = new Set();
  let loaded = false;

  async function refresh() {
    statusEl.textContent = "Wczytuję katalog ćwiczeń…";
    try {
      const result = await api.exerciseLibraryCatalog({
        search: searchInput.value.trim() || null,
        onlyQueue: queueOnlyInput.checked,
        limit: 60,
        offset: 0
      });
      loaded = true;
      summaryEl.textContent = `Razem w bibliotece: ${result.total ?? 0} · Kolejka 30: ${result.queueTotal ?? 0} · Zatwierdzone teksty: ${result.reviewedTextTotal ?? 0} · Zatwierdzone wideo+prawa: ${result.reviewedMediaTotal ?? 0}`;
      statusEl.textContent = "";
      clear(listEl);
      const items = result.items || [];
      if (!items.length) {
        listEl.append(create("p", { className: "muted", text: "Brak pasujących rekordów w tym widoku." }));
        return;
      }
      items.forEach(item => {
        listEl.append(renderCatalogItem(item, {
          api,
          statusEl,
          expanded: expandedIds.has(item.id),
          onToggle: (id, open) => { if (open) expandedIds.add(id); else expandedIds.delete(id); },
          onUpdated: updated => {
            expandedIds.add(updated.id || item.id);
            if (typeof onCatalogChanged === "function") onCatalogChanged(updated);
            refresh();
          }
        }));
      });
    } catch (error) {
      statusEl.textContent = error.message;
    }
  }

  loadBtn.addEventListener("click", refresh);
  queueOnlyInput.addEventListener("change", () => { if (loaded) refresh(); });
  searchInput.addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();refresh();}});
  box.addEventListener("toggle", () => { if (box.open && !loaded) refresh(); });
  controls.append(searchInput, queueToggle, loadBtn);
  content.append(controls, summaryEl, statusEl, listEl);
  box.append(content);
  return box;
}
