# R-1 — dowody i postęp konkretnego odtworzenia
## Obowiązujący stan po D-1, 01.12.2026

**Aktualny cel: chhwfanicscwmfbdcutt, zachować QA.** D-1 wykonane wyłącznie dla client-access/public-inquiry-ingress; rzeczywiste HTTP 17/17 PASS. Nowy ref uzyskał własne Browser RLS/AAL2 **4/4 PASS**, automatycznie, signed JWT/TOTP; nie przeniesiono wcześniejszego wyniku. Cleanup PASS: sessions=0, clients/client_users=0, TOTP zachowany, fikcyjny kontakt=1. R-1 środowiska RECOVERY_VERIFIED. Ankieta v3.3 inactive; pełny proces i odbiór zaproszenia jeszcze NOT RUN. Dodatkowy koszt 0 USD. [Aktualny raport, dowody i dalsze kroki](QA_D1_SERVICES_20261201.md).

## Historia wcześniejszych etapów — stany poniżej nie opisują bieżącego QA


Run ID / marker: `ATTENTION-20261201-R1-01`.

**Aktualny stan:** rzeczywiste nowe konta/profile i konfiguracja zostały zweryfikowane; istniejący gate zgłosił READY na podstawie powiązanych dowodów poprzedniej próby i obecnego ref, bez kolejnego teardown. Następnie istniejący bootstrap wykonał automatyczne enrollment/challenge/verify i uzyskał signed AAL2. Końcowo Auth=3, profiles=3, verified TOTP=1, Auth sessions=0, clients=0. R-1: RECOVERY_VERIFIED dla środowiska; pełny proces aplikacji nadal NOT RUN. Artefakt tmp/acceptance/r1-verified-chhwfanicscwmfbdcutt.json, SHA256 6f2fe2bd38793e927395ab11a089b538dcd7e1cbfb426260e35d6ca238e4a5a1. Obecnego QA nie usuwać. [Aktualna procedura](QA_AUTH_AUTOMATION_20261201.md). Pozostałe stany poniżej opisują kolejne wcześniejsze etapy.

Właściciel 01.12.2026 zatwierdził kontrolowaną próbę, usunięcie **wyłącznie** `studio-las-acceptance-20261130 / uhyfveogzoheetrpusyk` i utworzenie `studio-las-acceptance-20261201-r2` za maksymalnie 0 USD dodatkowo. Migracje następcy zostaną przedstawione po ustaleniu nowego ref; deployment pozostaje nieautoryzowany.

## Potwierdzone przed próbą

- get_project: dokładna nazwa/ref, Studio Las `kbdoatopmtvxfvgdjcmt`, eu-west-1, ACTIVE_HEALTHY.
- SQL: Auth=3 wyłącznie allowlistowane konta syntetyczne, Auth sessions=0, clients/client_users=0, Storage objects=0, PWD/plany/raporty/ankiety=0, security_audit_events=11, public tables=34 i RLS=34/34. Brak kart lub danych rzeczywistych klientów.
- Oficjalny CLI listuje te same projekty i ma dostęp organizacyjny. Historyczne QA yipsjvbgxdmdicijxcph nadal INACTIVE, produkcja ufcumhbnuyernuwepcij ACTIVE_HEALTHY; żadnych mutacji tych projektów.
- Ponowna wycena get_cost(project, Studio Las): amount=0, recurrence=monthly. Bez płatnych dodatków lub zakupów.
- Pomoc zainstalowanego CLI potwierdza `supabase projects delete <ref>`; komendy kasowania jeszcze nie wykonano. Nie polegać na linked/default target.

## Zabezpieczenie — PASS

Lokalny katalog ignorowany przez Git: `output/qa-recovery-20261201-R1` w głównym workspace. Archiwum `preserved-before-R1.zip`, SHA256 **a60a68cb86dfb7dfcfb149a099b4efc38d4f3e993126f9b73bdd02ff39963bbd**. Odczytano i porównano SHA256 wszystkich **287** wpisów manifestu oraz ZIP CRC.

