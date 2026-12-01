# Diagnoza pierwszego logowania po zaproszeniu — 01.12.2026

Cel wyłącznie **chhwfanicscwmfbdcutt**, karta **233ffac3-fc15-4d6c-b070-afee42b20cc7**, konto Auth **97869c82-cfff-4753-8ac9-184767ec9559**. Bez adresu skrzynki, hasła, tokenów, pełnych URL callback lub danych innych kart. Zachować obecne QA.

## Ustalona kolejność i przyczyna odmów

1. Zaproszenie wysłano 12:07:04 UTC (13:07 CET). W pierwszym odczycie diagnostycznym o 12:16:25 UTC konto miało email_confirmed_at=null, password_established=false, pending_confirmation_token=true, last_sign_in_at=null i sessions=0. Nie było zbanowane. Logi od wysyłki do tego etapu: pięć invalid_credentials, brak wzmianki o /verify. **Zwykłe logowanie przed przyjęciem zaproszenia i ustanowieniem hasła było prawidłowo odmawiane.** Nie wystarcza sam aktywny client_users ani invitationSent=true.
2. W trakcie diagnozy właściciel potwierdził odebranie maila i otwarcie Accept invitation. Następny odczyt zmienił się: email_confirmed_at=12:17:28.273534 UTC, last_sign_in_at=12:17:28.279956 UTC, password_established=true, sessions=1. Powiązanie karty nadal active=1.
3. Audyt Auth dokładnego konta: user_signedup o **12:17:28.273430818 UTC**, user_updated_password o **12:17:47.652127904 UTC**, user_modified o **12:17:47.65219214 UTC**. Dodatkowo zwykłe PUT użytkownika zwróciło 200. To backendowy dowód potwierdzenia adresu i zmiany hasła, nie dowód znajomości hasła przez agenta lub właściciela.
4. Właściciel zgłosił, że nie widział formularza hasła i trafił bezpośrednio do panelu. **Tej obserwacji nie odtworzono**; nie uznajemy jej za wyjaśnioną samym hashem hasła. Backend potwierdza zmianę hasła, natomiast rzeczywisty ponowny password login następnie uzyskał **PASS** o 12:29:45.092667 UTC (login_method=password, grant_type=password), z panelem odczytanym w osobnej karcie QA. Nie eksportowano hasha, hasła lub sesji, nie próbowano odgadywania danych logowania.

## Potwierdzony błąd kodu i naprawa

requestPasswordRecovery odrzucał wszystkie adresy HTTP, w tym skonfigurowany adres QA **http://127.0.0.1:8790/**. Reprodukcja bez sieci zwróciła status=400 i requests=0: „Nieprawidłowy adres powrotu po odzyskaniu dostępu”. To osobny błąd lokalnej drogi recovery, a nie dowód przyczyny wcześniejszego braku aktywacji.

Naprawa assets/os/password-auth.js: wyjątek tylko dla dokładnego mode=qa, projectRef=chhwfanicscwmfbdcutt, supabaseUrl=https://chhwfanicscwmfbdcutt.supabase.co i identycznego lokalnego origin/root 127.0.0.1:8790. Inne HTTP, staging/production, inny ref/backend/port/path/host i obcy origin nadal odmawiają. URL z poświadczeniami odmawia. Nie zmieniano Auth, RLS, MFA, redirect allowlisty serwera, konta ani wdrożenia produkcyjnego.

Zbudowano lokalny podgląd --qa z rzeczywistym publicznym kluczem tego QA; sesja właściciela w Edge pozostaje zachowana. Wysłanie rzeczywistego recovery nie zostało wykonane. Jeśli będzie potrzebne, użyć zwykłego formularza i wiadomości, bez administracyjnego hasła/potwierdzenia.

## Weryfikacja

