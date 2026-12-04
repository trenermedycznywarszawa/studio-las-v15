# Niezależny odbiór wspólnego kandydata — Antigravity

**Aktualizacja 02.12.2026:** właściciel przekazał ACCEPT WITH CONDITIONS z obserwacji panelu klienta. Recovery klienta przez rzeczywisty mail domknięte PASS; polskie etykiety decyzji mają skupione regresje i Guidance Browser PASS; dziesięć dodatkowych lokalnych SQL PASS. [Końcowa korekta i nowe dowody](QA_FINAL_ACCEPTANCE_CORRECTION_20261202.md). Stary manifest poniżej dotyczy poprzedniego snapshotu — do aktualizacji użyć również bindingu 20261202.

Zakres: istniejący Draft [PR #122](https://github.com/trenermedycznywarszawa/studio-las-v15/pull/122), wspólna implementacja #121/#122/#123 oraz ograniczone poprawki QA. Właściciel autoryzował commit/push i niemutujące CI w poleceniu FUNCTIONAL ACCEPTANCE CLOSEOUT. Bez merge i deploymentu. Odbiór obejmuje opisany zakres techniczny na fikcyjnych danych; nie stanowi Functional Complete ani zgody na przetwarzanie rzeczywistych danych zdrowotnych.

## Dokładny kandydat i dowody

1. Pobierz końcowy `head_sha` PR #122. Zapisz go w swoim wyniku wraz z `git rev-parse HEAD`; muszą być identyczne. Nie używaj tymczasowego PR merge SHA jako HEAD źródeł. PR pozostaje Draft.
2. Sprawdź niemutujące workflow dla tego head SHA: Client access bootstrap, OS security, Deploy bundle check (wyłącznie build) i Trainer attention local regressions. Guidance fixture i negatywne kontrole muszą być **wykonane/success**, a mutujący staging browser job **skipped**. Nie uruchamiaj `workflow_dispatch` z usługami QA.
3. [Powiązanie źródeł i dowodów](evidence/20261201/closeout-evidence-binding.json) rozróżnia wykonanie E2E sprzed commitu od późniejszego utrwalenia tych samych plików. Cztery późniejsze różnice to obsługa prywatności błędów trzech runnerów i jej test; pozytywne ścieżki E2E oraz kod aplikacji są bez zmian. Nie oznaczaj całego Browser E2E jako ponownie wykonanego na czystym końcowym SHA.
4. [Raport odbioru](QA_E2E_ACCEPTANCE_20261201.md) i wskazane JSON zawierają wyniki rzeczywiste. Odróżniaj historyczny poprzednik `uhyfveogzoheetrpusyk` od obecnego projektu. Lokalne SQL 6/6 PASS to harness PostgreSQL, nie usługa Auth; cloud RLS/AAL2 4/4 to osobny podpisany test nowego ref.

Kontrola hashy z katalogu repozytorium (wyłącznie odczyt):

```powershell
$binding = Get-Content docs/qa/evidence/20261201/closeout-evidence-binding.json -Raw | ConvertFrom-Json
foreach ($file in $binding.codeFiles) {
    $actual = (Get-FileHash -LiteralPath $file.path -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($actual -notin @($file.candidateSha256, $file.candidateCanonicalLfSha256)) { throw "Niezgodne źródło: $($file.path)" }
}
```

Manifest zachowuje hash wykonanej kopii Windows i hash LF po normalizacji Git. Obie wersje różnią się wyłącznie końcami linii; normalizacja nie jest zmianą logiki ani powodem ponawiania E2E.

## Istniejące środowisko i dostęp

- Jedyny cel: **studio-las-acceptance-20261201-r2 / chhwfanicscwmfbdcutt**, Free, lokalny panel **http://127.0.0.1:8790/**. Zachować projekt, historię, konta i verified TOTP. Nigdy produkcja, staging ani historyczne QA.
- Preferowany istniejący worktree: `.worktrees/combined-acceptance-20261130`, branch `codex/combined-acceptance-20261130`. Po closeout ma być czysty i mieć dokładny head PR #122. Nie nadpisuj innego worktree właściciela.
- Podgląd jest już uruchomiony. Przy braku podglądu użyj istniejącego `scripts/start_isolated_qa_preview.ps1`; tylko publiczny klucz QA wpisany lokalnie. Sprawdź `mode=qa`, dokładny ref i QA CSP. Nie uruchamiaj zwykłego produkcyjnego buildu na katalogu działającego QA. Testy buildów mogą nadpisać `.deploy/studio-las-os`; oddziel je od czynnego podglądu.
- Konto trenera `attention.trainer@example.test`, konta techniczne klientów `qa.client@example.test` i `qa.foreign@example.test` już istnieją. Prywatne dane techniczne chroni CurrentUser DPAPI poza Git. Nie odczytuj/drukuj ich do rozmowy ani artefaktów. Istniejący wrapper `scripts/provision_qa_auth.ps1` przekazuje je tylko przypiętym runnerom; nie uruchamiaj provisioningu bez `-Run` — po nowym zaproszeniu dodatkowe konto celowo blokuje bootstrap.
- Obecna karta klienta z kontrolowanej skrzynki jest otwarta w osobnej karcie QA. Do odczytu jej panelu wykorzystaj tę sesję. Jeśli potrzebne będzie prywatne logowanie trenera lub klienta, właściciel/operator wpisuje istniejące poświadczenia i aktualny TOTP lokalnie. To challenge istniejącego czynnika, **bez nowego enrollment lub resetu**. Nie eksportuj sesji/hasła do narzędzi lub kodu.
- Nie uruchamiaj ponownie ukończonych faz owner-process, onboarding, pwd/contact/report, seed/cleanup ani mfa-bootstrap/cleanup. Zachowana historia nie jest pustym baseline tych testów. Nie wysyłaj nowego zaproszenia dla tej samej osoby w celu powtórki.

## Niezależne sprawdzenie UI i trwałości — bez nowych zapisów

Główna fikcyjna karta **233ffac3-fc15-4d6c-b070-afee42b20cc7**, nazwa **QA zaproszenie · dane fikcyjne**, marker **ATTENTION-20261201-R1-01**. Techniczna c720 jest odrębnym fixture; jej wynik nie zastępuje nowego zaproszenia.

1. Panel klienta: Guidance o tym markerze, zachowana odpowiedź „Fikcyjna odpowiedź QA: wykonano zgodnie z ustaleniem.”, rozwijane **Wysłane pytania (1)** z fikcyjnym pytaniem o następny kontakt oraz **Podsumowania postępu** z opublikowanym raportem. Nie zapisuj ponownej odpowiedzi ani pytania.
2. Potwierdź wyłącznie materiał klienta; prywatne interpretacje PWD/raportu i notatka domknięcia kontaktu nie mogą pojawić się w panelu. Etykieta „Ostatnie ustalenie” może nie zawierać prywatnej sesji Review; opublikowany raport znajduje się osobno w Podsumowaniach postępu.
3. W UI trenera odczytaj historię PWD, odroczenie i późniejszą decyzję dopuszczającą, Guidance ze śladem oddzielnego zatwierdzenia/publikacji, rozpatrzone pytanie i domknięcie kontaktu, prywatny Review, kolejną decyzję oraz opublikowany raport z czterema źródłami. Nie zmieniaj decyzji, nie publikuj kolejnej wersji, nie cofaj dostępu.
4. Raport jest fikcyjnym testem technicznym. Nazwa formularza raportu nie dowodzi upływu 12 tygodni ani efektu zdrowotnego.
5. Trwałość po świeżym password login już PASS o 13:24:25 UTC / 14:24 CET; [dowód](evidence/20261201/owner-post-login-persistence.json). Nie proś właściciela o kolejną powtórkę, jeśli nie odkryjesz regresji.
6. Wynik Antigravity: osobno `OBSERVED`, `EVIDENCE VERIFIED`, `FAIL`, `NOT RUN`, dokładny head, użyty ref, rozbieżności oraz rekomendacja. Nie przypisuj obserwacji cudzej sesji do własnego testu loginu lub do wykonania całego procesu od początku.

Zakończ własne dodatkowe sesje zwykłym logout; nie wylogowuj otwartej osobistej sesji właściciela bez potrzeby. Trzy sesje techniczne po odbiorze były wyczyszczone (0), verified TOTP zachowany. Nie przechowuj screenshotów formularzy logowania/MFA, skrzynki, URL callback, selectorów z kontaktem, Network trace lub storage sesji.

## Recovery i pozostałe kryteria

| Kryterium | Stan |
| --- | --- |
| R-1 odtworzenia następcy | **PASS / RECOVERY_VERIFIED**, dowody dotyczą nowego ref i run ATTENTION-20261201-R1-01; 665/665 definicji, 34/34 RLS, 103 polityki, odtworzone konta/profile/usługi i prawdziwy AAL2. Nie wymaga kolejnego teardown. |
| Przerwanie zapisu / ponowienie | **PASS**: nowy event zapisany przez serwer, celowo utracona odpowiedź HTTP, odzyskanie przez UI i równoległe retry bez duplikatu. Kontaktowy runner uzyskał resumed PASS, co pozostaje jawne. |
| Zaproszenie i droga bez ankiety do raportu | **PASS** w opisanym zakresie, włącznie z ponownym logowaniem po zapisach. |
| RLS/AAL2, obcy klient, cofnięcie dostępu, publikacja | **PASS** w zapisanym zakresie realnych usług; nie ponawiać mutacji dla samego potwierdzenia raportu. |
| SMTP recovery klienta | **PASS 02.12.2026**: rzeczywiście odebrany mail, osobista zmiana hasła, późniejsze password login 200 i zachowane dane. Recovery SMTP trenera nie było przedmiotem tego przebiegu. |
| Lokalny SQL | **16 wskazanych regresji PASS**: wcześniejsze 6 zachowane, dodatkowe 10 wykonane 02.12 z rollback. Cały katalog historyczny nie był uruchamiany jako jeden komplet. |
| Ankieta v3.3 i pełna droga A z ankietą | **NOT RUN / BLOCKED**, active=false, brak przypisań. |
| Functional Complete / gotowość produkcji | **NIEPOTWIERDZONE**, mimo zakończonych powyższych etapów. |

## Dokładny warunek prywatności v3.3

Obowiązujący [handoff](ISOLATED_QA_AUTH_HANDOFF_20261116.md) mówi: **„remains intentionally inactive for unresolved qualified legal/privacy review. DO NOT silently activate to make tests green.”** Brakuje potwierdzonego, kwalifikowanego rozstrzygnięcia dopuszczającego dokładny zakres aktywacji; status oceny **UNCONFIRMED** oznacza brak jej potwierdzenia w dostępnych dowodach, nie twierdzenie o nieistnieniu oceny poza repo. Zgoda Q-1 na test fikcyjny i historyczna zgoda na produkcję nie zastępują tej oceny.

Sposób zamknięcia: właściciel przekazuje istniejącą ocenę lub uzyskuje od uprawnionego recenzenta pisemny zakres dopuszczenia testu syntetycznego. Zapis musi wskazywać recenzenta/kwalifikację, datę, podstawę i wynik, template `pre_pwd_first_visit`, **v3.3 SHA256 e66bb5bf4882cd5400b691ed8a22272e4b8c1389792e33c69a19afc038888660**, dokładny ref **chhwfanicscwmfbdcutt**, wyłącznie fikcyjne odpowiedzi oraz zachowanie zgody, wersji notice, granic draft/submitted i cofnięcia. Właściciel osobno potwierdza wynik i konkretną operację aktywacji QA. Do repo wystarczy pozbawione danych prywatnych potwierdzenie z referencją do oceny przechowywanej przez właściciela; dokument oceny nie musi być publiczny.

Po takim rozstrzygnięciu dopiero autoryzować i wykonać ograniczoną aktywację oraz brakujący rzeczywisty odcinek ankiety na istniejącym QA. Ocena testu fikcyjnego nie stanowi dopuszczenia do rzeczywistych danych zdrowotnych ani zgody na produkcję. Odmowa lub brak rozstrzygnięcia pozostawia inactive; pozostałe PASS zachowują swój rzeczywisty zakres.

## Rekomendacja i rollback

Przekazać do niezależnego odbioru zakresu bez ankiety, po zielonym niemutującym CI końcowego head. Wcześniejsze #115/#118/#119 mają 34 potrzebne ścieżki pokryte w kandydacie; #121/#123 są zintegrowane. Nie zamykać PR-ów jako zastąpionych przed niezależnym potwierdzeniem pokrycia. Nie powtarzać audytu semantyki KEEP.

Rollback źródeł po przeglądzie: revert ograniczonego commitu na gałęzi PR, bez force push, merge, migracji lub redeploy. Zachować dowody i dane QA. Nie usuwać publikacji, klientów, Auth, vault, czynnika TOTP lub projektu jako sposobu cofnięcia odbioru. Poprzednie archiwa i dowody #114 pozostają zachowane; koszt nowych zasobów 0 USD, ponieważ żadnych nie tworzono.
