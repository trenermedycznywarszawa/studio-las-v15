# December Completion — lokalny kandydat wykonawczy

06.12.2026. Baza `6b9b8d7c842ee463826d06bf4ebe0c5c5d730e21`, tree `6f77226cf89411eb82eed36cc54e4fe1288f3dd8`. Bez commitów i zmian zdalnych. To dodatek implementacyjny do istniejących źródeł oraz pakietu prywatności, nie nowa dokumentacja RODO ani opinia prawna.

## PWD: odrębna wersja, zachowana historia

Nowa `3.4-candidate` jest **unreleased**. Definicje, odpowiedzi i release 3.3 zachowano. `questionnaire_templates.active` pozostaje false. Osobna konfiguracja kandydata również domyślnie false; zwykłe przypisanie aktywnej ankiety nie wybiera nieopublikowanej wersji.

Nowy przepływ wymaga najpierw potwierdzenia dokładnej wersji/hash roboczej informacji, następnie osobnego grantu. Odpowiedzi i opcjonalny profil zapisują się atomowo jako szkic w granicy klienta, bez autosave do współdzielonego `client_profile_details`. Trener widzi je dopiero po osobnym przekazaniu. Stary RPC profilu odmawia zapisu dla nowej wersji. RLS i odczyty trenera wymuszają tę samą granicę.

Zakres to dwa pytania bezpieczeństwa z jawnym „nie wiem” i odmową, cel funkcjonalny oraz istotny kontekst życia. Rozwinięcie jest opcjonalne. Potwierdzenie dorosłości zastępuje wymóg dokładnego wieku. Kontakt alarmowy jest opcjonalny, domyślnie wyłączony, ograniczony do imienia i telefonu; nie wymaga relacji ani danych zdrowotnych osoby trzeciej. To kierunek do odbioru produktowego i prawnego, nie zatwierdzenie przydatności klinicznej formularza.

RPC wiąże operację z aktorem, UUID, hashem payloadu i rewizją. Konflikt niczego nie nadpisuje. Niepewny wynik, również HTTP 503/408, zachowuje identyczny request. Wylogowanie/reset ignoruje spóźnione odpowiedzi i usuwa lokalny payload retry. Submission nie tworzy PWD, decyzji lub Guidance automatycznie.

Wycofanie grantu zamyka nowe odczyty i zapisy klienta oraz zwykłe wykorzystanie źródeł i pochodnych przez trenera. Jest konserwatywnym ograniczeniem całej sprawy, bez automatycznego kasowania i bez samodzielnego rozstrzygnięcia dalszej podstawy prawnej. Nie odwołuje już wydanych wydruków, kopii, tokenów Auth lub treści wcześniej otrzymanych przez inne otwarte sesje. Ponowne otwarcie sprawy wymaga osobnego rozstrzygnięcia; nie ma automatycznego „undo withdrawal”.

## Intake: techniczne uzupełnienie I01–I07

| Decyzja | Wykonane technicznie | Co pozostaje otwarte |
|---|---|---|
| I01 | Kontrakt deklaruje wyłącznie kontakt i umówienie rozmowy; DRAFT nie daje podstawy prawnej. | Właściciel + kwalifikowany przegląd celu i podstawy. |
| I02 | Jeden kanał kontaktu wystarcza; ogólny cel i preferencja kontaktu mają ograniczone słowniki. | Odbiór docelowej minimalizacji przez właściciela. |
| I03 | Wersja, SHA256 tekstu, metoda i czas przekazania informacji przed zapisem; zapis w historii wersji. | Zatwierdzony tekst i rzeczywista procedura jego przekazania. Potwierdzenie trenera nie jest zgodą osoby. |
| I04 | Brak swobodnego opisu zdrowia/ustaleń; bounded name/contact oraz ostrzeżenie o danych innych osób. | To ograniczenie struktury, nie semantyczny detektor treści zdrowotnych wpisanych w niewłaściwe pole. |
| I05 | Zachowane owner/AAL2, idempotencja, wersje źródła, historia i kontrola przestarzałej decyzji przed konwersją. | Nie testowano otwartego manual RPC — bramka celowo pozostaje zamknięta. |
| I06 | Wykonalne RPC eksportu, ograniczenia i kontrolowanego usuwania aplikacyjnego; obejmują historię źródła. | Retencja, dalsze kopie/dostawcy i właściwy zakres wydania osobie. |
| I07 | Capability zawsze false; istniejący `manual_intake_ready()` false, dodatkowo mutacje odmawiają przy DRAFT kontraktu. | Osobna późniejsza decyzja o aktywacji; ten sprint jej nie udziela. |

Starych zapisów v1 nie uzupełniono fikcyjną informacją o prywatności. Nowy kontrakt v2 posiada odrębny `form_version`; korekty zachowują poprzednie wersje. Kontrola CHECK odmawia także brakujących kluczy JSON, zamiast przepuszczać SQL NULL. Nie opublikowano klauzul na WWW.

