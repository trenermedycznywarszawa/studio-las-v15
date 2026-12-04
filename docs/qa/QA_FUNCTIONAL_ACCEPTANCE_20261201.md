# Odbiór QA — potwierdzone dowody 01.12.2026

**Aktualny odbiór:** rzeczywisty password login i droga głównej karty PWD → Guidance → odpowiedź → pytanie → kontakt → Review → opublikowany raport PASS w zakresie bez ankiety. RLS/AAL2 i utrata odpowiedzi po zapisie PASS, Node 54/54 PASS, sesje trzech kont technicznych=0. Trwałość odpowiedzi, pytania i raportu po świeżym logowaniu głównego klienta PASS. Lokalny SQL 01B i 5 regresji PASS z istniejących zgodnych źródeł; bez powtórki. Ankieta inactive; pełna droga A z ankietą NOT RUN. Closeout commit/push zatwierdzony; CI sprawdzić dla końcowego head_sha PR #122. [Bieżące dowody, ograniczenia i następny krok](QA_E2E_ACCEPTANCE_20261201.md).

## Historia wcześniejszych etapów

Poniższe stany i listy czynności dotyczą wcześniejszych punktów odbioru; nie są aktualną instrukcją resetowania kont, MFA lub QA.

**Nowszy etap odbioru:** nowe zgłoszenie właściciela przeszło kwalifikację i konwersję UI; zaproszenie client-access 200 / invitationSent=true. Auth=4, clients=1, active link=1, sessions=0, historia PWD/Guidance/raportów/ankiet=0, v3.3 inactive. Odbiór wiadomości i pierwsze logowanie NOT RUN. [Bieżący przebieg i dokładny zakres karty](QA_OWNER_INBOX_ACCEPTANCE_20261201.md). Poniższe odczyty opisują wcześniejszą fazę D-1.

## Obowiązujący stan po D-1, 01.12.2026

**Aktualny cel: chhwfanicscwmfbdcutt, zachować QA.** D-1 wykonane wyłącznie dla client-access/public-inquiry-ingress; rzeczywiste HTTP 17/17 PASS. Nowy ref uzyskał własne Browser RLS/AAL2 **4/4 PASS**, automatycznie, signed JWT/TOTP; nie przeniesiono wcześniejszego wyniku. Cleanup PASS: sessions=0, clients/client_users=0, TOTP zachowany, fikcyjny kontakt=1. R-1 środowiska RECOVERY_VERIFIED. Ankieta v3.3 inactive; pełny proces i odbiór zaproszenia jeszcze NOT RUN. Dodatkowy koszt 0 USD. [Aktualny raport, dowody i dalsze kroki](QA_D1_SERVICES_20261201.md).

## Historia wcześniejszych etapów — stany poniżej nie opisują bieżącego QA


Status: **odbiór częściowy; rzeczywiste Auth/REST 4/4 PASS, Functional Complete nie zadeklarowano**.

**Automatyzacja Auth:** na chhwfanicscwmfbdcutt utworzono 3/3 konta przez oficjalne Admin API; rzeczywiste ponowienie reused=3 bez resetów, profile 3/3. Hasła i techniczny TOTP DPAPI poza Git; automatyczne signed AAL2 oraz global logout PASS, sessions=0, verified factor=1. R-1 gate READY z rzeczywistych dowodów nowego ref. Obecne QA pozostaje zachowane; nie planować kolejnego teardown. [Trwała procedura i bramki E2E](QA_AUTH_AUTOMATION_20261201.md).

