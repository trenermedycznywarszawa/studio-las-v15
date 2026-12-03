# T1 — plan integracji istniejącego QA

Status: PREPARED ONLY. Wykonanie wymaga odrębnej zgody na dokładny commit i migrację. Cel wyłącznie `studio-las-acceptance-20261201-r2` / `chhwfanicscwmfbdcutt`. Nie tworzyć projektu ani zmieniać Auth/MFA. [Odczyt QA](evidence/qa-readonly.json), [porównanie schematu](evidence/schema-comparison.json).

## Aktualność środowiska

Odczyt 03.12.2026: ACTIVE_HEALTHY, PostgreSQL 17.12.0.002. 12 wpisów historii kończy się `20261201103249 qa_repo_012_through_01b`. To pakiety odtworzenia, a nie nazwy wszystkich lokalnych migracji. Kolumny public/private i 109 polityk public/storage zgadzają się z istniejącym lokalnym E3; wszystkie 79 funkcji aplikacyjnych zgadza się po usunięciu CR z definicji. Różne położenie funkcji rozszerzeń nie jest zmianą domeny. Nie porównywano całego silnika Auth. QA nie ma tabel T1 ani pól powiązania kwalifikacji. Wcześniejsze Guidance pozostaje w QA; nie czytano treści rzeczywistych klientów.

Trzy wskazane konta fikcyjne istnieją i są confirmed. Trener `attention.trainer@example.test` ma jeden verified factor; `qa.client@example.test` i `qa.foreign@example.test` istnieją bez MFA. Zachować istniejący challenge AAL2, CurrentUser DPAPI oraz osobistą sesję właściciela. Nie wykonywać enrollment, resetu, provisioningu, nowego zaproszenia ani global logout. Ankieta v3.3 ma active=false.

## Zgody przed wykonaniem

1. Zgoda na dokładny SHA T1 i hash jednej migracji z manifestu, wyłącznie w tym QA, oraz ograniczone fikcyjne zapisy E2E i import DRAFT.
2. Rozstrzygnięcie propozycji `docs/proposals/training-t1-20261202/`: ciągły exact START (Wariant A), minimalny zakres kontraktów i addendum prywatności/lifecycle. Nie deklarować całej Architecture 18 jako wdrożonej. Okresy retencji i podstawy prawne wymagają właściwego właściciela/recenzenta.
3. Osobna zgoda na udostępnienie właścicielowi nowego lokalnego buildu QA. Zewnętrzny deploy/preview i merge pozostają poza tym planem. T1 fikcyjne QA nie otwiera v3.3 ani użycia rzeczywistych danych.

## Dokładna kolejność migracji i odzyskanie

1. Ponownie odczytać identyfikator projektu, historię, kolumny, polityki, funkcje, konta fikcyjne, v3.3 active=false i SHA gałęzi. Przerwać przy rozbieżności zamiast nadpisywać nowe zmiany.
2. Zachować czynny bundle QA i jego manifest. W zatwierdzonym magazynie poza Git przygotować aktualny szyfrowany backup QA i dowód odtworzenia w istniejącym lokalnym laboratorium, zgodnie z zachowaną procedurą backup/recovery. Nie usuwać ani nie resetować QA. Historyczne R-1 pozostaje dowodem własnego przebiegu, nie świeżego backupu T1. Nie zmieniać kont, seedów TOTP ani magazynu DPAPI.
3. Przed migracją zachować hash/identyfikatory/revision/status tylko wskazanych fikcyjnych rekordów Guidance, odpowiedzi, PWD i raportu; potwierdzić brak T1. Wyłączyć jedynie własny runner zapisów na czas transakcji.
4. Zastosować dokładnie **jedną** migrację: `supabase/migrations/20261202194112_guidance_training_t1_candidate.sql`, SHA256 z `evidence/source-manifest.json`. Istniejące zależności E3 są już obecne. Użyć kontrolowanego wykonania tej transakcji i dopisać jej historię. Nie uruchamiać hurtowego `db push`, ponieważ timestampy pakietów odtworzenia QA nie odpowiadają nazwom repozytoryjnym; nie odtwarzać 001–01B i nie przepisywać historii. Nie wykonywać plików tests/fixtures w QA jako migracji.
5. Po COMMIT sprawdzić nowe kolumny, 3 tabele T1 z FORCE RLS, grants/RPC/private revokes, triggery oraz brak automatycznych qualified_pwd_* dla wcześniejszych programów. Istniejące teksty, dawki, kanały, zatwierdzenia, publikacje, odpowiedzi i historia muszą zostać zachowane. v3.3 pozostaje nieaktywna.
6. Błąd wewnątrz transakcji: ROLLBACK, bez importu i bez zmiany aplikacji. Błąd po COMMIT: zatrzymać testy i zachować dowody; preferować minimalną naprawę w przód po zgodzie. Sam powrót aplikacji do E3 **nie** przywraca wcześniejszej semantyki DB. Pełne cofnięcie wymaga zatwierdzonego odtworzenia w tym samym QA ze zweryfikowanego backupu lub osobno przejrzanej migracji odwrotnej. Nie usuwać nowych tabel/historii ani Auth jako rutynowego rollbacku. Nie tworzyć nowego środowiska.

