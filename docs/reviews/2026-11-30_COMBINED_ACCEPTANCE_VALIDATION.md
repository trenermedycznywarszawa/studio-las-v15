# Wspólny lokalny kandydat #121 + #122 + #123

Zakres lokalny zatwierdzony poleceniem właściciela z 30.11.2026.
Publikacja, merge do main, deployment i mutacje Supabase nie są tym zatwierdzone.

Źródła: #121 `753c906ed4bfd44271db1a518b6490119e1af248`,
#122 `7737d25abbbdfbf26533261bd990de7031ec143c`,
#123 `338c506bfdb0908710dd3b5e407a708e5ef6403b` (zawiera #121).
Worktree `.worktrees/combined-acceptance-20261130`, lokalna gałąź
`codex/combined-acceptance-20261130`. Dokładny HEAD zapisuje lokalny raport sesji.

Przed integracją poprawiono runner #123, następnie lokalnie połączono #122 bez
konfliktów. Nie powtarzano implementacji UI. Nie scalono nic do main ani gałęzi PR.

## Poprawki runnera i CI

- Routing kontekstu jest instalowany **przed utworzeniem strony**; obcy origin HTTP
  jest abortowany, WebSocket zamykany bez połączenia, Service Workers zablokowane.
  Samo rejestrowanie wysłanych żądań usunięto. Log odmowy nie kopiuje URL/payloadu.
- Start przeglądarki jest wewnątrz try/finally. Oczekiwane zamknięcie serwera
  zachodzi także przy rejected/thrown launch, błędzie newContext i browser.close.
- Serwer na 127.0.0.1 z efemerycznym portem udostępnia tylko 39 zasobów: fixture HTML,
  fixture JS, CSS i statyczny graf ich względnych importów. Zasoby są wczytane przed
  nasłuchem. Realpath nie może wyjść poza repo. Brak przeglądania katalogów, plików
  konfiguracyjnych, .env, .git, JSON artefaktów lub backendu.
- Walidacja Host/Origin/metody oraz ścieżek z traversal, zakodowanymi separatorami,
  podwójnym encodingiem i nullem. Nie wolno dowolnie serwować całego assets/.
- Suite otrzymuje jeden wspólny `STUDIO_LAS_E2E_ARTIFACT_DIR` od runnera; zrzuty nie
  trafiają już na sztywno do innego katalogu. Zmienna alternatywnego katalogu była
  sprawdzona lokalnie: zrzuty obecne w tmp, domyślny output/playwright nie powstał.
- Istniejący workflow `client-access-bootstrap-check.yml` wykorzystuje tę samą
  instalację `playwright@1.55.0`, uruchamia suite Guidance i negatywne kontrole,
  obejmuje nowe ścieżki filtrami i zbiera wyłącznie fikcyjne screenshoty. Nie dodano
  frameworka ani workflow mutującego bazę. Lokalny launcher akceptuje dokładną nową
  nazwę gałęzi; pin docelowego QA i bramki nie zmieniają się.

## Wykonane testy

PASS na wspólnym kodzie:

- 51 istniejących `scripts/test_*.mjs` niezależnymi procesami; nowy przeglądarkowy
  test runnera uruchamiany osobno. Wyniki `tmp/acceptance/node-results.json`.
- Cztery kontrole: `verify_studio_las_os.py`, `verify_access_lifecycle.py`,
  `verify_trainer_mfa.py`, `verify_browser_e2e_infra.py`.
- Build allowlist, launcher PowerShell `-CheckOnly`, parsowanie wszystkich YAML,
  syntax runnera i diff whitespace.
- `node scripts/e2e_guidance_context_local.mjs`: Guidance desktop/mobile,
  360/390/768/1440, app/paper/hybrid, callbacki, tekst literalny, klawiatura,
  akapity klienta i trenera, odpowiedź i odrębne pytanie.
- `node scripts/test_guidance_context_runner.mjs`: odmowy zasobów, traversal,
  Host/Origin/metody; brak nasłuchu po błędach launch/close; kontrolny serwer HTTP/WS
  otrzymał **zero** żądań; oba negatywne przypadki usunięcia preserve-lines z client.js
  oraz trainer-guidance.js wykrywane bez modyfikowania plików źródłowych.

Pierwsze wykonanie lokalnego browser QA używało dostępnego runtime Playwright 1.64;
końcowe uruchomienie należy wiązać z przypiętym 1.55.0 i końcowym raportem sesji.
Kontrole są syntetyczne, bez usług Supabase, niezależne od dostępu do chmurowego QA.
Ostrzeżenie Node MODULE_TYPELESS_PACKAGE_JSON nie jest błędem testu.

## Status CI i pełnego procesu

**CI wspólnego HEAD: NOT RUN** do osobnej zgody na jego publikację. Przejście CI
starego #122 nie dowodzi wykonania nowej regresji. Przygotowano realne kroki CI,
ale wynik trzeba potwierdzić na opublikowanym dokładnym HEAD, czytając log kroku
Guidance i kontroli negatywnych. Nie uruchamiać workflow_dispatch mutującego QA.

Pełna droga A i rzeczywiste bezpieczeństwo B nadal NOT RUN — obowiązuje
[konkretna procedura i zbiorcze zgody](../qa/QA_UNBLOCK_ACCEPTANCE_PLAN_20261130.md).
Nowa wycena projektu 0 USD nie oznacza wolnego slotu. Ani aktywacja produkcyjnej
ankiety w przeszłości, ani istniejący UAT #114 nie zamykają aktualnych bramek.

## Pokrycie poprzednich PR i późniejsze porządki

Porównano 34 potrzebne ścieżki końcowego #119 (rozwiązania #115 i #118) względem
main: **0 brakujących** w kandydacie. Wynik `tmp/acceptance/pr-coverage.json`.
Celowe różnice: klientowy workflow CI (Guidance), attention YAML (naprawa składni),
checkpoint (raport Track A), launcher PowerShell (dokładne gałęzie kandydata).
Innych historycznych zmian, usunięć marketingu i rozbieżnych commitów nie przeniesiono.

Plan po zgodach: opublikować dokładny wspólny HEAD jako aktualizację uzgodnionego
PR integracyjnego lub wskazaną gałąź, wykonać niemutujące CI z logami Guidance,
następnie po I-1/I-2/Q-1 drogi A/B na tym samym SHA. Nie tworzyć kolejnego
konkurencyjnego wydania. Dopiero po potwierdzonym pokryciu i odbiorze zaproponować
zamknięcie #115/#118/#119 jako zastąpionych, linkując konkretne commity/testy.
Nie zamykać ich teraz. #121/#123 pozostają źródłami Track B do decyzji właściciela.

Rollback lokalny: wrócić do zachowanych źródłowych gałęzi/worktree; nie resetować
pracy innych osób. Brak wykonanych mutacji chmury oznacza brak potrzeby rollbacku bazy.