**Najnowszy stan R-1:** po zabezpieczeniu dowodów wykonano syntetyczny zapis PWD i szkicu, kontrolowane przerwanie i niezależne porównanie stanu. Zatwierdzony poprzedni QA uhyfveogzoheetrpusyk został usunięty. Następca **studio-las-acceptance-20261201-r2 / chhwfanicscwmfbdcutt** jest Free/ACTIVE_HEALTHY. Po autoryzowanym M-2 uzyskał 665/665 zgodnych definicji, 34/34 RLS i 103 polityki; ankieta inactive. **Schemat i konfiguracja Auth PASS; konta/profile/MFA/usługi następcy NOT RUN**, pełne recovery nadal niezweryfikowane. [Wynik M-2](QA_M2_COMPLETED_20261201.md). Poniższe 4/4, RLS i cleanup są zachowanymi dowodami dla poprzedniego ref, nie PASS następcy. [Postęp R-1](QA_R1_PROGRESS_20261201.md), [M-2 do autoryzacji](QA_R2_MIGRATIONS_APPROVAL_20261201.md).

## Kandydat i środowisko

- Repo: trenermedycznywarszawa/studio-las-v15; branch lokalny `codex/combined-acceptance-20261130`.
- HEAD `60b166789274333a882fba24fb62c1e07f7ba85e`; Draft PR #122 pozostaje na tym opublikowanym HEAD. Lokalnych poprawek i dokumentacji nie commitowano ani nie publikowano.
- Nowe QA: `studio-las-acceptance-20261130`, ref `uhyfveogzoheetrpusyk`, Studio Las Free, eu-west-1, PostgreSQL 17.12.0.002. Dodatkowy koszt 0 USD, bez płatnych dodatków.
- Produkcja `ufcumhbnuyernuwepcij` bez zapisów. Stare QA `yipsjvbgxdmdicijxcph` zachowane i wstrzymane; jego rzeczywiste pause/restore sprawdzono wcześniej. Dowody #114 zabezpieczone.

## Rzeczywiste Auth / RLS / AAL2 — zakończone

Użyto istniejącego lokalnego testera `/__qa_security/`, trzech syntetycznych kont Auth i dwóch fikcyjnych kart. Właściciel wpisał hasła i TOTP prywatnie, skrypt wykonał asercje na rzeczywistych usługach GoTrue/PostgREST, a agent odczytał wynik z pozostawionego UI. Nie zapisano haseł, kodów, JWT, refresh tokenów ani QR.

| Etap | Wynik | Faktyczny zakres |
| --- | --- | --- |
| Trener AAL1 | PASS | Świeża sesja z podpisanym JWT aal1, 0 widocznych klientów, INSERT odmówiony przez API. |
| Trener AAL2 | PASS | Prawdziwy challenge/verify TOTP, JWT aal2 tej samej tożsamości, dokładnie dwie karty przez REST. |
| Klient A | PASS | Własny profil, mapowanie i portal; brak dostępu do prywatnej tabeli clients/notatki trenera, odmowa zmiany obcego mapowania. |
| Klient B | PASS | Własny portal i analogiczne odmowy; oba mapowania nadal właściwe i aktywne. |

Agent potwierdził odczytem bazy 2/2 właściwe aktywne mapowania i brak rekordu probe `c7300000-0000-4000-8000-000000000003`. Nie powtarzać tych etapów bez nowego powodu (np. zmiany kontraktu lub nowego docelowego środowiska).

Dowód tekstowy: [wynik UI](evidence/20261201/rls-aal2-result.txt), [manifest i ograniczenia](evidence/20261201/rls-aal2-evidence.json). SHA256 wyniku `a891fc94d5c46db8f915d622f3c3dbef4f90bdf72bc58b0f35f2df5a38652cdd`. SHA256 wykonanej wersji runnera `8c80723576c83bdeedcd598cf7da638ae9c1ff8e64ff12f919c30d81af7f3482`; kopia wykonanej wersji i surowe, pozbawione sekretów dowody lokalne zachowane w ignorowanym `output/qa-unblock-approved-20261130` głównego workspace. Późniejsza poprawka wylogowania nie jest przypisywana wstecz do wykonanego przebiegu.

## Sprzątanie i potwierdzona poprawka testera

