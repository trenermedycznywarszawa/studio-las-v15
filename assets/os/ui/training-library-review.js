import { clear, create, trackFormEdits, confirmFormNavigation } from "./common.js";
import { referenceRelations } from "./training-reference-relations.js";
import { writeThenRefresh } from "../write-outcome.js";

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

function renderCatalogItem(item, { api, onUpdated, statusEl, expanded = false, onToggle, isCurrent, onInspect, labelFor }) {
  const card = create("article", { className: "record training-library-item", "data-catalog-id": item.catalogId || "" }, [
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
  const cuesInput = create("input", { type: "text", value: Array.isArray(item.cues) ? item.cues.join(" | ") : "",
    ariaLabel: "Wskazówki (rozdzielone |)"
  });

  const approveTextBtn = create("button", { type: "button", className: "primary-btn", text: "Zatwierdź wersję tekstu" });
  const resetTextBtn = create("button", { type: "button", className: "secondary-btn", text: "Wycofaj do szkicu" });
  const rejectTextBtn = create("button", { type: "button", className: "secondary-btn", text: "Odrzuć tekst" });

  let busy = false, blocked = false;
  async function qualify(guard, message, operation, confirmation) {
    if (!isCurrent() || busy || blocked) return;
    busy = true; guard.status("saving");
    const inputs = [...card.querySelectorAll("input,select,textarea")], buttons = [...card.querySelectorAll("button")];
    [...inputs, ...buttons].forEach(control => { control.disabled = true; });
    statusEl.textContent = message;
    try {
      await writeThenRefresh(operation, updated => {
        guard.saved(); Object.assign(item, updated);
        if (!isCurrent()) return;
        statusEl.textContent = confirmation(updated);
        onUpdated(updated);
      });
    } catch (error) {
      const confirmed = error.writeConfirmed || error.cause?.writeConfirmed;
      const uncertain = !confirmed && (error.writeUncertain || error.cause?.writeUncertain);
      blocked = Boolean(confirmed || uncertain);
      if (confirmed) guard.saved(); else guard.status(uncertain ? "uncertain" : "idle");
      if (isCurrent()) statusEl.textContent = confirmed
        ? "Zapis potwierdzony, ale odświeżenie nie powiodło się. Odśwież katalog przed kolejnym zapisem."
        : uncertain
          ? "Nie potwierdzono wyniku zapisu. Zachowano edycję. Przed ponowieniem sprawdź stan przez odświeżenie katalogu."
          : error.cause?.message || error.message;
    } finally {
      busy = false; inputs.forEach(control => { control.disabled = false; });
      buttons.forEach(control => { control.disabled = blocked; });
    }
  }
  function saveTextDecision(decision) {
    return qualify(textGuard, "Zapisuję kwalifikację tekstu…", () => api.qualifyExerciseText({
      exerciseId: item.id, expectedHash: item.contentSha256 || null, decision,
      name: nameInput.value.trim(), clientInstruction: instrInput.value.trim(),
      cues: cuesInput.value.split("|").map(s => s.trim()).filter(Boolean)
    }), updated => `Zapisano kwalifikację tekstu (${updated.textReviewStatus}).`);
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

  const videoUrlInput = create("input", { type: "url",
    value: item.approvedVideoUrl || (item.instructionUrls && item.instructionUrls[0]) || "",
    placeholder: "https://...", ariaLabel: "Zatwierdzony adres wideo HTTPS"
  });
  const scopeSelect = create("select", { ariaLabel: "Zakres praw i wykorzystania" }, [
    create("option", { value: "external_link_only", text: "Wyłącznie zewnętrzny odsyłacz (link)" }),
    create("option", { value: "owned_recording", text: "Własne nagranie Studio Las" }),
    create("option", { value: "public_licensed", text: "Materiał publiczny z potwierdzoną licencją" }),
    create("option", { value: "none", text: "Brak / nie dotyczy" })
  ]);
  scopeSelect.value = item.rightsUsageScope || "external_link_only";
  const rightsNoteInput = create("input", { type: "text", value: item.rightsNote || "",
    placeholder: "Krótka notatka podstawy praw i weryfikacji",
    ariaLabel: "Notatka prawna do materiału"
  });

  const approveMediaBtn = create("button", { type: "button", className: "primary-btn", text: "Zatwierdź wideo i prawa" });
  const markNoVideoBtn = create("button", { type: "button", className: "secondary-btn", text: "Bez wideo (tylko tekst)" });

  function saveMediaDecision(videoDecision, rightsStatus, rightsScope, urlVal) {
    return qualify(mediaGuard, "Zapisuję kwalifikację materiału wideo i praw…", () => api.qualifyExerciseMedia({
      exerciseId: item.id, expectedRevision: item.contentRevision || 1,
      videoDecision, videoUrl: urlVal || null, rightsStatus, rightsScope,
      rightsNote: rightsNoteInput.value.trim() || null
    }), updated => `Zapisano kwalifikację materiału (${updated.videoReviewStatus} · ${updated.rightsStatus}).`);
  }

  approveMediaBtn.addEventListener("click", () => saveMediaDecision("reviewed", "confirmed", scopeSelect.value, videoUrlInput.value.trim()));
  markNoVideoBtn.addEventListener("click", () => saveMediaDecision("not_applicable", "not_needed", "none", null));

  const textForm = create("form", {}, [
    create("label", { text: "Nazwa PL" }, [nameInput]), create("label", { text: "Instrukcja dla klienta" }, [instrInput]),
    create("label", { text: "Wskazówki (opcjonalne, rozdzielone |)" }, [cuesInput]),
    create("div", { className: "actions" }, [approveTextBtn, resetTextBtn, rejectTextBtn])
  ]);
  const mediaForm = create("form", {}, [
    candidateLinks,
    create("label", { text: "Odsyłacz wideo do użycia (tylko po sprawdzeniu)" }, [videoUrlInput]),
    create("label", { text: "Dopuszczony zakres praw" }, [scopeSelect]), create("label", { text: "Uzasadnienie praw i przeglądu" }, [rightsNoteInput]),
    create("div", { className: "actions" }, [approveMediaBtn, markNoVideoBtn])
  ]);
  for (const form of [textForm, mediaForm]) form.addEventListener("submit", event => event.preventDefault());
  const textGuard = trackFormEdits(textForm), mediaGuard = trackFormEdits(mediaForm);
  const details = create("details", { className: "details-card", ...(expanded ? { open: true } : {}) }, [
    create("summary", { text: "Kwalifikuj treść, wideo i prawa (wersja dokładna)" }),
    create("div", { className: "details-content" }, [textForm, mediaForm])
  ]);
  details.addEventListener("toggle", () => { if (onToggle) onToggle(item.id, details.open); });
  card.append(referenceRelations(item,api,{onInspect,labelFor}),details);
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
  const pageSize = 60;
  const previous = create("button", { type: "button", className: "secondary-btn", text: "Poprzednia strona", disabled: true });
  const next = create("button", { type: "button", className: "secondary-btn", text: "Następna strona", disabled: true });
  const pageStatus = create("p", { className: "muted", role: "status", "aria-live": "polite" });
  const paging = create("div", { className: "actions", "aria-label": "Strony biblioteki" }, [previous, next]);
  let loaded = false, generation = 0, offset = 0, loading = false, hasNext = false;

  let criteria = {search: searchInput.value, onlyQueue: queueOnlyInput.checked};
  function invalidate() {
    if (!confirmFormNavigation(listEl)) {
      searchInput.value = criteria.search; queueOnlyInput.checked = criteria.onlyQueue;
      return false;
    }
    criteria = {search: searchInput.value, onlyQueue: queueOnlyInput.checked};
    generation++;
    offset = 0; loading = false; hasNext = false;
    previous.disabled = true; next.disabled = true;
    clear(listEl); pageStatus.textContent = "";
    listEl.setAttribute("aria-busy", "false");
    statusEl.textContent = "Zmieniono kryteria. Naciśnij Enter lub Odśwież katalog.";
    return true;
  }
  async function refresh(requestedOffset = 0) {
    if (!confirmFormNavigation(listEl)) return;
    const version = ++generation;
    const search = searchInput.value.trim() || null, onlyQueue = queueOnlyInput.checked;
    const isCurrent = () => box.isConnected && generation === version
      && (searchInput.value.trim() || null) === search && queueOnlyInput.checked === onlyQueue;
    let ready = false;
    loading = true; previous.disabled = true; next.disabled = true;
    clear(listEl); pageStatus.textContent = "";
    listEl.setAttribute("aria-busy", "true");
    statusEl.textContent = "Wczytuję katalog ćwiczeń…";
    try {
      // One look-ahead row determines whether this filtered view has another page.
      // The global totals are not the number of matches for the current search.
      const result = await api.exerciseLibraryCatalog({ search, onlyQueue, limit: pageSize + 1, offset: requestedOffset });
      if (!isCurrent()) return;
      const rows = result.items || [];
      if (!rows.length && requestedOffset > 0) { await refresh(0); return; }
      ready = true; loaded = true; offset = requestedOffset; hasNext = rows.length > pageSize;
      const items = rows.slice(0, pageSize);
      summaryEl.textContent = `Razem w bibliotece: ${result.total ?? 0} · Kolejka 30: ${result.queueTotal ?? 0} · Zatwierdzone teksty: ${result.reviewedTextTotal ?? 0} · Zatwierdzone wideo+prawa: ${result.reviewedMediaTotal ?? 0}`;
      statusEl.textContent = "";
      pageStatus.textContent = items.length ? `Strona ${Math.floor(offset / pageSize) + 1} · Pozycje ${offset + 1}–${offset + items.length} w tym widoku` : "Brak pasujących rekordów w tym widoku.";
      items.forEach(item => listEl.append(renderCatalogItem(item, {
        api, statusEl, isCurrent,
        labelFor: id => items.find(row=>row.catalogId===id)?.name,
        onInspect: id => {
          searchInput.value = id; queueOnlyInput.checked = false;
          if (invalidate()) refresh(0);
        },
        expanded: expandedIds.has(item.id),
        onToggle: (id, open) => { if (open) expandedIds.add(id); else expandedIds.delete(id); },
        onUpdated: updated => {
          if (!isCurrent()) return;
          expandedIds.add(updated.id || item.id);
          if (typeof onCatalogChanged === "function") onCatalogChanged(updated);
          refresh(offset);
        }
      })));
    } catch (error) {
      if (isCurrent()) statusEl.textContent = error.message;
    } finally {
      if (isCurrent()) {
        loading = false;
        listEl.setAttribute("aria-busy", "false");
        previous.disabled = !ready || offset === 0;
        next.disabled = !ready || !hasNext;
      }
    }
  }
  loadBtn.addEventListener("click", () => refresh(0));
  previous.addEventListener("click", () => { if (!loading && offset > 0) refresh(Math.max(0, offset - pageSize)); });
  next.addEventListener("click", () => { if (!loading && hasNext) refresh(offset + pageSize); });
  queueOnlyInput.addEventListener("change", () => { if (invalidate() && loaded) refresh(0); });
  searchInput.addEventListener("input", invalidate);
  searchInput.addEventListener("keydown", event => { if (event.key === "Enter") { event.preventDefault(); refresh(0); } });
  box.addEventListener("toggle", () => { if (box.open && !loaded) refresh(0); });
  controls.append(searchInput, queueToggle, loadBtn);
  content.append(controls, summaryEl, statusEl, pageStatus, listEl, paging);
  box.append(content);
  return box;
}
