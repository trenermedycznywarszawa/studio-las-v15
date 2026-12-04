# Studio Las OS 1.0 — stan wydania, 27.11.2026

**02.12.2026 — końcowa korekta:** właściciel przekazał ACCEPT WITH CONDITIONS Antigravity. Polskie etykiety znanych decyzji i dosłowny tekst historyczny: skupione testy oraz Guidance Browser PASS. Dziesięć dodatkowych lokalnych regresji SQL PASS, rollback i niezmienność katalogu potwierdzone. Rzeczywisty recovery klienta, odebrana wiadomość, osobista zmiana hasła, późniejszy password login oraz zachowana historia PASS. Jeden zatwierdzony zestaw poprawek jest wiązany z końcowym commit/CI PR #122. [Aktualny przebieg](../qa/QA_FINAL_ACCEPTANCE_CORRECTION_20261202.md).

**Aktualny odbiór:** rzeczywisty password login i droga głównej karty PWD → Guidance → odpowiedź → pytanie → kontakt → Review → opublikowany raport PASS w zakresie bez ankiety. RLS/AAL2 i utrata odpowiedzi po zapisie PASS, Node 54/54 PASS, sesje trzech kont technicznych=0. Trwałość odpowiedzi, pytania i raportu po świeżym logowaniu głównego klienta PASS. Lokalny SQL 01B i 5 regresji PASS z istniejących zgodnych źródeł; bez powtórki. Ankieta inactive; pełna droga A z ankietą NOT RUN. Closeout commit/push zatwierdzony; CI sprawdzić dla końcowego head_sha PR #122. [Bieżące dowody, ograniczenia i następny krok](../qa/QA_E2E_ACCEPTANCE_20261201.md).

## Historia wcześniejszych etapów

Poniższe stany i listy czynności dotyczą wcześniejszych punktów odbioru; nie są aktualną instrukcją resetowania kont, MFA lub QA.

**Nowszy etap odbioru:** nowe zgłoszenie właściciela przeszło kwalifikację i konwersję UI; zaproszenie client-access 200 / invitationSent=true. Auth=4, clients=1, active link=1, sessions=0, historia PWD/Guidance/raportów/ankiet=0, v3.3 inactive. Odbiór wiadomości i pierwsze logowanie NOT RUN. [Bieżący przebieg i dokładny zakres karty](../qa/QA_OWNER_INBOX_ACCEPTANCE_20261201.md). Poniższe odczyty opisują wcześniejszą fazę D-1.

## Obowiązujący stan po D-1, 01.12.2026

**Aktualny cel: chhwfanicscwmfbdcutt, zachować QA.** D-1 wykonane wyłącznie dla client-access/public-inquiry-ingress; rzeczywiste HTTP 17/17 PASS. Nowy ref uzyskał własne Browser RLS/AAL2 **4/4 PASS**, automatycznie, signed JWT/TOTP; nie przeniesiono wcześniejszego wyniku. Cleanup PASS: sessions=0, clients/client_users=0, TOTP zachowany, fikcyjny kontakt=1. R-1 środowiska RECOVERY_VERIFIED. Ankieta v3.3 inactive; pełny proces i odbiór zaproszenia jeszcze NOT RUN. Dodatkowy koszt 0 USD. [Aktualny raport, dowody i dalsze kroki](../qa/QA_D1_SERVICES_20261201.md).

## Historia wcześniejszych etapów — stany poniżej nie opisują bieżącego QA


**Aktualizacja automatyzacji:** gate R-1 READY z rzeczywistych dowodów nowego ref;
istniejący MFA bootstrap wykonał enroll/challenge/verify i signed AAL2 — PASS.
Zachowano techniczny TOTP zaszyfrowany poza Git, wykonano trzy global logout — PASS,
Auth sessions=0. Bez ręcznego tworzenia kont lub skanowania QR. Pełny proces nadal
NOT RUN; przed pierwszym zapisem karty potrzebne usługi i kontrolowane zaproszenie.

**Auth Admin automation, 01.12.2026:** chhwfanicscwmfbdcutt ma automatycznie utworzone
3 potwierdzone syntetyczne konta i 3 poprawne profile. Ponowienie reused=3, bez resetów
haseł/MFA; hasła DPAPI poza repo. Obecne QA zachowane, bez kolejnego teardown.
[Bieżąca procedura](../qa/QA_AUTH_AUTOMATION_20261201.md). MFA/AAL2 nowego ref i pełny E2E nadal NOT RUN.

**M-2, 01.12.2026:** schemat chhwfanicscwmfbdcutt odtworzony i sprawdzony: **665/665
definicji, 34/34 RLS, 103 polityki**, 12 wpisów historii, ankieta inactive. Ustawienia Auth
przygotowane, cztery rzeczywiste odmowy anonimowego REST HTTP 401. Konta/profile/MFA
następcy, usługi i pełny odbiór jeszcze NOT RUN; gate nadal zamknięty.
[Wynik i ograniczenia M-2](../qa/QA_M2_COMPLETED_20261201.md). Poniższy R-1 to wcześniejszy etap.

