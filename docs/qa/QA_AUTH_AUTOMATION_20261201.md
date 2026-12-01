# Trwałe przygotowanie QA i kont Auth bez ręcznego odtwarzania

**Aktualny odbiór:** rzeczywisty password login i droga głównej karty PWD → Guidance → odpowiedź → pytanie → kontakt → Review → opublikowany raport PASS w zakresie bez ankiety. RLS/AAL2 i utrata odpowiedzi po zapisie PASS, Node 54/54 PASS, sesje trzech kont technicznych=0. Trwałość odpowiedzi, pytania i raportu po świeżym logowaniu głównego klienta PASS. Lokalny SQL 01B i 5 regresji PASS z istniejących zgodnych źródeł; bez powtórki. Ankieta inactive; pełna droga A z ankietą NOT RUN. Closeout commit/push zatwierdzony; CI sprawdzić dla końcowego head_sha PR #122. [Bieżące dowody, ograniczenia i następny krok](QA_E2E_ACCEPTANCE_20261201.md).

## Historia wcześniejszych etapów

Poniższe stany i listy czynności dotyczą wcześniejszych punktów odbioru; nie są aktualną instrukcją resetowania kont, MFA lub QA.

**Nowszy etap odbioru:** nowe zgłoszenie właściciela przeszło kwalifikację i konwersję UI; zaproszenie client-access 200 / invitationSent=true. Auth=4, clients=1, active link=1, sessions=0, historia PWD/Guidance/raportów/ankiet=0, v3.3 inactive. Odbiór wiadomości i pierwsze logowanie NOT RUN. [Bieżący przebieg i dokładny zakres karty](QA_OWNER_INBOX_ACCEPTANCE_20261201.md). Poniższe odczyty opisują wcześniejszą fazę D-1.

## Obowiązujący stan po D-1, 01.12.2026

**Aktualny cel: chhwfanicscwmfbdcutt, zachować QA.** D-1 wykonane wyłącznie dla client-access/public-inquiry-ingress; rzeczywiste HTTP 17/17 PASS. Nowy ref uzyskał własne Browser RLS/AAL2 **4/4 PASS**, automatycznie, signed JWT/TOTP; nie przeniesiono wcześniejszego wyniku. Cleanup PASS: sessions=0, clients/client_users=0, TOTP zachowany, fikcyjny kontakt=1. R-1 środowiska RECOVERY_VERIFIED. Ankieta v3.3 inactive; pełny proces i odbiór zaproszenia jeszcze NOT RUN. Dodatkowy koszt 0 USD. [Aktualny raport, dowody i dalsze kroki](QA_D1_SERVICES_20261201.md).

## Historia wcześniejszych etapów — stany poniżej nie opisują bieżącego QA


**Aktualny wynik:** konta/profile i idempotencja PASS; rzeczywisty istniejący gate **READY**, automatyczny enrollment/challenge/verify **PASS (signed AAL2)**; global logout **PASS**. Końcowo Auth=3, profiles=3, verified TOTP=1, Auth sessions=0, clients=0. QA zachowane. Pełny Browser E2E nadal NOT RUN do konfiguracji usług i nowego zaproszenia. Nie wymagano ręcznego utworzenia kont, skanowania QR ani wykonania czterech etapów testera przez właściciela.

Obowiązująca decyzja właściciela: **zachować chhwfanicscwmfbdcutt / studio-las-acceptance-20261201-r2; nie usuwać kolejnego QA**. Domyślna operacja to sprawdzenie i uzupełnienie obecnego środowiska, nie tworzenie następcy. Pełne E2E i odbiór aplikacji mają pierwszeństwo. Historyczne R-1 pozostaje dowodem wykonanej próby, nie instrukcją ponowienia destrukcji.

## Wykonane na rzeczywistym Supabase

