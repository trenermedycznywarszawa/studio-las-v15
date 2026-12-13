# Rzeczywisty Auth i Storage — kandydat integracyjny

06.12.2026. **IMPLEMENTED, REAL RUNTIME ACCEPTANCE BLOCKED.** Poprzedni December Completion Candidate i jego lokalne PASS z atrapami pozostają osobnym, zamrożonym odbiorem. Ten dokument nie przenosi tamtych PASS na nowe usługi.

## Zmiany wykonane w osobnym checkout

- Nowa migracja `20261206171232_auth_storage_privacy_integration_candidate.sql`: istniejący `current_profile_id()` wymaga rzeczywistej sesji Supabase; dodatkowe restrictive RLS obejmuje publiczne relacje i `storage.objects`. Nie zmieniono modelu ról, owner ani AAL2. Brak `session_id`, brak sesji, `not_after`, ban/deleted user dają odmowę. Sam podpis JWT nie zastępuje sesji. To nie pełna implementacja wszystkich przyszłych polityk idle timeout/time-box — lokalny test korzysta z domyślnych ustawień bez takich limitów.
- Właścicielskie RPC ustalają zakres bieżących obiektów Storage, wykrywają nieobsługiwane/cross-client zależności, wymagają zatwierdzonego planu aplikacyjnego oraz osobno przejrzanego hasha Storage. Zwykła archiwizacja lub withdrawal niczego nie kasują.
- `privacy_erase_client` blokuje czyszczenie aplikacji do potwierdzenia nieobecności bieżących obiektów. Usuwanie bajtów jest realizowane przez Storage API, nigdy przez SQL `DELETE storage.objects`. Po zakończeniu z tymczasowego scope usuwane są raw nazwy; pozostają liczba, hash i metadane operacji. Ich retencja nadal wymaga decyzji.
- `scripts/privacy_local_supabase.py`: rzeczywisty klient HTTP oraz operator eksportu/usuwania. Eksport obejmuje app.json, storage-scope.json, bieżące bajty i manifest SHA256. Sprawdza niezmienność zakresu po pobraniu. Nie publikuje ani nie wysyła paczki. Operator wymaga istniejącej sesji owner/AAL2 przez canonical RPC, a lokalny service key służy wyłącznie do wykonania zweryfikowanego zakresu Storage po ograniczeniu RLS.
- Jedna korekta przenośności w niezatwierdzonej jeszcze migracji Intake w **tym** checkout: `digest` zastąpiony wbudowanym `sha256`. Hash tych samych bajtów notice pozostaje taki sam, bez zależności od schematu instalacji pgcrypto. Oryginał odbierany przez Antigravity nie został zmieniony.

## Wykonywalne testy, bez fallbacku

```powershell
$env:PYTHONUTF8='1'
python -B scripts/test_real_integration_guards.py
python -B scripts/test_real_auth_storage.py --output ../evidence
```

Pierwsza komenda to wyłącznie unit guardów. Druga tworzy nowy losowy projekt lokalnego Supabase CLI **2.101.0**, osobną sieć z `host_binding_ipv4=127.0.0.1`, losowe porty, sprawdza realne bindings i obrazy kontenerów, a dopiero potem wykonuje migracje i fixture. Korzysta z PostgreSQL psql 17 wskazanego w helperze. Nie przyjmuje cloud URL, istniejącego project ID, linku ani poświadczeń zdalnego projektu. Nie pomija health checks. Na końcu zatrzymuje wyłącznie własny project ID i usuwa tylko jego jednorazowe wolumeny/sieć. Nie wykonuje restore ani resetu istniejącej bazy.

Test A jest przygotowany na prawdziwych password login/TOTP i JWT wydanych przez GoTrue: trener AAL1/AAL2, dwóch klientów, dostęp własny/krzyżowy, sfałszowany podpis, cofnięcie linku przy ważnym JWT i rzeczywisty logout ze starym access tokenem. Nie ustawia `request.jwt.claims` i nie tworzy własnych JWT.

