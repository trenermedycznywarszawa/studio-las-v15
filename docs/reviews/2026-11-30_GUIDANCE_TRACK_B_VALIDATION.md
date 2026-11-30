# Track B — Walidacja przeglądarkowa Guidance i trwała regresja

Data: 2026-11-30  
Bazowy PR: [#121](https://github.com/trenermedycznywarszawa/studio-las-v15/pull/121) (`753c906ed4bfd44271db1a518b6490119e1af248`)  
Gałąź Track B: `antigravity/guidance-browser-regression-20261130`

## 1. Zakres prac

W osobnym, czystym worktree utworzonym na dokładnym HEAD PR #121 (`753c906ed4bfd44271db1a518b6490119e1af248`) przygotowano trwałą regresję przeglądarkową dla adaptacji Guidance (bez modyfikacji plików produkcyjnych UI, SQL, CI ani `runtime.js`):

- `scripts/fixtures/guidance-context.html` — dedykowana strona fixture.
- `scripts/fixtures/guidance-context.js` — fikcyjne dane i kontroler dla widoku trenera (`?view=trainer`) oraz klienta (`?view=client&channel=app|paper|hybrid`).
- `scripts/fixtures/guidance-context.browser.js` — powtarzalny scenariusz Playwright (zgodny z konwencją `scripts/fixtures/*.browser.js`).
- `scripts/e2e_guidance_context_local.mjs` — lokalny runner HTTP + Playwright (zero żądań zewnętrznych, zrzuty ekranu do `output/playwright/`).

## 2. Wykonane testy i wyniki

### PASS — lokalna regresja przeglądarkowa (Playwright / Edge `158.0.4370.45`)

Polecenie:

```powershell
node scripts/e2e_guidance_context_local.mjs
```

Zweryfikowane obszary:
- **Widok trenera (`360` px, `1440` px):**
  - Otwarcie `Przygotuj pierwszą wskazówkę z tej PWD` klawiaturą (`Enter`), weryfikacja placeholderów (`focus`, `frequency`), zapis pierwszej wskazówki z zachowaniem payloadu callbacku oraz potwierdzenie braku automatycznej publikacji (`status === 'draft'`, `published_at === null`).
  - Edycja szkicu (`Edytuj szkic`) oraz działania (`Edytuj działanie`), w tym wielowierszowego wariantu na trudniejszy dzień w `client_cue`.
  - Tworzenie nowego szkicu (`Utwórz szkic wskazówki`) i dodawanie działania (`Dodaj działanie do szkicu`) z testem sekwencji `Tab`.
  - Brak poziomego overflow przy `360` i `1440` px.
- **Widok klienta (`360`, `390`, `768`, `1440` px) i kanały (`app`, `paper`, `hybrid`):**
  - W kanale `paper` widoczny komunikat o ustaleniach papierowych; w `app` i `hybrid` brak komunikatu papierowego.
  - Zrozumiałość pięciu elementów: działanie (`Wstawanie z krzesła`), dawka (`2 × 6 powtórzeń`), kiedy (`Po porannej kawie · wtorek i piątek`), po co (`Po co: żeby odciążyć kolano na schodach.`), wariant na trudniejszy dzień (`Wariant na trudniejszy dzień: 1 × 3 powtórzenia bez pośpiechu.`) oraz granica bezpieczeństwa (`Ustalona granica: ...`).
  - Zachowanie podziału wierszy (`.preserve-lines` z `white-space: pre-wrap` na >=4 elementach) oraz bezpieczne renderowanie tekstu literalnego (`<script>alert(1)</script>` bez wstrzyknięcia znaczników).
  - Przekazanie opcjonalnej odpowiedzi (`Zapisz odpowiedź` → potwierdzenie `Odpowiedź zapisana · ...`, `contactRequested === false`) oraz niezależnego pytania (`Mam pytanie / potrzebuję kontaktu` → `Wyślij pytanie` → `Pytanie zapisane. Jest dostępne dla Damiana.`).
  - Brak poziomego overflow na wszystkich sprawdzonych szerokościach (`360`, `390`, `768`, `1440` px) i brak żądań zewnętrznych.

### PASS — kontrola negatywna (wykrywanie regresji)

- Tymczasowe usunięcie klasy `preserve-lines` z `item.clientCue` w `assets/os/ui/client.js` spowodowało natychmiastowe zatrzymanie testu z błędem:
  `Error: Expected >=4 .preserve-lines elements, got 3` (kod wyjścia `1`).
- Po przywróceniu pliku (`git checkout -- assets/os/ui/client.js`) pełny test ponownie zakończył się wynikiem `GUIDANCE_CONTEXT_BROWSER_PASS` (kod wyjścia `0`).

### NOT RUN (poza zakresem Track B)

- Integracja SQL/RLS/AAL2 oraz mutujące E2E na staging/produkcji (brak uruchomionego lokalnego Dockera/Supabase i zakaz łączenia z backendem staging/prod).

## 3. Obserwacje UX (nieblokujące dla PR #121)

1. **Podgląd szkicu w panelu trenera (`assets/os/ui/trainer-guidance.js`):**
   - W `guidancePlanCard` i `draftItemsGroup` akapity `plan.focus`, `plan.instructions`, `item.client_cue` i `item.stop_criteria` nie mają klasy `preserve-lines`, przez co wielowierszowy wariant na trudniejszy dzień zwija się w podglądzie trenera do jednej linii (choć w panelu klienta zachowuje akapity).
   - **Najmniejsza przyszła poprawka (poza zakresem tego PR):** dodanie `preserve-lines` do tych elementów `<p>` w `assets/os/ui/trainer-guidance.js`.
2. **Etykiety kontekstowe w widoku klienta (`assets/os/ui/client.js`):**
   - Pola `focus`, `instructions` i `frequency` renderują się bez osobnych nagłówków/etykiet (w przeciwieństwie do `Ustalona granica:`), co działa poprawnie przy naturalnym stylu wpisu z placeholderów PR #121; ewentualne rozbicie wizualne warto ocenić w osobnym etapie P1/Design.

## 4. Rekomendacja odbioru PR #121

**REKOMENDACJA: PR #121 gotowy do akceptacji właściciela** w zakresie zmian frontendowych UI (z zachowaniem zastrzeżenia z raportu PR #121, że testy SQL/staging E2E wymagają osobnego potwierdzenia na izolowanym środowisku backendowym).
