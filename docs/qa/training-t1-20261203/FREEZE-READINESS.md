# T1 — freeze i gotowość QA, 03.12.2026

Ograniczony kandydat T1 oparty o E3 `4f440294c1418dd068725f9cee37ee2a3c793f1f`. Baza Draft PR: `codex/track-a-release-candidate-20261130` (PR #122); head: `codex/training-t1-20261202`. Dokument wiąże lokalną walidację z manifestem źródeł. Numer PR, końcowy SHA i wynik CI ustala późniejszy raport publikacji oraz kontrole dokładnego head SHA w GitHub. Nie deklaruje Functional Complete, Production Ready ani rzeczywistego T1 QA E2E.

## TEST A — PASS po minimalnej korekcie

W zaakceptowanym pakiecie odtworzono FAIL: START1 → aktywny program → DEFER → logiczne usunięcie DEFER powodowało automatyczny powrót programu. Dowód lokalny: `output/training-t1-sql/run-20261203T075611Z-21d754/result.json` i jego log, migration SHA256 `c162218ab372a512b80366c099b76ec439f43edc68ad68bc420639c8699be184`.

Korekta dodaje `home_plans.qualification_invalidated_at` i prywatny trigger na istniejącym sessions. Utrata dokładnego START oznacza trwałą utratę bieżącej kwalifikacji. Powrót chronologii nie kasuje oznaczenia; skasować je może tylko kontrolowane zatwierdzenie/potwierdzenie trenera. Oryginalny binding, decyzje, publikacja i historia pozostają. Wykorzystano istniejącą blokadę klienta i istniejący PWD/Guidance; nie powstał konkurencyjny model decyzji. Metadane są chronione przed bezpośrednim zapisem authenticated, a trigger nie jest publicznym RPC.

PASS: DEFER oraz nowszy START2, każdy z logicznym usunięciem i zmianą daty; oba klienckie odczyty i nowe wykonanie pozostają zablokowane; świadome potwierdzenie przy aktualnym START przywraca program. Bezpośrednie kasowanie oznaczenia przez authenticated daje 42501. Ordinary Review i historia zachowują dotychczasowe zachowanie.

## TEST B — PASS

Fikcyjne dane utworzono **przed** migracją: 12 Guidance (archived/active/draft/approved × app/paper/hybrid), 12 pozycji i 3 wcześniejsze wykonania w istniejącym guidance_events. Po migracji niezmienione JSONB wszystkich 27 rekordów po pominięciu nowych kolumn; qualified_pwd_* pozostają null. Trener AAL1 jest odrzucony. Trener AAL2 może świadomie potwierdzić aktywną publikację, z zachowaniem release_version. Starszy approved draft wymaga sklonowania i osobnej aprobaty. Archived nie daje się potwierdzić. Paper/hybrid nadal blokują zastąpienie do potwierdzenia wycofania kopii; kwalifikacja nie udaje wycofania papieru. Historia przetrwała zastąpienie.

## Regresje, integralność i zakres

[Dowody lokalne](evidence/local-verification.json): T1 + TEST A/B oraz 8 regresji na schemacie T1 PASS (atomic PWD, decision integrity, paper retirement, Guidance integrity, client responses, client contact, trainer signal/contact, RLS/AAL2). Historyczny first_guidance_pwd_gate PASS na E3; jego publication_history celowo nie jest kontraktem T1. Nowy dokładny START jest sprawdzony przez T1 i TEST A/B. 13 lokalnych kontroli statycznych/Node PASS; modularność zachowuje wszystkie istniejące limity, kandydat dodaje tylko limity nowych modułów. Import 200 DRAFT/30 kolejki PASS z rollback. Browser T1 390/1440 PASS na Playwright 1.62.1/Edge, transport fikcyjny; CI używa przypiętego 1.55.0. Build PASS w odrębnej kopii wejść.

ZIP i patch zgadzają się z przekazanymi hashami; 35/35 plików było identycznych przed edycją. Po korekcie zmieniono tylko migrację, SQL T1 i runner SQL spośród tych 35; doszły dwa fixture compatibility oraz raport, plan i dowody. Manifest wskazuje ostateczny zakres. Utrzymano 200 DRAFT, kolejkę 30, niezależną kwalifikację, warianty, checkpointy/retry/korekty i stronicowanie. Biblioteka przygotowana pozostaje osobnym zachowanym artefaktem; końcowy pakiet lokalny zawiera deterministyczny payload importu i jego hash, bez automatycznej kwalifikacji.

[Kontrola wdrożeń](evidence/deployment-preflight.json): cztery projekty Netlify bez Git CD tego repo, Pages legacy tylko main, zero webhooków. Zmiany workflow uruchamiają wyłącznie testy lokalne/mockowane; zdalny staging/services pozostaje manual-only/disabled. Commit ma `[skip netlify]`, bez `[skip ci]`. Bez merge, Ready for review lub deploymentu.

## Prywatność i świadomie niezmienione obszary

Bramka prywatności pozostaje otwarta do właściwej oceny i decyzji właściciela. `T1-PRIVACY-LIFECYCLE-ADDENDUM.md` i propozycje kontraktów są DRAFT, nie zastosowano ich do dokumentów nadrzędnych. Nie ustalono podstaw prawnych lub terminów retencji. v3.3 inactive; jej osobna bramka z `QA_ANTIGRAVITY_HANDOFF_20261201.md` nie została zamknięta. Nie odczytywano rzeczywistych treści klientów, nie zmieniono Auth/MFA/RLS QA lub produkcji, nie wysłano wiadomości ani nie udostępniono kodu kolejnym modelom. Master Prompt v1.1 oraz Wizja/Aneks 25.10.2026 odczytane; aktualne polecenie potwierdza ich zatwierdzenie mimo historycznych nagłówków propozycji. Brak plików AGENTS.md w znalezionym zakresie zadania.

## QA — odczyt i następny krok

[Odczyt QA](evidence/qa-readonly.json) potwierdza dostępność istniejącego środowiska, fikcyjne konta i zachowany czynnik MFA trenera. [Plan integracji](QA-INTEGRATION-PLAN.md) podaje jedną migrację, backup/odzyskanie, kontrolowany import, ręczną kwalifikację małej próby, signed E2E, odmowy krzyżowe, regresję starszego Guidance i lokalny bundle dla właściciela. Zdalna migracja, import, rzeczywisty E2E T1, podgląd nowej aplikacji na QA, testy człowieka i nowe signed RLS/AAL2 pozostają NOT RUN. Zielone CI nie zastępuje tych kontroli.