- PASS: oficjalne Auth Admin API utworzyło 3/3 konta: attention.trainer@example.test, qa.client@example.test, qa.foreign@example.test. Hasła wylosowano kryptograficznie, nie podawał ich właściciel.
- PASS idempotencji: drugie rzeczywiste uruchomienie zwróciło **created=0, reused=3**; brak resetów haseł, usuwania kont lub zmian MFA.
- PASS: istniejący qa_bootstrap_synthetic_profiles.sql utworzył 3 profile; niezależny odczyt potwierdził 3/3 właściwe role/powiązania (1 trener, 2 klientów).
- Stan przed automatycznym bootstrapem MFA: Auth=3 confirmed, profiles=3, auth sessions=0, MFA factors=0, clients=0, ankieta inactive. Po nim i global logout: verified TOTP=1, Auth sessions=0, clients=0. Poprzednie 665/665 definicji, 34/34 RLS i 103 polityki nie zostały zmienione przez provisioning.
- PASS lokalnych testów allowlisty, błędnego celu/klucza, wznowienia po przerwaniu, idempotencji, odmowy przejęcia nieznanego konta, ochrony MFA i zakazu użycia administracyjnego klucza do danych aplikacji. PASS rzeczywistego Windows DPAPI i prywatnego kanału stdin na fikcyjnych danych.
- PASS negatywnego testu integracji: nowy wrapper przekazał wykonanie istniejącemu MFA bootstrapowi, który odmówił przy braku prawdziwego dowodu gate **przed logowaniem/enrollment**. Odczyt po tej próbie nadal auth sessions=0 i MFA factors=0. Nie ustawiono fikcyjnych VERIFIED.
- Lokalny workflow client-access-bootstrap-check zawiera nową regresję offline. Faktyczne CI tych nieopublikowanych zmian: NOT RUN.

## Narzędzia i sekrety

Właściciel/agent uruchamia w PowerShell 7 jako ten sam użytkownik Windows:

```powershell
pwsh -NoProfile -File .\scripts\provision_qa_auth.ps1
```

Skrypt jest przypięty do dokładnego nowego ref, nazwy i organizacji Studio Las; nie przyjmuje dowolnego celu. Oficjalny CLI potwierdza projekt i używa istniejącego logowania do platformy. Node pobiera klucz we własnym procesie przez wspierane projects api-keys. Klucz nie jest wypisywany, nie trafia do argv, kanału PowerShell→Node, magazynu haseł, aplikacji ani testów RLS. Modern secret musi mieć poprawny format; niepoprawne/maskowane wartości nie są naprawiane ani odmaskowywane. Wspierany legacy service_role jest fallbackiem, z kontrolą claim ref/role jako dodatkową ochroną celu; autentyczność nadal sprawdza Supabase. Bieżące rzeczywiste uruchomienie użyło tego fallbacku.

Uprawniony klucz jest używany **tylko** do /auth/v1/settings oraz list/create /auth/v1/admin/users. Nie służy do /rest, SQL, publikacji, MFA lub testowania RLS. RLS/AAL2 testuje się wyłącznie publicznym kluczem i prawdziwymi sesjami użytkowników. Hasła nie są zapisane w repo, .env, GitHub, logach lub rozmowie.

Hasła i identyfikatory kont są w `%LOCALAPPDATA%\StudioLas\qa\chhwfanicscwmfbdcutt\auth.dpapi`, zaszyfrowane Windows DPAPI CurrentUser. Skrypt sprawdza prywatność istniejącego katalogu i nie wymaga zmian globalnej konfiguracji Windows. Hasła są zapisywane przed pierwszym POST. Po każdej odpowiedzi create rodzic atomowo szyfruje identyfikator, dopiero potem potwierdza dziecku możliwość kontynuacji. API key nie jest utrwalany. Sam ciphertext nie jest przenośnym backupem na innego użytkownika lub nowy profil Windows; nie kopiować go do Git ani archiwów projektu.

Przy ponowieniu istniejące konto musi mieć dokładny znany ID z magazynu i potwierdzony adres. Nieznane konto, brak wcześniej zarządzanego ID, niejednoznaczna odpowiedź POST lub brak uprawnień CLI zatrzymują operację bez resetu/rotacji i bez próby obejścia zabezpieczeń. Przy niepewnym POST najpierw sprawdzić stan Auth oraz zaszyfrowany checkpoint; nie wysyłać ponownie w ciemno. Usunięcie projektu nie jest recovery tego skryptu.

## Powtarzalna kolejność kompletnego środowiska