**R-1, 01.12.2026:** rzeczywisty zapis fikcyjnej PWD/szkicu, przerwanie własnego preview
i identyczny odczyt przed/po potwierdzone. Po zabezpieczeniu dowodów wykonano zatwierdzony
teardown wyłącznie uhyfveogzoheetrpusyk. Następca studio-las-acceptance-20261201-r2 /
**chhwfanicscwmfbdcutt** jest Free/ACTIVE_HEALTHY, z 0 tabel/Auth/Storage/migracji/funkcji.
DDL następcy jeszcze nie wykonano: [M-2 do zgody](../qa/QA_R2_MIGRATIONS_APPROVAL_20261201.md).
4/4 poniżej jest historycznym dowodem poprzedniego ref. Pełne recovery i odbiór nadal
NOT RUN; [dokładny stan i dowody R-1](../qa/QA_R1_PROGRESS_20261201.md).

**Aktualizacja 01.12.2026 — wspólne QA Track A/B:** kandydat `60b166789274333a882fba24fb62c1e07f7ba85e`
ma potwierdzone rzeczywiste Auth/REST **4/4 PASS**: odmowy AAL1, prawdziwy TOTP/AAL2
i izolacja obu klientów. Zatwierdzony M-1 odtworzył nowe QA, 34/34 RLS i 103 polityki;
po teście usunięto tylko dwie syntetyczne karty i mapowania, zachowując konta/MFA/audyt.
Końcowy cleanup potwierdził 0 sesji Auth każdego z trzech kont; klient B po ponownym
logowaniu bez mapowania otrzymał odmowę dostępu w UI, następnie został wylogowany.
Dowody i dokładne ograniczenia są w [odbiorze QA](../qa/QA_FUNCTIONAL_ACCEPTANCE_20261201.md).
Pełny przebieg funkcjonalny nadal **NOT RUN**; otwarte pozostają recovery nowego celu,
usługi zaproszenia/ingressu oraz bramka ankiety, opisane w [kolejnych bramkach](../qa/QA_REMAINING_GATES_20261201.md).
Poniższy historyczny stan produkcji nie został ponownie audytowany ani zmieniony.

**Aktualizacja 30.11.2026 — Track A:** ograniczony kandydat na aktualnym main,
wyniki 51 regresji, rzeczywisty preflight QA i otwarte bramki są zapisane w
[raporcie Track A](../qa/TRACK_A_RELEASE_CANDIDATE_20261130.md).
Poniższe stany środowisk są historyczne; pełny E2E nadal nie jest odebrany.

**IN PROGRESS.** Zakres 1.0 obejmuje dostęp trenera i klienta, kontakt i zaproszenie, ankietę i PWD, kartę klienta, prowadzenie i historię treningu, postępy oraz oba panele. Kryterium odbioru to pełny przebieg na syntetycznych danych, z utrwaleniem po ponownym logowaniu, kontrolą uprawnień i sprawdzeniem widoku na telefonie.

## Wersje i środowiska

