# M-2 — odtworzenie i weryfikacja schematu następcy

**Kolejny etap wykonany:** trzy konta utworzono automatycznie przez Auth Admin API, ponowienie reused=3 bez resetów; istniejący bootstrap powiązał 3/3 profile. Po automatycznym enroll/challenge/verify i global logout: Auth sessions=0, verified TOTP=1; pełny E2E nadal NOT RUN. [Procedura i aktualny wynik](QA_AUTH_AUTOMATION_20261201.md). Poniższy opis Auth=0 odnosi się do zakończenia samego M-2.

Cel: wyłącznie studio-las-acceptance-20261201-r2 / **chhwfanicscwmfbdcutt**, Studio Las Free, eu-west-1. HEAD 60b166789274333a882fba24fb62c1e07f7ba85e, branch codex/combined-acceptance-20261130. Bez commit/push/merge/deploymentu, dodatkowych kosztów, zmian produkcji lub historycznego QA.

## Faktycznie wykonane — PASS

- Przed DDL potwierdzono dokładny projekt ACTIVE_HEALTHY i pusty schemat/Auth/Storage. Zgodne oba zatwierdzone SHA256, 12 payloadów, wszystkie 64 źródła repo (63 wykonywalne + placeholder). Oryginalny manifest pozostał niezmienny; jego historyczne pole PREPARED nie jest aktualnym statusem wykonania.
- Pierwsze wywołanie 001 zwróciło wygasłe potwierdzenie. Niezależny odczyt wykazał nadal pusty schemat i historię. Jedno ponowienie wskazane przez narzędzie zakończyło się sukcesem; nie obchodzono przeglądu ani nie zmieniano SQL.
- Zastosowano 11 źródeł 001–011. Historia po krokach 5 i 11 była zgodna. Przed 012–01B: 23/23 RLS, legacy credentials=0, Auth/clients/profiles/plans/reports/Storage=0; zależności usuwanej tabeli ograniczone do własnych constraintów/defaultów/polityk/triggera i obiektów wewnętrznych.
- Zastosowano dokładny pakiet 012–01B SHA256 728ed2c214d743a41ef306d70f2450b311e8b898ebadbe90e6f19c9836f6005e. Jedyna różnica od starego M-1 to komentarz celu; wykonywalny SQL identyczny. Zachowano BEGIN/COMMIT oraz historyczne przejście szablonu wewnątrz transakcji. Nie deklarujemy jednej transakcji dla wszystkich 63 źródeł; wcześniejsze zakończone kroki pozostają przy błędzie późniejszej partii.
- Faktyczna historia nowego ref: **12 wpisów**, ostatni qa_repo_012_through_01b, version 20261201103249.
- **665/665 definicji zgodnych**, 0 różnic i braków względem zachowanego wzorca lokalnego odtworzonego ze źródeł: 36 tabel public/private, 79 funkcji aplikacji, 66 triggerów, 109 polityk łącznie z właściwymi Storage, 246 constraintów, 129 indeksów. To nowe zapytanie do nowego ref, nie przeniesiony wynik poprzedniego QA.
- Publiczne **34/34 RLS**, **103 polityki**. Legacy credentials usunięte. Auth=0 i clients=0 po schemacie. Ankieta v3.3 ma właściwy hash, released=true, retired=false, **active=false**.

## Zabezpieczenia Auth i HTTP

Przez wspierany Dashboard ustawiono public signup OFF i Site URL/jedyny redirect http://127.0.0.1:8790/. Anonymous sign-in OFF, confirm email ON, TOTP Enabled i limit AAL1 15 min ON potwierdzono w UI; nie wyłączano zabezpieczeń. Realne GET /auth/v1/settings potwierdziło disable_signup=true, mailer_autoconfirm=false, anonymous=false, email=true. Realne anonimowe GET klientów/planów/raportów/odpowiedzi ankiety: **4 × HTTP 401**. To odmowy anonimowe, nie nowy podpisany test AAL1/AAL2 i nie pełny E2E.

Istniejący launcher --check-only z właściwym publicznym kluczem następcy zbudował poprawny lokalny bundle. Nie wystartowano jeszcze rzeczywistej sesji aplikacji. Pierwsze uruchomienie buildera w podwyższonym kontekście zatrzymała kontrola własności Git; poprawny build wykonano w zwykłym kontekście. Bez globalnego safe.directory, zmian Windows, zapory, Docker lub WSL.

Advisors security/performance/health: wszystkie checks complete. Pozostaje znana grupa **27 ostrzeżeń** authenticated SECURITY DEFINER executable, zgodna ze źródłowymi definicjami; nie zmieniano kontraktów, aby ukryć ostrzeżenia. [Opis kontroli](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable). Podpisane sesje i pełne granice ról na nowym ref nadal wymagają osobnego rzeczywistego wykonania.

## Dowody i pozostałe etapy

[Sanityzowany dowód projektu](evidence/20261201/m2-schema-verification.json). Pełne odpowiedzi apply, historia, katalog i porównanie zachowane w ignorowanym output/qa-recovery-20261201-R1 głównego workspace. Zachowane też wcześniejsze archiwa R-1, SQL przed/po przerwaniu i potwierdzony teardown poprzedniego ref.

Ledger R-1 osiągnął **SCHEMA_VERIFIED**, verified=false i interruptedRecoveryTested=false. Auth users/profiles/TOTP następcy jeszcze nie istnieją. Należy utworzyć trzy allowlistowane konta przez Dashboard/Admin API z prywatnymi hasłami, następnie użyć istniejącego qa_bootstrap_synthetic_profiles.sql i normalnego MFA. Nie kopiować Auth ani czynnika usuniętego QA. Dopiero po wymaganych rzeczywistych kontrolach można domykać R-1 i gate; sam schemat nie wystarcza.

Edge Functions pozostają niewdrożone przy zakazie deploymentu. D-1 jest przygotowane dla istniejących client-access/public-inquiry-ingress, lecz wymaga jawnego wyjątku ograniczonego do chhwfanicscwmfbdcutt przed wdrożeniem. Ankieta pozostaje zablokowana do właściwego rozstrzygnięcia prywatności. Nowe zaproszenie wymaga faktycznego odbioru poczty. Pełne A/B, realne podpisane RLS/AAL2 na tym ref oraz Functional Complete: **NOT RUN**. Historyczne 4/4 nie przenosi się na następcę.

## Rollback

Po udanym COMMIT brak deklarowanego SQL undo M-2. W razie problemu zatrzymać testy i zachować dowody; kolejne usunięcie **chhwfanicscwmfbdcutt** wymaga nowej zgody, bo R-1 obejmowało tylko poprzedni ref. Nie resetować nowego projektu ani historycznego QA i nie wykonywać zapisów produkcyjnych.
