# Otwarte bramki po rzeczywistym RLS/AAL2 4/4 PASS

**Aktualny odbiór:** rzeczywisty password login i droga głównej karty PWD → Guidance → odpowiedź → pytanie → kontakt → Review → opublikowany raport PASS w zakresie bez ankiety. RLS/AAL2 i utrata odpowiedzi po zapisie PASS, Node 54/54 PASS, sesje trzech kont technicznych=0. Trwałość odpowiedzi, pytania i raportu po świeżym logowaniu głównego klienta PASS. Lokalny SQL 01B i 5 regresji PASS z istniejących zgodnych źródeł; bez powtórki. Ankieta inactive; pełna droga A z ankietą NOT RUN. Closeout commit/push zatwierdzony; CI sprawdzić dla końcowego head_sha PR #122. [Bieżące dowody, ograniczenia i następny krok](QA_E2E_ACCEPTANCE_20261201.md).

## Historia wcześniejszych etapów

Poniższe stany i listy czynności dotyczą wcześniejszych punktów odbioru; nie są aktualną instrukcją resetowania kont, MFA lub QA.
## Obowiązujący stan po D-1, 01.12.2026

**Aktualny cel: chhwfanicscwmfbdcutt, zachować QA.** D-1 wykonane wyłącznie dla client-access/public-inquiry-ingress; rzeczywiste HTTP 17/17 PASS. Nowy ref uzyskał własne Browser RLS/AAL2 **4/4 PASS**, automatycznie, signed JWT/TOTP; nie przeniesiono wcześniejszego wyniku. Cleanup PASS: sessions=0, clients/client_users=0, TOTP zachowany, fikcyjny kontakt=1. R-1 środowiska RECOVERY_VERIFIED. Ankieta v3.3 inactive; pełny proces i odbiór zaproszenia jeszcze NOT RUN. Dodatkowy koszt 0 USD. [Aktualny raport, dowody i dalsze kroki](QA_D1_SERVICES_20261201.md).

## Historia wcześniejszych etapów — stany poniżej nie opisują bieżącego QA


**Obecnie:** konta/profile i automatyczny signed AAL2 wykonane, global logout PASS; R-1 gate READY, obecnego QA nie usuwać. Następna decyzja D-1 dotyczy wyłącznie istniejących usług client-access/public-inquiry-ingress w **chhwfanicscwmfbdcutt**. Bramka prywatności ankiety i rzeczywisty odbiór nowego zaproszenia pozostają osobne. [Aktualny wynik i trwała procedura](QA_AUTH_AUTOMATION_20261201.md). Starsze wzmianki o ręcznym tworzeniu kont/MFA i NOT RUN tych etapów są historyczne.

**Aktualizacja M-2:** autoryzowany schemat nowego ref chhwfanicscwmfbdcutt wykonany: 665/665 definicji, 34/34 RLS, 103 polityki, inactive ankiety. Najbliższy etap: trzy nowe syntetyczne konta, bootstrap profili i prawdziwe MFA; następnie rzeczywista walidacja nowego ref i pozostałe bramki usług. [Wynik M-2](QA_M2_COMPLETED_20261201.md). D-1 nadal wymaga osobnego wyjątku od zakazu deploymentu.

Status 01.12.2026: **R-1 autoryzowane warunkowo przez właściciela** dla usunięcia wyłącznie uhyfveogzoheetrpusyk i utworzenia studio-las-acceptance-20261201-r2 za 0 USD. Wykonanie wymaga wszystkich preconditions i dowodów opisanych w [powtarzalnym runbooku](QA_DISPOSABLE_RECOVERY_RUNBOOK.md). DDL następcy i deployment usług nadal wymagają osobnych zgód. Nie przenosić statusu VERIFIED na nowy ref.

**Wykonano:** próba PWD/szkic, kontrolowane przerwanie, porównanie odczytów, teardown wyłącznie uhyfveogzoheetrpusyk i utworzenie pustego następcy **chhwfanicscwmfbdcutt** — PASS w tym zakresie. Pełny RECOVERY_VERIFIED nadal NOT RUN do odtworzenia schematu/Auth/konfiguracji. Najbliższa konkretna decyzja: [M-2 dla nowego ref](QA_R2_MIGRATIONS_APPROVAL_20261201.md). Poniższy plan R-1 zachowany jako procedura; nie wykonywać ponownie usunięcia historycznego ref.

## R-1 — rzeczywiste przerwanie i odtworzenie disposable QA

