# Track A — kandydat na aktualnym main, 30.11.2026

Status: **PREPARED / FULL E2E BLOCKED — aplikacja nieodebrana**.

## Tożsamość i zakres

Baza `main@5c2dd6e8f13c155f414e751fd7e66ccc793f57a7`.
Gałąź `codex/track-a-release-candidate-20261130`, osobny worktree
`.worktrees/track-a-release-20261130`. Zastany katalog i PR #121 pozostają nietknięte.

PR #115: HEAD `1d444cc1bd1023c52fe17a705dfaa97a6f545981`, Draft.
PR #118: HEAD `ec9191b95e20cad0e85cde73807a51cd5545a7eb`, Draft.
PR #119: HEAD `60c4b2fc61926c56c1d247c6057a37051d17cd99`, Draft, baza #118.
Nie scalono żadnego z nich. Przeniesiono końcowy stan wyłącznie plików QA,
workflow kontroli, lokalnego runtime QA i zabezpieczenia statusu dostępu z #119.
Nie przeniesiono 50 historycznych commitów ani zmian/usunięć witryny publicznej.
Migracja 01B `20261114180429_first_guidance_pwd_gate.sql` jest już w main i ma
identyczną treść w #119; nie dodawano i nie stosowano migracji.

Przeniesione grupy: `scripts/e2e_*`, helper/testy QA, builder, lokalny launcher
i signed-JWT runner, `assets/os/runtime.js`, `tools/client-access-admin.js`,
cztery workflow CI, istniejące syntetyczne skrypty SQL i dokumenty handoff/checkpoint.
Pełną listę zawiera diff PR. Jedyna adaptacja względem końcowego stanu #119:
dopisanie dokładnej nazwy nowej gałęzi do istniejącej allowlisty launchera PowerShell.
Bez rozszerzania docelowych projektów, uprawnień lub warunków bramki.
CI ujawniło dodatkowo odziedziczony błąd składni YAML: polecenie grep z dwukropkiem
było zapisane jako plain scalar. Parser odtworzył błąd na linii 107; przeniesienie
identycznego polecenia do bloku `run: |` naprawia parsowanie bez zmiany bramki.

Nie dotykano czterech plików UI ani testów UI PR #121. Nie włączono #120/#121
do kandydata; #121 jest niezależną pracą Antigravity. Semantyka odpowiedzi pozostaje KEEP.

## Wykonane kontrole

Windows / Node 24.11.0. Każdy z 51 istniejących `scripts/test_*.mjs` uruchomiono
osobnym procesem: **51 PASS, 0 FAIL**. Lista poleceń i wyniki lokalnie:
`tmp/track-a/node-results.json` (ignorowane przez Git).

PASS:

- `python scripts/verify_studio_las_os.py`
- `python scripts/verify_access_lifecycle.py`
- `python scripts/verify_trainer_mfa.py`
- `python scripts/verify_browser_e2e_infra.py`
- `node scripts/build_studio_las_os_deploy.mjs` — budowa bez publikacji.
- `scripts/start_isolated_qa_preview.ps1 -CheckOnly` — dokładna nowa gałąź,
  lokalny QA build z syntetycznym kluczem publicznym; bez testu uwierzytelnienia.
- `git diff --check`; brak diffu dla UI #121, witryny publicznej i migracji 01B.
- `node scripts/e2e_client_access_login.mjs` — rzeczywisty lokalny Edge/Chromium,
  cztery syntetyczne scenariusze: brak sesji, nieprawidłowa sesja, wygasła sesja,
  błąd statusu dostępu/ponowienie. **Wszystkie zewnętrzne żądania mockowane**.
  Wynik: `tmp/track-a/browser/client-access-login.json`. Moduł Playwright wskazany
  przez `STUDIO_LAS_PLAYWRIGHT_MODULE` jako lokalny `file:///.../index.mjs`;
  `STUDIO_LAS_BROWSER_CHANNEL=msedge`, localhost port 8794.
- `supabase/tests/012_security_hardening_audit.sql` na wyłącznie izolowanym QA:
  wykonany z `BEGIN READ ONLY`, zakończony `ROLLBACK`; komunikat
  `Studio Las OS security metadata audit completed`. To test **metadanych**, nie
  wykonanie RLS pod podpisanym JWT ani rzeczywisty AAL2.

Pierwsza próba uruchomienia Playwright miała niepoprawny adres modułu Windows
(`C:/...` zamiast `file:///C:/...`); poprawiono konfigurację wywołania, bez zmiany kodu.
Dwa pomocnicze zapytania metadanych odmówiły przez błędne założenia nazwy tabeli/typu
identyfikatora; poprawiony preflight agregatów wykonał się bez zmiany bazy.

## Rzeczywisty preflight środowiska