Zachowano wcześniejsze dowody i komentarze #114, 4/4 PASS oraz wykonany runner, wyniki CI/Node/SQL, lokalne raporty i screenshoty Guidance, patch --binary oraz pełne kopie zmienionych/nowych plików. Zachowano wszystkie 64 źródła migracji (63 wykonywalne + placeholder), istniejące źródła usług, bootstrap profili, launchery i gate. Każde źródło migracji porównano z HEAD `60b166789274333a882fba24fb62c1e07f7ba85e` — zgodne. Pakiet M-1 nadal ma zatwierdzony SHA256 `c9e7018d3bbdce4811c3a26133741305e1616191cde92e1a784d63019797716e`.

Nie eksportowano bazy/Auth credentials/TOTP ani storage przeglądarki. To archiwum kodu i dowodów, nie backup danych Supabase. Katalogi danych lokalnego PostgreSQL i node_modules pominięto, zachowując wyniki i źródła lokalnych prób. Oryginalny brudny worktree właściciela zachowany.

Powtarzalna procedura: [QA_DISPOSABLE_RECOVERY_RUNBOOK.md](QA_DISPOSABLE_RECOVERY_RUNBOOK.md). Aktualny niesekretny ledger: `output/qa-recovery-20261201-R1/recovery-ledger.json`; pola verified i interruptedRecoveryTested pozostają **false**. Nie wskazano tego pliku jako artefaktu otwierającego E2E.

## Stan wykonania

| Etap | Status |
| --- | --- |
| Zabezpieczenie kodu/dowodów i procedura | PASS |
| Izolowany preview do próby R-1 | PASS — użyty do zapisu; zatrzymany, trener wylogowany, karta zamknięta |
| Zapis syntetycznego szkicu przez wspierane UI i prawdziwe MFA | PASS — PWD f2a8d325-d8a2-44d7-b2ac-34d7cbf0206b; szkic d1a1df19-92f8-4da4-b31c-346d571e1390, revision=1, approved/published=null |
| Kontrolowane przerwanie i niezależne rozpoznanie zapisu | PASS — zatrzymano własny preview 4944; port nieosiągalny, SQL przed/po identyczny, bez ponawiania zapisu |
| Zatwierdzony teardown dokładnego ref | PASS — CLI usunął wyłącznie uhyfveogzoheetrpusyk; lista potwierdziła jego brak |
| Utworzenie i odczyt pustego następcy | PASS — chhwfanicscwmfbdcutt / studio-las-acceptance-20261201-r2, Free, ACTIVE_HEALTHY, 0 tabel/Auth/Storage/migracji/funkcji |
| Schemat następcy M-2 | PASS — 12 wpisów, 665/665 definicji, 34/34 RLS, 103 polityki, ankieta inactive |
| Konfiguracja Auth następcy | PASS — signup/anonymous OFF, confirm email ON, localhost-only redirect, TOTP Enabled, AAL1 limit ON |
| Konta/profile/MFA następcy i usługi | NOT RUN — konta wymagają prywatnych haseł; deployment usług nieautoryzowany |
| RECOVERY_VERIFIED i pełny odbiór | NOT RUN |

Próba nie powtarza zakończonych czterech etapów bezpieczeństwa. Używa istniejącego UI do odrębnego kryterium przerwania i odtworzenia środowiska; bez zatwierdzenia/publikacji Guidance i bez aktywacji ankiety. Dopiero po wykonaniu wszystkich właściwych etapów można przygotować prawdziwy dowód gate powiązany z nowym ref i tym run ID.

## Faktyczna próba przed teardown

Karta c720 została utworzona administracyjnym, wąskim wariantem istniejącego qa_http_boundary_seed.sql, z zachowaniem i rozszerzeniem jego preconditions (3 allowlistowane konta, role, M-1, verified TOTP, pusta baza i nieaktywna ankieta). Powód: pusty panel nie oferuje bezpośredniego formularza karty, a ingress nie jest wdrożony. Nie jest to dowód zakończenia ścieżki kontaktu/zaproszenia. Zapisano tylko kartę, bez Auth mutations/mapowania/PWD/planu w SQL. PWD, jawna syntetyczna decyzja i szkic powstały następnie przez normalny UI trenera po prawdziwym TOTP; bez fałszywych claims lub osłabienia bramek.

Przed i po przerwaniu: clients=1, PWD=1, draft=1, reports/assignments/responses/Storage/client_users=0, audyt=16. Nazwa i treść oznaczone ATTENTION-20261201-R1-01; szkic status=draft, content_revision=1, approved_at/published_at=null. Odczyty przed/po identyczne; nie ponawiano zapisu i nie tworzono duplikatu. Próba dotyczy zatrzymania po potwierdzonym COMMIT przed końcem przebiegu, nie utraty odpowiedzi podczas transakcji.

