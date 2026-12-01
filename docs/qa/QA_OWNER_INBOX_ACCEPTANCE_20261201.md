# Odbiór rzeczywistego zaproszenia na kontrolowaną skrzynkę QA

**Aktualny odbiór:** rzeczywisty password login i droga głównej karty PWD → Guidance → odpowiedź → pytanie → kontakt → Review → opublikowany raport PASS w zakresie bez ankiety. RLS/AAL2 i utrata odpowiedzi po zapisie PASS, Node 54/54 PASS, sesje trzech kont technicznych=0. Trwałość odpowiedzi, pytania i raportu po świeżym logowaniu głównego klienta PASS. Lokalny SQL 01B i 5 regresji PASS z istniejących zgodnych źródeł; bez powtórki. Ankieta inactive; pełna droga A z ankietą NOT RUN. Closeout commit/push zatwierdzony; CI sprawdzić dla końcowego head_sha PR #122. [Bieżące dowody, ograniczenia i następny krok](QA_E2E_ACCEPTANCE_20261201.md).

## Historia wcześniejszych etapów

Poniższe stany i listy czynności dotyczą wcześniejszych punktów odbioru; nie są aktualną instrukcją resetowania kont, MFA lub QA.

**Aktualizacja po przyjęciu zaproszenia:** odbiór wiadomości i potwierdzenie adresu PASS, backendowy user_updated_password PASS, sessions=1. Zgłoszenie pominięcia formularza NOT REPRODUCED; świeży password login nadal NOT RUN. Naprawiono osobny błąd HTTP redirect recovery wyłącznie obecnego QA. [Dokładna diagnoza i dowody](QA_INVITATION_LOGIN_DIAGNOSIS_20261201.md). Poniższe NOT RUN opisuje wcześniejszy handoff.


**Aktualny etap:** kontakt, kwalifikacja UI, czysta karta i wysłanie nowego zaproszenia **PASS**. Odbiór wiadomości, aktywacja, logowanie i dalsza droga klienta **NOT RUN**. Ankieta v3.3 nadal inactive. Nie deklarujemy Functional Complete.

## Tożsamość i granice

- Projekt: **chhwfanicscwmfbdcutt / studio-las-acceptance-20261201-r2**, Studio Las Free. Zachować obecne QA. Dodatkowy koszt 0 USD, bez płatnego SMTP/addonów.
- Właściciel wybrał swoją odbieraną skrzynkę Supabase, wpisał adres prywatnie w lokalnym formularzu QA, zaznaczył zgodę i wysłał formularz. Ekran potwierdził „Dziękuję. Mam Twój kontakt.”. Adres nie jest częścią repozytorium lub dowodu.
- Zgłoszenie: `eed1573d-1916-4e11-87c9-ba7249821e92`, request key `93819372-ce7f-4ae6-b57c-a7dfd0cf9935`, nazwa **QA zaproszenie · dane fikcyjne**. Osobne od technicznego kontaktu D-1. Brak rzeczywistych danych zdrowotnych.
- Konwersja nadała kartę **233ffac3-fc15-4d6c-b070-afee42b20cc7**. Nie podmieniono UUID na c720. Istniejące runnery i cleanup c720 pozostają przypięte do pierwotnego zakresu i nie są dowodem odbioru tej karty.
- Nowy runner jest przypięty literalnie do dokładnego projektu, zgłoszenia i request key, sprawdza fikcyjną nazwę, źródło public_first_contact/first-contact-v1, zgodność adresu karty z prywatnie zgłoszonym adresem i relację inquiry→client. Nie przyjmuje dowolnego ID/adresu z parametrów. Obowiązuje wcześniejszy fail-closed gate środowiska; jego allowlisty nie zmieniono. To dodatkowy, osobno autoryzowany przez właściciela zakres onboarding, bez użycia cleanup c720 do tej karty.
- Przeglądarka runnera odmawia żądań poza dokładnym QA i localhost przed ich wysłaniem. Rzeczywiste logowanie trenera i TOTP przez istniejący helper; żadnego admin key do danych aplikacji. Brak screenshotów lub trace zawierających adres. Pozostałe fikcyjne karty/dane nie są usuwane.

## Wykonane

