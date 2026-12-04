# D-1 — usługi i aktualny odbiór QA, 01.12.2026

**Aktualny odbiór:** rzeczywisty password login i droga głównej karty PWD → Guidance → odpowiedź → pytanie → kontakt → Review → opublikowany raport PASS w zakresie bez ankiety. RLS/AAL2 i utrata odpowiedzi po zapisie PASS, Node 54/54 PASS, sesje trzech kont technicznych=0. Trwałość odpowiedzi, pytania i raportu po świeżym logowaniu głównego klienta PASS. Lokalny SQL 01B i 5 regresji PASS z istniejących zgodnych źródeł; bez powtórki. Ankieta inactive; pełna droga A z ankietą NOT RUN. Closeout commit/push zatwierdzony; CI sprawdzić dla końcowego head_sha PR #122. [Bieżące dowody, ograniczenia i następny krok](QA_E2E_ACCEPTANCE_20261201.md).

## Historia wcześniejszych etapów

Poniższe stany i listy czynności dotyczą wcześniejszych punktów odbioru; nie są aktualną instrukcją resetowania kont, MFA lub QA.

**Nowszy etap odbioru:** nowe zgłoszenie właściciela przeszło kwalifikację i konwersję UI; zaproszenie client-access 200 / invitationSent=true. Auth=4, clients=1, active link=1, sessions=0, historia PWD/Guidance/raportów/ankiet=0, v3.3 inactive. Odbiór wiadomości i pierwsze logowanie NOT RUN. [Bieżący przebieg i dokładny zakres karty](QA_OWNER_INBOX_ACCEPTANCE_20261201.md). Poniższe odczyty opisują wcześniejszą fazę D-1.


**Obowiązujący cel:** studio-las-acceptance-20261201-r2, `chhwfanicscwmfbdcutt`, Studio Las Free, eu-west-1. Zachować obecny projekt. Dodatkowy koszt 0 USD jednorazowo i miesięcznie; bez upgrade, dodatków lub zakupów. Produkcja, historyczne QA i #114 bez mutacji. Ankieta v3.3 nadal inactive.

## Wykonanie i dowody

| Kryterium | Wynik | Zakres rzeczywisty |
| --- | --- | --- |
| M-2 | PASS | Wcześniejszy odczyt 665/665 definicji, 34/34 RLS, 103 polityki. Bez ponawiania migracji. |
| Auth i MFA | PASS | 3 konta/profile, provisioning idempotentny, istniejący enrollment/challenge/verify i signed AAL2; zachowany zarządzany TOTP. |
| R-1 | PASS środowiska | Rzeczywiste przerwanie poprzednika, zabezpieczenie dowodów, autoryzowany teardown i odtworzenie następcy. Nowy ref ma własne dowody. Nie jest to dowód utraty odpowiedzi podczas zapisu ani pełnego procesu aplikacji. |
| client-access | PASS wdrożenia i odmów | ACTIVE v1, verify_jwt=true. HTTP: brak/błędny JWT 401; trener/klient AAL1 403; AAL2 dochodzi do kontroli brakującej karty 404; błędny identyfikator 400; obcy origin 403. Wysłanie/odebranie zaproszenia jeszcze NOT RUN. |
| public-inquiry-ingress | PASS | ACTIVE v1, dotychczasowe verify_jwt=false dla publicznego ingressu. Localhost OPTIONS 204; brak/obcy/produkcyjny origin 403; niepoprawne dane/zgoda 400; honeypot 202 bez rekordu; poprawny kontakt 202 i ponowienie 202 tworzą łącznie 1 rekord. |
| Usługi HTTP | PASS 17/17 | [Sanityzowane odpowiedzi i cleanup](evidence/20261201/qa-services.json). Brak kluczy administracyjnych w tych testach. |
| Nowy ref RLS/AAL2 Browser | PASS 4/4 | Istniejący tester wykonany automatycznie z prawdziwymi JWT: AAL1 odmowa INSERT/odczytu, AAL2 dwie karty, izolacja obu klientów i odmowa obcych zapisów. [Wynik](evidence/20261201/r2-rls-aal2-result.txt). Poprzedniego 4/4 nie przeniesiono. |
| Cleanup | PASS | Tester wykonał global logout; niezależny SQL potwierdził sessions=0. Istniejący ograniczony cleanup usunął wyłącznie dwie karty TestA/TestB; clients/client_users=0. Auth=3, verified TOTP=1, fikcyjny kontakt=1. Bez kasowania środowiska i czynnika MFA. |
| Regresje lokalne | PASS | 54 pliki test_*.mjs (poza osobno uruchomionym runner security); ingress po końcowym rozszerzeniu 84/84. Guidance Browser: szerokości 360/390/768/1440, app/paper/hybrid. Negatywne testy sieci HTTP/WebSocket, ścieżek, hosta, metod, obu odmian line-break oraz sprzątania serwera po nieudanym starcie przeglądarki PASS. |
| CI nowych zmian | NOT RUN | Zmiany lokalne nieopublikowane. Wcześniejsze CI dokładnego 60b1667 i rzeczywiste Guidance PASS pozostaje osobnym dowodem, nie dowodem tych zmian. |
| Nowe zaproszenie / pełne A | NOT RUN | Właściciel wybrał swoją odbieraną skrzynkę; adres zostanie wpisany prywatnie w formularzu QA. Admin-confirm i istniejące techniczne konta nie zastępują odbioru nowej wiadomości. |
| Ankieta v3.3 | NIEAKTYWNA | Bez nowej próby aktywacji; kwalifikowana bramka prywatności pozostaje otwarta. Pełny odcinek ankiety NOT RUN. |