| Kryterium | Wynik |
| --- | --- |
| Wysyłka oryginalnego zaproszenia | PASS wcześniejszy, nie ponawiano |
| Rzeczywisty odbiór i potwierdzenie adresu | PASS: właściciel + stan Auth + user_signedup |
| Ustanowienie hasła po stronie Auth | PASS: user_updated_password + PUT 200; hasło nieodczytane |
| Przekierowanie do QA i pierwsza sesja | PASS po stronie Auth i relacji, panel zgłoszony przez właściciela |
| Zgłoszenie pominięcia formularza | NOT REPRODUCED; rzeczywisty UI w Edge nieodczytany |
| Ponowny login rzeczywistego konta hasłem | PASS — osobisty wpis i rzeczywisty Auth password login 12:29:45.092667 UTC; panel QA odczytany |
| Native regresja password recovery / MFA / invite | PASS: callback, reload gate, odmowy, cancellation, AAL1→TOTP→AAL2, brak MFA klienta, zmiana hasła |
| Redirect recovery w QA | PASS offline; scenariusze odmowy dla innych celów PASS |
| Browser regresja istniejącego UI | PASS z lokalnie mockowanym Auth/REST: invite→formularz, brak portalu przed hasłem, reload→formularz, odmowa różnych haseł bez PUT, jeden PUT, portal, logout, password login i ponowny portal |
| Dotychczasowe browser przypadki dostępu | PASS: no-session, invalid-session, expired-session, status failure/retry |
| Nowe CI | NOT RUN — zmiany nieopublikowane |
| Pełny proces funkcjonalny | NOT RUN; ankieta inactive |

Browser regresję dopisano do istniejącego scripts/e2e_client_access_login.mjs uruchamianego przez client-access-bootstrap-check; bez nowego frameworka i bez żądań rzeczywistych sesji do produkcji. Testy syntetyczne przechwytują wszystkie zewnętrzne żądania przed wysłaniem. [Wynik przeglądarkowy](evidence/20261201/invitation-login-browser.json), [odczyty Auth](evidence/20261201/invitation-login-diagnosis.json).

## Dalszy odbiór

Automatyczny przegląd odmówił wybrania całego okna Edge, ponieważ zawierało również osobiste, niezwiązane karty. Nie obchodzić odmowy przez inne narzędzia lub odczyt profilu. Bezpieczna alternatywa: osobna karta in-app browser wskazująca wyłącznie localhost QA. Nie wylogowywać zachowanej sesji Edge przed potwierdzeniem świeżego logowania.

Właściciel wpisał prywatnie adres i hasło QA w osobnej karcie; świeży login i panel potwierdzono. Dalszy przebieg oraz trwałość odpowiedzi, pytania i raportu po kolejnym rzeczywistym password login o 13:24:25.514830 UTC uzyskały PASS: [aktualny odbiór](QA_E2E_ACCEPTANCE_20261201.md). Poniższe wskazówki recovery są warunkowe. Jeśli nie zna ustanowionego hasła, używa naprawionego „Nie pamiętam hasła” i zwykłego linku z maila; ustawienie hasła wykonuje osobiście. Dopiero rzeczywisty sukces loginu potwierdza znajomość hasła i domyka kryterium. Nie przesyłać linku/hasła/tokenów w rozmowie. Następnie kontynuować pozostały proces tej samej karty.

HEAD źródłowy 60b166789274333a882fba24fb62c1e07f7ba85e, branch codex/combined-acceptance-20261130 plus lokalne zmiany. Bez commitu/push, migracji, nowego środowiska lub deploymentu. Rollback: cofnąć wyłącznie diff password-auth i nowych asercji po przeglądzie, zachowując konto, aktywną sesję, kartę, MFA i dowody.

Źródła: [Supabase — zaproszenie](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [redirect URLs i localhost](https://supabase.com/docs/guides/auth/redirect-urls). Wnioski o stanie konkretnego konta pochodzą z odczytów i audytu tego QA, nie z dokumentacji ogólnej.