| Etap | Zachowanie przy kolejnym uruchomieniu | Stan teraz |
| --- | --- | --- |
| Cel, Free, koszt, izolacja | Odczyt dokładnego ref/org; bez tworzenia/usuwania zasobów | PASS, 0 USD dodatkowo |
| Schemat | Sprawdzić ledger i katalog; zastosowane M-2 nie jest wykonywane drugi raz | PASS 665/665, 12 wpisów |
| Ustawienia Auth | Reconcile signup OFF, anonymous OFF, confirm email ON, localhost redirect, TOTP Enabled i AAL1 limit ON | PASS |
| Syntetyczne Auth | Powyższy idempotentny skrypt; brak zmiany istniejących haseł/MFA | PASS 3/3 i reused=3 |
| Profile | Istniejący guarded bootstrap, odczyt ról; bez INSERT auth.users | PASS 3/3 |
| R-1 / gate | Powiązano rzeczywiste dowody poprzedniej próby, nowy ref, marker i aktualne odczyty; żadnego nowego teardown | PASS / READY |
| MFA testowego konta | Istniejący e2e_mfa_bootstrap.mjs enroll→challenge→verify po gate; prawdziwy podpisany AAL2 | PASS, czynnik zachowany w DPAPI |
| Usługi | Te same client-access i public-inquiry-ingress z repo, właściwe JWT/origin/redirect; bez nowych modułów | Przygotowane, deployment NOT RUN |
| Kontrolowana skrzynka | Nowe zaproszenie z rzeczywistym odbiorem, bez zastępowania admin-confirm | NOT RUN |
| Testy funkcjonalne | Istniejące Playwright 1.55 i skrypty; jawne wyniki A/B, relogin i wersje | NOT RUN |
| Zakończenie | Global logout sesji, zamknięcie kontekstów i własnych procesów; zachować QA oraz dane/audyt | Nie usuwać środowiska |

Nie należy utożsamiać tworzenia technicznych kont email_confirm=true z odbiorem zaproszenia. To oddzielne kryteria. Ankieta pozostaje inactive; zgoda na syntetyczne testy nie zastępuje wymaganej oceny prywatności. Nie usuwać zatwierdzonych raportów, historii ani audytu dla ponownego uruchomienia. Jeżeli scenariusz wymaga pierwszej publikacji na czystej karcie, istniejący opublikowany stan nie jest świeżym fixture; raportować to jawnie zamiast resetować bazę.

## MFA nie wymaga rutynowego skanowania QR przez właściciela

Istniejący workflow trainer-attention-production.yml ma kolejność **gate → bootstrap temporary MFA → testy → cleanup**. Bootstrap używa prawdziwego enrollment/challenge/verify i sam odmawia modyfikacji istniejącego osobistego czynnika. Automatyczny TOTP w syntetycznym koncie nie jest pominięciem MFA; nie wolno podmieniać JWT ani wyłączyć kontroli AAL2.

Wcześniejszy roboczy runbook wymagał manualnego verified TOTP przed tym bootstrapem, choć sam bootstrap oczekuje świeżego konta bez verified factors. Rozstrzygnięto to zgodnie z istniejącą kolejnością workflow: najpierw rzeczywista weryfikacja odtworzenia środowiska, następnie prawdziwe MFA bootstrapu. Gate i istniejący runner nie zostały zmienione. Sam provisioning nie oznacza MFA PASS; ten PASS pochodzi z późniejszego rzeczywistego challenge/verify i niezależnego odczytu jednego verified TOTP trenera.

Artefakt gate: tmp/acceptance/r1-verified-chhwfanicscwmfbdcutt.json, SHA256 6f2fe2bd38793e927395ab11a089b538dcd7e1cbfb426260e35d6ca238e4a5a1. Zawiera rzeczywiste porównanie starej próby przed/po przerwaniu, potwierdzony teardown poprzednika, odczyt nowego ref, zgodność 665 definicji i nowy Auth baseline 3/3. To nie przeniesienie starego 4/4. Cleanup method był faktycznie przetestowany na poprzedniku; jego weryfikacja nie jest zgodą na usunięcie obecnego QA. Artefakt jawnie zachowuje zakaz dalszego teardown i historię aplikacji.

Po rzeczywistym zamknięciu bramek wrapper może przekazać hasła i zaszyfrowany techniczny czynnik wyłącznie istniejącym runnerom:

