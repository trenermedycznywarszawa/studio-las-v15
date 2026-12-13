# B — TWELVE-WEEK LOOP CANDIDATE · 06.12.2026

Lokalny kandydat, bez commitu i wdrożenia. Podstawa: main `6b9b8d7c842ee463826d06bf4ebe0c5c5d730e21` + zachowany December Completion Candidate. Ten checkout nie zawiera późniejszych poprawek UI Track A; pakiety pozostają niezależne. Nie zmieniono źródeł normatywnych ani pierwotnego kandydata Antigravity.

## Rzeczywista implementacja

- W istniejącym Prowadzeniu dodano jawny epizod, jeden aktualny Focus trenera z wersjami i prywatnym uzasadnieniem oraz osobne ustalenia Presence i Decisions. Nie utożsamiono Focus z tekstem `home_plans.focus`, decyzją T1 ani decyzją NextEpisode.
- Szkic Guidance otrzymuje dokładne referencje do epizodu i Focus oraz miękki punkt Review. Referencje stają się niezmienne wraz z zatwierdzoną treścią. Każdy element niezmiennego snapshotu T1 zawiera dokładny Focus i bezpieczny cel odziedziczony z treści Guidance; prywatne uzasadnienie nie trafia do klienta.
- START nadal oznacza istniejącą świadomą decyzję PWD z dokładnym `pwd_session_id` i hashem wersji. Zmiana kontekstu START wymaga jawnego nowego epizodu/rekwalifikacji; stara wersja nie jest automatycznie przypisywana do nowej.
- Review około 4., 8. i 12. tygodnia zapisuje dokładną wskazówkę, Focus, wybrane źródła, interpretację, decyzję, uzasadnienie i niezależne ustalenia P/D. Formularz kolejnego Review zachowuje ostatnie jawne ustalenia P/D. Nie publikuje, nie zamyka dostępu i nie zmienia Focus automatycznie.
- Nowe zatwierdzenie/publikacja wymaga punktu Review, który nie minął. Późniejsze osiągnięcie miękkiego terminu nie wygasza aktualnej wskazówki. `continue/change` wymaga aktualnego kwalifikującego wydania, a `pause/refer/close` najnowszego jawnie wycofanego wydania tego Focus oraz braku aktywnej wskazówki.
- Zmiana Focus wymaga wcześniejszego jawnego wycofania aktualnej wskazówki. Wznowienie po przerwie następuje przez istniejące klonowanie szkicu, przypisanie Focus, zatwierdzenie i publikację.
- Istniejące cztery wartości NextEpisode pozostają bez zmian. Nowy epizod ma dokładne odniesienie do poprzedniego epizodu i jego jawnej decyzji po Review12. Zamknięcie epizodu nie archiwizuje klienta ani konta.
- Istniejące Raporty mogą wybierać T1 checkpoints i decyzje trenera. Adapter sprawdza rzeczywiste ID, rewizję, `recorded_at` i SHA-256 niezmiennego rekordu; nie tworzy fikcyjnego `updated_at`. Źródła i prywatna interpretacja pozostają oddzielone od ręcznie zredagowanego materiału klienta.
- Serwerowy manifest ID+SHA256 aktualnych źródeł UWAGA, Focus/wydania i T1 wiąże formularz Review z aktualnym kontekstem. Po blokadzie klienta backend porównuje token i odrzuca zapis, jeśli po odczycie pojawił się nowy wyjątek lub zmieniła się wersja źródła. Manifest nie kopiuje treści do tokenu ani audytu; nie obejmuje ukrytych draftów PWD.
- Nowe rekordy są objęte istniejącymi RLS właściciela+AAL2, audytem bez treści oraz kontrolowanym eksportem/usuwaniem. Nie powstał drugi model ról. Bramka `private.review_loop_candidate_ready()` jest domyślnie `false`; nowe UI i operacje pozostają zamknięte.

## API i pliki

Migracja: `20261206214502_twelve_week_review_loop_candidate.sql`. Tabele: `guidance_loop_episodes`, `guidance_focus_versions`, `guidance_loop_reviews`. Istniejące `home_plans` i `client_cycle_decisions` otrzymują wyłącznie referencje.

RPC: `open_guidance_loop`, `set_guidance_focus`, `bind_guidance_focus`, `guidance_loop_snapshot`, `record_guidance_review`, `close_guidance_loop`. Wszystkie mutacje wymagają istniejącego właściciela trenera, AAL2 oraz nowej zamkniętej bramki. Public/anon nie ma EXECUTE. Po blokadzie klienta ponownie sprawdza się uprawnienia. Identyfikatory żądań Focus/Review zapewniają dokładne ponowienie; niezgodna rewizja/payload zostaje odrzucony.

UI: istniejący panel Guidance oraz Raporty; nowe `guidance-review-loop.js` są projekcją i formularzami tego procesu, bez nowej nawigacji/modułu produktu.

## Wykonane testy

`python -B scripts/test_twelve_week_review_loop.py` tworzy nowy native PostgreSQL na losowym porcie loopback, odtwarza 71 migracji, wykonuje transakcję testową, sprawdza rollback do pustych fikcyjnych danych i zamkniętej bramki, następnie zatrzymuje własny serwer. Nie korzysta ze starych labów, Dockera, kopii produkcji ani zegara systemowego.

