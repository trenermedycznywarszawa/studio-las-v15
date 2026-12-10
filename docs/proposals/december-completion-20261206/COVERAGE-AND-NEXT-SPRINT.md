# Pokrycie drogi klienta i następny pakiet prac

Aktualizacja 06.12.2026, lokalny sprint grudniowy. To mapa **istniejących dowodów**, nie ponowny audyt i nie nowy odbiór aplikacji. Baza `6b9b8d7c842ee463826d06bf4ebe0c5c5d730e21`; bieżące źródło produktu określa [Registry](../../governance/00_SOURCE_OF_TRUTH_REGISTRY.md).

Obowiązują Master Prompt, Wizja/Aneks 25.10, Constitution, Product 01/08/09/10, Architecture 10/13/16/17/18 i PRD 003/004/005. Historyczne ograniczenia „nie rozpoczynać implementacji” w dokumentach etapowych opisują tamte autoryzacje. Decyzja właściciela December Completion Sprint dopuszcza obecne lokalne prace syntetyczne. Nie przenosi tego dopuszczenia na istniejący QA lub produkcję.

## Istniejące pokrycie — co zachowujemy

| Droga | Dowód przyjęty wcześniej | Granica dowodu / zmiana wymagająca nowego, zakresowego testu |
| --- | --- | --- |
| Kontakt → kwalifikacja | [QA 01.12](../../qa/QA_E2E_ACCEPTANCE_20261201.md), przebieg A; końcowy raport QA 03.12 i Antigravity TEST A: WWW → FOLLOW_UP → PWD → jawna konwersja, idempotencja, bez automatycznego Auth. | Przyjęte dla syntetycznego QA. Manual Intake ma oddzielną zamkniętą bramkę; nie deklarujemy jego zdalnego E2E. Nowe wersjonowane notice/proweniencja wymagają testu tylko nowej ścieżki lokalnej. |
| Ankieta → draft → submitted | PWD3.3 celowo inactive; [otwarte bramki](../../qa/QA_REMAINING_GATES_20261201.md), A01/A02 w pakiecie prywatności. | Pełne wcześniejsze PWD3.3 nie zostało dowiedzione przez późniejszy START. Nowy kontrakt prywatności wymaga własnego lokalnego Testu A, bez aktywacji 3.3 lub zmiany dawnych odpowiedzi. |
| PWD → świadoma decyzja → Guidance | [QA 01.12](../../qa/QA_E2E_ACCEPTANCE_20261201.md): brak/odroczenie PWD blokuje start, osobny draft/approval/publication; Antigravity TEST A 03.12 utworzył nowy program po `continue_guidance`. Final Acceptance/Merge potwierdziły dokładne START i tree. | PASS istniejącego zakresu, nie powtarzać odbioru START. Po nowym źródle PWD sprawdzić wyłącznie jego dokładną rewizję/wycofanie i brak automatycznej decyzji. |
| Guidance → wykonanie → Signals | Przyjęte T1/T2 i Antigravity B: standard/skrócony ciche, stop bez serii dokładnie jeden sygnał, korekta rev1→2 zachowuje historię; 8 FIXED, 1 PARTIALLY FIXED. | Punkt #5 previous comparable pozostaje jawną uwagą nieblokującą. Zero serii nie dowodzi porównywalnej dawki; nie uruchamiać T3 ani automatycznej progresji. |
| Signals → Interpretation | [QA 01.12](../../qa/QA_E2E_ACCEPTANCE_20261201.md): odpowiedź, osobne pytanie, uwaga/kontakt, jawne domknięcie i prywatna interpretacja; T2 używa istniejącej kolejki. | Faktu wykonania/stop/nieznanego nie zamieniać w ocenę ani decyzję. Nowa biblioteka zachowuje ten rozdział; nie dodajemy kolejki lub modułu. |
| Interpretation → Review → NextDecision/raport | [QA 01.12, przebieg A](../../qa/QA_E2E_ACCEPTANCE_20261201.md): `continue_1_to_1`, prywatny Review, cztery źródła, osobne zatwierdzenie/publikacja raportu, odczyt po świeżym loginie. | Techniczny scenariusz fikcyjny PASS; nie dowód 12 tygodni lub skuteczności klinicznej. Brak potrzeby powtarzania całości. SYN-A/B rozszerzają wejścia o zmianę dawki i wybór relacji; dopóki runner ich nie wykona, są oczekiwaniami, nie nowym PASS. |
| Ograniczenie dostępu i separacja klientów | [QA 01.12, przebieg B](../../qa/QA_E2E_ACCEPTANCE_20261201.md): signed AAL2/AAL1/RLS 4/4, odmowa obcej karty, odwołanie istniejącego dostępu i zachowanie historii. | To nie implementacja pełnego cyklu usuwania. Nowe RPC lifecycle potrzebują osobnego Testu B w jednorazowej lokalnej bazie, wraz z odmowami krzyżowymi. Lokalny harness claims nie jest nowym live testem Auth/MFA. |
| Backup/restore | Istniejące dowody R-1 oraz późniejszy lokalny restore SQL 77 tabel / 981 wierszy / 115 funkcji w handoff 03.12. | Nie pokrywa pełnego cloud restore/Auth/Storage/dostawców i nie jest backupem produkcji. Nie powtarzać restore. Usunięcie aplikacyjne musi ujawnić te pozostałości. |
| WWW / izolacja release | Właściciel zamknął WWW-only, Codex Test B i niezależny Antigravity PASS. Merge #127/#128 nie jest wdrożeniem OS. | Etap zamknięty. Nie testować ponownie WWW/Pages/Netlify i nie publikować kandydata OS. |

