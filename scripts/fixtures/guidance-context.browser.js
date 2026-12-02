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

  return {
    result: "GUIDANCE_CONTEXT_BROWSER_PASS",
    widthsChecked: [360, 390, 768, 1440],
    channelsChecked: ["app", "paper", "hybrid"]
  };
}