Test B używa Storage API i Data API: prywatny syntetyczny PDF, publikacja/wycofanie publikacji, wcześniejszy signed URL, eksport przed/po ograniczeniu, jawny plan/autoryzacja, błędny hash bez kasowania, Storage DELETE, sprawdzenie niedostępności, następnie aplikacyjne usunięcie i retry. Drugi klient pozostaje. Kontrolowany audit jest sprawdzany pod kątem braku treści fixture; platformowe logi/Auth i ich retencja nie są kasowane automatycznie.

**Faktyczny wynik:** 10 unitów PASS; parse SQL/PLpgSQL PASS bez rozwiązywania katalogu. **Real Test A BLOCKED; Real Test B BLOCKED.** Docker Engine nie jest dostępny. Host ma `VirtualMachinePlatform.InstallState=2`, `HypervisorPresent=false`, przy `VirtualizationFirmwareEnabled=true`. Żaden kontener ani rekord Auth/Storage nie został utworzony. Nie uruchomiono kolejnych atrap. Nowa migracja nie została zastosowana do rzeczywistego katalogu Supabase i nie ma odbioru runtime.

## Cztery różne operacje i signed URL

1. Wycofanie grantu PWD ogranicza dalsze użycie sprawy, nie rozstrzyga retencji/prawa do usunięcia.
2. Zamknięcie linku/restriction blokuje nowe operacje aplikacji i uwierzytelniony Storage przez RLS. Nie jest samo w sobie logout Auth.
3. Wycofanie publikacji dokumentu odbiera zwykły odczyt klienta, zachowując źródło.
4. Oddzielnie autoryzowane usunięcie bieżącego obiektu przez Storage API jest operacją destrukcyjną po przeglądzie zależności; aplikacyjny erase następuje dopiero później.

Wcześniejszy signed URL jest tokenem dostępu sprawdzonym przy wydaniu, więc może nadal działać po zmianie RLS lub publikacji. Pojedynczego URL nie można unieważnić zmianą RLS; jego unieważnienie wymaga wygaśnięcia albo operacji na obiekcie. To fakt z dokumentacji, **jeszcze nie zaobserwowany w tym lokalnym runtime**. Nie usuwamy/nie przenosimy źródła automatycznie przy withdrawal. Przed pilotażem trzeba rozstrzygnąć dopuszczalne okno takich URL albo odejście od ich wydawania w ścieżce wrażliwej; to pozostaje osobną bramką. [Supabase Storage access](https://supabase.com/docs/guides/storage/security/access-control), [revoking signed URLs](https://supabase.com/docs/guides/storage/serving/downloads#revoke-signed-urls).

Nie deklarujemy usunięcia historycznych wersji Storage, CDN/downloaded/offline copies, kont Auth lub backupów. `completeErasure=false` pozostaje. Odtworzenie starej ścieżki obiektu może ponownie udostępnić go przez jeszcze ważny signed URL — operator nie wykonuje takiego odtworzenia; globalny mechanizm restore suppression nadal wymaga odrębnego projektu i dowodu. Nie wybrano okresów retencji ani podstaw prawnych.

## Odblokowanie i zakres PR

Potrzebne jest administracyjne włączenie Windows Virtual Machine Platform i uruchomienie Docker Desktop Linux Engine, ewentualnie wymagany przez Windows restart. Nie wykonano tych zmian systemowych. Oficjalny runtime native nie obsługuje Windows; nie obchodzimy tego przez własny model usług/Auth. [Supabase runtimes](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes).

Przygotowany zakres PR: nowa migracja, operator HTTP, bezpieczny disposable stack runner, rzeczywiste Test A/B, unit guardów i korekta hasha Intake. Nie jest gotowy do merge: wymagane real A/B PASS, rozstrzygnięcie faktycznych wyników signed URL i zgodność z wynikiem trwającego Antigravity. Bez zmian działających środowisk, aktywacji PWD3.3/3.4 lub manual Intake.

Następny sprint kompletności: wąski adapter istniejących niezmiennych checkpointów/decyzji T1 do Review/źródeł raportu oraz driver syntetycznej chronologii 4/8/12 tygodnia na realnym lokalnym stacku. Goal/Plan/Execution, Review due, historia i osobne publikacje już istnieją. Bez nowego modułu prowadzenia, automatycznych decyzji lub osłabiania kontroli czasu.
