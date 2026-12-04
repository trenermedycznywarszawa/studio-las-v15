# M-2 — odtworzenie schematu pustego następcy QA

Status: **M-2 AUTORYZOWANE PRZEZ WŁAŚCICIELA / APPLIED / VERIFIED**. Zastosowano dokładny poniższy manifest i payloady wyłącznie do chhwfanicscwmfbdcutt. [Wynik wykonania i 665/665](QA_M2_COMPLETED_20261201.md). Poniższy zakres/hash pozostaje zapisem autoryzowanej operacji; R-1 samo nie przenosiło zgody M-1 na nowy ref.

## Jedyny cel i potwierdzony stan

- Projekt: **studio-las-acceptance-20261201-r2**, ref **chhwfanicscwmfbdcutt**.
- Studio Las `kbdoatopmtvxfvgdjcmt`, plan Free, eu-west-1, ACTIVE_HEALTHY, PostgreSQL 17.12.0.002.
- Niezależny odczyt nowego ref: public tables=0, Auth users=0, Auth sessions=0, Storage objects=0, Storage buckets=0. list_migrations=[] i list_edge_functions=[].
- Poprzedni uhyfveogzoheetrpusyk usunięty w zatwierdzonym R-1 i nie występuje na liście projektów. Produkcja ufcumhbnuyernuwepcij i historyczne QA yipsjvbgxdmdicijxcph wykluczone z każdej operacji M-2.
- Koszt dodatkowy 0 USD jednorazowo / 0 USD miesięcznie; bez upgrade, dodatków i deploymentu.

## Dokładny zakres do zbiorczej zgody M-2

Źródło: repo trenermedycznywarszawa/studio-las-v15, HEAD **60b166789274333a882fba24fb62c1e07f7ba85e**. Wszystkie 64 pliki schema source są zgodne z zabezpieczonym manifestem. 63 zawierają wykonywalne źródła, jeden placeholder DO NOT APPLY jest pomijany.

1. Jedenaście istniejących źródeł 001–011 w repozytoryjnej kolejności (w tym 005_clients), z pominięciem 005_paper_first_client_checkins.sql. Zachowane dokładne bajty źródeł; żadnych ręcznie odtworzonych definicji.
2. Istniejący **qa_repo_012_through_01b**, 52 pozostałe źródła, wspólna jawna transakcja i wszystkie dotychczasowe preconditions/kontrole końcowe.

Łącznie planuje się **12 wpisów migracji**, nie 64. Manifest wykonania [r2-migration-application-plan.json](evidence/20261201/r2-migration-application-plan.json) zawiera dokładną kolejność, nazwy kroków, ścieżki, hashe każdego payloadu oraz docelowy ref.

**SHA256 manifestu M-2:** `76d4d2d1bb2677f43df25e43617a44703ab71e24d2307f24fa0147186539f3d5`.

**SHA256 pakietu 012–01B dla nowego celu:** `728ed2c214d743a41ef306d70f2450b311e8b898ebadbe90e6f19c9836f6005e`.

Różnica wobec zatwierdzonego wcześniej pakietu M-1 (`c9e7018d3bbdce4811c3a26133741305e1616191cde92e1a784d63019797716e`) to **wyłącznie jeden komentarz wskazujący ref chhwfanicscwmfbdcutt zamiast uhyfveogzoheetrpusyk**. Weryfikacja bajtowa po cofnięciu tej zamiany dała identyczny oryginał. Wykonywalny SQL, granice transakcji i kontrole nie uległy zmianie. Oryginał M-1 pozostaje zachowany.

Payloady operacyjne są lokalnie w głównym workspace `output/qa-recovery-20261201-R1/successor-migrations/`; nie commitowano ich jako nowych migracji produktu i nie zastosowano do bazy.

## Operacje destrukcyjne i uzasadnienie