**Operacja do osobnej zgody:** kontrolowany syntetyczny bootstrap w obecnym QA, przerwanie przed zakończeniem, zachowanie dowodu, następnie nieodwracalny teardown **wyłącznie `uhyfveogzoheetrpusyk / studio-las-acceptance-20261130`** i odtworzenie nowego pustego Free następcy `studio-las-acceptance-20261201-r2` w Studio Las `kbdoatopmtvxfvgdjcmt`, eu-west-1. Nowy ref zostanie zwrócony przez utworzenie i jednoznacznie sprawdzony przed jakąkolwiek migracją/konfiguracją. Nie wskazywać produkcji `ufcumhbnuyernuwepcij`, starego QA `yipsjvbgxdmdicijxcph` ani stagingu `ulauyoqjoetjqktegeuq`.

Podstawa bramki: [istniejący protokół](QA_UNBLOCK_ACCEPTANCE_PLAN_20261130.md) wymaga: „Destrukcja wymaga jawnego potwierdzenia dokładnego nowego ref”. M-1 autoryzowało dokładny pakiet do obecnego ref, **nie** usunięcie projektu ani automatyczne przeniesienie zgody M-1 na inny ref.

Kolejność po właściwej zgodzie:

1. Zachować udokumentowane 4/4, hashe wykonanej wersji, stan po cleanup i definicje/migracje. Nie eksportować haseł, tokenów ani TOTP. Potwierdzić brak rzeczywistych danych i zachowanie starego QA/dowodów #114.
2. Na obecnym ref jawnie syntetyczny run-marker `ATTENTION-20261201-RECOVERY-01`, kontrolowana czysta karta i szkic, bez publikacji. Operacje procesowe wyłącznie wspieranymi kontraktami, z prawdziwym MFA trenera; bez fałszywych claims, wyłączenia RLS/MFA lub aktywacji ankiety. To odrębnie zatwierdzona próba bootstrap/recovery, nie pełne E2E poza gate.
3. Przerwać własny proces QA przed końcem przebiegu, zapisać etap/czas/identyfikatory, odczytowo ustalić rzeczywisty zapis. Nie ponawiać niepewnego zapisu.
4. Po jednoznacznym potwierdzeniu zgody dotyczącej powyższego ref użyć wspieranej operacji teardown. Pomoc zainstalowanego CLI potwierdza składnię `supabase projects delete uhyfveogzoheetrpusyk`; **komendy nie wykonano**. Nie usuwać pojedynczych opublikowanych historii, audytu lub nieznanych kart w celu obejścia recovery.
5. Odczytowo potwierdzić brak celu próby, utworzyć następcę Free, sprawdzić nazwę/org/region/nowy ref/ACTIVE_HEALTHY oraz Auth=0/public tables=0/Storage objects=0. Ponownie potwierdzić koszt 0 USD. Brak płatnych dodatków/branchingu/upgrade.
6. Odtworzyć te same repozytoryjne źródła i konfigurację, z nowym jednoznacznym przypięciem celu. Manifest 64 plików (63 wykonywalne + placeholder), zamrożony HEAD `60b166789274333a882fba24fb62c1e07f7ba85e`; M-1 opisuje 52 końcowe źródła i zatwierdzone granice transakcji/preconditions. Każdy nowy payload i docelowy ref przed DDL trzeba zweryfikować i uzyskać właściwą zgodę; nie traktować poprzedniego M-1 dla innego ref jako wystarczającego. Ankieta końcowo inactive.
7. Auth tworzyć wyłącznie Dashboard/Admin API; MFA zwykłym enrollment/challenge/verify. Stare konta i TOTP zostaną utracone z usuwanym disposable projektem i wymagają nowego przygotowania w następcy. Nie kopiować auth.users/encrypted_password ani MFA secrets przez SQL.
8. Odczytowo potwierdzić czysty końcowy cel i powiązać marker, przerwanie, teardown, odtworzenie, źródła oraz nowy ref. Dopiero na podstawie rzeczywistych dowodów wygenerować artefakt gate. Uzgodnić ścisły run contract/fixture tożsamości, c720 UUID i odbieranej skrzynki dla istniejących skryptów; nie poszerzać allowlist lub fałszować VERIFIED.