Odczyt Supabase: produkcja ACTIVE_HEALTHY; shared staging INACTIVE;
`yipsjvbgxdmdicijxcph` ACTIVE_HEALTHY. Wszystkie zapytania tej sesji do danych
wykonano wyłącznie w QA i zwrócono agregaty, bez treści danych klientów/sekretów.

QA obecnie: Auth=5, profiles=5, clients=4, memberships=2, plans=2,
assignments=1, verified MFA=2, konta poza historyczną allowlistą trzech=2.
To odchylenie od baseline testu, nie stwierdzenie nieautoryzowanego konta.
Wymagany klient `c7200000-0000-4000-8000-000000000001` nie istnieje.
Aktywne szablony ankiet=0. Istniejące opublikowane wersje i wcześniejszy UAT
muszą zostać zachowane. Dowody #114 dotyczą wcześniejszych, ograniczonych przebiegów.

Istniejący gate uruchomiony `node scripts/e2e_safety_gate.mjs --report-only`:
**BLOCKED: isolation/cleanup unverified**. Brak prawdziwego artefaktu recovery,
markerów i potwierdzonego czystego celu. Nie wytworzono fikcyjnego VERIFIED.
Syntetyczne klucze testowe nie są poświadczeniami do rzeczywistego QA.

## Pełna droga i brakujące dowody

| Krok | Dostępny kontrakt/test | Dowód rzeczywisty na finalnym kandydacie |
| --- | --- | --- |
| Zaproszenie nowej tożsamości, odbiór e-maila | client-access, lokalna regresja statusu | NOT RUN — potrzebna odbierana skrzynka i autoryzowana syntetyczna tożsamość; domena example.test nie potwierdza dostarczenia |
| Logowanie i MFA/AAL2 | MFA, signed-JWT runner, lokalna regresja sesji | NOT RUN — prywatne poświadczenia operatora; brak przekazywania sekretów do chatu |
| Ankieta i historia | assignment/portal/consent tests | NOT RUN — szablon nieaktywny; nie wolno aktywować bez wymaganej decyzji |
| PWD, decyzja odraczająca i zezwalająca | test_first_guidance_gate, e2e_pwd_first_guidance | NOT RUN — brak czystej karty i recovery |
| Szkic → zatwierdzenie → publikacja v1 | poprawiony e2e_pwd_first_guidance | NOT RUN — jw.; istniejące publikacje nie są baseline |
| Odpowiedź → pytanie → uwaga → decyzja | attention flow, contact requests, report tests | NOT RUN — jw.; brak oceny wykonania przez automat |
| Odmowy RLS/AAL2/cross-client | qa_rls_aal1_aal2_cross_client_rollback.sql | NOT RUN — skrypt wymaga Auth=3 i clients=0; obecne QA tego nie spełnia |
| SQL 01B | first_guidance_pwd_gate.sql | NOT RUN — tylko lokalna izolowana baza; nie wykonywać zapisów auth.users w chmurowym QA |

## Najmniejszy sposób odblokowania

1. Zachować istniejący projekt QA i materiał #114. Nie wykonywać cleanup/resetu.
2. Właściciel wskazuje lub osobno autoryzuje przygotowanie **czystego disposable
   celu**, jego dokładne repozytoryjne odtworzenie i próbę odzyskania po przerwaniu
   (w tym granice późniejszego teardown). Obecne polecenie nie autoryzuje zastosowania
   migracji ani usunięcia projektu. Nie poszerzać allowlisty lokalnego launchera
   przed decyzją o dokładnym celu.
3. Zapewnić prywatny dostęp operatora do syntetycznych kont/MFA oraz kontrolowanej
   odbieranej skrzynki nowego zaproszenia. Zmiana dotychczasowych tożsamości testowych
   wymaga jawnego, wąskiego kontraktu; nie zastępować odbioru e-maila aktywacją konta.
4. Potwierdzić kwalifikowaną bramkę ankiety albo odrębną dopuszczoną ścieżkę
   testowania. Brak aktywnego szablonu nie jest automatyczną zgodą na aktywację.
5. Dopiero z rzeczywistym run-specific recovery proof, czystą kartą i zgodnymi
   poświadczeniami przejść istniejący fail-closed gate, SQL/RLS i pełny Browser E2E.

Do tego czasu **P0 readiness pozostaje otwarte**. Nie rozstrzygamy całej aplikacji
na podstawie 51 lokalnych PASS. Brak nowego potwierdzonego błędu aplikacji poza
naprawą statusu dostępu już dostarczoną w #118; brak nowych migracji i modułów.

## Rollback

Przed merge: pozostawić kandydata niescalonego. Cofnięcie ograniczonego commita
przywraca main. Brak zdalnych zapisów, zmian kont, zastosowanych migracji, ustawień
systemu i deploymentu oznacza brak rollbacku środowiska. Status PR i CI należy
sprawdzać dla dokładnego HEAD; ta notatka nie deklaruje przyszłego PASS CI.
