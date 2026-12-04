# Odbiór funkcjonalny QA — 01.12.2026

**Aktualizacja 02.12.2026:** [końcowe poprawki, dodatkowe SQL i rzeczywisty recovery klienta PASS](QA_FINAL_ACCEPTANCE_CORRECTION_20261202.md). Poniższe NOT RUN dla recovery opisuje wcześniejszy etap; pozostaje otwarta ankieta i jej kwalifikowana bramka prywatności.

Status: **odbiór częściowy, bez deklaracji Functional Complete**. Wyłącznie studio-las-acceptance-20261201-r2 / **chhwfanicscwmfbdcutt**, localhost 127.0.0.1:8790, dane procesu fikcyjne. Kontrolowany adres skrzynki podał prywatnie właściciel; nie jest częścią dowodów. Zachować obecne QA, konta, MFA i historię.

## Kandydat i rzeczywisty zakres

Branch lokalny `codex/combined-acceptance-20261130`, baza dowodów kodu **60b166789274333a882fba24fb62c1e07f7ba85e** plus zweryfikowane poprawki. Właściciel autoryzował commit/push ograniczonego closeout do Draft [PR #122](https://github.com/trenermedycznywarszawa/studio-las-v15/pull/122), bez merge; baza main 5c2dd6e8f13c155f414e751fd7e66ccc793f57a7. Końcowy SHA jest head_sha PR i commitem zawierającym ten dokument. [Hashy źródeł i dowody](evidence/20261201/closeout-evidence-binding.json) wiążą wcześniejsze rzeczywiste wykonanie z kandydatem; [instrukcja Antigravity](QA_ANTIGRAVITY_HANDOFF_20261201.md) określa niezależny odbiór. Nie deklarujemy powtórnego pełnego E2E na nowym SHA.

Główna karta **233ffac3-fc15-4d6c-b070-afee42b20cc7** powstała ze zgłoszenia **eed1573d-1916-4e11-87c9-ba7249821e92** przez rzeczywistą kwalifikację i jawną konwersję UI. Nowe zaproszenie dotarło na kontrolowaną skrzynkę. Nie zastępowano tej ścieżki kontem technicznym, admin-confirm ani administracyjnym hasłem. Szczegóły pierwszej aktywacji opisuje [diagnoza zaproszenia](QA_INVITATION_LOGIN_DIAGNOSIS_20261201.md).

## Przebieg A

| Kryterium | Wynik i granica dowodu |
| --- | --- |
| Kontakt → kwalifikacja → czysta karta → nowe zaproszenie | PASS, wcześniejsze rzeczywiste UI/HTTP i odbiór wiadomości; nie powtarzano. |
| Potwierdzenie adresu i ustanowienie hasła | PASS, zdarzenia Auth user_signedup oraz user_updated_password; bez odczytu hasła. Zgłoszenie pominięcia formularza NOT REPRODUCED. |
| Świeże logowanie klienta hasłem | PASS: login_method=password, grant_type=password, 12:29:45.092667 UTC; panel odczytano w osobnej karcie QA. |
| Ankieta v3.3 | **NOT RUN**, nadal inactive; rzeczywista odmowa przypisania 400/22023 PASS, assignments=0. |
| PWD → decyzja → szkic → zatwierdzenie → publikacja Guidance | PASS, rzeczywiste UI trenera AAL2. Osobna decyzja odraczająca blokuje start, późniejsza decyzja dopuszcza. Brak PWD blokuje zapis 400/23514. Klient nie widział szkicu ani zatwierdzonego, nieopublikowanego materiału. |
| Odpowiedź → pytanie → uwaga/kontakt trenera | PASS, rzeczywiste UI klienta i trenera. Otworzenie kontekstu nie zamyka pytania; jawne domknięcie zachowuje historię. Oryginalna odpowiedź pozostaje bez zmian. |
| Kolejna decyzja → Review → raport → odbiór | PASS technicznego scenariusza fikcyjnego. Jawna decyzja continue_1_to_1, prywatny Review, cztery rzeczywiste źródła raportu, osobne zatwierdzenie i publikacja. Klient widzi wyłącznie opublikowany materiał. To nie dowód upływu 12 tygodni ani skuteczności klinicznej. |
| Trwałość po odświeżeniu i przywróceniu dostępu | PASS: pierwotna odpowiedź, pytanie i opublikowany raport nadal widoczne w UI; prywatne interpretacje PWD/raportu i notatka kontaktu niewidoczne. |
| Dane głównej karty po świeżym password login wykonanym już po zapisach | **PASS** — właściciel wylogował się i zalogował ponownie. Auth: 13:24:25.514830 UTC / 14:24 CET, grant_type=password, status=200, login_method=password. Rzeczywisty panel zachował tę samą odpowiedź, jedno pytanie i opublikowany raport. Identyfikatory i daty zapisów w bazie bez zmian. [Dowód](evidence/20261201/owner-post-login-persistence.json). |

Główna Guidance `1fb7a019-9edd-4db4-a471-d7e50f4b33d8`, odpowiedź `eb5b09f6-0aa3-41e6-a6d7-62f1b3acc9e0`, pytanie `0604f3cb-de0b-4679-931f-75ca029f2c9f`, raport `4bbb382d-ae31-4d42-9028-81bae1d1b595`. [Sanityzowany ślad etapów](evidence/20261201/owner-process.json), [obserwacje UI](evidence/20261201/owner-client-ui.json).

## Przebieg B i odzyskanie

| Kryterium | Wynik |
| --- | --- |
| Rzeczywiste RLS/AAL1/AAL2 nowego ref | PASS 4/4 z fazy D-1, podpisane JWT i prawdziwy TOTP; nie przenoszono starego PASS i nie powtarzano bez zmiany kontraktu. |
| Obcy klienci i trener AAL1 względem głównej karty | PASS: publikacja 403/42501, obce plany i prywatne reviews przez REST 200 z pustą listą. Są to rzeczywiste żądania API, nie wyłącznie asercje UI. |
| Cofnięcie dostępu | PASS: client-access z UI trenera 200/revoked; istniejąca sesja klienta po odświeżeniu wyświetla odmowę bez materiału. |
| Przywrócenie istniejącego dostępu | PASS: istniejący client-access przez rzeczywisty JWT AAL2, active, existingAuthAccount=true, invitationSent=false. Operacja przywrócenia była API; UI potwierdził odzyskanie wcześniejszych danych. Bez resetowania hasła lub nowej wiadomości. |
| R-1 odtworzenia środowiska | PASS z własnych wcześniejszych dowodów nowego ref; artefakt gate SHA256 6f2fe2bd38793e927395ab11a089b538dcd7e1cbfb426260e35d6ca238e4a5a1. Obecnego środowiska nie usuwano. |
| Rzeczywisty zapis z utraconą odpowiedzią HTTP | PASS na technicznej karcie c720: serwer 200 i zapis nowego zdarzenia, celowo przerwana odpowiedź, UI odzyskuje wynik; równoległe ponowienia zachowują jeden identyczny event. [Dowód](evidence/20261201/contact-lost-ack.json). |
| Pytania po ponownym logowaniu technicznego klienta | PASS, istniejący runner wykonał logout/password login i odczytał własne pytania. Nie jest to zastępstwo końcowego loginu głównej karty. |
| Sprzątanie sesji | PASS: global logout trzech zarządzanych kont, niezależny SQL managed_sessions=0, verified TOTP=1. Po końcowym osobistym logout/login: managed_sessions=0, owner_client_sessions=1. Pozostawiono otwarty panel klienta; wcześniejsza druga sesja nie pozostała w Auth. |

Techniczna karta **c7200000-0000-4000-8000-000000000001** służy wyłącznie istniejącym regresjom PWD/kontaktu. Zwykły INSERT przez trenera RLS odmówił 403/42501 — nie zmieniano uprawnień. Ograniczony administracyjny seed fixture [qa_c720_recovery_seed.sql](../../supabase/tests/qa_c720_recovery_seed.sql), SHA256 f99063d2d5be07574bbd4c7adb6d487330df7545a32a7f630e6fbfdde7f7d1b4, utworzył tylko tę fikcyjną kartę w transakcji po sprawdzeniu dokładnego baseline. Pełny rekord głównej karty przed/po identyczny. Potem zwykły client-access powiązał istniejące konto qa.client, bez nowego maila. **Przygotowanie fixture nie jest pozytywnym testem RLS tworzenia klienta ani dowodem odbioru zaproszenia.**

Runner kontaktu początkowo zakończył się FAIL w zabezpieczeniu screenshotu po wykonanym zapisie. Po naprawie helpera wznowiono dokładny, sprawdzony checkpoint bez resetu danych. Końcowy wynik to **resumed PASS**, nie czysty pełny przebieg od początku. Nowa próba utraty odpowiedzi dotyczyła nowego zdarzenia `993c05dd-010e-449d-8a38-2aaa7be65e7e`; nie skopiowano historycznego statusu. [Wynik kontaktu](evidence/20261201/contact-resumed.json), [PWD](evidence/20261201/c720-pwd.json).

## Poprawki i walidacja

- Potwierdzony błąd aplikacji: lokalny redirect password recovery odrzucał prawidłowe HTTP QA. Wyjątek ograniczono do dokładnego trybu/ref/backendu/origin/root; obce cele nadal odmawiają. Regresje native i mockowany Browser invite/password/reload/logout/login PASS. **Rzeczywistego maila recovery nie wysyłano — NOT RUN.**
- Closeout: usunięto pełnostronicowe zrzuty i surowe diagnostyki z awaryjnych gałęzi trzech runnerów. Rzeczywiste dodatnie ścieżki oraz cleanup bez zmian; testuje się wyłącznie zmienione gałęzie lokalnymi atrapami. Test prywatności błędów i safety gate PASS.
- Poprawki runnerów: jednoznaczny selector summary PWD; screenshot wyłącznie fikcyjnej kolejki z walidacją nazw zamiast liczby opcji selektora; ścisłe wznowienie kontaktu po zapisie; sanityzowane błędy. Test odmawiający obcej karty w screenshotach PASS. Bez przebudowy produktu.
- Końcowe lokalne regresje Node: **54/54 PASS**, oddzielny wcześniej wykonany Guidance Browser/security PASS z niezmienionym runnerem. Native kontrakty nie są rzeczywistą regresją SQL. **Lokalny SQL 01B i pięć pozostałych przygotowanych regresji: PASS**, z istniejącego wykonania na tych samych wejściach SQL. Nie uruchamiano ich ponownie; bramkę PWD sprawdzono także na rzeczywistym backendzie i UI.
- Korekta wcześniejszego raportowania: oznaczenie lokalnego SQL 01B jako NOT RUN było błędne. Zachowane `output/qa-unblock-approved-20261130/local-sql-result.json` i sześć logów potwierdzają 64 migracje oraz 6/6 PASS na PostgreSQL 17.10. HEAD 60b1667, niezmienione migracje i dwa nieedytowane testy potwierdzono przez Git; SHA256 czterech poprawionych fixture odpowiadają obecnym plikom. Po ROLLBACK Auth/clients/plans=0, template inactive, własny serwer zatrzymany. [Zestawienie i hashe](evidence/20261201/local-sql-reconciled.json). To **lokalny harness Auth/Storage i symulowane claims**, bez prawdziwych usług Auth/SMTP. Nie wykonywano SQL z INSERT auth.users na Supabase. Nie deklarujemy wykonania wszystkich innych plików SQL z repo, w tym odrębnego `20260831091634_atomic_pwd_workflow.sql` wymagającego innych fixture. Nie tworzono ani nie uruchamiano kolejnego środowiska.

- CI dokładnego opublikowanego 60b1667: cztery workflow PASS, rzeczywiste Guidance zostało wykonane. **CI closeout musi zostać wykonane dla nowego head_sha**; wyniki i linki będą w metadanych PR #122 oraz końcowym raporcie. Wyników wcześniejszego SHA nie przenosi się na nowy.
- Odczyt końcowy 13:16 UTC: Auth=4, profiles=4, clients=2, active links=2, 34/34 RLS, 103 polityki, 12 migracji, Storage=0, główna karta events=2 i published reports=1, assignments=0, active questionnaire templates=0. Wcześniejsze M-2: 665/665 definicji zgodne. Teraz bez nowego DDL/migracji. [Odczyt](evidence/20261201/e2e-final-readback.json), [wynik Node](evidence/20261201/node-regressions.json).

## Zamknięte kryterium, pozostałe warunki i rollback

1. **Zamknięte PASS:** osobisty logout/login po zapisach i odczyt tej samej odpowiedzi, pytania i raportu. Nie wymaga dalszego udziału właściciela ani powtórki kont/MFA. Pełna droga bez ankiety została potwierdzona w opisanym zakresie; ankieta pozostaje oddzielną otwartą bramką.
2. Kwalifikowana decyzja prywatności dla dokładnej v3.3, wyłącznie fikcyjnych danych i tego QA. Podstawa: [obowiązujący handoff](ISOLATED_QA_AUTH_HANDOFF_20261116.md) wymaga qualified legal/privacy review i zakazuje cichej aktywacji. Zgoda właściciela na techniczny test Q-1 nie zastępuje tej oceny. Wskazać pisemny zakres dopuszczenia przez uprawnionego recenzenta oraz właściciela albo utrzymać inactive. Do tego czasu pełna droga A z ankietą NOT RUN; nie powtarzać odmowy bez zmiany warunków.
3. Commit/push ograniczonego closeout i niemutujące CI zostały autoryzowane. Wynik należy odczytać z PR #122 dla dokładnego końcowego head_sha; samo zapisanie dokumentu nie nadaje CI PASS. Wcześniejsze PR-y pozostają otwarte do niezależnego potwierdzenia pełnego pokrycia. Bez merge i deploymentu.

Rollback kodu: zachować archiwum/diff i cofnąć wyłącznie wskazane lokalne poprawki po przeglądzie. Po zapisanych publikacjach nie usuwać historii, kont, DPAPI, TOTP ani projektu jako „rollbacku testu”. Zatrzymanie własnego preview nie zmienia usług. D-1 dotyczy tylko dwóch usług QA; bez automatycznego redeploy lub usuwania. Produkcja, staging, historyczne QA i dowody #114 pozostały bez zmian. Brak dodatkowych kosztów, nowych zasobów, merge lub deploymentu produkcji.
