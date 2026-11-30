# Track B — Walidacja przeglądarkowa Guidance i trwała regresja

Data: 2026-11-30
Bazowy PR: [#121](https://github.com/trenermedycznywarszawa/studio-las-v15/pull/121) (`753c906ed4bfd44271db1a518b6490119e1af248`)
Gałąź Track B: `antigravity/guidance-browser-regression-20261130`

## 1. Zakres prac

W osobnym, czystym worktree utworzonym na dokładnym HEAD PR #121 (`753c906ed4bfd44271db1a518b6490119e1af248`) domknięto adaptację Guidance oraz utrwalono powtarzalną regresję przeglądarkową:

- `assets/os/ui/trainer-guidance.js` — dodano istniejącą klasę `preserve-lines` do `plan.focus`, `plan.instructions`, `item.client_cue` i `item.stop_criteria` w podglądzie szkicu trenera (zachowując istniejące klasy, tekst, strukturę DOM i sposób renderowania).
- `scripts/fixtures/guidance-context.html` — dedykowana strona fixture.
- `scripts/fixtures/guidance-context.js` — fikcyjne dane i kontroler dla widoku trenera (`?view=trainer`) oraz klienta (`?view=client&channel=app|paper|hybrid`).
- `scripts/fixtures/guidance-context.browser.js` — powtarzalny scenariusz Playwright (zgodny z konwencją `scripts/fixtures/*.browser.js`).
- `scripts/e2e_guidance_context_local.mjs` — lokalny runner HTTP + Playwright (brak ścieżek bezwzględnych, zero żądań zewnętrznych, zrzuty ekranu do ignorowanego przez Git `output/playwright/`, deterministyczne sprzątanie serwera i przeglądarki w `finally`).

## 2. Uruchomienie z czystego checkoutu

Wymagania: Node.js (testowano na `v24.11.0`) oraz pakiet `playwright` z przeglądarką Chromium lub Edge (`STUDIO_LAS_E2E_BROWSER_CHANNEL`, domyślnie `msedge` na Windows).

```bash
# Jeśli playwright nie jest jeszcze zainstalowany lokalnie:
# npm install --no-save playwright && npx playwright install chromium
node scripts/e2e_guidance_context_local.mjs
```

Gdy `playwright` znajduje się w osobnym katalogu (np. cache `npx`), wystarczy wskazać `NODE_PATH` do tego katalogu `node_modules`.

## 3. Wykonane testy i wyniki

### PASS — lokalna regresja przeglądarkowa i testy Guidance

Polecenia:

- `node --check assets/os/ui/trainer-guidance.js`
- `node --check scripts/fixtures/guidance-context.js`
- `node --check scripts/fixtures/guidance-context.browser.js`
- `node --check scripts/e2e_guidance_context_local.mjs`
- `node scripts/e2e_guidance_context_local.mjs` → `GUIDANCE_CONTEXT_BROWSER_PASS` (`360`, `390`, `768`, `1440` px; kanały `app`, `paper`, `hybrid`)
- `node scripts/test_first_guidance.mjs`
- `node scripts/test_guidance_integrity_transport.mjs`

Zweryfikowane obszary:
- **Widok trenera (`360`, `1440` px):**
  - Otwarcie `Przygotuj pierwszą wskazówkę z tej PWD` klawiaturą (`Enter`), weryfikacja placeholderów (`focus`, `frequency`), zapis pierwszej wskazówki z zachowaniem payloadu callbacku oraz potwierdzenie braku automatycznej publikacji (`status === 'draft'`, `published_at === null`).
  - Zachowanie akapitów (`.preserve-lines` z `white-space: pre-wrap`) w `#trainer-guidance .guidance-record` (`>= 2` elementy) oraz `#trainer-guidance .draft-items-group` (`>= 1` element).
  - Edycja szkicu (`Edytuj szkic`) i działania (`Edytuj działanie`), tworzenie nowego szkicu i działania, sekwencja `Tab`, brak poziomego overflow.
- **Widok klienta (`360`, `390`, `768`, `1440` px; kanały `app`, `paper`, `hybrid`):**
  - W kanale `paper` widoczny komunikat o ustaleniach papierowych; w `app` i `hybrid` brak komunikatu papierowego.
  - Zrozumiałość: działanie, dawka, kiedy, po co, wariant na trudniejszy dzień, granica bezpieczeństwa (`Ustalona granica:`), bezpieczne renderowanie literalnego tekstu `<script>alert(1)</script>`, zachowanie akapitów (`.preserve-lines`), odpowiedź opcjonalna i osobne pytanie.
  - Brak poziomego overflow i zero żądań zewnętrznych.

### PASS — kontrola negatywna (wykrywanie regresji)

- Tymczasowe usunięcie `preserve-lines` z `item.clientCue` w `assets/os/ui/client.js` zatrzymało test błędem:
  `Error: Expected >=4 .preserve-lines elements, got 3` (kod wyjścia `1`).
- Tymczasowe usunięcie `preserve-lines` z elementu listy działań w `assets/os/ui/trainer-guidance.js` zatrzymało test błędem:
  `Error: Expected >=1 trainer .draft-items-group .preserve-lines, got 0` (kod wyjścia `1`).
- Po przywróceniu poprawnego kodu pełna regresja przeszła ponownie z kodem wyjścia `0`.

### NOT RUN (poza zakresem Track B)

- Integracja SQL/RLS/AAL2 oraz mutujące E2E na staging/produkcji.

## 4. Rekomendacja włączenia do CI (dla Codexa)

Współdzielone workflow CI nie były modyfikowane w ramach Track B. Po integracji zmian z PR #121 Codex może dodać krok do joba `local-regressions` (bez dostępu do sekretów i bez mutacji stagingu):

1. Zainstalować `playwright` (`npm install --no-save playwright && npx playwright install chromium`).
2. Uruchomić `STUDIO_LAS_E2E_BROWSER_CHANNEL= node scripts/e2e_guidance_context_local.mjs` (lub ustawić `chromium` bez kanału `msedge`).
3. Opcjonalnie zachować `output/playwright/*.png` jako artefakt wyłącznie na wypadek awarii (`if: failure()`).

## 5. Ograniczenia

- Etykiety `Po co:` / `Kiedy:` w widoku klienta pozostały poza zakresem (odłożone do P1).
- Testy opierają się na fikcyjnym kontrolerze/repozytorium i nie zastępują testów z rzeczywistą bazą Supabase.