[Dokładny deployment i porównanie źródeł](evidence/20261201/qa-services-deployment.json). Źródła pobrano z wdrożonych funkcji i porównano bajtowo z repo:

- client-access: `a807cd8c6d44a9bc1c0f4abf52a27ac6098be388e19ae0f23c50d32f85043d4b`.
- public-inquiry-ingress: `b4645e390075040fc87de68dfeb953af6899cf326c2ecd2efca1bba5e948d7f7`.

Ingress uzyskał wyłącznie opcjonalne zawężenie istniejącej listy originów przez STUDIO_LAS_ALLOWED_ORIGINS. Konfiguracja nie może jej rozszerzyć; pusta wartość odmawia wszystkim. W QA ustawiono wyłącznie `http://127.0.0.1:8790`. Brak tej zmiennej zachowuje wcześniejszy kontrakt produkcyjnego źródła; produkcji nie wdrażano. Redirect zaproszenia: `http://127.0.0.1:8790/`.

Formspree jest osiągalne w źródle wyłącznie dla kanonicznego produkcyjnego SUPABASE_URL. QA używa własnego runtime URL. Dodatkowa regresja uruchamia rzeczywisty handler z wynikiem created i odmawiającym fetch: 0 wywołań powiadomienia, kontakt 202. Nie deklarujemy przechwycenia ruchu sieciowego serwera Supabase.

## Trwała procedura