**Koszt:** planowany dodatkowy jednorazowy 0 USD, miesięczny 0 USD wyłącznie w Free i limitach; get_cost dla wskazanej organizacji ponownie zwróciło amount=0. Przy jakiejkolwiek wymaganej płatności STOP. [Cennik](https://supabase.com/pricing).

**Ryzyko i odzyskanie:** usunięcie obecnego nowego QA jest nieodwracalne i usuwa jego syntetyczne Auth/MFA oraz dane. Odtwarzamy czysty następny cel, nie deklarujemy odzyskania skasowanych fikcyjnych danych. Kopie dowodów/kodu pozostają lokalnie i w dokumentacji. W razie niepowodzenia utworzenia następcy wolny slot pozwala przywrócić stare QA; nie usuwać i nie resetować starego QA. Po całym odbiorze przywrócić stare QA zgodnie z protokołem.

**Minimalny udział właściciela:** odrębna zgoda na dokładny ref teardown, prywatne logowanie/TOTP próby oraz przygotowanie nowych kont/MFA następcy. Nie przesyłać sekretów w rozmowie.

## D-1 — istniejące usługi zaproszenia i kontaktu w finalnym QA

Odczyt Supabase potwierdził **0 Edge Functions** w obecnym nowym QA. Samo odtworzenie SQL nie uruchamia usług ingressu ani wysyłania zaproszeń. Przy obowiązującym „bez deploymentu” ich wdrożenia nie wykonano. Potrzebny jest wyraźny wyjątek ograniczony do istniejących usług **finalnego, jednoznacznie zweryfikowanego QA po R-1**, bez deploymentu aplikacji i bez zmian produkcji.

Przygotowany zakres (same istniejące pliki repo, bez nowych modułów):

| Funkcja | Źródło i SHA256 | JWT |
| --- | --- | --- |
| client-access | `supabase/functions/client-access/index.ts`, `a807cd8c6d44a9bc1c0f4abf52a27ac6098be388e19ae0f23c50d32f85043d4b` | verify_jwt=true oraz istniejąca weryfikacja użytkownika/trenera/MFA wewnątrz kontraktu |
| public-inquiry-ingress | `supabase/functions/public-inquiry-ingress/index.ts`, `0e6f14c6181d73e05e550fb4c785a534a5245622ee51128e7e89d7259b742714` | istniejący publiczny ingress, verify_jwt=false; walidacja payloadu/zgody/origin/rate limit bez osłabienia |

Konfiguracja client-access: `STUDIO_LAS_ALLOWED_ORIGINS=http://127.0.0.1:8790` oraz `STUDIO_LAS_CLIENT_REDIRECT_URL=http://127.0.0.1:8790/`. Wspierane narzędzie deploy_edge_function i CLI `supabase secrets set --project-ref <ZWERYFIKOWANY_QA_REF>` wyłącznie do finalnego QA. Domyślne klucze usług pozostają po stronie Supabase; nie kopiować ich do aplikacji/logów/GitHub. Bez zmiany RLS, MFA, public signup OFF i confirm-email ON. Publiczny ingress ma repozytoryjny zbiór dozwolonych originów; nie zmieniać go ani modelu danych bez osobnego potwierdzonego powodu.

Źródło ingressu wysyła zewnętrzne powiadomienie trenera wyłącznie przy kanonicznym produkcyjnym SUPABASE_URL. QA musi mieć własny SUPABASE_URL; nie uruchamiać funkcji z konfiguracją produkcyjną. Nigdy nie wdrażać tego payloadu do produkcji/starego QA.

**Koszt:** 0 USD jednorazowo / 0 USD miesięcznie w istniejącym Free, bez płatnego SMTP/addonów. Przed zastosowaniem sprawdzić limity i koszt właściwej organizacji; żądanie opłaty blokuje operację. Publiczny endpoint ingressu zacznie przyjmować poprawne żądania w QA — to faktyczny skutek deploymentu. Cofnięcie: zatrzymać finalne QA lub cofnąć tylko jego funkcje/konfigurację; bez fallbacku na produkcję. Nie ma obecnie poprzedniej wersji funkcji w tym nowym QA do deklarowania rollbacku wersji.

**Minimalny udział właściciela:** wyraźna zgoda na ten ograniczony wyjątek deploymentu po ustaleniu finalnego ref/payloadu oraz odbiór nowego zaproszenia w kontrolowanej skrzynce. Domyślny SMTP wysyła tylko do adresów zespołu; admin-confirm/generateLink nie są dowodem odebranej wiadomości. Właściwy adres trzymać prywatnie poza Git. Jeśli potrzebny płatny SMTP — osobna wycena i zgoda.

## Bramka ankiety — bez nowej próby aktywacji

Q-1 autoryzuje techniczny test fikcyjny, lecz nie zastępuje kwalifikowanej oceny prywatności. Repozytoryjny kontrakt v3.3 wymaga inactive, gdy ta bramka jest otwarta. Aktywacja i pełny odcinek ankiety pozostają NOT RUN. Zachować dowód skutecznej odmowy, kontynuować pozostałe dozwolone kryteria, nie ponawiać zakończonego audytu semantyki KEEP.