Po sprawdzeniu braku PWD, planów, raportów, zdarzeń Guidance, przypisań i dokumentów wykonano istniejący `qa_http_boundary_cleanup.sql`, z dodatkową bramką odmawiającą kaskady przy takim procesowym materiale. Usunięto tylko dwie allowlistowane karty i ich mapowania. Clients=0, client_users=0; konta Auth=3, profile=3 i verified TOTP=1 zachowane. Audytu nie kasowano: licznik wzrósł 7→11 zgodnie z normalnymi triggerami.

Tester wyczyszczono przez jego przycisk i zamknięto. Trenera wylogowano normalnym przyciskiem aplikacji. Po pierwotnym teście pozostała po jednej serwerowej sesji klientów A/B: stary komunikat „brak trwałych sesji” oznaczał tylko brak utrwalenia tokenów w przeglądarce. Właściciel następnie zalogował i wylogował klienta A oraz zalogował klienta B. Agent zaobserwował odmowę dostępu w panelu klienta B, kliknął zwykłe Wyloguj, potwierdził powrót ekranu logowania i zamknął kartę. Końcowy odczyt Supabase: **Auth sessions=0 dla każdego z trzech kont**, clients=0, client_users=0, Auth=3, profiles=3, verified TOTP=1; brak PWD/planów/raportów/ankiet, wszystkie szablony inactive. Nie wykonywano SQL DELETE na auth.*, resetu haseł, usuwania kont/MFA ani banowania jako obejścia. [Dowód końcowego cleanup](evidence/20261201/session-cleanup.json).