Po przerwaniu wylogowano trenera przez UI i zamknięto kartę. Ostatni guard SQL potwierdził 0 Auth sessions, wyłącznie dokładny syntetyczny dataset, brak kontaktu e-mail/telefonu, brak innych klientów, publikacji, Storage i aktywnej ankiety. Ponowny get_project potwierdził dokładną tożsamość usuwanego celu; lista projektów zachowane historyczne QA INACTIVE i produkcję ACTIVE_HEALTHY.

## Teardown i następca — potwierdzone

**Aktualizacja M-2:** ledger przeszedł do **SCHEMA_VERIFIED**; verified/interruptedRecoveryTested nadal false. Schemat i ustawienia Auth wykonane i niezależnie sprawdzone na nowym ref. [Pełny wynik M-2](QA_M2_COMPLETED_20261201.md). Poniższy zapis EMPTY_SUCCESSOR opisuje wcześniejszy etap przed M-2, nie obecny stan schematu.

Przed usunięciem zweryfikowano drugie archiwum `preserved-after-interruption.zip`, SHA256 `09fdea3851bb426682fc8bfcc2249e5a4f12d77142d3328fdb7a816375be1ea8` (11 wpisów z poprawnymi hashami, w tym odczyty przed/po i guard). Pierwotne archiwum 287 wpisów pozostało bez zmian.

Oficjalny CLI z literalnym ref potwierdził Deleted project: studio-las-acceptance-20261130. Niezależna lista nie zawiera uhyfveogzoheetrpusyk. Utworzono za 0 USD następcę **chhwfanicscwmfbdcutt**, nazwa **studio-las-acceptance-20261201-r2**, ta sama org/eu-west-1/Free; get_project potwierdził ACTIVE_HEALTHY. Odczyty nowego ref: public tables=0, Auth users/sessions=0, Storage objects/buckets=0, migracje=[], Edge Functions=[]. Po utworzeniu produkcja nadal ACTIVE_HEALTHY, historyczne QA INACTIVE, staging INACTIVE; nie mutowano tych trzech projektów.

Ledger ma fazę **EMPTY_SUCCESSOR**, verified=false i interruptedRecoveryTested=false. Próba zapisu/przerwania, teardown i utworzenie pustego następcy są PASS; kompletne odtworzenie i RECOVERY_VERIFIED nie są zakończone. Historyczne 4/4 nie przenosi się na nowy ref.

M-2: [dokładny nowy ref, plan i zakres migracji do zgody](QA_R2_MIGRATIONS_APPROVAL_20261201.md). Przygotowano 11 pierwotnych payloadów i istniejący pakiet 52 źródeł; zmiana pakietu to tylko komentarz celu, bez zmiany wykonywalnego SQL. DDL nowego ref nie wykonano. Usług nie wdrożono, Auth/MFA następcy nie konfigurowano, ankiety nie aktywowano.

Lokalnie przypięto 7 istniejących plików launcher/runner/test/seed/cleanup do nowego ref. Dodano jawny negatywny przypadek usuniętego ref w istniejącym teście launchera. Ponowna ograniczona regresja jest uzasadniona nowym pinowaniem: test_start_isolated_qa_preview.mjs PASS (localhost i odmowy prod/staging/historycznego/usuniętego QA), test_qa_http_boundary_sessions.mjs PASS (mock usług). Bez powtarzania rzeczywistego 4/4, bez połączeń testów do cloud, bez nowego frameworka i bez ingerencji w UI Antigravity. Test launchera buduje wyłącznie fixture z fikcyjnym kluczem publicznym — nie używać tego artefaktu do odbioru z Auth. Przed kolejnym rzeczywistym preview wymagany build z właściwym publicznym kluczem następcy.

Branch/HEAD bez zmian: codex/combined-acceptance-20261130 @ 60b166789274333a882fba24fb62c1e07f7ba85e. Brak commit/push/merge/deploymentu; nowego CI lokalnych zmian nie wykonano. Poprzednie CI/4/4 odnoszą się do ich zapisanych źródeł i środowiska.
