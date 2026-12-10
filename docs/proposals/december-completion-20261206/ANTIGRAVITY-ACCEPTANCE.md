# Zadanie niezależnego odbioru Antigravity — kandydat grudniowy

Status: **READY FOR LOCAL INDEPENDENT ACCEPTANCE — 06.12.2026**. Antigravity High dla tego ograniczonego, niezależnego odbioru. Nie uruchomiono Antigravity w ramach przygotowania tego pliku.

## CEL I KONTEKST

Odbierz wyłącznie zmienione funkcje lokalnego kandydata: PWD nowej wersji, minimalną ewidencję prywatności Intake oraz eksport/ograniczenie/kontrolowane usunięcie zakresu aplikacyjnego. Baza historyczna `6b9b8d7c842ee463826d06bf4ebe0c5c5d730e21`, tree `6f77226cf89411eb82eed36cc54e4fe1288f3dd8`. E3/T1/T2/START i WWW-only mają zakończony odbiór; nie wykonuj kolejnego ogólnego audytu ani ich retestu.

Wykorzystaj Constitution, Registry, Architecture 10/13/17/18, odpowiednie Product/PRD, lokalny diff kandydata, [SYNTHETIC-JOURNEYS](SYNTHETIC-JOURNEYS.md) oraz `scripts/fixtures/december-20261206/synthetic-client-journeys.json`. JSON zawiera oczekiwania testowe, nie wyniki wykonania i nie dodatkowe normy produktu. Robocza informacja prywatności jest DRAFT, nie opinią prawną.

## BINDING ŚRODOWISKA — warunek wykonania

Worktree: `C:/Users/Damian/Documents/Panel/studio-las-v15-gh/output/december-completion-20261206/candidate`.

Manifest implementacji i testów (24 pliki): `../CANDIDATE-CODE-MANIFEST.json`. Oczekiwany SHA256 manifestu: `37040ae62f0f56302b7dd5df9dcaf814a6d07f0d641ec2dcd64aa4e21e24f055`. Najpierw porównaj wszystkie wpisy z bajtami plików. Baza pozostaje detached `6b9b8d7c…`; nie ma nowego commita, PR ani wdrożenia. Pięć nowych plików dokumentacji nie jest częścią manifestu kodu.

Komenda w tym worktree:

```powershell
$env:PYTHONUTF8='1'
python -B scripts/test_december_completion.py --output ../independent-antigravity-evidence
```

Runner wymaga lokalnych PostgreSQL 17 (`C:/Users/Damian/AppData/Local/Programs/PostgreSQL/17.10/pgsql/bin`), Node, Edge i zainstalowanego Playwright wskazanego w `scripts/test_december_browser.py`. Nie instaluj nic przez niezatwierdzoną usługę. Brak zależności oznacza BLOCKED danego wykonania. Nie uruchamiaj starszych runnerów wykorzystujących istniejący lab lub QA.

Adresy SQL i HTTP są **nowymi losowymi portami 127.0.0.1**, wybranymi przez runner; URL przeglądarki przekazywany jest bezpośrednio do `scripts/test_december_browser.mjs`. Nie istnieje autoryzowany stały adres QA. Proces tworzy nowy lab, seedy wyłącznie z kodu testowego, zapisuje logi i zrzuty, przywraca zamknięte bramki oraz zatrzymuje PostgreSQL. Historyczne `../evidence/lab-b082614d597e` jest dowodem, nie środowiskiem do ponownego użycia. Dodatkowy końcowy test Intake: `../evidence/lab-87968ca9c18b`.

Przejrzyj niezależnie wymuszenia oraz asercje, dodaj własne negatywne próby tylko w swoim nowym labie. Automatyczny browser korzysta z rzeczywistych komponentów i repozytorium aplikacji, z testowym adapterem HTTP do rzeczywistego SQL/RLS. Auth/JWT/Storage są atrapami; nie jest to pełny Supabase Auth/PostgREST ani login E2E. Seed runnera (`a340…`, `a390…`, `900…`) jest oddzielnie fikcyjny; biblioteka SYN-A…F opisuje oczekiwania, a test spójności nie oznacza E2E wszystkich historii. Brak lokalnej powierzchni UI dla któregoś kroku oznacza `NOT VERIFIED` tego kroku; sam SQL nie jest obserwacją UI.

- Host: wyłącznie loopback `127.0.0.1` / `localhost` z jednorazowym backendem syntetycznym.
- Runner musi odmówić adresu spoza loopback **przed pierwszym zapisem**. Zablokuj połączenia do istniejących Supabase, Netlify, GitHub Pages, SMTP, AI i innych usług zdalnych.
- Nowa bramka kandydata może być włączona tylko w tym jednorazowym labie. PWD3.3 inactive i manual Intake zamknięty pozostają niezmienione.
- Tylko fikcyjne konta/UUID z biblioteki lub jawnego manifestu lokalnego seeda. Nie korzystaj z istniejących QA/prod kont, tokenów i sesji.
- Przed testem potwierdź dokładny build/diff i wymuszenie granic, po teście zachowaj minimalne dowody. Nie wykonuj restore ani resetu istniejących środowisk.

## TEST A — PWD → decyzja trenera → Guidance

