import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const check = (value, message) => { if (!value) throw Error(message); };
const proof = page => page.evaluate(() => window.trainingFixture.read());
const waitProof = (page, predicate) => page.waitForFunction(predicate);
const noOverflow = async (page, label) => check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Horizontal overflow: ${label}`);

async function qualifyLibraryInUi(page) {
  const summary = page.locator("summary", { hasText: "Jednostki treningowe i wspólna historia" });
  await summary.focus();
  await page.keyboard.press("Enter");
  const libPanel = page.locator("details.training-library-review");
  await libPanel.locator("summary").click();
  await libPanel.getByText("Wstawanie z krzesła — FIKCJA").waitFor();
  const chairCard = libPanel.locator("article.training-library-item", { hasText: "Wstawanie z krzesła — FIKCJA" });
  await chairCard.locator("summary").click();
  await chairCard.getByRole("button", { name: "Zatwierdź wersję tekstu", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().proof.qualifiedText === 1);
  await chairCard.getByRole("button", { name: "Zatwierdź wideo i prawa", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().proof.qualifiedMedia === 1);
}

async function openTrainerProgram(page, { planId = "d1000000-0000-4000-8000-000000000001", editable = false } = {}) {
  const select = page.getByLabel("Wersja Guidance", { exact: true });
  if (!(await select.isVisible())) {
    await page.locator("summary", { hasText: "Jednostki treningowe i wspólna historia" }).click();
  }
  await select.selectOption(planId);
  await page.locator(editable ? ".training-editor" : ".training-history").waitFor({state:"attached"});
  return page.locator(".training-editor");
}

async function plannedSet(parent, { min = 6, max = 8, load = 4, loadUnit = "kg", bandLabel = "", kind = "working" } = {}) {
  const row = parent.locator(".training-set").last();
  await row.getByLabel("Rodzaj serii", { exact: true }).selectOption(kind);
  await row.getByLabel("Powtórzenia od", { exact: true }).fill(String(min));
  await row.getByLabel("Powtórzenia do", { exact: true }).fill(String(max));
  await row.getByLabel("Jednostka obciążenia", { exact: true }).selectOption(loadUnit);
  if (loadUnit === "band_label") {
    await row.getByLabel("Jednostka obciążenia", { exact: true }).selectOption("band_label");
    await row.getByLabel("Opis oporu gumy", { exact: true }).fill(bandLabel);
  } else if (["kg","lb"].includes(loadUnit)) {
    await row.getByLabel("Obciążenie", { exact: true }).fill(String(load));
  }
}

async function makeProgramTestA(page) {
  await qualifyLibraryInUi(page);
  const editor = await openTrainerProgram(page, { editable: true });
  const units = [
    { name: "Krótka praktyka", form: "practice", level: 0, when: "Po porannej kawie", setting: "home" },
    { name: "Studio", form: "full", level: 2, when: "Podczas spotkania", setting: "studio", context: "coached" },
    { name: "Dom A", form: "micro", level: 2, when: "Wtorek po pracy", setting: "home" },
    { name: "Dom B", form: "full", level: 1, when: "Sobota przed spacerem", setting: "home" }
  ];
  for (const entry of units) {
    await editor.getByRole("button", { name: "Dodaj jednostkę", exact: true }).click();
    const unit = editor.locator(".training-unit-editor").last();
    await unit.getByLabel("Nazwa jednostki", { exact: true }).fill(entry.name);
    await unit.getByLabel("Forma działania", { exact: true }).selectOption(entry.form);
    await unit.getByLabel("Dzień, częstotliwość lub naturalna kotwica", { exact: true }).fill(entry.when);
    await unit.getByLabel("Miejsce", { exact: true }).selectOption(entry.setting);
    await unit.getByLabel("Sposób wykonania", { exact: true }).selectOption(entry.context || "independent");
    await unit.getByLabel("Szukaj ćwiczenia PL lub EN", { exact: true }).fill(entry.name === "Dom B" ? "guma" : "krzesło");
    await unit.getByRole("button", { name: "Wyszukaj w bibliotece", exact: true }).click();
    // Unreviewed exercise cannot enter library search results
    check(await unit.getByRole("button", { name: "Niezatwierdzony szkic — FIKCJA", exact: true }).count() === 0, "Unreviewed draft leaked into search");
    await unit.getByRole("button", { name: entry.name === "Dom B" ? "Przyciąganie gumy — FIKCJA" : "Wstawanie z krzesła — FIKCJA", exact: true }).click();
    const item = unit.locator(".training-item-editor").last();
    await item.getByLabel("Nazwa dla klienta", { exact: true }).fill(`${entry.name}: fikcyjne ćwiczenie`);
    await item.getByLabel("Indywidualna wskazówka i cel", { exact: true }).fill(`FIKCJA ${entry.name}: wskazówka bazowa do weryfikacji.`);
    await item.getByLabel("Uzgodniona granica ograniczenia lub przerwania", { exact: true }).fill("FIKCJA: zakończ zadanie w uzgodnionym punkcie.");
    if (entry.name === "Dom A") {
      await item.getByLabel("Dołącz zatwierdzony film instruktażowy", { exact: true }).check();
    }
    await item.getByLabel("Poziom zapisu", { exact: true }).selectOption(String(entry.level));
    if (entry.level > 0) {
      await item.getByLabel("Dlaczego te dane mają zmienić decyzję?", { exact: true }).fill("FIKCJA: porównanie ustalonej i wykonanej dawki.");
      for (const field of entry.level === 2 ? ["Powtórzenia", "Obciążenie", "Krótka odpowiedź"] : ["Krótka odpowiedź"]) {
        await item.getByLabel(`Zbieraj: ${field}`, { exact: true }).check();
      }
      if (entry.level === 1) check(!await item.getByLabel("Zbieraj: Powtórzenia", { exact: true }).isVisible(), "Level1 exposes numerical collection controls");
    } else {
      check(!await item.getByLabel("Dlaczego te dane mają zmienić decyzję?", { exact: true }).isVisible(), "Level0 exposes recording-purpose controls");
    }
    await item.getByRole("button", { name: "Dodaj planowaną serię", exact: true }).click();
    if (entry.name === "Dom B") {
      await plannedSet(item.locator(".training-planned-sets"), { min: 8, max: 10, loadUnit: "band_label", bandLabel: "Guma lekka" });
    } else {
      await plannedSet(item.locator(".training-planned-sets"), entry.name === "Studio" ? { min: 4, max: 4, loadUnit:"bodyweight", kind: "warmup" } : { min: entry.level ? 6 : 2, max: entry.level ? 8 : 3, load: entry.level ? 4 : 0 });
    }
    if (entry.level === 2) {
      await item.getByRole("button", { name: "Dodaj planowaną serię", exact: true }).click();
      await plannedSet(item.locator(".training-planned-sets"), { min: 6, max: 8, load: 5 });
    }
    if (entry.name === "Dom A") {
      const minimum = item.getByRole("group", { name: "Wariant minimalny — opcjonalny", exact: true });
      await minimum.getByLabel("Instrukcja", { exact: true }).fill("FIKCJA: wersja minimalna do weryfikacji.");
      await minimum.getByLabel("Granica wariantu", { exact: true }).fill("FIKCJA: przerwij przy pierwszym dyskomforcie.");
      await minimum.getByRole("button", { name: "Dodaj serię: Minimalny", exact: true }).click();
      await plannedSet(minimum, { min: 1, max: 2, load: 0, loadUnit:"lb" });
      const short = item.getByRole("group", { name: "Wariant skrócony — opcjonalny", exact: true });
      await short.getByLabel("Instrukcja", { exact: true }).fill("FIKCJA: wariant skrócony.");
      await short.getByLabel("Granica wariantu", { exact: true }).fill("FIKCJA: przerwij zgodnie z granicą.");
      await short.getByRole("button", { name: "Dodaj serię: Skrócony", exact: true }).click();
      await plannedSet(short, { min: 2, max: 3, loadUnit:"bodyweight" });
      const subst = item.getByRole("group", { name: "Wariant zastępczy — opcjonalny", exact: true });
      await subst.getByLabel("Szukaj ćwiczenia zastępczego", { exact: true }).fill("Band");
      await subst.getByRole("button", { name: "Znajdź ćwiczenie zastępcze", exact: true }).click();
      await subst.getByRole("button", { name: "Przyciąganie gumy — FIKCJA", exact: true }).click();
      await subst.getByLabel("Instrukcja", { exact: true }).fill("FIKCJA: zamiennik bez wideo i bez dziedziczenia wskazówki bazowej.");
      await subst.getByLabel("Granica wariantu", { exact: true }).fill("FIKCJA: granica zamiennika.");
      await subst.getByRole("button", { name: "Dodaj serię: Zastępczy", exact: true }).click();
      await plannedSet(subst, { min: 6, max: 8, loadUnit: "band_label", bandLabel: "Guma żółta" });
    }
  }

  // Test moving an accidental unit/item and deleting a saved draft item + empty unit cleanly
  await editor.getByRole("button", { name: "Dodaj jednostkę", exact: true }).click();
  const tempUnit = editor.locator(".training-unit-editor").last();
  await tempUnit.getByLabel("Nazwa jednostki", { exact: true }).fill("Tymczasowa jednostka");
  await tempUnit.getByLabel("Dzień, częstotliwość lub naturalna kotwica", { exact: true }).fill("Do usunięcia");
  await tempUnit.getByLabel("Szukaj ćwiczenia PL lub EN", { exact: true }).fill("Band");
  await tempUnit.getByRole("button", { name: "Wyszukaj w bibliotece", exact: true }).click();
  await tempUnit.getByRole("button", { name: "Przyciąganie gumy — FIKCJA", exact: true }).click();
  const tempItem = tempUnit.locator(".training-item-editor").last();
  await tempItem.getByLabel("Indywidualna wskazówka i cel", { exact: true }).fill("Omyłkowa pozycja do usunięcia po zapisie");
  await tempItem.getByLabel("Uzgodniona granica ograniczenia lub przerwania", { exact: true }).fill("Stop");
  await editor.getByRole("button", { name: "Zapisz jednostki w szkicu", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().plan.training_units.length === 5);

  // Reopen saved draft: test moving saved item between units + move reminder, then delete saved item & empty unit!
  let editor2 = await openTrainerProgram(page, { editable: true });
  const savedTempUnit = editor2.locator(".training-unit-editor").last();
  await savedTempUnit.locator(".training-item-editor").last().getByRole("button", { name: "Do poprzedniej jednostki", exact: true }).click();
  await editor2.getByText("Przeniesiono ćwiczenie. Sprawdź jego indywidualny kontekst i częstotliwość przed zapisem.").waitFor();
  await editor2.locator(".training-unit-editor").nth(3).locator(".training-item-editor").last().getByRole("button", { name: "Usuń pozycję ze szkicu", exact: true }).click();
  await savedTempUnit.getByRole("button", { name: "Usuń pustą jednostkę", exact: true }).click();
  await editor2.getByRole("button", { name: "Zapisz jednostki w szkicu", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().plan.training_units.length === 4 && window.trainingFixture.read().items.length === 4);

  // Reopen & reorder Dom B earlier then back -> verifies unit reorder
  editor2 = await openTrainerProgram(page, { editable: true });
  const domB = editor2.locator(".training-unit-editor").nth(3);
  await domB.getByRole("button", { name: "Przesuń jednostkę wcześniej", exact: true }).click();
  await editor2.locator(".training-unit-editor").nth(2).getByRole("button", { name: "Przesuń jednostkę później", exact: true }).click();
  await editor2.getByRole("button", { name: "Zapisz jednostki w szkicu", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().plan.content_revision >= 4);

  const draft = await proof(page);
  check(draft.plan.status === "draft" && !draft.plan.approved_at && !draft.plan.published_at, "Draft save approved or published guidance");
  const domAItem = draft.items.find(item => item.name.startsWith("Dom A:"));
  check(domAItem.training_spec.variants.short.plannedSets[0].loadUnit === "bodyweight" && !("load" in domAItem.training_spec.variants.short.plannedSets[0]), "Bodyweight short variant was changed or acquired a number");
  check(draft.items.find(i=>i.name.startsWith("Studio:")).training_spec.plannedSets[0].loadUnit === "bodyweight", "Bodyweight main set did not survive saved draft reopen");
  check(domAItem.video_url === "https://example.invalid/chair-demo", "Approved video was not attached to base Dom A item");
  check(!domAItem.training_spec.variants.substitute.videoUrl, "Substitute without own video leaked base video");
  check(domAItem.training_spec.variants.substitute.inheritBaseCue === false, "Substitute defaulted inheritBaseCue to true");

  await page.getByRole("button", { name: "Zatwierdź tę treść do publikacji", exact: true }).click();
  await waitProof(page, () => !!window.trainingFixture.read().plan.approved_at);
  await page.getByRole("button", { name: "Opublikuj jako aktualną wskazówkę", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().plan.status === "active");
  return draft;
}

function unitCard(page, name) { return page.locator("article.record").filter({ has: page.getByRole("heading", { name, exact: true }) }); }

async function executionFlowTestB(page, width, artifactDir) {
  await page.getByRole("button", { name: "Widok klienta", exact: true }).click();
  await page.getByRole("heading", { name: "Twój trening", exact: true }).waitFor();
  const practice = unitCard(page, "Krótka praktyka");
  await practice.getByText("Zobacz ćwiczenia i ustaloną dawkę", { exact: true }).click();
  check((await proof(page)).proof.starts === 0, "Level0 preview created an execution");
  check(await practice.getByRole("button", { name: "Zapisz wykonanie", exact: true }).count() === 0, "Level0 has a log-start button");
  check(!(await page.locator(".client-workspace").innerText()).match(/(^|\s)null(\s|$)/),"Literal null in client instruction");
  check((await unitCard(page,"Studio").innerText()).includes("Nie wykonuj jej samodzielnie w domu"),"Coached unit suggests independent home exercise");
  await noOverflow(page, `client units ${width}`);
  await page.screenshot({ path: resolve(artifactDir, `training-client-units-${width}.png`), fullPage: true });

  await unitCard(page, "Dom A").getByRole("button", { name: "Zapisz wykonanie", exact: true }).click();
  await page.locator(".training-execution-form").waitFor();
  let form = page.locator(".training-execution-form"), item = form.locator(".training-item");
  check(await item.locator(".training-set").count() === 0, "Planned sets were copied into actual execution");

  // Verify base video exists on standard, disappears on substitute without own video, and base clientCue never leaks onto substitute!
  check(await item.getByRole("link", { name: "Materiał instruktażowy", exact: true }).count() === 1, "Approved base video missing in standard view");
  await item.getByLabel("Wykonany wariant", { exact: true }).selectOption("substitute");
  check(await item.getByRole("link", { name: "Materiał instruktażowy", exact: true }).count() === 0, "Base video leaked onto substitute variant!");
  check(!(await item.innerText()).includes("wskazówka bazowa do weryfikacji"), "Base clientCue leaked onto substitute variant!");

  // Test band_label input without fake kg, then switch back to short & test numeric checkpoints + correction + question + retry
  await item.getByLabel("Wykonany wariant", { exact: true }).selectOption("short");
  await item.getByLabel("Jak wykonano to działanie?", { exact: true }).selectOption("changed_or_partial");
  for (const values of [{ reps: 5, load: 2 }, { reps: 3, load: 1.5 }]) {
    await item.getByRole("button", { name: "Dodaj wykonaną serię", exact: true }).click();
    const row = item.locator(".training-set").last();
    check(await row.getByLabel("Powtórzenia", { exact: true }).inputValue() === "", "Actual repetitions were prefilled");
    check(await row.getByLabel("Obciążenie", { exact: true }).inputValue() === "", "Actual load was prefilled");
    await row.getByLabel("Rodzaj serii", { exact: true }).selectOption("working");
    await row.getByLabel("Powtórzenia", { exact: true }).fill(String(values.reps));
    await row.getByLabel("Jednostka obciążenia", { exact: true }).selectOption("kg");
    await row.getByLabel("Obciążenie", { exact: true }).fill(String(values.load));
  }
  await item.getByLabel("Własna krótka odpowiedź (opcjonalna)", { exact: true }).fill("FIKCJA: zachowaj tę niezapisaną notatkę podczas pytania.");
  await form.getByRole("button", { name: "Zapisz część treningu", exact: true }).click();
  check((await proof(page)).proof.checkpoints === 0, "Unconfirmed actual series were persisted");
  await form.getByText("Potwierdź rzeczywiste wartości wpisanej serii.", { exact: true }).waitFor();

  const question = page.locator(".training-execution .training-question");
  await question.getByRole("button", { name: "Mam pytanie / potrzebuję kontaktu", exact: true }).click();
  await question.getByLabel("Treść pytania", { exact: true }).fill("FIKCJA: czy przy kolejnym wykonaniu pozostać przy uzgodnionym wariancie?");
  await question.getByRole("button", { name: "Wyślij pytanie", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().proof.questions === 1);
  check(await item.getByLabel("Własna krótka odpowiedź (opcjonalna)", { exact: true }).inputValue() === "FIKCJA: zachowaj tę niezapisaną notatkę podczas pytania.", "Question erased unsaved execution note");
  check(await item.locator(".training-set").count() === 2, "Question erased unsaved series");
  for (const checkbox of await item.getByLabel("Potwierdzam rzeczywiste wartości tej serii", { exact: true }).all()) await checkbox.check();
  await noOverflow(page, `execution editing ${width}`);

  const focus = item.locator(".training-set").first().getByLabel("Powtórzenia", { exact: true });
  await focus.focus();
  await page.keyboard.press("Tab");
  check(await page.evaluate(() => document.activeElement?.getAttribute("name")) === "load", "Keyboard focus did not move from repetitions to load");
  await page.screenshot({ path: resolve(artifactDir, `training-client-execution-${width}.png`), fullPage: true });
  await page.evaluate(()=>{document.documentElement.style.zoom="2";});
  await noOverflow(page,`client execution 200 percent ${width}`);
  await page.screenshot({path:resolve(artifactDir,`training-client-execution-200-percent-${width}.png`),fullPage:true});
  await page.evaluate(()=>{document.documentElement.style.zoom="";});

  await form.getByRole("button", { name: "Zapisz część treningu", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().proof.checkpoints === 1);
  await page.getByText("Zapisano część wykonania. Możesz kontynuować później.",{exact:true}).waitFor();
  await page.getByRole("button", { name: "Utrać następną odpowiedź zapisu", exact: true }).click();
  await page.locator(".training-execution-form").getByRole("button", { name: "Zapisz przerwanie", exact: true }).click();
  await page.getByRole("button", { name: "Ponów ten sam zapis", exact: true }).waitFor();
  check((await proof(page)).proof.checkpoints === 2, "Lost acknowledgement did not persist exactly one checkpoint");
  await page.getByRole("button", { name: "Ponów ten sam zapis", exact: true }).click();
  await waitProof(page, () => !document.querySelector(".training-execution button")?.textContent?.includes("Ponów ten sam zapis"));
  await page.getByLabel("Powód korekty (dla korekty historii)", { exact: true }).waitFor();

  form = page.locator(".training-execution-form");
  item = form.locator(".training-item");
  await form.getByLabel("Powód korekty (dla korekty historii)", { exact: true }).fill("FIKCJA: poprawiono omyłkę liczby powtórzeń pierwszej serii.");
  await item.locator(".training-set").first().getByLabel("Powtórzenia", { exact: true }).fill("4");
  await form.getByRole("button", { name: "Zapisz korektę (zapis przerwania)", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().proof.corrections === 1);

  await page.getByRole("button", { name: "Widok klienta", exact: true }).click();
  await page.locator("summary").filter({hasText:/^Historia wykonania$/}).click();
  await page.locator(".training-history > article").first().waitFor();

  // Start second occurrence on Dom A -> verify previous comparable execution renders for "short" variant with corrected reps (4) and load (2)!
  await unitCard(page, "Dom A").getByRole("button", { name: "Zapisz wykonanie", exact: true }).click();
  await page.locator(".training-execution-form").waitFor();
  const secondItem = page.locator(".training-execution-form .training-item");
  await secondItem.getByLabel("Wykonany wariant", { exact: true }).selectOption("short");
  await secondItem.locator(".training-previous-comparable").getByText(/Poprzednie porównywalne wykonanie/).waitFor();
  const prevText = await secondItem.locator(".training-previous-comparable").innerText();
  check(prevText.includes("Powtórzenia: 4") && prevText.includes("Dane historyczne, nie zalecenie") && prevText.includes("Przerwane wykonanie") && prevText.includes("Dom A: fikcyjne ćwiczenie") && prevText.includes("Twój zapis"), "Previous comparable performance omitted historical confirmed dose");
  await secondItem.screenshot({path:resolve(artifactDir,`training-previous-comparable-${width}.png`)});
  // Also record a band_label set cleanly on substitute to prove band_label UI works end-to-end
  await secondItem.getByLabel("Wykonany wariant", { exact: true }).selectOption("substitute");
  await secondItem.getByLabel("Jak wykonano to działanie?", { exact: true }).selectOption("done_as_planned");
  await secondItem.getByRole("button", { name: "Dodaj wykonaną serię", exact: true }).click();
  const bandRow = secondItem.locator(".training-set").last();
  await bandRow.getByLabel("Rodzaj serii", { exact: true }).selectOption("working");
  await bandRow.getByLabel("Jednostka obciążenia", { exact: true }).selectOption("band_label");
  await bandRow.getByLabel("Opis oporu gumy", { exact: true }).fill("Guma zielona");
  await bandRow.getByLabel("Potwierdzam rzeczywiste wartości tej serii", { exact: true }).check();
  await secondItem.getByRole("button",{name:"Dodaj wykonaną serię",exact:true}).click();
  const bodyRow=secondItem.locator(".training-set").last();
  await bodyRow.getByLabel("Rodzaj serii",{exact:true}).selectOption("working");
  await bodyRow.getByLabel("Jednostka obciążenia",{exact:true}).selectOption("bodyweight");
  await bodyRow.getByLabel("Potwierdzam rzeczywiste wartości tej serii",{exact:true}).check();
  await page.locator(".training-execution-form").getByRole("button", { name: "Zakończ zapis", exact: true }).click();
  await waitProof(page, () => window.trainingFixture.read().executions.length === 2 && window.trainingFixture.read().executions[1].status === "completed");

  await page.getByRole("button", { name: "Widok klienta", exact: true }).click();
  await page.locator("summary").filter({hasText:/^Historia wykonania$/}).click();
  await page.locator(".training-history > article").first().waitFor();
  await noOverflow(page, `client recovered history ${width}`);
  await page.screenshot({ path: resolve(artifactDir, `training-client-history-${width}.png`), fullPage: true });
  return proof(page);
}

export default async function runTrainingContextSuite(page, origin, artifactDir) {
  const results = [], errors = [];
  page.on("pageerror", error => errors.push(error.message));
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${origin}/scripts/fixtures/training-context.html`, { waitUntil: "networkidle" });
    await makeProgramTestA(page);
    await noOverflow(page, `published trainer ${width}`);
    await page.screenshot({ path: resolve(artifactDir, `training-trainer-published-${width}.png`), fullPage: true });

    const clientResult = await executionFlowTestB(page, width, artifactDir);

    const programBefore=await page.evaluate(()=>JSON.stringify({plans:window.trainingFixture.read().plans,items:window.trainingFixture.read().items}));
    const queue=await page.evaluate(()=>window.trainingFixture.showT2Trainer(true));
    await page.screenshot({path:resolve(artifactDir,`training-attention-open-${width}.png`),fullPage:true});
    check(queue.attention.filter(x=>x.sourceType==="training-execution").length===1,"Stopped retry/correction duplicated attention");
    const signal=queue.attention.find(x=>x.sourceType==="training-execution");
    check(signal.clientId==="c1000000-0000-4000-8000-000000000001" && signal.client==="Osoba Fikcyjna" && signal.reason==="Wykonanie treningowe do przeglądu","Wrong attention client or case");
    const trainingCase=page.locator(`.attention-case[data-signal-key=${JSON.stringify(signal.signalKey)}]`);
    const actionName=label=>`${label}: ${signal.client} — ${signal.reason}`;
    check(await trainingCase.count()===1,"Training signal must identify exactly one case");
    check(queue.attention.some(x=>x.sourceType==="client-response"),"Independent client question missing");
    check(await trainingCase.getByRole("button",{name:actionName("Potrzebny kontakt"),exact:true}).count()===1,"Contact action lost its exact client/case name");
    await trainingCase.getByRole("button",{name:actionName("Otwórz kontekst"),exact:true}).click();
    check((await page.evaluate(()=>window.trainingFixture.signalReviews())).length===0,"Opening context reviewed a signal");
    await page.getByRole("navigation",{name:"Sekcje karty klienta"}).getByRole("link",{name:"Trening",exact:true}).click();
    check(await page.locator("#trainer-training").evaluate(el=>el.open),"Direct training navigation did not disclose module");
    check(await page.locator("summary").filter({hasText:/^Historia wykonania$/}).evaluate(el=>!el.parentElement.open),"History expanded by default");
    await noOverflow(page,`full trainer navigation ${width}`);
    await page.screenshot({path:resolve(artifactDir,`training-direct-nav-${width}.png`),fullPage:true});
    await page.evaluate(()=>{document.documentElement.style.zoom="2";});
    await page.getByRole("navigation",{name:"Sekcje karty klienta"}).getByRole("link",{name:"Trening",exact:true}).click();
    await noOverflow(page,`trainer 200 percent ${width}`);
    check(await page.getByText("Ładowanie procesu…",{exact:true}).count()===0,"Finished fixture workspace showed persistent loading");
    await page.screenshot({path:resolve(artifactDir,`training-trainer-200-percent-${width}.png`),fullPage:true});
    await page.evaluate(()=>{document.documentElement.style.zoom="";});
    await page.getByRole("button",{name:"Uwaga trenera",exact:true}).click();
    await trainingCase.getByRole("button",{name:actionName("Przejrzane · bez zmiany"),exact:true}).click();
    const reviews=await page.evaluate(()=>window.trainingFixture.signalReviews());
    check(reviews.length===1 && reviews[0].client_id===signal.clientId && reviews[0].signal_key===signal.signalKey && reviews[0].outcome==="noted_no_change","Review must write only the selected client and signal");
    check(await trainingCase.count()===0,"Explicit review did not close exact execution source");
    check(await page.locator(".attention-case").count()===1,"Training review closed independent question");
    check(await page.evaluate(()=>JSON.stringify({plans:window.trainingFixture.read().plans,items:window.trainingFixture.read().items}))===programBefore,"Attention review changed published dose");
    await page.screenshot({path:resolve(artifactDir,`training-attention-reviewed-${width}.png`),fullPage:true});

    await page.getByRole("button",{name:"Widok klienta",exact:true}).click();
    await page.locator("summary").filter({hasText:/^Historia wykonania$/}).click();
    await page.locator(".training-history > article",{hasText:"Przerwany"}).getByRole("button",{name:"Popraw zapis",exact:true}).click();
    await page.getByLabel("Powód korekty (dla korekty historii)",{exact:true}).fill("FIKCJA: nowe doprecyzowanie po przeglądzie trenera.");
    await page.getByRole("button",{name:"Zapisz korektę (zapis przerwania)",exact:true}).click();
    await waitProof(page,()=>window.trainingFixture.read().proof.corrections===2);
    const correctedQueue=await page.evaluate(()=>window.trainingFixture.showT2Trainer(true));
    const newSignal=correctedQueue.attention.filter(x=>x.sourceType==="training-execution");
    check(newSignal.length===1 && newSignal[0].signalKey!==queue.attention.find(x=>x.sourceType==="training-execution").signalKey,"Correction silently inherited earlier review");
    check(correctedQueue.attention.some(x=>x.sourceType==="client-response"),"Correction lost independent question");
    await page.screenshot({path:resolve(artifactDir,`training-attention-correction-${width}.png`),fullPage:true});

    // Trainer records decision & coached execution, then tests Variant A & >50 pagination
    await page.getByRole("button", { name: "Widok trenera", exact: true }).click();
    await openTrainerProgram(page);
    await page.locator("summary").filter({hasText:/^Historia wykonania$/}).click();
    await page.getByRole("button", { name: "Zapisz interpretację i następną decyzję", exact: true }).first().click();
    await page.getByLabel("Interpretacja trenera", { exact: true }).fill("FIKCJA: prywatna interpretacja trenera.");
    await page.getByLabel("Następna świadoma decyzja", { exact: true }).fill("FIKCJA: zachowuję program do rozmowy.");
    await page.getByRole("button", { name: "Zapisz decyzję do tej rewizji wykonania", exact: true }).click();
    await waitProof(page, () => window.trainingFixture.read().proof.decisions === 1);

    // Clone published plan into unapproved draft, delete an item in cloned draft without affecting published v2
    await page.getByRole("button", { name: "Utwórz nowy szkic całej wskazówki", exact: true }).click();
    await waitProof(page, () => window.trainingFixture.read().proof.clones === 1);
    const clonedId = (await proof(page)).plan.id;
    const clonedEditor = await openTrainerProgram(page, { planId: clonedId, editable: true });
    await clonedEditor.locator(".training-item-editor").first().getByRole("button", { name: "Usuń pozycję ze szkicu", exact: true }).click();
    await clonedEditor.locator(".training-unit-editor").first().getByRole("button", { name: "Usuń pustą jednostkę", exact: true }).click();
    await clonedEditor.getByRole("button", { name: "Zapisz jednostki w szkicu", exact: true }).click();
    await waitProof(page, () => window.trainingFixture.read().plan.training_units.length === 3);

    // Pagination >50 + Variant A (Review keeps qualification; DEFER_CONSULT stops active guidance while keeping history)
    await page.evaluate(() => window.trainingFixture.recordReviewSession());
    check((await proof(page)).qualificationDecision === "START", "Review revoked START qualification");
    await page.evaluate(() => window.trainingFixture.seedOldExecutions(52));
    await page.getByRole("button", { name: "Widok klienta", exact: true }).click();
    await page.locator("summary").filter({hasText:/^Historia wykonania$/}).click();
  await page.locator(".training-history > article").first().waitFor();
    const page1Count = await page.locator(".training-history > article").count();
    check(page1Count === 50, `Expected page 1 to show 50 items, got ${page1Count}`);
    await page.getByRole("button", { name: "Wczytaj starszą historię", exact: true }).click();
    await page.waitForFunction(() => document.querySelectorAll(".training-history > article").length === 54);
    const clientText = await page.locator(".client-workspace").innerText();
    check(!clientText.includes("FIKCJA: prywatna interpretacja trenera."), "Trainer interpretation leaked to client");

    // Lose qualification -> client sees neutral pause message, zero homePlan, keeps history & historical correction
    await page.evaluate(() => window.trainingFixture.setQualification("DEFER_CONSULT"));
    await page.getByText("Bieżące prowadzenie jest wstrzymane do czasu aktualizacji kwalifikacji u trenera.").waitFor();
    check(await page.getByRole("button", { name: "Zapisz wykonanie", exact: true }).count() === 0, "Disqualified portal exposed active start button");
    check(await page.locator(".training-history > article").count() > 0, "Disqualified portal hid permitted history");

    // Blocker 1 UI E2E: START #2 alone MUST NOT re-activate previous program; trainer confirmation activates it
    await page.evaluate(() => window.trainingFixture.setQualification("START"));
    await page.getByText("Po nowej decyzji START aktywny program wymaga świadomego potwierdzenia aktualności przez trenera.").waitFor();
    check(await page.getByRole("button", { name: "Zapisz wykonanie", exact: true }).count() === 0, "START #2 alone auto-reactivated previous program in UI");
    await page.getByRole("button", { name: "Widok trenera", exact: true }).click();
    await openTrainerProgram(page, { planId: "d1000000-0000-4000-8000-000000000001" });
    await page.getByRole("button", { name: "Potwierdź dalszą aktualność programu", exact: true }).click();
    await waitProof(page, () => window.trainingFixture.read().proof.confirmations === 1);
    await page.getByRole("button", { name: "Widok klienta", exact: true }).click();
    await page.getByRole("button", { name: "Zapisz wykonanie", exact: true }).first().waitFor();

    // Edge page zoom through Chromium's native page-zoom keyboard shortcut.
    await page.keyboard.press("Control+0");
    for(let i=0;i<4;i++)await page.keyboard.press("Control++");
    const zoom=await page.evaluate(()=>({inner:innerWidth,outer:outerWidth,dpr:devicePixelRatio}));
    // Headless Edge may ignore UI zoom shortcuts; CSS zoom provides reflow evidence only.
    if(zoom.inner===width)await page.addStyleTag({content:"html { zoom: 2; }"});
    await noOverflow(page,`200 percent reflow ${width}`);
    await page.screenshot({path:resolve(artifactDir,`training-client-200-percent-${width}.png`),fullPage:true});
    await page.keyboard.press("Control+0");
    results.push({ zoom200:zoom.inner===width?"CSS zoom 2 reflow (headless shortcut ignored)":"Edge page zoom", width, proof: (await proof(page)).proof, page1Count, qualificationCheck: "PASS" });
  }
  check(errors.length === 0, `Page errors: ${errors.join("; ")}`);
  await writeFile(resolve(artifactDir, "synthetic-proof.json"), JSON.stringify(results, null, 2) + "\n");
  return {
    widths: [390, 1440],
    scenarios: results,
    additionalChecks: [
      "Test A LOCAL: bodyweight/kg/lb/band draft readback, Polish search, direct real trainer navigation, exact-source attention, open vs explicit review, independent question, correction reopens review",
      "Test B LOCAL: readable previous stopped/partial result, assigned name, actual bodyweight without number and band label, partial/stop/retry/correction/question, 50+ history pagination, private decision exclusion, qualification pause"
    ],
    pageErrors: errors,
    limits: ["Fixture transport is not SQL/RLS evidence", "No external services or real messages", "No human usability validation"]
  };
}
