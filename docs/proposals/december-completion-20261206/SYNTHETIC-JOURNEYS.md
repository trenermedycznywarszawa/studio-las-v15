# Fikcyjne historie klientów — lokalny kandydat grudniowy

Aktualizacja: 06.12.2026. **Materiał testowy DRAFT**, nie nowa prawda produktu, instrukcja kliniczna ani zatwierdzona informacja prawna. Baza: `6b9b8d7c842ee463826d06bf4ebe0c5c5d730e21`, tree `6f77226cf89411eb82eed36cc54e4fe1288f3dd8`.

Biblioteka: [synthetic-client-journeys.json](../../../scripts/fixtures/december-20261206/synthetic-client-journeys.json). Wszystkie osoby, cele, wypowiedzi, relacje i identyfikatory wymyślono od początku. To nie anonimizacja istniejących klientów. Konta używają wyłącznie `*.example.test`; nie ma prawdziwych numerów telefonów, dat urodzenia, dokumentów ani narracji zdrowotnych. Wyłącznie osoby dorosłe i jednorazowe środowisko lokalne.

| Przypadek | Cel i kontekst człowieka | Ograniczony cel odbioru |
| --- | --- | --- |
| SYN-A | Spacer do parku i udział w spotkaniu rodzinnym; praca przy biurku, dwa krótkie okna czasu. | PWD → draft → przekazanie → świadoma decyzja → osobne zatwierdzenie/publikacja Guidance → zmienione wykonanie → interpretacja → Review → uproszczenie. Retry i konflikt rewizji. |
| SYN-B | Hobby wymagające przenoszenia lekkich materiałów; samodzielna osoba świadomie wybiera regularne spotkania. | Papier jako kanał główny; Presence może się zmienić przy stabilnych Decisions. Samodzielność nie wymusza zmniejszenia kontaktu z trenerem. |
| SYN-C | Schody i zakupy; zmienny grafik oraz opieka nad bliską osobą. | `unknown` pozostaje niewiedzą. Uzupełnienie/odroczenie jest świadomą decyzją trenera; nie jest automatycznym stwierdzeniem przeciwwskazania lub dopuszczenia. Hybryda z jednym źródłem kierunku. |
| SYN-D | Powrót do rekreacyjnego tańca bez obowiązku stałego raportowania. | Brak zgody na udostępnienie blokuje zapis treści. Jawne `declined` nie staje się wymyśloną odpowiedzią zdrowotną. Odpowiedzi ograniczone można testować dopiero w osobnej gałęzi z prawidłowym grantem. |
| SYN-E | Praca w fikcyjnym balkonowym ogrodzie; po przekazaniu ankiety osoba wycofuje udostępnienie. | Zablokowanie nowego udostępnienia źródła i brak automatycznej decyzji/Guidance. Wycofanie nie oznacza samoistnego usunięcia całości danych ani samodzielnego rozstrzygnięcia dalszej podstawy przetwarzania. |
| SYN-F | Samodzielny dojazd autobusem na spotkania hobbystyczne; mało czasu i preferowany papier. | Zweryfikowany eksport operacyjny → ograniczenie → plan usunięcia → osobna autoryzacja → odmowa błędnego hasha → kontrolowane usunięcie zakresu aplikacyjnego. Pozostałe osoby bez zmian. |

Każda historia zachowuje cel funkcjonalny oraz istotny kontekst życia. Nie tworzymy pełnego monitoringu snu, stresu, diety ani intymnych rozmów. Brak danych Tanita jest prawidłowym wariantem; nie uzupełniamy go fikcyjną diagnozą. Zapis Review służy następnej decyzji, a nie ocenie dyscypliny, logowań lub skuteczności klinicznej.

## Powiązanie z rzeczywistymi kontraktami kandydata

`pwd.savePayload` ma pola kandydata `3.4-candidate`: `safety_current`, `safety_restrictions`, `functional_goal`, `life_context` i `profileContext.adultConfirmed`. Kontakt alarmowy jest domyślnie wyłączony i nie zawiera danych osoby trzeciej. `trainer_depth` pozostaje opcjonalny; stan `not_asked` jest opisem przypadku testowego, nie dodatkowym polem bazy. `not_applicable` w SYN-B wymaga jawnego stwierdzenia fikcyjnej osoby, nie wynika z ciszy.