| Etap | Wynik | Dowód |
| --- | --- | --- |
| Nowy kontakt | PASS | UI właściciela oraz niezależny odczyt nowego zgłoszenia, consent przez istniejący formularz. |
| Kwalifikacja | PASS UI | Zgłoszenia → Kontakt w toku → jawna decyzja PWD z wyłącznie fikcyjnym uzasadnieniem. To scenariusz oprogramowania, nie ocena rzeczywistej osoby. |
| Decyzja bez konwersji | PASS | Nadal 0 klientów; sam zapis decyzji nie tworzył karty. |
| Osobna konwersja | PASS UI + RPC | Jawne potwierdzenie „Utwórz klienta do pierwszej wizyty diagnostycznej”; karta powiązana z dokładnym zgłoszeniem. |
| Bezpieczne ponowienie | PASS | convert_inquiry_to_pwd_client zwraca alreadyConverted=true i ten sam clientId. |
| Czysta karta | PASS | 0 sessions, home_plans, reports, questionnaire_assignments; konwersja nie utworzyła historii ani konta. |
| Nowe zaproszenie | PASS UI + HTTP | Istniejące tools/client-access-admin.html, rzeczywiste AAL2 → client-access: 200, active, invitationSent=true, existingAuthAccount=false. Nie użyto generateLink/admin-confirm. |
| Niezależny odczyt | PASS | Auth=4, invited accounts=1, clients=1, active link tej karty=1, sessions=0, czysta historia=0, v3.3 active=false. Bez odczytu adresów/kluczy do dowodu. |
| Cleanup trenera | PASS | Global logout przez Auth; browser zamknięty. Zarządzany TOTP zachowany. |
| Odbiór i aktywacja | NOT RUN | Wymaga otwarcia rzeczywiście odebranej wiadomości i osobistego ustawienia hasła QA. |
| Pełny proces klienta | NOT RUN | Kontynuować po aktywacji; odcinek ankiety pozostaje zablokowany właściwą bramką prywatności. |

[Sanityzowany przebieg](evidence/20261201/owner-inbox-onboarding.json).

Pierwszy przebieg zatrzymał się na synchronizacji po zmianie statusu kontaktu. Niezależny odczyt potwierdził decisions=0, clients=0, Auth=3, brak zaproszenia i sessions=0. Dodano oczekiwanie na zakończony rerender statusu; drugi przebieg nie powtórzył niepewnego zapisu i przeszedł do wysłania zaproszenia. Nie zmieniano produktu, RLS lub modelu danych.

## Procedura wznowienia i odbioru

1. Nie ponawiać wysyłki. invitationSent=true jest zapisane; nie jest to dowód odbioru wiadomości. W razie niepewnej odpowiedzi HTTP najpierw sprawdzić Auth/link i checkpoint, bez ślepego ponowienia. Istniejący link bez zapisanego dowodu wysyłki zatrzymuje runner do reconcile.
2. Właściciel otwiera otrzymane zaproszenie na swoim komputerze. Docelowy adres aplikacji ma być `http://127.0.0.1:8790/`. Tylko nowy QA; hasło inne od używanych w innych usługach. Nie wklejać linku, tokenów lub hasła w rozmowie. Ustawienie hasła jest osobistym etapem autoryzacji.
3. Po ekranie klienta pozostawić sesję otwartą i oddać sterowanie. Nie potrzeba ponownego tworzenia trzech kont ani enrollment MFA trenera. Weryfikować użytkownika po stronie Auth/relacji, bez eksportu jego hasła lub sesji.
4. Kontynuować ograniczony do tej karty proces PWD/Guidance/odpowiedź/pytanie/uwaga trenera/kolejna decyzja/Review/raport i odczyty po ponownym logowaniu. Do czasu spójnego jawnego kontraktu nie uruchamiać runnerów c720 na nowym UUID ani nie fałszować artefaktu gate. Ankiety nie aktywować w celu otrzymania PASS.
5. Domyślny provisioning trzech kont ma teraz prawo odmówić z powodu czwartego, zaproszonego konta. To ochrona przed przejęciem/resetem konta, nie polecenie jego usunięcia. Tryby -Run używają wyłącznie zachowanych poświadczeń technicznego trenera.

Źródłowy HEAD `60b166789274333a882fba24fb62c1e07f7ba85e`, branch `codex/combined-acceptance-20261130` plus lokalne zmiany. Draft PR #122 bez nowego commitu/push; nowe CI NOT RUN. Dopisano runner scripts/e2e_qa_onboarding_prepare.mjs, tryb -Run onboarding i składnię do istniejącego lokalnego workflow CI. Bez nowego frameworka, deploymentu, migracji lub zmian produkcji.

Rollback: cofnąć tylko lokalny kod testu po przeglądzie diff; zachować QA, kartę, historię decyzji, konto, MFA, audyt i dowody. Cofnięcie dostępu, jeżeli będzie potrzebne jako test, wyłącznie przez istniejący kontrakt i dla tej karty, z zaplanowanym przywróceniem; nie usuwać konta lub projektu.
