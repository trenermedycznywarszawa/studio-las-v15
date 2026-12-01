# Powtarzalne odtworzenie disposable QA

**Aktualna decyzja właściciela:** nie usuwać kolejnego QA. Zachować chhwfanicscwmfbdcutt i kontynuować odbiór. Poniższe kroki R-1 są historią/procedurą awaryjną wymagającą nowej odrębnej autoryzacji przed destrukcją, nie rutyną każdego testu. Bieżące uzupełnianie środowiska i automatyczny Auth: [QA_AUTH_AUTOMATION_20261201.md](QA_AUTH_AUTOMATION_20261201.md). Manualne tworzenie trzech kont zostało zastąpione rzeczywiście wykonanym provisioningiem Admin API.

Procedura operacyjna istniejącego mechanizmu isolated-disposable; bez nowego frameworka. Wymaga odrębnych zgód na dokładny ref usuwany, migracje nowego ref oraz wdrożenia usług. Nie przyznaje uprawnień samym zapisem dokumentu.

## Niezmienne granice

- Źródła: HEAD `60b166789274333a882fba24fb62c1e07f7ba85e`, 64 pliki SQL (63 wykonywalne, jeden placeholder DO NOT APPLY).
- Organizacja Studio Las `kbdoatopmtvxfvgdjcmt`, Free, eu-west-1; koszt dodatkowy maksymalnie 0 USD jednorazowo i miesięcznie. Przed utworzeniem get_cost musi potwierdzić 0; bez upgrade i dodatków.
- Nigdy nie usuwać produkcji `ufcumhbnuyernuwepcij`, historycznego QA `yipsjvbgxdmdicijxcph` ani stagingu `ulauyoqjoetjqktegeuq`. Nie używać domyślnego/linked projektu CLI.
- Nie kopiować Auth credentials, JWT, refresh tokenów, TOTP, service keys ani danych klientów. Bez INSERT auth.users, fałszywych claims, wyłączenia RLS/MFA/triggerów lub aktywacji ankiety.
- W każdym kroku zapisać rzeczywisty wynik i pozbawiony sekretów dowód. Błąd/niepewny wynik oznacza odczyt stanu, nie ślepe ponowienie zapisu.

## 1. Zabezpieczenie przed usunięciem

1. Zapisać git HEAD/status oraz pełny diff --binary, skopiować zmienione i nowe pliki do snapshotu. Oryginalny brudny worktree właściciela pozostawić bez zmian.
2. Skopiować dotychczasowe dowody operacyjne, wynik 4/4, wykonany runner, wyniki CI/Node/SQL, dokumentację i screenshoty lokalnego Guidance. Nie kopiować node_modules lub katalogów danych lokalnego PostgreSQL; wyniki i źródła jego testów zachować.
3. Dołączyć źródła wszystkich 64 migracji, manifest file/SHA256, istniejący pakiet RESTORE_012_THROUGH_01B.sql i jego opis. Pakiet SHA256 `c9e7018d3bbdce4811c3a26133741305e1616191cde92e1a784d63019797716e` musi pozostać bez zmian. Dołączyć źródła istniejących usług, bootstrap profili i launcher/gate.
4. Utworzyć lokalne archiwum, odczytać z niego każdy wpis i porównać SHA256 z manifestem; zapisać hash archiwum. Nie deklarować backupu bazy lub sekretów Auth — snapshot chroni kod i dowody, odtwarzanie dotyczy czystego środowiska.
5. Przez get_project sprawdzić nazwę/ref/org/region oraz status; odczyt SQL potwierdza wyłącznie allowlistowane konta syntetyczne, 0 klientów/planów/PWD/raportów/ankiet/Storage, zgodny schemat. Zarchiwizować stan historycznego QA INACTIVE i produkcji bez ich mutacji.

## 2. Kontrolowana próba i przerwanie