1. SYN-A: zobacz informację prywatności przed zapisem treści. Grant musi wiązać dokładną wersję/hash notice; samo wyświetlenie strony lub notice nie jest zgodą na zapis. Przed grantem odmowa zapisu i brak treści w backendzie.
2. Zapisz lokalny draft z funkcjonalnym celem i kontekstem życia. Profil współdzielony nie może otrzymać tych treści przez autosave. Trener/inna osoba nie widzi prywatnego draftu. Testuj zarówno wymuszenie serwera, jak i komunikat UI.
3. Powtórz dokładny request z tym samym ID i payload po utracie/pominięciu odpowiedzi: ten sam wynik, bez dodatkowej rewizji. Osobny request ze starą rewizją musi zgłosić konflikt bez nadpisania najnowszej wersji. Zachowaj źródłową i aktualną rewizję.
4. Jawnie przekaż ankietę. Właściwy trener AAL2 widzi dokładną przekazaną wersję; obcy klient, inny trener, właściciel AAL1 i anonim otrzymują odmowę. Samo przekazanie nie tworzy START, planu, kwalifikacji ani publikacji.
5. Trener świadomie rozstrzyga właściwą decyzję w istniejącym workspace. Dopiero po niej utwórz szkic Guidance; zatwierdź i opublikuj oddzielnie. Sprawdź dokładne same-client lineage nowego źródła, bez ponownego audytu odebranego START. Brak automatycznej interpretacji/progresji.
6. SYN-C/D: `unknown` i `declined` są jawnymi odpowiedziami; nie zamieniają się w „brak przeciwwskazań” lub obowiązek dostarczenia całej historii. `not_asked` i jawne N/A pozostają odrębne. Opcjonalne pogłębienie i kontakt alarmowy nie są wymagane. Nie pobieraj danych osoby trzeciej, żeby przejść formularz.
7. SYN-E: po submission wycofaj grant. Nowe ujawnienie źródła/użycie przez zmienioną ścieżkę ma odmówić; sam withdrawal nie tworzy decyzji trenera ani deklaracji pełnego usunięcia. Jeżeli fixture ma już pochodne, oceń ich obsługę zgodnie z Architecture 13 i zanotuj faktyczny zakres. Nie zakładaj, że wszystkie historyczne projekcje zostały pokryte bez dowodu.

## TEST B — eksport, ograniczenie i kontrolowane usunięcie

1. SYN-F: po weryfikacji tożsamości i zakresu właściciel AAL2 wykonuje eksport operacyjny. Sprawdź scope, manifest/hash, źródła/historię oraz brak danych innych osób. Treści trenera/osób trzecich nie są automatycznie paczką do wysłania osobie.
2. Odmów eksportu i operacji cyklu życia obcemu klientowi, innemu trenerowi i AAL1. Samo zalogowanie nie wystarcza do uprawnienia.
3. Ogranicz dokładnego klienta. Zwykłe odczyty trenera/klienta mają odmówić; dedykowany kanał lifecycle wymaga właściciela AAL2. Druga osoba pozostaje niezmieniona. Nie interpretuj samej archiwizacji lub revokacji linku jako potwierdzenia unieważnienia wszystkich tokenów Auth.
4. Przygotuj plan usunięcia z inwentaryzacją, bez kasowania. Jawnie autoryzuj dokładny plan. Błędny hash/brak potwierdzenia lub zmiana zakresu musi odmówić bez usunięcia.
5. Dopiero w tym jednorazowym lokalnym środowisku wykonaj poprawny `privacy_erase_client` z autoryzowanym hashem i `ERASE-APPLICATION-DATA`. Sprawdź bezpośrednie i pośrednie rekordy obsługiwanej inwentaryzacji, brak duplikatów treści w źródłowej historii/checkpointach oraz niezmienność drugiej osoby. Pozostały receipt ma być minimalny i bez treści klienta.
6. Raportuj osobno Auth, Storage, dostawców, eksporty i backupy, których lokalny kontrakt nie usuwa. Wynik aplikacyjny nie jest dowodem globalnego usunięcia. Nie ustalaj prawa do kasowania, retencji lub podstaw przetwarzania.

## OGRANICZENIA I WARUNKI STOP

Wyłącznie lokalne fikcyjne dane. Bez nowych rekordów QA/prod, aktywacji zdalnego PWD3.3/A01/A02, otwarcia manual Intake, zmian kodu/konfiguracji/Auth/MFA/RLS istniejących środowisk, migracji zdalnych, commit/push/PR/merge/deploymentu, restore, wysłania formularza publicznego, kontaktu z klientami lub transferu niezatwierdzonego kodu do AI. Test nie jest konsultacją RODO ani sprawdzeniem skuteczności medycznej.

Przy wykryciu zdalnego połączenia lub danych spoza manifestu przerwij zależny krok przed zapisem i zabezpiecz minimalny ślad bez sekretów. Pojedynczy brak runnera nie blokuje pozostałych niezależnych kontroli. Nie obchodź odmowy/konfliktu. Nie poprawiaj aplikacji w trakcie niezależnego odbioru.

## RAPORT I KRYTERIA

Zapisz dokładny hash kandydata/manifest, lokalny adres i izolację, wersję notice, identyfikatory fixture/request/rewizje, oczekiwane i zaobserwowane wyniki oraz zanonimizowane zrzuty tylko fikcyjnego UI. Każdy punkt oznacz `PASS`, `FAIL`, `BLOCKED`, `NOT VERIFIED` lub `SKIPPED` z przyczyną. Rozdziel realne UI, rzeczywisty lokalny SQL i testy kontraktu/mock. Nie przenoś wcześniejszego PASS na zmienione funkcje.

Kryteria: prywatny draft i notice-bound grant, świadome submission/wycofanie, poprawne odmowy, brak autosave do współdzielonego profilu i automatycznych decyzji; idempotencja/konflikt; scope eksportu; skuteczne ograniczenie i izolacja; dokładnie autoryzowany zakres usunięcia z jawnymi pozostałościami. PWD3.3 i manual Intake pozostają wyłączone. Decyzje prawne/produkcyjne pozostają oddzielne nawet przy obu testach PASS.