W istniejącym runnerze naprawiono potwierdzoną lukę: zakończenie ma teraz wywołać `/auth/v1/logout?scope=global` dla trzech kont przed usunięciem tokenów z pamięci. Przy częściowym błędzie nie raportuje końcowego sukcesu, a przycisk czyszczenia ponawia tylko brakujące wylogowanie. **PASS lokalnej, skupionej regresji** `node scripts/test_qa_http_boundary_sessions.mjs` (mock usług): sukces, błąd jednego logoutu, kontynuacja pozostałych i retry bez powtarzania testów. Nie powtarzano rzeczywistego 4/4. Nowy test podłączono do istniejącego client-access-bootstrap-check workflow; faktyczne nowe CI **NOT RUN**, bo nie publikowano zmian. Zasady logout: [Supabase](https://supabase.com/docs/guides/auth/signout). Wylogowanie usuwa refresh sessions; stateless access JWT mają własny czas ważności.

Odmowa dostępu klienta B po ponownym logowaniu i usunięciu mapowań: **PASS (obserwacja UI)**, komunikat „Nie można potwierdzić dostępu. Zaloguj się ponownie lub skontaktuj się z Damianem.”. To odrębne kryterium po cleanup, nie ponowienie czterech etapów i nie zamiennik pełnego testu cofnięcia dostępu przez usługę client-access. Dla tej dodatkowej odmowy nie zapisano kodu HTTP ani treści odpowiedzi; nie przedstawiać jej jako pełnego śladu transportu.

Po zamknięciu karty zatrzymano własną sesję lokalnego serwera 63703. Proces zakończył się, a HEAD do 127.0.0.1:8790 po zatrzymaniu nie był osiągalny. Nie zmieniano Windows, usług systemowych ani zapory. Preview można ponownie uruchomić istniejącym launcherem z dokładnym nowym ref i publicznym kluczem QA; tokeny użytkowników nie są do tego potrzebne.

## Pozostałe warunki odbioru

| Kryterium | Status | Dowód / warunek |
| --- | --- | --- |
| M-1: odtworzenie i rollback schematu | PASS | Dokładny zatwierdzony pakiet, lokalny błąd przed COMMIT wycofał całą partię. |
| Schemat po M-1 | PASS | 34/34 RLS, 103 polityki publiczne, 665/665 porównanych definicji zgodnych; 12 wpisów historii (11 + pakiet 52 źródeł). |
| Konta/profile/TOTP | PASS | 3 potwierdzone konta i profile, dokładnie 1 verified TOTP trenera. |
| Cleanup danych i sesji testera | PASS | 0 kart/mapowań i 0 serwerowych sesji każdego z 3 kont; Auth/profile/TOTP zachowane. |
| Brak mapowania po ponownym logowaniu klienta B | PASS (UI) | Agent zaobserwował odmowę i prawidłowy powrót do logowania po logout; nie pełny test usługi cofania dostępu. |
| Anonimowe approval/publication Guidance | PASS | Dwie rzeczywiste próby HTTP bez JWT: approve_home_plan_guidance i publish_home_plan_guidance → 401 / 42501. Katalog potwierdził anon EXECUTE=false; pusty cel, bez tworzenia planu. [Dowód](evidence/20261201/anonymous-guidance-release-denial.json). Nie potwierdza wszystkich ról uwierzytelnionych. |
| Anonimowy odczyt czterech zasobów | PASS | Rzeczywiste HTTP 401 we wcześniejszym etapie. |
| Ankieta nieaktywna / odmowa przypisania | PASS | UI odmówiło; active=false, assignments/responses=0. |
| Aktywacja ankiety i jej pełna ścieżka | NOT RUN | Brak właściwego zamknięcia kwalifikowanej bramki prywatności; Q-1 nie zastępuje tej oceny. |
| Guidance lokalne i negatywne kontrole runnera | PASS | Faktyczne CI opublikowanego HEAD, run 46511656900; nie nowy cloud E2E. |
| Pełny przebieg A: kontakt → raport i odbiór | NOT RUN | Brak końcowego recovery, usług zaproszenia/ingressu i właściwych pozostałych zgód. |
| Pełny przebieg B | PARTIAL | Powyższe cztery etapy PASS; publikacja, ponowienie zapisu, cofnięcie dostępu, trwałość i interrupted recovery niezamknięte. |
| Nowe disposable interrupted recovery | NOT RUN | Wymaga R-1; nie zastępować lokalnym rollbackiem SQL lub przywróceniem starego QA. |
| Zaproszenie z faktycznym odbiorem poczty | NOT RUN | Wymaga dozwolonej konfiguracji istniejących usług i kontrolowanej skrzynki; admin-confirm nie jest dowodem odbioru. |

Odczytowa ocena `evaluateE2eSafetyGate` nadal zwraca **BLOCKED: isolation/cleanup unverified**: brak weryfikacji recovery i artefaktu `STUDIO_LAS_E2E_VERIFICATION_EVIDENCE`. Nie ustawiano fikcyjnych VERIFIED ani interruptedRecoveryTested; nie uruchamiano zablokowanych mutujących skryptów.

Konkretne dalsze operacje i wymagane decyzje są w [pozostałych bramkach](QA_REMAINING_GATES_20261201.md). Nie tworzono konkurencyjnego kandydata, nowych modułów produktu, AI, integracji urządzeń ani zmian Windows/Docker/WSL/firewall. Audytu semantyki KEEP nie ponawiano.

## Zakres lokalny i rollback

Zmiany nieopublikowane: wcześniejsze 4 fixture PWD, 4 pliki pinowania QA, seed/cleanup HTTP boundary; w bieżącym etapie ograniczona poprawka logout runnera, jej test i krok istniejącego CI oraz ta dokumentacja. Plików UI Antigravity nie edytowano. `git diff --check` i skupiona regresja PASS; brak nowego CI. Oryginalny brudny worktree użytkownika zachowany. Status PR #115/#118/#119/#121/#123 bez zmian; nie zamykano ich przed pełnym pokryciem odbioru.

Powrót infrastruktury: pause tylko nowego QA, poczekać INACTIVE, restore starego `yipsjvbgxdmdicijxcph`, czekać ACTIVE_HEALTHY i porównać liczniki/kod funkcji. Starego QA nie usuwać. Zwykły rollback SQL po udanym COMMIT nie cofa M-1. Destrukcyjny teardown nowego projektu wymaga osobnego wskazania i zgody na dokładny ref.