1. Nadać unikalny runId/marker, przypiąć ledger do aktualnego ref i HEAD. Zgoda R-1 dotyczy wyłącznie `uhyfveogzoheetrpusyk`, nazwa `studio-las-acceptance-20261130`.
2. Uruchomić istniejący lokalny launcher z dokładnym ref/URL i jego publicznym publishable key. Właściciel loguje trenera i wykonuje rzeczywiste TOTP prywatnie. Bez przejmowania tokenów z pamięci przeglądarki.
3. Utworzyć jedną jawną fikcyjną kartę z markerem; bez zaproszenia i prawdziwego kontaktu. Pusty panel nie udostępnia bezpośredniego formularza karty. Gdy ingress pozostaje niewdrożony, do bootstrapu R-1 użyć wąskiego wariantu istniejącego qa_http_boundary_seed.sql: zachować jego preconditions, wpisać tylko jedną allowlistowaną kartę c720, bez mapowania, PWD lub planu. Tego administracyjnego fixture nie przedstawiać jako przejścia ścieżki kontaktu/zaproszenia. Następnie zapisać fikcyjne PWD/decyzję i szkic Guidance przez istniejący UI oraz prawdziwe MFA trenera. Ankieta pozostaje inactive; nie zatwierdzać ani nie publikować szkicu. Jeśli kontrakt procesu odmawia, zapisać odmowę i nie obchodzić jej; próba pozostaje niekompletna do rozstrzygnięcia.
4. Odczytowo zapisać identyfikatory/revision/status oraz hash wyłącznie fikcyjnej treści. Po potwierdzonym zapisie zatrzymać własny lokalny proces przed ukończeniem przebiegu; potwierdzić niedostępność jego portu. Nie zatrzymywać innych procesów.
5. Niezależny odczyt Supabase po przerwaniu ma wykazać dokładnie ten sam zapisany szkic, brak approval/publication i brak dodatkowej próby/duplikatu. To dowód przerwania i rozpoznania stanu, nie zakończonego recovery całego środowiska.

## 3. Zatwierdzony teardown i nowy pusty cel

1. Zachować powyższy dowód poza usuwanym projektem. Ponownie potwierdzić dokładną tożsamość i wyłącznie syntetyczny stan; nieznane konta/dane blokują destrukcję.
2. Oficjalny CLI: `supabase projects delete uhyfveogzoheetrpusyk`. Przed wykonaniem wymagana zgoda właściciela obejmująca ten dokładny ref (R-1 udzielona 01.12.2026). Nie podstawiać ref dynamicznie z linked/default. Nie usuwać pojedynczych historii ani audytu zamiast teardown.
3. Po odpowiedzi sprawdzić get_project/list_projects: brak usuniętego ref. Przy timeout najpierw ustalić stan; nie powtarzać kasowania w ciemno.
4. Utworzyć przez wspierane create_project następcę `studio-las-acceptance-20261201-r2` w powyższej org/region/Free, wyłącznie za 0 USD. W razie niepewnej odpowiedzi najpierw sprawdzić listę/nazwę/czas, żeby nie utworzyć duplikatu.
5. Czekać na ACTIVE_HEALTHY. Potwierdzić nowy ref różny od wszystkich chronionych i usuniętego. Odczytać Auth=0, public tables=0, Storage objects=0, Edge Functions=0; zapisać wynik. To etap EMPTY_SUCCESSOR, nadal verified=false.
6. Przedstawić dokładny nowy ref i zakres migracji do osobnej autoryzacji; R-1 nie jest autoryzacją DDL następcy. Bez zastosowania migracji lub wdrożenia usług przed właściwą zgodą.

## 4. Schemat i konfiguracja po właściwych zgodach