1. Używać [procedury Auth/MFA](QA_AUTH_AUTOMATION_20261201.md); nigdy nie odtwarzać kont lub TOTP przy zwykłym ponownym logowaniu. Hasła i seed DPAPI poza Git. Klucz Admin tylko w procesie provisioningu, nie w browserze lub testach RLS.
2. Przygotować istniejące env i prawdziwy artefakt `tmp/acceptance/r1-verified-chhwfanicscwmfbdcutt.json` (SHA256 `6f2fe2bd38793e927395ab11a089b538dcd7e1cbfb426260e35d6ca238e4a5a1`). Nie tworzyć fikcyjnego VERIFIED. Aktualny artefakt powiązano z rzeczywistą próbą i odczytami następcy.
3. `pwsh -NoProfile -File scripts/provision_qa_auth.ps1 -Run services` używa publicznego klucza i prawdziwych sesji. Scenariusz 404 ma precondition brak karty c720; po rozpoczęciu procesu nie ponawiać go bez zmiany jawnych preconditions. RequestId kontaktu jest stały dla danego markera; ponowienie nie tworzy duplikatu.
4. `-Run boundary` automatyzuje istniejący czteroetapowy browser tester. Wymaga istniejącego qa_http_boundary_seed.sql i dokładnie dwóch jego kart. Przed bootstrapem potwierdzić preconditions i zakres zgody; po sukcesie zabezpieczyć dowód, użyć ograniczonego qa_http_boundary_cleanup.sql i niezależnie sprawdzić sessions=0. Nie uruchamiać po utworzeniu właściwej karty procesu. Nowy ref zakończył tę fazę; nie powtarzać.
5. Istniejący przypięty Playwright 1.55.0, bez nowego frameworka. Lokalnie Chromium może być w ignorowanym tmp/acceptance/pw-browsers przez procesowe PLAYWRIGHT_BROWSERS_PATH. Workflow lokalny sprawdza składnię runnerów i bezpieczeństwo provisioningu offline; nie wykonuje nieautoryzowanych zapisów do Supabase.
6. Launcher QA udostępnia `/__qa_contact/`: istniejący ankieta-kontakt.html z dokładnie dwoma adresami ingressu zamienionymi w pamięci na nowy ref. Fail-closed przy zmianie źródła. CSP dopuszcza połączenia wyłącznie do QA, wyłącza natywny form-action i zewnętrzne zasoby. Plik publiczny/produktowy niezmieniony; formularz nie jest ankietą zdrowotną v3.3 i nie trafia do pakietu produkcyjnego OS.
7. Test launchera używa oddzielnego `.deploy/studio-las-os-qa-probe`. Wykryty konflikt fikcyjnego klucza publicznego z aktywnym podglądem usunięto; regresja sprawdza zachowanie pierwotnego pliku konfiguracji. Pierwsze nieudane próby browsera nie wykonały logowania (sessions=0): brak lokalnej przeglądarki, potem fikcyjny klucz z testu. Dopiero końcowy rzeczywisty wynik otrzymał PASS.

## Stan kodu, rollback i następny krok

Gałąź `codex/combined-acceptance-20261130`, źródłowy HEAD `60b166789274333a882fba24fb62c1e07f7ba85e` **plus jawne lokalne zmiany**. Draft PR #122 pozostaje na opublikowanym 60b1667. Nie tworzono nowego commitu ani push, merge/deploymentu aplikacji lub nowych migracji. D-1 był wyjątkiem wyłącznie dla dwóch funkcji w QA.

Rollback usług: wyłączyć przyjmowanie nowych kontaktów w konfiguracji ingressu obecnego QA; w razie potrzeby cofnąć/usunąć wyłącznie dwie funkcje nowego QA po sprawdzeniu konkretnej operacji. To v1 bez poprzedniego payloadu do deklarowania rollbacku wersji. Nie usuwać projektu, kont, DPAPI, MFA, audytu ani dowodów; nie przywracać starego ref jako celu testu. Zmiany kodu cofać tylko według diff tego worktree.

Następny krok: prywatny adres właściciela w przygotowanym formularzu pierwszego kontaktu → rzeczywista kwalifikacja i nowe zaproszenie. Istniejące mutujące runnery dalszego procesu są przypięte do c720; konwersja kontaktu nadaje UUID. Przed ich użyciem trzeba przygotować jawny, spójny kontrakt fixture, bez arbitralnego poszerzenia gate i bez podmieniania identyfikatora rzeczywistej karty. Nie deklarować pełnej drogi na podstawie osobnych odcinków. Ankieta pozostaje zablokowana, pozostałe kryteria kontynuować.
