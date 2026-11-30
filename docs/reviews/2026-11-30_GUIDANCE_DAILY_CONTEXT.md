# Guidance — działanie w codziennym kontekście

Data: 2026-11-30. Baza: `main@5c2dd6e8f13c155f414e751fd7e66ccc793f57a7`.
Gałąź: `codex/guidance-daily-context`. Klasyfikacja: **ADAPT / TEST**.

## Problem i zakres

Trener może już zapisać cel, sytuację wykonania i uzgodniony mniejszy wariant
w istniejącej Guidance. Etykieta „Częstotliwość” nie podpowiadała jednak kontekstu
dnia, a klient otrzymywał tekst z textarea ze zwiniętymi podziałami wierszy.
Utrudniało to rozdzielenie instrukcji, krótkiego wyjaśnienia i wariantu.

Zmiana czterech plików UI poprawia etykiety/podpowiedzi i dodaje istniejącą klasę
`preserve-lines` do celu, ustaleń, wskazówki i granicy w panelu klienta.
Podpowiedź nie jest domyślną treścią ani uniwersalnym zaleceniem treningowym.
Mniejszy wariant pozostaje opcjonalnym ustaleniem konkretnego trenera i klienta.

## Istniejący model wystarcza

| Pytanie klienta | Istniejące pole | Zasada |
| --- | --- | --- |
| Po co? | `home_plans.focus` | Cel w języku klienta i krótki sens wskazówki. |
| Co uzgodniliśmy? | `home_plans.instructions` | Wyłącznie treść przeznaczona dla klienta. |
| Co zrobić? | `home_plan_items.name` | Jedno odpowiednie działanie jest domyślnym wyborem trenera. |
| Kiedy? | `frequency` planu lub działania | Uzgodnione dni i sytuacja/moment dnia, bez nowego harmonogramu. |
| Ile / jak? | `dosage`, `client_cue` | Dawka i instrukcja ustalone przez trenera. |
| Trudniejszy dzień? | `client_cue` | Opcjonalny, wcześniej uzgodniony mniejszy wariant w osobnym akapicie. |
| Kiedy przerwać? | `stop_criteria` | Granica określona przez trenera. |
| Co przekazać? | Istniejąca odpowiedź i osobne pytanie | Dobrowolny tekst, bez oceny i automatycznego wniosku o wykonaniu. |

Nie powstaje nowa encja, pole, migracja, kalendarz ani moduł nawyków.
Nazwy kluczy, typy, limity, wymagane pola, wartości, callbacki i transport pozostają
identyczne. Zatwierdzenie, publikacja, wersjonowanie, wycofanie i wybór kanału
nie zmieniają się. Treść nadal trafia do DOM przez `textContent`.

## Kontrakty

Zmiana realizuje bieżące polecenie właściciela dotyczące minimalnej adaptacji
istniejącego formularza. Nie wyprowadza zgody na implementację z samego benchmarku
ani z historycznej akceptacji PRD.

Podstawa: [Master Spec](../STUDIO_LAS_OS_MASTER_SPEC.md),
[decyzja właściciela — sekcje 7–8](../governance/04_POST_AUDIT_PRODUCT_AND_INTEGRITY_DECISIONS_2026-09-08.md),
[Home Guidance](../product/06_HOME_GUIDANCE_SYSTEM.md),
[Architecture 18](../architecture/18_STAGE_5_TWELVE_WEEK_GUIDANCE_AND_ADAPTATION_LOOP_CONTRACT.md)
i [PRD 005](../prd/005_TWELVE_WEEK_GUIDANCE_AND_ADAPTATION_LOOP_V1.md).
Szczegółowe przyszłe kontrakty Stage 5 nie są deklaracją ich pełnego wdrożenia.

## Weryfikacja lokalna

Windows, Node `v24.11.0`, Python `3.13`; testy na fikcyjnych danych.

PASS, każde polecenie zakończone kodem 0:

- `node scripts/test_first_guidance.mjs`
- `node scripts/test_first_guidance_gate.mjs`
- `node scripts/test_guidance_integrity_transport.mjs`
- `node scripts/test_guidance_release_workflow.mjs` — statyczny kontrakt, nie wykonuje SQL.
- `node scripts/test_client_guidance_loop_v1.mjs` — 4/4.
- `node scripts/test_client_response_state.mjs`
- `node scripts/test_client_response_day_rollover.mjs`
- `node scripts/test_client_contact_requests.mjs`
- `node scripts/test_session_brief.mjs`
- `node scripts/test_signal_followthrough.mjs`
- `node scripts/test_report_evidence.mjs`
- `python scripts/verify_studio_las_os.py`
- `python scripts/verify_access_lifecycle.py`
- `python scripts/verify_trainer_mfa.py`
- `node scripts/build_studio_las_os_deploy.mjs` — budowa lokalna, bez publikacji.
- `node --check` dla czterech zmienionych plików JS; `git diff --check`.

Playwright CLI `0.1.22`, lokalny Edge/Chromium, bez logowania do Supabase:

- Istniejący `scripts/fixtures/client-response.browser.js`: sześć stanów
  (success, refresh-failure, save-failure, uncertain, initial-failure, rest),
  szerokości 390/768/1440 px — PASS.
- Dodatkowy jednorazowy skrypt QA `tmp/guidance-context.browser.js` (lokalny,
  ignorowany przez Git): tworzenie i edycja szkicu/działania oraz pierwszej
  Guidance zachowują wartości callbacków; zapis pierwszej Guidance nie publikuje
  jej automatycznie; obsługa Tab, literalny tekst zawierający znaczniki,
  zachowane akapity i brak poziomego overflow dla kanałów app/paper/hybrid
  przy 360/1440 px — PASS. Bez żądań zewnętrznych.
- Wizualnie sprawdzone zrzuty `output/playwright/guidance-context-360.png`
  i `guidance-context-1440.png`, wyłącznie fikcyjne dane.

Ręczne odtworzenie: w szkicu wpisać uzgodniony moment dnia w „Kiedy”, w instrukcji
zostawić dwa akapity (wykonanie i opcjonalny mniejszy wariant), zapisać/otworzyć
szkic, następnie w syntetycznej projekcji klienta sprawdzić oba akapity, granicę
i brak overflow na 360 px. Publikacja w rzeczywistym środowisku wymaga osobnej
decyzji właściciela.

## Audyt i ograniczenia

Niezależny przegląd czterech plików UI: **0 P0 / 0 P1 / 0 P2**.
Zachowane klucze, walidacja, etykiety programowe i bezpieczne renderowanie tekstu.

**NOT RUN:** integracja SQL/RLS/AAL2, testy zalogowanego procesu staging/produkcja,
test z rzeczywistym klientem i pomiar użyteczności. Kanoniczny staging jest
nieaktywny, lokalny Docker nie działa; dostępny projekt disposable QA nie został
potwierdzony jako bezpiecznie izolowany do tej sesji. Nie uruchamiano mutujących
testów na tym projekcie. Lokalne fixture i statyczne testy nie zastępują tych
dowodów. CI należy odczytać z dokładnego HEAD PR, nie z tej notatki.

Nie wykonano merge, wdrożenia ani zmian bazy. Nie deklarujemy Functional Complete
ani poprawy czasu pracy trenera bez rzeczywistych obserwacji.

## Rollback i następny krok

Przed merge wystarczy pozostawić PR niescalony. Po ewentualnym zatwierdzonym
wydaniu można odwrócić ten ograniczony commit i zbudować poprzedni bundle.
Brak zmian danych i migracji oznacza brak potrzeby rollbacku bazy.

Następny najmniejszy krok: po akceptacji konkretnego diffu potwierdzić pełny
przepływ Guidance na zweryfikowanym izolowanym środowisku (szkic → zatwierdzenie
→ publikacja → odpowiedź/pytanie → review), zachowując oddzielną decyzję o merge
i rollout. Pełna edukacja, AI, wearable ingestion i redesign pozostają poza zakresem.