```powershell
# Wymagane są prawdziwy run contract i dowody gate; wrapper ich nie fabrykuje.
pwsh -NoProfile -File .\scripts\provision_qa_auth.ps1 -Run mfa-bootstrap
pwsh -NoProfile -File .\scripts\provision_qa_auth.ps1 -Run pwd
pwsh -NoProfile -File .\scripts\provision_qa_auth.ps1 -Run logout
```

Wrapper nigdy nie przekazuje klucza administracyjnego runnerom. TOTP/factor ID utrwala DPAPI poza repo i nie wypisuje surowego stdout bootstrapu (zawiera GitHub mask directive). Istniejący techniczny czynnik wykorzystuje się do kolejnego prawdziwego logowania/challenge zamiast ponownego enrollment; wrapper odmawia ponownego bootstrapu, gdy ma już zarządzany czynnik. Cleanup dotyczy tylko czynnika tego runnera, przez istniejący kontrakt, nigdy osobistego MFA. Przy awarii handoffu pozostaje zaszyfrowany plik do kontrolowanego reconcile; nie kasować czynnika na ślepo.

## Minimalny osobisty udział i następne bramki

1. Logowanie/MFA do platformy Supabase/CLI tylko przy wygaśnięciu uprawnienia albo zmianie zakresu. W tej sesji istniejące logowanie wystarczyło; właściciel nie tworzył nowych haseł/kont.
2. Odbiór rzeczywistego nowego zaproszenia na kontrolowanej skrzynce i osobiste autoryzacje, których nie wolno zastąpić technicznym kontem.
3. Decyzje właściciela/specjalisty dotyczące prywatności ankiety i jawnego wyjątku D-1 od zakazu deploymentu usług wyłącznie nowego QA. Cena usług w obecnym Free pozostaje 0 USD w limitach; bez płatnych dodatków. Nie wykonywać deploymentu bez takiego wyjątku.

Pozostałe czynności techniczne wykonuje agent/runner, z zachowaniem gate. Potwierdzony mismatch fixture attention.client@example.test vs qa.client@example.test usunięto w pięciu istniejących runnerach, przypinając techniczne scenariusze do zatwierdzonego qa.client. Syntax/helper/gate regresje PASS. To nie dowód pełnego zaproszenia: dla rzeczywistej kontrolowanej skrzynki i nowego kontaktu trzeba jawnie ustalić run contract przed pierwszym zapisem karty. Nie tworzyć zastępczej historii PWD/Guidance na czystym c720 tylko po to, aby uzyskać częściowy PASS przed tą ścieżką. Po odbiorze nowego zaproszenia baseline Auth może zawierać dodatkowe konto — wtedy początkowy bootstrap celowo odmawia zamiast kasować lub przejmować je.

## Walidacja, ograniczenia i rollback

Rzeczywisty provisioning/idempotencja/profile, MFA challenge/verify, global logout oraz lokalne testy: PASS. Pełny E2E i nowe CI: NOT RUN. Nie przeniesiono historycznego 4/4; status READY wynika z własnych rzeczywistych dowodów aktualnego środowiska. Lokalny HEAD nadal 60b166789274333a882fba24fb62c1e07f7ba85e, bez commitu/push, merge, migracji w tej fazie, deploymentu, kosztów lub usunięcia QA.

Rollback kodu to przegląd i cofnięcie wyłącznie nowych plików provisioningu/testu/kroku CI, bez naruszania wcześniejszych lokalnych zmian. Nie usuwać utworzonych kont ani magazynu, bo zawiera jedyne znane hasła; nie resetować ich jako sposobu cofnięcia skryptu. Nowy projekt pozostaje celem odbioru.

Źródła: [oficjalne createUser](https://supabase.com/docs/reference/javascript/auth-admin-createuser), [Auth Admin listUsers](https://supabase.com/docs/reference/javascript/auth-admin-listusers), [zasady kluczy backendowych](https://supabase.com/docs/guides/getting-started/api-keys), [TOTP enrollment/verify](https://supabase.com/docs/guides/auth/auth-mfa/totp). Implementacja używa oficjalnych endpointów Auth bez nowego frameworka lub zależności npm.