Raporty końcowe poza repo zachowują dokładne SHA i artefakty: `STUDIO-LAS-OS-HANDOFF-2026-12-03.md`, lessons 03.12, końcowe QA i `STUDIO-LAS-FINAL-MERGE-RESULT-20261204.md`. Ich wpisy historyczne „otwarte przed merge/WWW-only” aktualizuje późniejsza decyzja właściciela; samych dowodów nie nadpisujemy. Wynik przyjęty przez właściciela jest tutaj cytowany, nie ponownie wykonany.

## Minimalne scenariusze obsługi prywatności

Operacyjne kroki znajdują się w [SYNTHETIC-JOURNEYS](SYNTHETIC-JOURNEYS.md), a wejścia `OPS-01…04` w jednym JSON. Obejmują eksport po weryfikacji, ograniczenie, plan/autoryzację/usunięcie z kontrolą innego klienta oraz wycofanie grantu PWD. Nie tworzymy nowego równoległego rejestru RODO.

Pakiet `STUDIO-LAS-PRIVACY-AND-PRODUCTION-READINESS-20261204.zip` pozostaje źródłem decyzji R01–R15 i nowych propozycji I01–I07. Integralność oryginalnego ZIP Privacy Review 03.12 pozostaje **NOT VERIFIED**; I01–I07 są oznaczonymi propozycjami DRAFT, nie odzyskanym oryginałem. Niniejsze techniczne scenariusze nie zamykają decyzji prawnych.

## Następny konkretny pakiet — po odbiorze lokalnego kandydata

Z istniejącego [Product Recovery Execution Plan](../../product/PRODUCT_RECOVERY_EXECUTION_PLAN.md) i handoff 03.12 wynika najpierw domknięcie przepływu ręcznego, exact-version provenance i operacyjnego cyklu życia. Obecna decyzja właściciela usuwa zależność **programowania lokalnego** od rzeczywistego pilotażu. Kolejny pakiet pozostaje mały:

1. **Zamrozić lokalny diff i odebrać tylko zmienione funkcje** według zadania Antigravity. Wyniki A/B powiązać z dokładnymi hashami lokalnych plików, pozostawiając starsze odbiory bez powtórki. Nie wymaga nowych modułów, AI ani prawdziwych klientów.
2. **Domknąć wpływ korekty/wycofania źródła na pochodne**, wyłącznie jeśli test nowego kandydata ujawni brak: odnalezienie dokładnych zależnych wersji, zablokowanie nowego użycia, powrót draftu do review lub jawna decyzja trenera o istniejącej publikacji. Architecture 10/13/18 już określają potrzebę; nie dodawać automatycznej interpretacji ani nowego silnika prowadzenia.
3. **Domknąć obsługę poza zakresem SQL**, po ustaleniu uprawnionego procesu: projekt lokalnego manifestu eksportu i kontrolowanego przekazania, ewidencja Auth/Storage/dostawców/backupów oraz blokada odtworzenia dawnych uprawnień. Najpierw przygotowanie i lokalne testy kontraktu; wykonanie wobec istniejących środowisk wymaga osobnej zgody. Nie deklarować globalnego usunięcia po samym RPC.

Nie rozpoczynamy Stage 6 AI, Stage 8 automatyzacji dokumentów/wearables, T3, redesignu lub masowego zatwierdzania ćwiczeń. Brak nowej funkcji nie jest luką, jeżeli istniejący proces pokrywa potrzebę.

## Bramy niezależne od dalszego programowania

| Klasa | Brama | Odpowiedzialność |
| --- | --- | --- |
| BLOCKER — istniejący zdalny QA PWD3.3 | A01/A02 nadal oddzielne; test nowej lokalnej wersji nie udziela zdalnej zgody. | Właściciel + właściwy recenzent w granicach istniejącego kontraktu. |
| BLOCKER — rzeczywiste dane/produkcja | Otwarte R01–R15, właściwe I01–I07, art. 6/9, notice, retencja, dostawcy/DPA/transfery, DPIA, procedura incydentów i Production Entry Rule. | Właściciel i kwalifikowany przegląd prywatności/prawny; inżynier wdraża przyjęty zakres później. |
| REQUIRED BEFORE PILOT | Zgodność schematu i kodu produkcji, kolejność migracji/release, pokrycie realnego odzyskiwania i rollbacku, techniczny odbiór zaakceptowanej konfiguracji. | Osobny release; bez działań produkcyjnych w tym sprincie. |
| NON-BLOCKING FOLLOW-UP — lokalny rozwój | Uwaga previous comparable #5, rzeczywiste mierzenie czasu/CAH/PSH/ACL i warunków obsługi, późniejsze dopracowanie materiałów. | Backlog z zachowaniem wcześniejszego odbioru; nie daje automatycznej zgody na nowe funkcje. |

Nie wyznaczono terminów retencji, podstaw prawnych lub statusu podmiotu leczniczego. Nie otwarto manual Intake, nie aktywowano PWD3.3, nie odczytano danych produkcyjnych i nie mutowano istniejących środowisk.