| Środowisko | Zweryfikowany stan |
| --- | --- |
| GitHub | Domyślny `main` był na `5c2dd6e`. Gałąź wydaniowa OS `codex/production-home-cleanup-20260929` była na `eaf8b33`. Poprawka statusu dostępu powstała na `codex/fix-client-access-status`, od tej gałęzi wydaniowej. |
| [Netlify — Studio Las OS](https://app.netlify.com/projects/studio-las-os/deploys/6af70bd740e786349941fcda) | Produkcyjny manifest wskazuje czysty artefakt z `be4f298` (Etap 01A). Anonimowe żądanie HTTP zwróciło 200. |
| Produkcyjna baza Supabase | Odczyt katalogu potwierdził brak migracji oraz funkcji i triggera Etapu 01B. Wiersz szablonu pre-PWD miał `active=true`. |
| Izolowane Supabase QA | Odczyt katalogu potwierdził funkcję i aktywny trigger 01B. Szablon pre-PWD miał `active=false`. Projekt zawiera wcześniejsze dane testowe. |
| Pozostały hosting | Współdzielony Supabase staging jest nieaktywny. Preview `studio-las-v18-preview` publikuje witrynę marketingową. Netlify PR105 nie jest aktualnym środowiskiem odbiorowym OS. |

Dostęp odczytowy do Netlify i obu aktywnych baz oraz uprawnienie zapisu w repozytorium potwierdzone. Źródło dotychczasowych dowodów operacyjnych i UAT to [zadanie #114](https://github.com/trenermedycznywarszawa/studio-las-v15/issues/114). Narzędzia izolowanego QA znajdują się w [draft PR #115](https://github.com/trenermedycznywarszawa/studio-las-v15/pull/115), na którym przeszły cztery lokalne testy blokad i podglądu. Wersja wydaniowa już zawiera blokadę uruchamiania starego workflow na współdzielonym stagingu.

## Kryteria produktu

| Obszar | Stan | Dowód i brakująca weryfikacja |
| --- | --- | --- |
| Logowanie, odzyskiwanie, role | PARTIAL | W #114 zapisano QA PASS dla logowań, MFA oraz testu Auth/REST. Lokalne regresje odzyskiwania przechodzą. Potrzebny przebieg na finalnym kandydacie. |
| Pierwszy kontakt, kwalifikacja, klient, zaproszenie | PARTIAL | W #114 udokumentowano kontakt, kwalifikację, konwersję i aktywację istniejącego konta w QA. Zaproszenie nowego konta z odbiorem e-maila i rejestracją pozostaje UNVERIFIED. |
| Ankieta, historia, PWD, pierwsza wskazówka | PARTIAL | W #114 udokumentowano przebieg funkcjonalny w QA. Produkcyjny 01B jest MISSING. Dla finalnego kandydata otwarte pozostają dowód pełnego przebiegu i powtarzalne odzyskanie po przerwaniu testu. |
| Karta klienta, kolejka, panel klienta, prowadzenie | PARTIAL | #114 dokumentuje kartę, portal i syntetyczny cykl informacji zwrotnej. Pełna kontrola historii treningów oraz widoków obu ról po ponownym logowaniu pozostaje UNVERIFIED. |
| Raport postępów | PARTIAL | #114 potwierdza zapis szkicu w QA. Treść tego szkicu odrzucono w odbiorze. Publikacja skorygowanego raportu i odczyt przez klienta pozostają UNVERIFIED. |

## Zmiana i dowód

Błąd z #114 w `tools/client-access-admin.js`: niedostępny lub błędny status nie włącza już zaproszenia ani cofnięcia dostępu. Ponowny udany odczyt przywraca właściwe akcje. Regresja obejmuje odmowę, błąd odświeżenia po aktywnym dostępie, brak konta, niedostępnego klienta i nieoczekiwaną odpowiedź. Test Chromium używa odpowiedzi syntetycznych, a wszystkie żądania poza localhost przechwytuje lokalnie. Przechodzą również trzy istniejące scenariusze sesji.

## Kandydat Etapu 01B

Gałąź QA `codex/operation-finish-01b-qa` łączy wersję wydaniową, #118 i narzędzia #115. Scenariusz pierwszej wskazówki wymaga klienta bez wcześniejszej PWD ani publikacji. Sprawdza odmowę przy braku decyzji i po odroczeniu, następnie zapis szkicu, zatwierdzenie i publikację wersji 1 po nowej decyzji o dalszym prowadzeniu. Test działa przed scenariuszami, które tworzą kolejne wskazówki. Testy kolejki bez sieci korzystają z własnych danych, dzięki czemu bramka rzeczywistych zapisów obowiązuje nadal.

Na pustym PostgreSQL 17.12 odtworzono 64 migracje, z wymaganą zmianą stanu pre-PWD wykonaną wyłącznie na pustej bazie między v3.2 i v3.3. Istniejący `supabase/tests/first_guidance_pwd_gate.sql` przeszedł w jednej sesji z transakcyjnymi danymi syntetycznymi. Po rollback liczby klientów, kont i planów wyniosły zero. Próba używa lokalnego odpowiednika schematu Auth i nie obejmuje usługi Auth, SMTP ani testu współbieżnego.

## Wznowienie

1. Pobrać gałąź `codex/operation-finish-01b-qa`. Podgląd uruchamia `node scripts/start_isolated_qa_preview.mjs` lub istniejący launcher PowerShell. Test publikacji wymaga odrębnego celu z czystą kartą syntetyczną oraz dowodem odzyskania po przerwaniu, powiązanym z konkretnym uruchomieniem. Zachować dotychczasowy materiał w trwałym QA.
2. Najważniejszy test odbiorczy to zaproszenie dla **nowej** syntetycznej tożsamości, rejestracja i droga Kontakt → PWD → pierwsza wskazówka, z pozytywnym przebiegiem i odmową po decyzji odraczającej. Zachować dotychczasowe dane QA i bramkę E2E. Odtworzenie po przerwaniu testu w udokumentowanym, czystym celu jest nadal otwarte.
3. Przed wydaniem potwierdzić stan kwalifikowanego przeglądu prywatności dla pre-PWD, procedurę odzyskania oraz kolejność wydania migracji i aplikacji. Wymagana jest osobna zgoda na produkcję po testach odbiorczych.

PR #102 (kontakt v2) i #94 (dodatkowe powiadomienie) nie są wymagane do sprawdzenia istniejącej ścieżki v1. #101 zachowuje kontekst diagnostyki zaproszeń. #93, #95, #92, #90, #89, #88, #87, #86, #49, #36, #31, #30, #26 i #18 pozostają poza bieżącą integracją do czasu potwierdzenia konkretnej zależności odbiorowej.
