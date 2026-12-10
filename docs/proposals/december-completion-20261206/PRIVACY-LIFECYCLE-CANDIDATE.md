# Cykl życia danych — lokalny kandydat, 06.12.2026

Aktualizacja wykonawcza Architecture13, T1 Privacy Addendum, R09–R14 i I06. Nie zastępuje istniejącej dokumentacji RODO ani kwalifikowanej decyzji. Brak wybranych podstaw prawnych, okresów retencji, harmonogramu kasowania lub zezwolenia na rzeczywiste dane.

## Zaimplementowane operacje

Migracja `20261206162713_client_privacy_lifecycle_candidate.sql` udostępnia pięć RPC. Każde wymaga istniejącej tożsamości trenera właściciela i AAL2. Asystent, inny właściciel, klient i AAL1 nie mają dostępu. Nowa funkcja `private.privacy_lifecycle_candidate_ready()` pozostaje `false`; otwarcie tego kandydata wymaga odrębnej decyzji. Test zmienia wyłącznie tę nową bramkę w wycofywanej transakcji. PWD3.3 i manual Intake pozostają nieaktywne.

| Operacja | Parametry | Wynik i granica |
|---|---|---|
| `privacy_export_client` | `p_client_id`, `p_request_id`, `p_verification_ref` | `studio-las-operational-export/1`, manifest SHA256, dokładny tekst `manifest_utf8`, rekordy i jawne wyłączenia. Pakiet operacyjny zawiera prywatne interpretacje trenera; nie jest automatycznie paczką do wydania osobie. |
| `privacy_restrict_client` | `p_client_id`, `p_request_id`, `p_reason_code`: `request`, `withdrawal`, `incident`, `review` | Rejestr ograniczenia, archiwizacja klienta, odwołanie powiązań konta aplikacji. Bieżące normalne odczyty i zapisy klienta/trenera są blokowane, również przez istniejące predykaty i portal. |
| `privacy_erasure_plan` | `p_client_id`, `p_request_id`, `p_qualified_decision_ref` | Wyłącznie plan: liczby i hashe źródeł oraz pochodnych. Wymaga ograniczenia dostępu. Nie usuwa danych. |
| `privacy_authorize_erasure` | `p_plan_request_id`, `p_authorization_ref` | Osobne jawne zatwierdzenie istniejącego planu przez właściciela; referencja inna niż referencja kwalifikowanej decyzji. Nie potwierdza prawnej poprawności tej decyzji. |
| `privacy_erase_client` | `p_client_id`, `p_plan_request_id`, `p_expected_plan_hash`, `p_confirmation='ERASE-APPLICATION-DATA'` | Sprawdzenie uprawnień, planu i niezmienności danych, kontrolowane usunięcie obsługiwanych rekordów aplikacji. Zwraca zawsze `completeErasure=false` i otwarte obowiązki zewnętrzne. Retry po skutecznym usunięciu jest idempotentne. |

Referencje są identyfikatorami spraw/zgód, bez nazwisk, emaili, telefonów ani opisu zdrowia. Rejestr operacji przechowuje identyfikatory, akcję, daty, hashe i liczby, bez kopii odpowiedzi, notatek i danych kontaktowych. Zakres eksportu oraz bezpieczny kanał przekazania ustala operator po zweryfikowaniu żądającej osoby i uprawnienia. Brak automatycznej wysyłki, publicznych URL i domyślnego emaila.

## Wykonalna procedura operatora

