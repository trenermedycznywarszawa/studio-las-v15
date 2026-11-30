# 01 — MOS Health i LonVit: adaptacja funkcjonalna

**Status:** SUBORDINATE / propozycja do walidacji, 2026-11-30.  
**Bazowy stan kodu:** `main@5c2dd6e8f13c155f414e751fd7e66ccc793f57a7`.  
**Źródła zewnętrzne:** [MOS Health / Coaches](https://moshealth.com/pl/coaches), [aplikacja MOS](https://moshealth.com/app/welcome), [LonVit Band i FAQ](https://lonvit.pl/band/), [LonVit App Store](https://apps.apple.com/pl/app/lonvit/id6805067207), [LEIA](https://getleia.app/), [Liftly](https://liftly.pl/), wcześniejsze raporty benchmarkowe opisane w [katalogu](README.md).

Nie jest to nowy PRD, ADR ani zatwierdzenie implementacji. Konstytucja, Master Spec, szczegółowe kontrakty Architecture i dotychczasowe decyzje właściciela zachowują pierwszeństwo. Ocena kodu jest statyczna i dotyczy wskazanego SHA, nie live produkcji. Nie uruchomiono testów ani nie potwierdzono aktualnej bazy Supabase.

## 1. Kierunek — jeden proces zamiast trzech aplikacji

- **MOS Health:** redukcja drogi od sygnału do zrozumienia sytuacji i decyzji.
- **LonVit:** osadzenie jednego działania w życiu klienta, wyjaśnienie sensu, odróżnienie planu od wykonania.
- **LEIA:** kontekst danych, odpowiedź nie jest automatycznie wykonaniem.
- **Liftly:** powód uwagi → źródło → rozstrzygnięcie.

Studio Las OS: FACT → INTERPRETATION → DECISION → ACTION → OUTCOME, z interpretacją i decyzją należącą do trenera. Klient ma dostać najmniejszą użyteczną wskazówkę i mieć możliwość przekazania potrzebnej informacji, nie obsługiwać platformy wellness.

## 2. Mapa istniejących elementów

| Element | Stan w przejrzanym kodzie | Referencja / dalszy krok |
|---|---|---|
| Aktualna wskazówka i plan domowy | KEEP: struktury `home_plans` / `home_plan_items`, formularze, kontrolowana publikacja i wersje | [guidance-edit-forms.js](../../assets/os/ui/guidance-edit-forms.js), [guidance-data.js](../../assets/os/guidance-data.js), [trainer-guidance.js](../../assets/os/ui/trainer-guidance.js) |
| Cel, instrukcja, dawka, częstotliwość, czas | KEEP: istnieją `focus`, `instructions`, `frequency`, `duration`, `dosage`, `client_cue`, `stop_criteria`, `video_url` | LonVit: wykorzystać istniejące pola, zanim powstaną nowe. |
| Kanał paper/app/hybrid | KEEP: wybór trenera, zatwierdzenie, publikacja, wycofanie starej wersji | [Home Guidance System](../product/06_HOME_GUIDANCE_SYSTEM.md), [trainer-guidance.js](../../assets/os/ui/trainer-guidance.js) |
| Odpowiedź klienta i kontakt | KEEP: formularz odpowiedzi tekstowej, osobny kontakt, potwierdzenie zapisu, retry i obsługa zmiany dnia | [client-response.js](../../assets/os/ui/client-response.js), [client-portal-controller.js](../../assets/os/client-portal-controller.js) |
| Brief przed sesją | KEEP / ADAPT: bezpieczeństwo, aktualny cel, ostatnia decyzja, ostatni sygnał, Guidance, kolejny krok; źródła i daty | [session-brief.js](../../assets/os/session-brief.js), [test_session_brief.mjs](../../scripts/test_session_brief.mjs). MOS: nie dodawać osobnego dashboardu. |
| Raport i pomiary | KEEP: opublikowane raporty i pomiary w client portal, serwerowy wybór datowanych źródeł raportu | [client.js](../../assets/os/ui/client.js), [migration 20261005075314](../../supabase/migrations/20261005075314_process_report_guidance_sources.sql). Brak upoważnienia do automatycznej interpretacji. |
| Edukacja przy wskazówce | ADAPT / TEST: obecne pola instrukcji, celu i linku do filmu pozwalają na ręczne wyjaśnienie | Pełna biblioteka i contextual Learn pozostają DEFER/P3; brak konieczności nowej encji. |
| Ustrukturyzowane dni i godziny | TEST najpierw tekstem | Nie budować kalendarza nawyków, harmonogramu powiadomień ani automatycznego planowania. |
| AI, wearable, API, Community | LATER / OBSERVE / REJECT w obecnym zakresie | AI provider BLOCKED; wearable ingestion i community w OS zabronione przez aktualny kierunek. Współpraca zewnętrzna nie oznacza integracji. |

Nie wszystkie istniejące zachowania odczytano end-to-end. Powyższe statusy KEEP nie są deklaracją, że działają w produkcji ani że nie wymagają regression testing.

## 3. P0 — najpierw integralność odpowiedzi (kandydat do osobnego audytu)

W `client-response.js` wywołanie `onSaveCheckin(item.id, values.response, false)` przekazuje trzeci argument. W `ClientPortalController.submit` ten argument nazywa się `contactRequested`, a nie completed. `session-brief.js` nadal interpretuje starsze `event.completed === false` jako „Wykonane: nie”. To **hipoteza do wyjaśnienia**, nie dowiedziony błąd: samo przekazanie false nie dowodzi jego zapisu jako completion.

Sprawdzić routing callbacków, `data.js`, najnowszą faktycznie obowiązującą definicję RPC `save_client_checkin`, `client_portal_snapshot`, pole `completed`, payload, zdarzenia historyczne, granicę serwerowej daty i testy. Istnieją m.in. [migration client_guidance_response_contract](../../supabase/migrations/20260909113836_client_guidance_response_contract.sql), [SQL response contract test](../../supabase/tests/client_response_contract.sql) i [test_session_brief](../../scripts/test_session_brief.mjs). Wcześniejsza migracja nie musi być obowiązującym ostatnim kontraktem.

Warunek odbioru: tekstowa odpowiedź bez deklaracji wykonania nie może zmienić się w „nie wykonano”; pytanie, brak sygnału, wykonanie, przerwanie i niewykonanie nie mogą być utożsamione; historyczne fakty pozostają niezmienione; zapisy są autoryzowane, idempotentne i odtwarzalne. Jeżeli nie ma błędu, zamknąć audyt dowodem i nie zmieniać kodu. Jeżeli jest błąd, wybrać najmniejszą naprawę z odpowiednim testem regresji i osobnym PR.

## 4. NOW / TEST — jedna wskazówka w rzeczywistym dniu

Przykład fikcyjny, nie uniwersalne zalecenie medyczne:

- Cel: swobodniejsze wchodzenie po schodach.
- Działanie: wstawanie z krzesła.
- Kiedy: po porannej kawie w dwa wybrane dni.
- Dawka: uzgodniona z trenerem.
- Dlaczego: krótkie wyjaśnienie związku z celem klienta.
- Wariant minimalny i granica przerwania: tylko jeśli zostały jawnie uzgodnione.
- Odpowiedź: opcjonalny tekst, np. „zrobiłem krótszą wersję; po pracy brakowało czasu”.

Najpierw ręcznie wykorzystać istniejący formularz i wybrany kanał. Nie tworzyć osobnej karty nawyku, tabeli, stałego tygodniowego harmonogramu ani biblioteki protokołów. Jeżeli istniejące pola nie oddają sensu, opisać lukę na podstawie pilotażu i osobno uzgodnić kontrakt.

**Hipoteza:** klient łatwiej przypomina sobie co, kiedy i po co robi; trener może zostawić, uprościć lub omówić wskazówkę bez dodatkowej pracy administracyjnej.

**Propozycja pilotażu:** dwa tygodnie, 3–5 chętnych klientów jeśli warunki bezpieczeństwa i dopuszczenia danych na to pozwalają; przed gotowością produkcyjną używać wyłącznie danych fikcyjnych lub uzgodnionej pozasystemowej karty bez publicznego zapisu. Porównać zwykłą wskazówkę i wskazówkę z osadzeniem w dniu; to próba użyteczności, nie badanie skuteczności klinicznej.

Mierniki: czy klient rozumie działanie po przerwie, czy trener musiał dodatkowo tłumaczyć, czy odpowiedź zmieniła decyzję, czas przygotowania/obsługi, liczba zbędnych kroków. Brak odpowiedzi nie jest dowodem niewykonania. Nie tworzyć rankingu klientów ani wskaźnika dyscypliny.

## 5. NEXT — brief i zamknięcie pętli

Po potwierdzeniu P0 i realnej użyteczności wskazówki:

1. Ustalić, czy obecny brief pokazuje najważniejszy sygnał bez utraty kontekstu i źródła.
2. Jeżeli sygnał nie jest czytelny, poprawić hierarchię i neutralne etykiety, nie tworzyć AI Engine.
3. Jeżeli pilot wykaże, że tekst nie pozwala rozróżnić wykonania, skróconego wariantu, przerwania i niewykonania, zweryfikować zgodność ze Stage 5 Architecture/PRD, zaproponować minimalną strukturę i migrację tylko po zatwierdzeniu. Pytanie pozostaje osobną osią; brak sygnału jest prawidłowym stanem.
4. Zachować źródłową odpowiedź, wersję wskazówki i datę. Wykorzystać wybrane dowody w istniejącym raporcie po interpretacji i publikacji przez trenera.
5. Użyć odpowiedniego testu regresji, E2E i istniejącego rollout gate.

Mapowanie do Master Spec: P0 stability/semantic integrity → P1 cel i phase-aware hierarchia → P2 evidence/report story → P3 selective intelligence. Nie zastępuje kolejności z Master Spec.

## 6. LATER / OBSERVE — technologie i partnerstwa

| Kandydat | Warunek dalszej analizy | Aktualna granica |
|---|---|---|
| Contextual Learn i mała biblioteka | Wskazówki edukacyjne są wielokrotnie przydatne; ustalona odpowiedzialność merytoryczna, wersjonowanie i zatwierdzenie | P3 / DEFER; nie pełna biblioteka 155 protokołów. |
| MOS Health — współpraca zewnętrzna | Zweryfikowane warunki dla trenerów, koszty klientów, model dostępu, możliwość zakończenia i eksportu, podstawa prawna oraz cele | Brak potwierdzonej integracji/API i brak zgody na przekazanie danych. |
| LonVit — wydarzenia / Community | Zweryfikowane zasady organizatora, lokalna grupa odbiorców, koszt i prywatność | Możliwy zewnętrzny kanał wydarzeń po otwarciu studia; nie community/feed w OS. |
| AI dla trenera | Odrębna decyzja, dowód oszczędności czasu, provider/legal/security ADR, manual fallback, testy | [Architecture 11](../architecture/11_AI_RUNTIME_AND_PROVIDER_CONTRACT.md): PROVIDER DECISION — BLOCKED. Bez klientowego AI coacha i automatycznej publikacji. |
| Garmin, Apple Health, LonVit Band, VALD, Tanita | Decyzja, którą pomiar zmienia, dostępność eksportu i API, koszt, źródło, bezpieczeństwo | Wearable ingestion nie jest zatwierdzonym zakresem. Tanita jako integracja odłożona; preferować minimalny ręczny zapis. |

## 7. REJECT

Nie kopiować: punktów, streaków, badge'y, feedu, rankingów, obowiązkowego codziennego trackingu, samodzielnego AI coacha, automatycznej progresji, powiadomień nastawionych na zaangażowanie, biomarker dashboardu, masowego gromadzenia danych, medycznych interpretacji i komercyjnej sprzedaży suplementów.

## 8. Bramki dla osobnego zadania implementacyjnego

- Jednoznaczny problem i kryterium odbioru, zgodność z aktualnym Master Spec i właściwym Architecture/PRD.
- Zachowana jedna opublikowana wskazówka, rola trenera, historia, provenance i rozdzielenie faktu od interpretacji.
- Zachowane RLS, owner scope, AAL2, narrow client RPC, brak danych zdrowotnych w localStorage, publicznych fixture, logach i URL.
- Najmniejsza konieczna zmiana, testy statyczne, SQL, browser/E2E i regresyjne według wpływu.
- Branch → Draft PR → audit → staging → E2E → owner merge → rollout/smoke; bez automatycznego wdrażania.
- Brak dodawania nowej funkcji tylko z powodu atrakcyjnego wyglądu benchmarku.

Przyszła estetyka: [biblioteka Design/UX/UI](02_DESIGN_REFERENCE_LIBRARY.md).