1. Odtworzyć 11 początkowych repozytoryjnych źródeł 001–011 w sprawdzonej kolejności, z pominięciem pustego `005_paper_first_client_checkins.sql`. Użyć zachowanych payloadów/manifestu; nie odtwarzać ręcznie definicji.
2. Dołączyć istniejący atomowy pakiet qa_repo_012_through_01b (52 źródła, powyższy SHA256), po potwierdzeniu dokładnie oczekiwanego pustego baseline i pustej przestarzałej tabeli kodów. Zachować oryginalną transakcję/preconditions i końcowy inactive ankiety. Nie dodawać wyjątków do RLS/MFA.
3. Zweryfikować 34/34 public RLS, 103 polityki publiczne, funkcje/triggery/ACL oraz katalog z porównaniem 665 definicji według istniejącego kontraktu M1-catalog-contract.sql. Historia odpowiada 11 krokom + pakietowi, nie 64 samodzielnym wpisom.
4. Auth nowego QA: public signup OFF; anonymous sign-ins OFF; confirm email ON; TOTP enabled; limit AAL1 15 min ON; Site URL i jedyny redirect `http://127.0.0.1:8790/`. Wspierane ustawienia Dashboard/Auth API; zapisać odczyt wyłącznie niesekretnych pól. Nie eksportować całego configu z potencjalnymi sekretami.
5. Trzy syntetyczne Auth konta przez Dashboard/Admin API; hasła operator przechowuje prywatnie. Użyć istniejącego `supabase/dev/qa_bootstrap_synthetic_profiles.sql` po odczytowych preconditions. MFA przez normalny enrollment/challenge/verify, bez kopiowania czynnika usuniętego projektu. Weryfikacja 3 kont/3 ról/1 verified TOTP, 0 kart/mapowań.
6. Istniejące usługi client-access i public-inquiry-ingress z przypiętych źródeł wdrażać dopiero po odrębnej zgodzie na deployment tylko nowego QA. Zachować verify_jwt i własne kontrole funkcji. Konfiguracja klienta: dozwolony origin i redirect tylko localhost QA. Brak kopiowania produkcyjnych sekretów lub dodatkowych płatnych usług. Funkcja pobierania dokumentów pozostaje osobną bramką, jeśli rzeczywisty scenariusz jej wymaga.
7. Nowe zaproszenie wymaga rzeczywiście odbieranej skrzynki i wspieranego SMTP w limitach; admin-confirm nie zastępuje dostarczenia. Ankieta inactive do właściwego rozstrzygnięcia bramki prywatności.

## 5. Dowód konkretnego ref/run i wznowienie odbioru

Ledger ma przejścia PREPARED → TRIAL_COMMITTED → INTERRUPTED_OBSERVED → TARGET_REMOVED → EMPTY_SUCCESSOR → SCHEMA_VERIFIED → AUTH_CONFIG_VERIFIED → RECOVERY_VERIFIED. Każde przejście odnosi się do odczytu/wyniku i hasha dowodu. Niewykonane etapy pozostają NOT RUN. Nie przeskakiwać ich na podstawie starego QA, lokalnego rollbacku lub samego utworzenia następcy.

Po rzeczywistym zakończeniu utworzyć zgodny z istniejącym e2e_safety_gate.mjs artefakt: dokładny nowy targetProjectRef, bieżący marker, isolated-disposable, disposable-environment-teardown, właściwy cleanupPlan dla c720 UUID oraz odniesienia do dowodu próby na poprzednim ref. `verified=true` i `interruptedRecoveryTested=true` dopiero wtedy, gdy wszystkie wymagane etapy faktycznie są potwierdzone. Sprawdzić rzeczywisty bundle, pinowanie launcherów i zgodność tożsamości E2E; nie zmieniać allowlist dla wygody.

Wynik 4/4 z usuwanego ref pozostaje historycznym PASS dla tamtej tożsamości. Wykonanie bezpieczeństwa na nowym ref wymaga nowej próby uzasadnionej zmianą środowiska; nie przenosić PASS automatycznie. Pełny odbiór A/B i trwałość po ponownym logowaniu muszą uzyskać własne dowody.

## Odzyskanie po błędzie

Przed teardown można zatrzymać próbę, zachować bieżące QA i dowody. Po teardown usuniętego projektu nie da się cofnąć tą procedurą: odtwarzamy pustego następcę. Jeśli utworzenie/odtworzenie nie powiedzie się, wolny slot Free umożliwia przywrócenie historycznego QA `yipsjvbgxdmdicijxcph`; wymagałoby to jawnego rozszerzenia obecnego polecenia zachowania starego QA bez zmian. Stare QA nie jest backupem nowych danych syntetycznych. Po pełnym odbiorze teardown końcowego ref także wymaga wskazania i zgody.
