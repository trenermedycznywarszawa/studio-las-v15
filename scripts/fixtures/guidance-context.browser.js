// Run against scripts/fixtures/guidance-context.html (via playwright-cli run-code or scripts/e2e_guidance_context_local.mjs).
export default async function runGuidanceContextSuite(page, origin = "http://127.0.0.1:8793", artifactDir = "output/playwright") {
  const base = `${origin}/scripts/fixtures/guidance-context.html`;
  const check = (value, message) => {
    if (!value) throw new Error(message);
  };

  // 1. Trainer view: First Guidance, Plan & Item Creation, Draft Editing, Keyboard, Overflow
  for (const width of [360, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${base}?view=trainer`, { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "Panel trenera" }).waitFor();
    check(!(await page.locator("body").innerText()).includes("continue_guidance"), "Technical PWD decision leaked into trainer UI");
    check((await page.locator(".session-brief").innerText()).includes("Dalsze prowadzenie"), "Trainer brief must use the existing Polish decision label");

    // First Guidance disclosure + keyboard Enter
    const firstSummary = page.locator("summary", { hasText: "Przygotuj pierwszą wskazówkę z tej PWD" });
    const firstDetails = page.locator("details", { has: firstSummary });
    await firstSummary.focus();
    await page.keyboard.press("Enter");
    const firstFocus = firstDetails.getByLabel("Cel na pierwsze 2–3 tygodnie", { exact: true });
    check(await firstFocus.isVisible(), "First guidance composer did not open via keyboard");
    check(
      (await firstFocus.getAttribute("placeholder")) === "Cel w języku klienta i krótko: po co ta wskazówka.",
      "First guidance focus placeholder mismatch"
    );
    const firstFrequency = firstDetails.getByLabel("Kiedy — sytuacja i częstotliwość", { exact: true });
    check(
      (await firstFrequency.getAttribute("placeholder")) === "Uzgodnione dni i moment dnia lub codzienna sytuacja.",
      "First guidance frequency placeholder mismatch"
    );

    if (width === 1440) {
      await firstFrequency.fill("Po porannej kawie · środa i sobota");
      await firstDetails.getByLabel("Termin przeglądu", { exact: true }).fill("2026-12-20");
      await firstDetails.getByLabel("Ustalenia dla klienta", { exact: true }).fill("Pierwsza linia\nWariant na trudniejszy dzień: 3 powtórzenia.");
      await firstDetails.getByRole("button", { name: "Zapisz szkic pierwszej wskazówki", exact: true }).click();

      const callbacks = await page.evaluate(() => window.guidanceFixtureCallbacks);
      check(callbacks.createPlans.length === 1, "First guidance callback not recorded");
      check(callbacks.createPlans[0].frequency === "Po porannej kawie · środa i sobota", "First guidance frequency payload mismatch");
      check(
        callbacks.createPlans[0].instructions.includes("Wariant na trudniejszy dzień"),
        "First guidance instructions payload mismatch"
      );

      // Must NOT auto-publish
      const activeCount = await page.evaluate(() => window.guidanceFixtureWorkspace.homePlans.filter(p => p.status === "active" || p.published_at).length);
      check(activeCount === 0, "Saving first guidance auto-published a plan");

      // Edit draft plan & draft item
      const editPlanSummary = page.locator("summary", { hasText: "Edytuj szkic" }).first();
      const editPlanDetails = page.locator("details", { has: editPlanSummary }).first();
      await editPlanSummary.click();
      await editPlanDetails.getByLabel("Po co", { exact: true }).fill("Pewniejsze wchodzenie po schodach.\nPo co: odciążenie kolana.");
      await editPlanDetails.getByRole("button", { name: "Zapisz szkic", exact: true }).click();

      const editItemSummary = page.locator("summary", { hasText: "Edytuj działanie" }).first();
      const editItemDetails = page.locator("details", { has: editItemSummary }).first();
      await editItemSummary.click();
      const cueField = editItemDetails.getByLabel("Jak wykonać — wskazówka dla klienta", { exact: true });
      check(
        (await cueField.getAttribute("placeholder")) === "Opisz sposób wykonania. Jeśli uzgodniliście wariant na trudniejszy dzień, zapisz go tutaj.",
        "Edit item client_cue placeholder mismatch"
      );
      await cueField.fill("Pełny wariant: 6 powtórzeń.\nWariant na trudniejszy dzień: 2 powtórzenia.");
      await editItemDetails.getByRole("button", { name: "Zapisz działanie", exact: true }).click();

      const afterEdit = await page.evaluate(() => window.guidanceFixtureCallbacks);
      check(afterEdit.editPlans.length === 1, "Edit plan callback not recorded");
      check(afterEdit.editItems.length === 1, "Edit item callback not recorded");
      check(
        afterEdit.editItems[0].values.client_cue.includes("Wariant na trudniejszy dzień"),
        "Edit item client_cue payload mismatch"
      );

      // Create new draft plan & item
      const createPlanSummary = page.locator("summary", { hasText: "Utwórz szkic wskazówki" });
      await createPlanSummary.click();
      const createPlanForm = page.locator("details", { has: createPlanSummary });
      await createPlanForm.getByLabel("Tytuł", { exact: true }).fill("Kolejny etap");
      await createPlanForm.getByLabel("Cel wskazówki — po co", { exact: true }).fill("Utrzymanie stabilności.");
      await createPlanForm.getByLabel("Kiedy — sytuacja i częstotliwość", { exact: true }).fill("Przed południem");
      await createPlanForm.getByRole("button", { name: "Zapisz plan", exact: true }).click();

      const afterCreate = await page.evaluate(() => window.guidanceFixtureCallbacks);
      check(afterCreate.createPlans.length === 2, "Create plan callback not recorded");

      // Keyboard Tab check inside item creation form & submit new item
      const addItemSummary = page.locator("summary", { hasText: "Dodaj działanie do szkicu" });
      const addItemDetails = page.locator("details", { has: addItemSummary });
      await addItemSummary.focus();
      await page.keyboard.press("Enter");
      const nameInput = addItemDetails.getByLabel("Nazwa zadania", { exact: true });
      await nameInput.focus();
      await page.keyboard.press("Tab");
      const activeName = await page.evaluate(() => document.activeElement?.name || "");
      check(activeName === "category", `Keyboard Tab sequence broken: expected category, got ${activeName}`);

      await nameInput.fill("Spokojny oddech po spacerze");
      await addItemDetails.getByLabel("Dawkowanie", { exact: true }).fill("5 spokojnych wydechów");
      await addItemDetails.getByLabel("Kiedy — sytuacja i częstotliwość", { exact: true }).fill("Po powrocie do domu");
      await addItemDetails.getByLabel("Jak wykonać — wskazówka dla klienta", { exact: true }).fill("Usiądź wygodnie.\nWariant na trudniejszy dzień: 2 wydechy.");
      await addItemDetails.getByLabel("Kiedy przerwać / co zgłosić", { exact: true }).fill("Przerwij przy zawrotach głowy.");
      await addItemDetails.getByRole("button", { name: "Dodaj zadanie do planu", exact: true }).click();
      const afterItemCreate = await page.evaluate(() => window.guidanceFixtureCallbacks);
      check(afterItemCreate.createItems.length === 1, "Create item callback not recorded");
      check(afterItemCreate.createItems[0].values.frequency === "Po powrocie do domu", "Create item frequency payload mismatch");
    }

    const trainerPreserveCheck = await page.evaluate(() => {
      const planEls = Array.from(document.querySelectorAll("#trainer-guidance .guidance-record .preserve-lines"));
      const itemEls = Array.from(document.querySelectorAll("#trainer-guidance .draft-items-group .preserve-lines"));
      if (planEls.length < 2) return { ok: false, reason: `Expected >=2 trainer .guidance-record .preserve-lines, got ${planEls.length}` };
      if (itemEls.length < 1) return { ok: false, reason: `Expected >=1 trainer .draft-items-group .preserve-lines, got ${itemEls.length}` };
      const bad = [...planEls, ...itemEls].find(el => getComputedStyle(el).whiteSpace !== "pre-wrap");
      if (bad) return { ok: false, reason: `Expected trainer white-space: pre-wrap, got ${getComputedStyle(bad).whiteSpace}` };
      return { ok: true };
    });
    check(trainerPreserveCheck.ok, trainerPreserveCheck.reason);

    check(
      !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)),
      `Horizontal overflow on trainer view at ${width}px`
    );
    await page.screenshot({ path: `${artifactDir}/guidance-context-trainer-${width}.png`, fullPage: true });
  }

  // 2. Client view: channels (app/paper/hybrid), 360/390/768/1440px, comprehension, preserve-lines, XSS safety, response & question
  for (const channel of ["app", "paper", "hybrid"]) {
    const widths = channel === "app" ? [360, 390, 768, 1440] : [360, 1440];
    for (const width of widths) {
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(`${base}?view=client&channel=${channel}`, { waitUntil: "networkidle" });
      await page.getByRole("heading", { name: "Pierwsze 2–3 tygodnie", exact: true }).waitFor();

      const paperNotice = page.getByText("Obowiązują ustalenia przekazane na papierze. Tutaj możesz do nich wrócić.", { exact: true });
      if (channel === "paper") {
        check(await paperNotice.isVisible(), `Paper channel notice missing at ${width}px`);
      } else {
        check((await paperNotice.count()) === 0, `Paper channel notice shown on ${channel} at ${width}px`);
      }

      // Comprehension checks: what, when, why, variant, stop boundary
      check(await page.getByText("Wstawanie z krzesła", { exact: true }).isVisible(), "Action name missing");
      check(await page.getByText(/2 × 6 powtórzeń/).first().isVisible(), "Dosage missing");
      check(await page.getByText(/Po porannej kawie · wtorek i piątek/).first().isVisible(), "When/context missing");
      check(await page.getByText(/Po co: żeby odciążyć kolano na schodach\./).isVisible(), "Why/focus missing");
      check(await page.getByText(/Wariant na trudniejszy dzień: 1 × 3 powtórzenia bez pośpiechu\./).isVisible(), "Smaller variant missing");
      check(await page.getByText(/Ustalona granica: Przerwij przy ostrym bólu kolana\./).isVisible(), "Stop criteria missing");

      // Literal HTML/XSS safety & preserve-lines CSS check
      check(await page.getByText(/Tekst literalny: <script>alert\(1\)<\/script>/).isVisible(), "Literal text not rendered safely");
      const injectedElements = await page.locator(".client-record script, .client-record b").count();
      check(injectedElements === 0, "HTML/script tag was interpreted instead of rendered literally");

      const preserveCheck = await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll(".client-workspace .preserve-lines"));
        if (els.length < 4) return { ok: false, reason: `Expected >=4 .preserve-lines elements, got ${els.length}` };
        const bad = els.find(el => getComputedStyle(el).whiteSpace !== "pre-wrap");
        if (bad) return { ok: false, reason: `Expected white-space: pre-wrap, got ${getComputedStyle(bad).whiteSpace}` };
        return { ok: true };
      });
      check(preserveCheck.ok, preserveCheck.reason);

      check(
        !(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)),
        `Horizontal overflow on client view (${channel}) at ${width}px`
      );

      if (channel === "app") {
        await page.screenshot({ path: `${artifactDir}/guidance-context-client-${width}.png`, fullPage: true });
      }
    }
  }

  // 3. Client response & separate contact question flow at 390px
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(`${base}?view=client&channel=app`, { waitUntil: "networkidle" });
  const responseBox = page.getByRole("textbox", { name: "Twoja odpowiedź — opcjonalnie", exact: true });
  await responseBox.fill("Wariant na trudniejszy dzień: 1 × 3 powtórzenia.");
  await page.getByRole("button", { name: "Zapisz odpowiedź", exact: true }).click();
  await page.getByText(/^Odpowiedź zapisana ·/).waitFor();

  await page.getByRole("button", { name: "Mam pytanie / potrzebuję kontaktu", exact: true }).click();
  await page.getByLabel("Treść pytania", { exact: true }).fill("Czy przy lekkim zmęczeniu zostać przy 3 powtórzeniach?");
  await page.getByRole("button", { name: "Wyślij pytanie", exact: true }).click();
  await page.getByText("Pytanie zapisane. Jest dostępne dla Damiana.", { exact: true }).waitFor();

  const finalSnapshot = await page.evaluate(() => window.guidanceClientSnapshot());
  check(finalSnapshot.homePlan.items[0].todayResponse?.text === "Wariant na trudniejszy dzień: 1 × 3 powtórzenia.", "Client response not persisted in fixture");
  check(finalSnapshot.homePlan.items[0].todayResponse?.contactRequested === false, "Response falsely marked contactRequested");
  check(finalSnapshot.contactRequests.length === 1, "Contact question not persisted independently");

  const presentation = await runTrainerPresentationSuite(page, origin, artifactDir);
  return {
    result: "GUIDANCE_CONTEXT_BROWSER_PASS",
    widthsChecked: [360, 390, 768, 1038, 1440],
    channelsChecked: ["app", "paper", "hybrid"],
    presentation
  };
}

export async function runTrainerPresentationSuite(page, origin, artifactDir) {
  const check = (value, message) => { if (!value) throw Error(`E1: ${message}`); };
  const base = `${origin}/scripts/fixtures/guidance-context.html?view=trainer&scenario=e1`;
  const pageErrors = [];
  const onError = error => pageErrors.push(error.message);
  page.on("pageerror", onError);
  const overflow = async () => page.evaluate(() => {
    // Check descendants too: html overflow-x:hidden must not conceal a failed layout.
    return [...document.querySelectorAll("main *, aside *")].filter(el => {
      const box = el.getBoundingClientRect();
      return box.width && box.height && (box.right > innerWidth + 1 || box.left < -1);
    }).map(el => el.tagName + "." + el.className).slice(0, 5);
  });
  const focusVisible = async () => page.evaluate(() => {
    const el = document.activeElement, box = el.getBoundingClientRect();
    const header = document.querySelector(".trainer-topbar"), hb = header.getBoundingClientRect();
    const top = getComputedStyle(header).position === "sticky" ? hb.bottom : 0;
    return box.top >= top - 1 && box.bottom <= innerHeight + 1
      && getComputedStyle(el).outlineStyle !== "none";
  });
  try {
    for (const width of [360, 390, 768, 1038, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base, { waitUntil: "networkidle" });
      const before = await page.evaluate(() => JSON.stringify(window.guidanceFixtureWorkspace));
      const nav = page.getByRole("navigation", { name: "Sekcje karty klienta" });
      check(await nav.isVisible(), `navigation absent at ${width}`);
      check((await page.locator("#trainer-selected-client").innerText()).includes("Aleksandra Przykładowa-Kowalska"), "full client identity absent");
      check((await page.locator("#trainer-identity").textContent()).includes("Typ współpracy"), "engagement type confused with stage");
      check((await page.locator("#trainer-identity").innerText()).includes("Pierwsza Wizyta Diagnostyczna"), "engagement value replaced");
      check((await page.locator("#trainer-now").innerText()).includes("4 · Raport i decyzja co dalej"), "stage value replaced");
      const preserved = await page.locator("#trainer-now .now-item strong, #trainer-brief .brief-card p").evaluateAll(els =>
        els.filter(el => el.textContent.includes("\n")).every(el => getComputedStyle(el).whiteSpace === "pre-wrap"));
      check(preserved, `paragraphs collapsed at ${width}`);
      check((await overflow()).length === 0, `descendant overflow at ${width}: ${await overflow()}`);
      await page.screenshot({path:`${artifactDir}/e1-trainer-${width}-top.png`});

      // Real anchors activated by keyboard; target focus must remain visible.
      for (const link of await nav.getByRole("link").all()) {
        await link.focus();
        await page.keyboard.press("Enter");
        check(await focusVisible(), `keyboard target clipped/covered at ${width}: ${await link.innerText()}`);
      }
      check(await page.locator("#trainer-process-history").getAttribute("open") !== null, "anchor did not disclose history");
      check(await page.locator("#trainer-process-history > summary").evaluate(el => el.tabIndex === 0), "native summary removed from tab order");
      const historyText = await page.locator("#trainer-process-history").innerText();
      check(historyText.includes("Zapis lub uzupełnienie") || historyText.includes("Brak nowych zapisów"), "existing process history unavailable");

      await nav.getByRole("link", { name: "Prowadzenie", exact: true }).click();
      check((await overflow()).length === 0, `Guidance overflow at ${width}`);
      const fullDelivery = page.locator(".delivery-current");
      check((await fullDelivery.innerText()) === "Wybrano do zapisania: Oczekuje na potwierdzenie dostarczenia", "full delivery label absent");
      await page.getByRole("combobox", { name: "Status dostarczenia wskazówki", exact: true }).selectOption("paper_retirement_unresolved");
      check((await fullDelivery.innerText()) === "Wybrano do zapisania: Poprzednia kopia papierowa wymaga wycofania", "changed selection truncated without full label");
      await page.getByRole("combobox", { name: "Status dostarczenia wskazówki", exact: true }).selectOption("pending");
      check(await page.locator(".guidance-columns").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length === 1), "empty draft column still narrows current Guidance");
      await page.screenshot({path:`${artifactDir}/e1-trainer-${width}-guidance.png`});

      // Focus continues into the existing form; no submissions, callbacks or domain changes.
      await page.locator("#trainer-guidance summary").filter({hasText:"Utwórz szkic wskazówki"}).click();
      await page.keyboard.press("Tab");
      check(await focusVisible(), `form focus hidden at ${width}`);
      check(await page.evaluate(() => document.activeElement.tagName === "INPUT"), "Tab did not enter existing form");
      await page.locator("#trainer-guidance summary").filter({hasText:"Utwórz szkic wskazówki"}).click();
      check(await page.evaluate(() => JSON.stringify(window.guidanceFixtureWorkspace)) === before, "navigation mutated historical/domain data");
      check(await page.evaluate(() => Object.values(window.guidanceFixtureCallbacks).every(rows => rows.length === 0)), "navigation triggered a write callback");

      if (width === 1038) {
        for (const [name, label] of [["brief", "Brief"], ["signals", "Sygnały"], ["report", "Review i raporty"]]) {
          await nav.getByRole("link", { name:label, exact:true }).click();
          if(name === "signals") await page.getByText("Pokaż historię przejrzanych sygnałów", {exact:true}).click();
          await page.screenshot({path:`${artifactDir}/e1-trainer-1038-${name}.png`});
        }
      }
    }

    for (const [channel, label] of [["app", "Aplikacja"], ["paper", "Papier"], ["hybrid", "Papier + aplikacja"]]) {
      await page.goto(`${base}&channel=${channel}`, {waitUntil:"networkidle"});
      const brief = await page.locator("#trainer-brief").innerText();
      check(brief.includes("Aktualne prowadzenie") && brief.includes(`Opublikowane prowadzenie · ${label}`), `wrong channel ${channel}`);
      check(!brief.includes("na papierze"), `hard-coded paper source for ${channel}`);
    }
    await page.goto(base, {waitUntil:"networkidle"});
    await page.getByText("Pokaż historię przejrzanych sygnałów", {exact:true}).click();
    const contact = await page.locator("#trainer-signals").innerText();
    check(/Wynik przeglądu z 30\.11\.2026: Wymaga kontaktu/.test(contact), "historical outcome/date lost");
    check(contact.includes("Kontakt potwierdzony: 1.12.2026"), "resolved contact lost");
    check(/Wynik przeglądu z 1\.12\.2026: Wymaga kontaktu/.test(contact), "unresolved history lost");
    check(!/e1000000-[\da-f-]+/.test(await page.locator("main").innerText()), "technical UUID visible by default");
    await page.getByText("Interpretacja, decyzja i zachowane źródła — tylko trener", {exact:true}).click();
    check(!/e1000000-[\da-f-]+/.test(await page.locator(".report-record").innerText()), "UUID exposed on normal report read");
    await page.locator(".report-record").getByText("Szczegóły techniczne źródła", {exact:true}).click();
    check((await page.locator(".report-record").innerText()).includes("e1000000-0000-4000-8000-000000000004"), "source UUID lost from audit");
    await page.getByText("Audyt zatwierdzenia i publikacji", {exact:true}).click();
    check((await page.locator(".report-record").innerText()).includes("e1000000-0000-4000-8000-000000000001"), "author UUID lost from audit");
    const historical = await page.locator("#trainer-sessions .record p").last().textContent();
    check(historical === "  Zachować historyczne ustalenie.\n\n  Wrócić do rozmowy.  ", "historical text changed");
    for (const state of ["empty", "loading", "error", "section-loading", "section-error", "contact-open", "foreign"]) {
      await page.goto(`${base}&state=${state}`, {waitUntil:"networkidle"});
      const text = await page.locator("body").innerText();
      if (state === "loading" || state === "error") {
        check(await page.locator(".trainer-section-nav").count() === 0, "navigation exposed stale context during failure/loading");
        check(text.includes(state === "loading" ? "Ładowanie procesu" : "Fikcyjny błąd odczytu"), `missing ${state} state`);
      }
      if (state === "empty") check(text.includes("Brak wskazówki.") && text.includes("Brak raportów."), "empty states missing");
      if (state.startsWith("section-")) {
        check(text.includes(state === "section-loading" ? "Ładowanie sekcji" : "Nie udało się wczytać tej sekcji"), "section failure hidden");
        await page.getByRole("link", {name:"Review i raporty", exact:true}).focus();
        await page.keyboard.press("Enter");
        check(await focusVisible(), "fallback section has no usable anchor");
      }
      if (state === "contact-open") {
        check(text.includes("Kontakt nadal wymagany"), "open contact state altered");
        await page.getByText("Potwierdź wykonany kontakt", {exact:true}).click();
        check(await page.getByRole("button", {name:"Zapisz potwierdzenie kontaktu"}).isVisible(), "open contact action altered");
      }
      if (state === "foreign") check(text.includes("Przegląd zapisuje właściciel klienta") && await page.getByRole("button", {name:"Zapisz potwierdzenie kontaktu"}).count() === 0, "foreign owner UI capability changed");
      check((await overflow()).length === 0, `overflow in ${state}`);
    }
    // 200% browser zoom equivalent: half-sized CSS viewport, plus actual 200% text enlargement.
    await page.setViewportSize({width:720,height:450});
    await page.goto(base, {waitUntil:"networkidle"});
    await page.addStyleTag({content:"body { font-size: 200%; }"});
    const zoomNav = page.getByRole("navigation", {name:"Sekcje karty klienta"});
    for (const label of ["Brief", "Historia", "Review i raporty"]) {
      await zoomNav.getByRole("link", {name:label,exact:true}).focus();
      await page.keyboard.press("Enter");
      check(await focusVisible(), `zoom target hidden: ${label}`);
      check((await overflow()).length === 0, `zoom overflow: ${await overflow()}`);
    }
    await page.screenshot({path:`${artifactDir}/e1-trainer-zoom-text-200.png`});
    check(pageErrors.length === 0, `browser errors: ${pageErrors.join("; ")}`);
    return {result:"E1_PRESENTATION_PASS",widths:[360,390,768,1038,1440],channels:["app","paper","hybrid"],states:7,zoom:"720x450 CSS reflow + 200% text; not a native browser zoom certification"};
  } finally { page.off("pageerror", onError); }
}