- PASS: stabilny klient — jeden Focus/jedno wydanie, zwykłe wykonania, trzy świadome Review, wybrane źródła raportu i ręczna decyzja o samodzielności.
- PASS: klient wymagający korekty — zatrzymanie i append-only korekta T1, decyzja do dokładnej rewizji, jawna zmiana Focus/Guidance, Review8 z przerwą i zerem aktywnych wskazówek, zachowany dostęp, jawne wznowienie w 12. tygodniu, Review12 i kolejny epizod.
- PASS: odmowy dla AAL1, obcego trenera/klienta, brakującego START, starej rewizji Focus, zatwierdzenia bez powiązania i z minionym punktem Review, starego wydania, błędnej rewizji/hashu źródła oraz źródła innego klienta. Limit czasu T1 nadal odrzuca backdating aktualnego wykonania.
- PASS: identyczne ponowienie Review z białymi znakami, odmowa starego kontekstu po nowym rzeczywistym lokalnym zatrzymaniu T1 oraz starej decyzji NextEpisode po zmianie Focus, brak automatycznej zmiany Focus/Guidance/stage/dostępu, oddzielenie prywatnych źródeł raportu, eksport i kontrolowane usunięcie pełnych zależności jednego klienta przy zachowaniu drugiego.
- PASS: nowe testy JS projekcji/formularzy (35 asercji) i właściwe regresje `test_report_evidence`, `test_process_history`, `test_decision_state_integrity`, `test_first_guidance_gate`.

Dowody: `output/twelve-week-review-evidence/result.json`, `unit-results.json`, log SQL i `lab.json` wskazanego nowego labu. Zachowano także wcześniejsze próby testów; końcowy wynik wskazuje aktualny hash testu. Auth i Storage są jawnie ograniczonymi atrapami SQL — te wyniki nie potwierdzają rzeczywistego hosted Auth, MFA, HTTP Storage ani odwoływania podpisanych URL.

Driver oznacza historyczne zdarzenia z tygodni 4/8 jako fikcyjne seedowanie, nie upływ rzeczywistych tygodni. Rzeczywiste RPC wykonuje w logice kolejnych kroków; bieżące wykonanie T1 używa bieżącego czasu. Nie osłabiono produkcyjnego walidatora czasu.

## Granice i następny konkretny pakiet

- PASS w zakresie minimalnego guardu kontekstu: backend wiąże zapis z serwerowym manifestem aktualnych źródeł UWAGA i dokładnych wersji. Test stale-context obejmuje nowy sygnał zatrzymania T1 po odczycie formularza. NOT VERIFIED: pełny przeglądarkowy odbiór kompletnego Stage5/FR Architecture18 i wszystkie możliwe przeploty wielu równoległych operacji; token nie jest automatyczną interpretacją ani decyzją trenera.
- NOT VERIFIED: pełny browser→hosted Auth/PostgREST/Storage. Nowe UI ma test projekcji DOM, a chronologia jest rzeczywistym SQL/RPC z istniejącymi atrapami Auth/Storage. Niezależny odbiór przeglądarkowy nowego panelu jest zadaniem Antigravity.
- FOLLOW-UP: historia źródeł dla raportu jest obecnie pobierana w snapshotcie właściciela bez osobnej paginacji. Przed dużymi historiami należy dodać paginację bez cichego obcinania dostępnych dowodów.
- Dalej: niezależny odbiór UI oraz szersze przeploty współbieżnych mutacji istniejących źródeł; rzeczywiste Auth/Storage po odblokowaniu izolowanego lokalnego środowiska. To nie jest zgoda na zdalne bramki, wdrożenie ani pilotaż.

## Zadanie dla Antigravity — B

Odbierz wyłącznie nowy lokalny checkout/pakiet. Zachowaj pierwotny December Candidate i dowody. Uruchom wskazany driver w NOWYM jednorazowym native PostgreSQL z jawnymi atrapami i rollbackiem; nie uruchamiaj historycznych skryptów korzystających ze starych labów.

Sprawdź formularze trenera: jawne otwarcie epizodu, osobne Presence/Decisions, Focus v1, powiązanie dokładnego szkicu, zwykłe T1, widoczność wyjątków i świadomą decyzję, Review4/8/12, wybór dokładnych źródeł raportu, NextEpisode oraz zamknięcie/wznowienie. Powtórz dwa scenariusze drivera. Sprawdź, że zmiana tylko Presence nie zmienia Decisions oraz odwrotnie i kolejne formularze nie przywracają starych ustaleń.

Negatywnie: brak START/AAL2/ownership, niepowiązany/stary Focus, stare wydanie, błędny hash/revision/timestamp źródła, źródło drugiego klienta, Review bez jawnej decyzji, próba zmiany Focus przy aktywnej wskazówce. Sprawdź, że Review12 nie kończy relacji ani dostępu, a publikacja i wznowienie wymagają osobnych działań. Sprawdź odmowę starego tokenu po nowym wyjątku, nie przedstawiaj tego jako pełnego odbioru wszystkich przeplotów, rzeczywistego Auth/Storage ani Stage5.

Bez usług zdalnych, danych rzeczywistych, aktywacji PWD3.3/3.4 lub manual Intake w QA, zmian kontraktów normatywnych, commitów, PR, push, deploymentu, produkcji i ponownego QA E3/T1/T2.

**Werdykt lokalny: TWELVE-WEEK LOOP CANDIDATE — TEST B PASS WITH EXPLICIT BOUNDS.**