## Cykl życia i jego granice

Właściciel AAL2 może, po odrębnej przyszłej aktywacji nowej bramki, wykonać eksport operacyjny, ograniczenie, plan usunięcia, osobne zatwierdzenie i usunięcie dokładnie niezmienionego planu. Procedura, parametry i pozostałości: [PRIVACY-LIFECYCLE-CANDIDATE](PRIVACY-LIFECYCLE-CANDIDATE.md). Nie wybrano okresów retencji i nie dodano harmonogramu kasowania.

Eksport zawiera prywatne materiały trenera i wymaga przeglądu przed wydaniem osobie. Usuwanie aplikacyjne zwraca `completeErasure=false`. Auth, Storage, dostawcy, kopie offline, niepowiązane zgłoszenia i backupy pozostają jawnymi zobowiązaniami. Nieznany inwentarz/FK, zmieniony hash, brak uprawnień lub potwierdzenia blokują operację.

## Faktyczny odbiór

`python -B scripts/test_december_completion.py --output ../evidence` tworzy nowy native PostgreSQL, odtwarza migracje od pustego schematu, wykonuje Test A/B i komponentowy E2E w Edge, po czym zatrzymuje bazę. Nie korzysta z istniejących labów, restore ani usług zdalnych. Wymaga lokalnych PostgreSQL 17, Node, Playwright i Edge wskazanych w skryptach. Potrzeba uprawnień systemowych do uruchomienia lokalnego Postgresa nie jest zgodą na chmurę.

Test A: **PASS** — realne komponenty przeglądarki → testowy adapter HTTP → rzeczywiste funkcje i RLS PostgreSQL. Notice, prywatny draft, odmowa krzyżowa, konflikt, committed-save/utracone potwierdzenie/identyczny retry, submission, istniejący formularz świadomej decyzji i szkic Guidance, withdrawal i brak kolejnych odczytów źródła/Guidance. Test SQL dodatkowo obejmuje osobne approval/publication fikcyjnej wskazówki. Nie jest to deployment.

Test B: **PASS** — rzeczywisty lokalny SQL, właściciel AAL2, odmowy AAL1/klienta/asystenta/obcego właściciela, eksport przed/po ograniczeniu, izolacja innego klienta, plan/autoryzacja, błędny/stary hash, kontrolowane czyszczenie źródeł i pochodnych, retry i minimalny audit. Brak nowego UI lifecycle; procedura jest operacyjna/RPC.

Kontrakt Intake i zachowanie legacy v1: **PASS**, bez otwierania bramki. Biblioteka sześciu historii: **PASS** spójności, 402 asercje i 7 negatywnych kontroli uszkodzonych fixture; nie deklarujemy E2E wszystkich sześciu historii. Istniejące Review/T1/T2/START/WWW zachowują wcześniejsze dowody; nie powtarzano ich odbioru.

Auth/JWT oraz Storage w tym labie to atrapy SQL. Pełny Supabase Auth/MFA/PostgREST, token revocation, provider erase i cloud restore: **NOT VERIFIED tym testem**. Dotychczasowe dowody pozostają zachowane; ich zakresu nie rozszerzono. Świeże zdalne CI i niezależny Antigravity: **SKIPPED**, przygotowano zadanie, bez PR/push.

## Kolejny pakiet i przygotowany PR

Następny pakiet: niezależny odbiór tego dokładnego lokalnego kandydata, szczególnie negatywnych ścieżek i granic eksportu/wycofania, oraz rozstrzygnięcie docelowej granularności provenance decyzji PWD. Obecny przepływ sprawdza same-client questionnaire → jawna decyzja → Guidance; nie dodaje FK decyzji PWD do konkretnej rewizji ankiety. Ograniczenie całej sprawy blokuje nowe użycie bez oczekiwania na tę relację. Dalsza lokalna implementacja nie zależy od pilotażu z rzeczywistymi klientami.

Proponowany tytuł PR: **Studio Las OS — PWD 3.4 candidate and controlled privacy lifecycle**. Opis: „Szkic PWD obejmuje atomowo odpowiedzi i profil, wymaga wersjonowanej informacji i świadomego przekazania, a withdrawal ogranicza nowe użycie źródeł i pochodnych. Dodaje zamknięty kontrakt prywatności Intake i właścicielskie RPC eksportu/ograniczenia/planowania oraz kontrolowanego usuwania aplikacyjnego. Wszystkie bramki domyślnie zamknięte; historyczna 3.3 zachowana. Lokalne Test A/B PASS w granicach opisanych powyżej. Bez decyzji prawnych, aktywacji lub wydania produkcyjnego.”

Przygotowano kod, testy i opis. Nie utworzono PR ani commita. Produkcja, istniejący QA A01/A02, rzeczywiste dane, retencja i klauzule wymagają oddzielnych decyzji zgodnie z Production Entry Rule.