- **001_initial_schema:** DROP TRIGGER IF EXISTS set_updated_at w pętli na 23 tabelach tworzonych przez ten sam plik i natychmiastowe odtworzenie triggerów. Na pustym następcy nie ma dotychczasowych tabel ani triggerów. CREATE OR REPLACE set_updated_at tworzy funkcję, której obecnie tu nie ma.
- **002–011:** odtworzenie istniejących bezpiecznych widoków, helperów i polityk. DROP POLICY/VIEW w źródłach usuwa definicje pośrednie tworzone przez wcześniejsze kroki i zastępuje je kanonicznymi kontraktami własności. Nie usuwa kart lub Auth; cel jest pusty. Nie pomijać 002 włączającego RLS i nie tworzyć kont/danych przed ukończeniem schematu.
- **012_security_hardening:** DROP TABLE public.client_access_credentials CASCADE — przestarzała tabela kodów dostępu utworzona przez 001, zastąpiona Supabase Auth. Przed tym krokiem wymagany ponowny odczyt: tabela pusta, brak danych/Auth i zgodne zależności katalogowe. Nie traktować braku tabeli przed 001 jako dowodu jej pustki po 001.
- **Pozostałe 012–01B:** DROP VIEW/POLICY/TRIGGER/FUNCTION oraz wymiana CHECK/default/NOT NULL odtwarzają dokładne repozytoryjne kontrakty dostępu, audytu, PWD i publikacji. Pełne istniejące zestawienie nazw/wierszy pozostaje w zabezpieczonym MIGRATIONS_012_01B_APPROVAL.md; treść wykonywalna nowego pakietu jest taka sama. Nie osłabiać finalnych RLS/MFA dla przejścia testu.
- DELETE housekeeping rate limitów jest częścią definicji funkcji i nie jest w tej operacji wywoływane jako usuwanie danych. Brak TRUNCATE i bezpośredniego DELETE kart klientów/Auth.
- Historyczne preconditions v3.2 active=true → v3.3 active=false pozostają wewnątrz niezatwierdzonej transakcji z blokadą tabeli, bez pośredniego COMMIT. Końcowo ankieta inactive; M-2 nie autoryzuje jej aktywacji ani kwalifikowanej oceny prywatności.

## Atomowość, kontrole i rollback

Nie deklarujemy jednej atomowej transakcji dla wszystkich 63 źródeł: pierwsze 11 to oddzielne kroki. Błąd oznacza STOP, odczyt rzeczywistej historii i stanu, bez ślepego ponowienia lub resetu. Wcześniejsze poprawnie zakończone kroki mogą pozostać. Transakcja pakietu 52 źródeł ma jawne BEGIN/COMMIT; błąd przed COMMIT wycofuje tę partię, zachowując wcześniejsze kroki. Poprzednia lokalna próba wymuszonego błędu i rollbacku dotyczy identycznego wykonywalnego SQL; nie jest przedstawiana jako już wykonany test na nowym ref.

Po zastosowaniu: sprawdzić historię, tabele, funkcje, triggery, polityki, ACL i 665 definicji według istniejącego kontraktu katalogu. Oczekiwane 34/34 public RLS, 103 polityki publiczne, brak legacy credentials, Auth/clients/Storage=0 i active=false dla ankiety v3.3. Nie tworzyć kont w trakcie tej sekwencji.

Po udanym COMMIT nie ma deklarowanego SQL undo. Błędne odtworzenie zostaje zatrzymane do diagnozy, a ponowne usunięcie tego **nowego ref** wymaga kolejnej odrębnej zgody. R-1 obejmowało tylko poprzedni ref. Produkcja i historyczne QA pozostają nietknięte.

M-2 nie obejmuje deploymentu, kont Auth/MFA, aktywacji ankiety, merge ani publikacji lokalnych zmian. Po schemacie należy odrębnie dokończyć właściwą konfigurację/Auth oraz pozostałe bramki usług. Do tego czasu RECOVERY_VERIFIED i pełny E2E pozostają NOT RUN.