Kanały, decyzje PWD i NextDecision są sprawdzane również względem istniejących eksportów `assets/os/decision-state.js` oraz `assets/os/pwd.js`. `guidanceAdjustment` jest opisem zamiaru trenera, nie nową wartością w `client_cycle_decisions`.

Operacje PWD odnoszą się do `pwd_v34_command` (`notice`, `grant`, `save`, `submit`, `withdraw`). Dokładne `noticeVersion`, `noticeHash` i rewizje należy pobrać z lokalnej odpowiedzi kandydata. Nie podstawiać zmyślonego potwierdzenia informacji ani zakładać początkowej numeracji rewizji. Odczyt/samo wyświetlenie ankiety nie stanowi grantu. Ten techniczny grant nie rozstrzyga podstaw z art. 6/9 RODO.

Operacje cyklu życia odnoszą się do `privacy_export_client`, `privacy_restrict_client`, `privacy_erasure_plan`, `privacy_authorize_erasure`, `privacy_erase_client`. Plan musi wiązać dokładny klient/request/hash. `ERASE-APPLICATION-DATA` dotyczy obsługiwanego zakresu aplikacyjnego; pozostałości Auth, Storage, dostawców i backupów wymagają odrębnej obsługi. Eksport operacyjny właściciela może zawierać dane trenerskie i **nie jest gotową przesyłką DSAR**.

Timeline zawiera oczekiwane zdarzenia i relacje źródeł. Nie jest zapisem wykonanego testu ani nowym modelem produkcyjnym. `continue_guidance` trzeba powiązać z rzeczywistą kanoniczną decyzją START tego samego klienta. Prawidłowa etykieta w fixture nie dowodzi takiego powiązania w runtime.

## Krótka obsługa prywatności na fikcji

1. **Eksport:** sprawdź tożsamość/uprawnienie i zakres; właściciel AAL2 generuje eksport dokładnego klienta. Porównaj manifest i odseparuj treści trenera/osób trzecich przed ewentualnym przekazaniem. Nie wysyłaj pliku emailem ani publicznym linkiem.
2. **Ograniczenie:** zapisz minimalny powód, ogranicz dokładnego klienta, sprawdź odmowę zwykłego dostępu i niezmienność drugiej osoby. Dedykowane operacje cyklu życia właściciela AAL2 pozostają oddzielnym, kontrolowanym kanałem. Nie utożsamiaj tego z usunięciem konta Auth lub unieważnieniem JWT.
3. **Usunięcie w jednorazowej bazie:** najpierw plan/inwentaryzacja i decyzja, potem osobna autoryzacja dokładnego planu; błędny hash musi odmówić bez usunięcia. Poprawna operacja usuwa obsługiwany zakres i zachowuje minimalny receipt bez treści. Odnotuj pozostałości poza tym zakresem. Nie ustalaj okresu retencji i nie uruchamiaj automatycznego kasowania.
4. **Wycofanie PWD:** po przekazaniu wycofaj grant; sprawdź odmowę dalszego ujawnienia przez zmieniony kontrakt oraz zachowanie minimalnej historii. Wpływ na już opublikowane pochodne wymaga przeglądu źródeł i jawnej decyzji zgodnie z Architecture 13; nie twórz automatycznej decyzji trenera.

## Walidacja biblioteki

```powershell
node scripts/test_december_synthetic_fixtures.mjs
```

Wynik wykonany 06.12.2026: **PASS — 6 historii, 20 operacji, 402 asercje spójności i 7 odrzuconych celowo uszkodzonych fixture**. Sprawdzono m.in. fikcyjne adresy, odrębność klientów, zakres aktorów, dokładne lineage, rozdzielenie zatwierdzenia/publikacji, znaczenie braków odpowiedzi, retry vs konflikt oraz plan/hash/pozostałości usuwania. Skrypt nie łączy się z siecią, przeglądarką ani bazą; ten PASS nie zastępuje testów A/B implementacji.

Pozostają zamknięte: zdalne A01/A02/PWD3.3, manual Intake, nowe środowiska zdalne, produkcyjne dane i deployment. Włączenie wyłącznie nowej bramki kandydata w lokalnym jednorazowym labie nie otwiera istniejących bramek.