## Kontrolowany import i kwalifikacja próbki

1. Maper `scripts/map_exercise_library_draft.mjs --dir <zachowany prepared-v3> --check --out <plik lokalny>` musi raportować `mode=prepared_v3`, 200 rekordów i 30 w kolejce. `synthetic_fallback` nie jest biblioteką 200. Powiązać hashe `exercise-library-draft.json`, `review-queue.json` i import payload z końcowym pakietem freeze.
2. Trener AAL2 wywołuje `import_exercise_library_draft` przez istniejący TrainingApi. Kontrola: 200 deterministycznych catalog_id/UUID, wszystkie DRAFT, brak reviewed/confirmed i brak publikacji; ponowienie identycznego importu nie tworzy duplikatów. Nie importować danych klientów.
3. W UI kwalifikacji wybrać najwyżej 2–3 fikcyjne/autorskie instrukcje. Trener świadomie ocenia tekst. Wideo i prawa ocenia osobno; bez potwierdzonych praw używać tylko tekstu. Nie potwierdzać praw na podstawie istnienia URL. Próbka z gumą zachowuje band_label, bez wymyślonych kg. Sprawdzić odmowę wydania ćwiczenia/każdego wariantu bez aktualnej kwalifikacji.

## Rzeczywisty E2E trenera i klienta

1. Użyć dotychczasowych logowań i istniejącego czynnika MFA. T1 signed Auth/AAL2 i HTTP nie są potwierdzone przez lokalne claims lub zielone CI.
2. Na odrębnie oznaczonym fikcyjnym przebiegu z właściwym START przygotować domową i stacjonarną jednostkę tej samej Guidance; dawka indywidualna, wariant, guma, kolejność i przenoszenie pozycji. Osobno zatwierdzić i opublikować dokładną wersję.
3. Klient: odczyt tylko własnej publikacji; START wykonania, częściowy checkpoint, zatrzymanie, kontrolowana utrata odpowiedzi i ponowienie tego samego submissionId bez duplikatu; odświeżenie/login po potwierdzonym zapisie; korekta dopisana z zachowaniem oryginału, pytanie w istniejącym kanale kontaktu.
4. Trener: poprzednie porównywalne wykonanie i prywatna interpretacja/decyzja; klient nie otrzymuje prywatnych notatek ani transkrypcji trenera. Sprawdzić stronicowanie >50 wyłącznie w oznaczonym fikcyjnym zestawie, bez ponawiania historycznych runnerów właściciela i bez cleanup wcześniejszego odbioru.
5. Konto obcego klienta: odmowa odczytu/zapisu konkretnego planu, startu, checkpointu, historii i kwalifikacji; trener AAL1: odmowa operacji T1. Nie osłabiać RLS dla ułatwienia testu.

## Regresja Guidance i PWD

Przed potwierdzeniem starsza opublikowana Guidance ma qualified_pwd_* = null i wymaga decyzji trenera. Otworzyć u trenera „Jednostki treningowe i wspólna historia”, wybrać wersję i „Potwierdź dalszą aktualność programu” po przeglądzie aktualnego START. Zachować tę samą publikację i historię. Legacy unapproved draft można jawnie zatwierdzić; legacy approved draft bez bindingu należy sklonować i osobno zatwierdzić/publikować. Archived/withdrawn nie wolno reaktywować.

Dla paper/hybrid potwierdzenie kwalifikacji nie potwierdza wycofania kopii. Zastąpienie publikacji nadal wymaga `confirm_home_plan_paper_retirement` po rzeczywistym sprawdzeniu fikcyjnej kopii. Test A w QA: START1 → program → DEFER albo START2 → kontrolowana zmiana chronologii/usunięcie tylko nowego fikcyjnego rekordu → brak automatycznej reaktywacji; świadome potwierdzenie po właściwym START. Historia pozostaje. Ordinary Review nie unieważnia kwalifikacji. Porównać wcześniejsze fikcyjne Guidance/PWD/odpowiedzi/raport ze stanem sprzed migracji.

## Wersja aplikacji dla właściciela

Po zgodzie przygotować osobną kopię wejść dokładnego frozen SHA. Ustawić procesowo `STUDIO_LAS_E2E_PROJECT_REF=chhwfanicscwmfbdcutt`, `STUDIO_LAS_E2E_SUPABASE_URL=https://chhwfanicscwmfbdcutt.supabase.co` i istniejący **publiczny** publishable key QA, po czym wykonać `node scripts/build_studio_las_os_deploy.mjs --qa` w tej kopii. Sprawdzić `mode=qa`, docelowy ref, CSP bez produkcyjnego connect-src, manifest SHA i hashe plików. Nie nadpisywać działającego `.deploy`.

Uruchomić zatwierdzony lokalny serwer wyłącznie na `127.0.0.1`, na wolnym porcie (np. 8795 po sprawdzeniu dostępności), serwujący tylko nowy bundle. Przekazać właścicielowi URL `/studio-las-os.html`, SHA i zakres fikcyjnego odbioru. Zachować stary podgląd do porównania. Bez Netlify deploymentu lub zewnętrznego preview. To uruchomienie lokalnego klienta rzeczywistego QA jest kolejnym, jeszcze niewykonanym etapem.