1. Zweryfikuj osobę, umocowanie, zakres i bezpieczny kanał przekazania; zapisz poza aplikacją decyzję oraz kod sprawy. Używaj sesji właściciela AAL2. Nie wpisuj treści zdrowotnej w referencję.
2. Wykonaj `privacy_export_client` ze stałym UUID żądania. Zweryfikuj `manifest_sha256 = SHA256(UTF8(manifest_utf8))`, wersję i zakres. Manifest zawiera liczbę oraz hash uporządkowanych wierszy każdej tabeli; hashe wierszy używają jawnie opisanego kodowania PostgreSQL `jsonb::text`. Nie zastępuj go dowolnym `JSON.stringify` przy kontroli hashy tabel. Prywatną część trenera poddaj odrębnemu rozstrzygnięciu przed wydaniem osobie. Eksport nie zmienia publikacji danych w portalu.
3. Jeśli wymagane ograniczenie, wykonaj `privacy_restrict_client`; sprawdź blokadę zwykłych odczytów i zapisów. Dedykowany eksport właściciela nadal działa. Zamknięcie dostępu nie usuwa danych i nie odwołuje JWT/sesji Auth. Ponowne otwarcie nie jest zaimplementowane automatycznie.
4. Po kwalifikowanej decyzji o usunięciu wykonaj `privacy_erasure_plan`. Przejrzyj wszystkie zależności, wyjątki i zobowiązania zewnętrzne. Ten etap niczego nie usuwa.
5. Właściciel zatwierdza konkretny plan oddzielną referencją przez `privacy_authorize_erasure`.
6. Wywołaj `privacy_erase_client` z dokładnym hashem i potwierdzeniem. Zmiana któregokolwiek źródła powoduje odmowę i wymaga nowego planu oraz decyzji. Operacja jest atomowa; nie wyłącza triggerów. Eksport i plan krótkotrwale blokują zapisy na zinwentaryzowanych tabelach; usuwanie wymaga krótkiego okna konserwacyjnego, limitu czasu i braku równoległych operacji.
7. Sprawdź pozostałe zobowiązania poniżej. Nie zamykaj sprawy jako pełne usunięcie na podstawie samego wyniku SQL.

## Obsługiwany inwentarz i ograniczenia

Jawny rejestr obejmuje klienta, profil kontekstu, PWD i zgodę, źródła zgłoszeń przekształconych w klienta oraz ich historię/decyzje, notatki prywatne, sesje, pomiary, zadania, dokumenty jako rekordy DB, programy i elementy Guidance, obserwacje i dodatkowe interpretacje, feedback, raporty i ich snapshoty, T1 execution/checkpoints/decisions wraz ze snapshotami, przypisania i odpowiedzi historyczne. Obejmuje również tabele nowego kandydata PWD v3.4. Pełny wiersz źródła obejmuje wersjonowaną informację Intake, jeśli obecna. Niepowiązane zgłoszenia wymagają osobnego dopasowania tożsamości; usuwanie po podobnym emailu/telefonie nie jest automatyczne.

Nowa tabela zawierająca `client_id`/`converted_client_id` albo nowa zależność FK od obsługiwanego obiektu blokuje eksport i plan do czasu jawnego przeglądu inwentarza. Sekrety i stare hashe kodów dostępu są wyłączone z eksportu. Definicje historycznych ankiet, globalny katalog ćwiczeń, profile i Auth nie są usuwane.

**Poza kompletnym usuwaniem:** Auth i aktywne sesje; bajty i wersje Storage; dostawcy, logi, kopie pobrane i offline; niepowiązane zgłoszenia; globalne metadane importu i źródłowe pliki; backupy i ścieżka odtworzenia. Zminimalizowany audit i rejestr operacji pozostają do rozstrzygnięcia retencji. Konieczne są osobne dowody usunięcia u dostawców, decyzja o wyjątkach i kopiach, oraz mechanizm przeciwdziałania przywróceniu usuniętych danych z backupu. Kandydat ich nie symuluje i nie nazywa częściowego czyszczenia pełnym usunięciem.

## Odbiór lokalny

`python scripts/test_privacy_lifecycle_local.py --lab-json <ścieżka świeżego lab.json>` uruchamia syntetyczny Test B w wycofywanej transakcji. Runner odmawia zdalnego hosta, niezgodnego katalogu PGDATA, otwartych bramek i bazy zawierającej już jakiegokolwiek klienta. Nie inicjuje/restauruje serwera ani nie stosuje migracji. Rodzic przygotowuje świeży pełny schemat native PostgreSQL; Auth i Storage są atrapami SQL, więc wynik nie potwierdza rzeczywistego odwołania tokenów, zachowania PostgREST ani kasowania Storage/backupów.

Test pokrywa eksport przed i po ograniczeniu, izolację drugiego klienta, odmowę dla AAL1/klienta/asystenta/innego właściciela, blokadę normalnych odczytów/portalu/pośrednich danych, odróżnienie ograniczenia od usunięcia i Auth, plan bez skutków, jawne zatwierdzenie, błędny hash i zmieniony inwentarz, kontrolowane usunięcie źródeł i pochodnych, retry, brak treści w audycie oraz odmowę nieznanej tabeli. Nie jest to przegląd prawny ani produkcyjny test Auth/MFA/Storage.

Kolejna autoryzacja: wyłącznie odrębny przegląd kandydata i syntetyczny odbiór lokalny; wdrożenie zdalne, rzeczywiste dane, retencja, podstawy prawne, odwołanie Auth i obsługa providerów pozostają osobnymi bramkami.
