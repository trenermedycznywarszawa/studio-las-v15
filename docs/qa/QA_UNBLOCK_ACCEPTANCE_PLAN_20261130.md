# Odblokowanie QA i wspólny odbiór — 30.11.2026

Status: procedura przygotowana; operacje chmurowe, publikacja wspólnego kandydata
i pełne przebiegi A/B **nie zostały autoryzowane ani wykonane**.

## Zweryfikowane zasoby i koszt

Organizacja wybrana przez właściciela do wyceny: Studio Las,
`kbdoatopmtvxfvgdjcmt`, plan Free. Odczyt `get_cost(project)` zwrócił
`amount=0`, `recurrence=monthly`. Koszt uruchomienia projektu: 0 USD;
koszt miesięczny: 0 USD przy pozostaniu w Free i limitach, bez dodatków.
Nie jest to potwierdzenie wolnego slotu ani zgoda na utworzenie projektu.

Aktywne są produkcja `ufcumhbnuyernuwepcij` i dotychczasowe QA
`yipsjvbgxdmdicijxcph`; staging `ulauyoqjoetjqktegeuq` jest nieaktywny.
Standardowy Free limit to dwa aktywne projekty w organizacjach, w których konto
jest Owner/Admin. Druga organizacja nie omija tego limitu.
[Billing](https://supabase.com/docs/guides/platform/billing-on-supabase).

Najprostszy wariant bez opłat: krótkie **pause istniejącego QA**, bez resetu,
usuwania danych i projektu, a następnie nowy Free projekt
`studio-las-acceptance-20261130`, region `eu-west-1`, w tej samej organizacji.
Nowy ref będzie znany dopiero po utworzeniu. Produkcja i stary staging bez zmian.
Pause wymaga osobnej zgody: zatrzymuje dostęp do starego QA. Resume na platformie
jest dostępne do 90 dni; dlatego operację rozpoczynać dopiero po gotowości całego
protokołu i operatora, planować zakończenie w 48 h oraz natychmiastowy powrót starego QA.
[Pausing](https://supabase.com/docs/guides/platform/free-project-pausing).

Jeśli pause nie jest akceptowalne, ten wariant nie może być wykonany. Nie kupować
Pro, branchingu ani drugiego płatnego środowiska; osobno wycenić alternatywę i uzyskać
zgodę. Rola Owner/Admin i odpowiednie zakresy tokenu są wymagane do operacji platformy;
odczyt organizacji i wycena działają, uprawnienie do tworzenia/pause nie było sprawdzane
przez mutację. [Role](https://supabase.com/docs/guides/platform/access-control).

## Zbiorcza autoryzacja infrastruktury — operacje w kolejności

1. Zabezpieczyć stare dowody #114 i odczytowy manifest starego QA. Eksport wykonać
   lokalnie do chronionego katalogu poza repo przez istniejący
   `scripts/backup_and_verify_target.ps1` z jawnym `-SourceProjectRef yipsjvbgxdmdicijxcph`.
   Nie używać domyślnego ref produkcji. Sekrety wyłącznie w prywatnym środowisku
   operatora. Eksport bez odtworzenia nie jest dowodem przetestowanego restore.
   Utrwalić też konfigurację usług i ewentualne obiekty Storage; SQL dump nie kopiuje
   zawartości Storage. Bez potwierdzonego zachowania potrzebnego materiału — STOP.
2. Po odrębnej zgodzie pause **tylko** starego QA. Potwierdzić status paused i brak
   zmiany produkcji. Nie resetować i nie usuwać starego QA.
3. Utworzyć nowy projekt o powyższej nazwie; ponownie potwierdzić koszt 0 i wolny
   slot. Jeśli API żąda płatności, STOP. Czekać na ACTIVE_HEALTHY. Zapisać ref i czas
   utworzenia. Dalsze operacje mogą wskazywać tylko ten nowy ref.
4. Z osobnej zgody odtworzyć 64 istniejące `supabase/migrations/*.sql`, według
   kolejności plików i zapisanych hashów z `tmp/acceptance/schema-manifest.json`.
   Nie kopiować produkcyjnych danych, Auth, sekretów ani historii klientów.
   Uwaga do istniejącej sekwencji: v3.2 wymaga aktywnego template, v3.3 wymaga inactive.
   Na **pustym nowym celu** przeprowadzić udokumentowane przejście wyłącznie pomiędzy
   tymi migracjami; końcowy `pre_pwd_first_visit.active=false`. To element odtworzenia,
   nie zgoda na udostępnienie ankiety. Zanotować każdą migrację i state transition.
5. Skonfigurować wyłącznie nowe QA: wyłączony public signup; localhost redirect
   `http://127.0.0.1:8790/`; istniejące Edge Functions z repo:
   `client-access` z weryfikacją JWT oraz `public-inquiry-ingress` według jego kontraktu.
   Powiadomienia zewnętrzne pozostają ograniczone do produkcji w istniejącym kodzie.
   Nie zmieniać RLS, MFA ani polityk dla wygody testów.
6. W istniejących launcherach i signed-JWT runnerze zastąpić **dokładnie starą pinowaną
   tożsamość QA nowym zatwierdzonym ref** i zaktualizować odpowiednie testy pinowania.
   Nie usuwać pinowania ani walidacji URL. Builder `--qa` i gate już parametryzują cel;
   launcher/signed-JWT runner nadal mają stary ref. Ta zmiana jest odłożona do chwili
   nadania ref, nie można jej zastąpić fikcyjnym adresem.
7. Przez wspierany Dashboard/Auth Admin API utworzyć trzy konta bezpieczeństwa:
   `attention.trainer@example.test`, `qa.client@example.test`, `qa.foreign@example.test`.
   Hasła trzyma operator. Nigdy INSERT do `auth.users`. Istniejący
   `supabase/dev/qa_bootstrap_synthetic_profiles.sql` dopiero po potwierdzonych kontach
   i pustej karcie. MFA trenera przez zwykły Auth enrollment/challenge/verify;
   nie wyłączać AAL2. Automatyczny bootstrap MFA tylko po prawdziwej bramce E2E.

## Recovery: próba przed właściwym odbiorem

Sama flaga VERIFIED lub ponowne logowanie nie jest dowodem recovery.

1. Osobno autoryzowana próba bootstrap/recovery używa wyłącznie nowego disposable
   projektu. Nie jest pełnym klientowym E2E i nie obchodzi jego gate.
2. W projekcie próbnym zapisać jawnie syntetyczny run-marker oraz kontrolowany szkic,
   zatrzymać proces przed końcem scenariusza, zapisać czas i etap. Sprawdzić stan
   odczytowo przed jakąkolwiek ponowną próbą; nie ponawiać niepewnego zapisu.
3. Recovery dla obecnej strategii gate to **teardown całego nowego disposable celu**,
   następnie odtworzenie nowego czystego projektu z tego samego manifestu i konfiguracji.
   Nie stosować kasowania opublikowanych planów, audytu, historii ani RLS bypass.
   Destrukcja wymaga jawnego potwierdzenia dokładnego nowego ref; nigdy starego QA.
4. Udowodnić odczytem, że cel próby został usunięty, a nowy końcowy ref jest czysty
   (0 klientów/PWD/planów/zdarzeń/przypisań), oczekiwane konta/role i migracje zgodne.
   Powiązać poprzedni ref, marker, przerwanie, teardown, odtworzenie i końcowy ref.
   Tego nie nazywać restore danych po usunięciu — usunięte są wyłącznie fikcyjne dane
   disposable próby; powtarzalność dotyczy odtworzenia czystego środowiska.
5. Wygenerować prawdziwy artefakt `STUDIO_LAS_E2E_VERIFICATION_EVIDENCE` wewnątrz
   ignorowanego katalogu repo. Pola istniejącego kontraktu:
   `verified`, `interruptedRecoveryTested`, `targetProjectRef` (końcowy ref),
   `isolationMode=isolated-disposable`, `cleanupStrategy=disposable-environment-teardown`,
   bieżący `marker=ATTENTION-...` i `cleanupPlan` z dokładnym syntetycznym clientId.
   Dołączyć odnośnik/hash dowodu próby na poprzednim ref; jawnie rozróżnić próbę
   procedury i aktualną weryfikację końcowego celu. Jeśli zakres dowodu nie spełnia
   gate/akceptacji — STOP, nie zmieniać warunków na słabsze.
6. Po pełnym odbiorze zachować pozbawione sekretów wyniki i artefakty; autoryzować
   teardown dokładnego końcowego nowego ref i resume starego QA. Zweryfikować jego
   tożsamość i wcześniejsze liczniki. Nie zostawiać starego QA paused po zakończeniu.

## Skrzynka i tożsamości: dwa rozdzielone scenariusze

Testy bezpieczeństwa używają trzech reserved identities i istniejącego SQL baseline.
Pełne zaproszenie wymaga **nowej tożsamości z faktycznie odbieraną pocztą**.
Najprostszy wariant 0 USD: zgoda właściciela na jego kontrolowaną skrzynkę członka
organizacji jako kontakt fikcyjnego klienta w nowym QA. Default SMTP wysyła tylko
do adresów zespołu i ma obecnie limit 2 wiadomości/h, bez SLA. Nie zakładać, że alias
jest dozwolony bez weryfikacji; nie zapisywać adresu w GitHub.
[SMTP](https://supabase.com/docs/guides/auth/auth-smtp).

Nie zastępować odbioru zaproszenia `createUser(email_confirm=true)` ani `generateLink`.
Link/token i ustawienie hasła obsługuje operator prywatnie. To jedyna konieczna
manualna część odbioru poczty; poświadczenia/MFA również pozostają lokalne.
Jeśli skrzynka nie jest obsługiwana, potrzebny osobno zatwierdzony SMTP (koszt nie
został wyceniony); bez tego mail E2E NOT RUN.

Konkretna luka obecnych fixture: bootstrap/signed-JWT SQL wymagają trzech kont
`qa.client`/`qa.foreign`, a funkcjonalne E2E logują `attention.client@example.test`.
To różne baseline, nie jeden gotowy seed. Najpierw wykonać rygorystyczne testy
bezpieczeństwa przy Auth=3/clients=0; później odrębnie zaprosić nowego klienta.
Po zatwierdzeniu jego prywatnego adresu parametryzować **istniejące** funkcjonalne
skrypty dokładną tożsamością z run contract, bez poszerzania uprawnień/trainer allowlist.
Utworzenie karty nie gwarantuje obecnego stałego UUID gate: operacyjny seed musi jawnie
powiązać właściwą świeżą kartę z tym UUID albo wymagać osobnej, ograniczonej zmiany
kontraktu fixture. Nie przedstawiać istniejącego workflow jako pełnej ścieżki zaproszenia.

## Ankieta: jedna wymagana decyzja Q-1

Przyczyna techniczna: w QA template `pre_pwd_first_visit.active=false` blokuje nowe
przypisania. Wersja 3.3 jest wydana, nie retired, hash
`e66bb5bf4882cd5400b691ed8a22272e4b8c1389792e33c69a19afc038888660`.
To nie brak migracji ani powód do odtworzenia v3.1.

Historyczny [zapis aktywacji produkcji](../reviews/2026-09-14_QUESTIONNAIRE_PRODUCTION_ACTIVATION.md)
potwierdza zgodę właściciela na tamtą operację, nie stanowi niezależnej opinii prawnej
i nie upoważnia do aktywacji nowego QA. Handoff wymaga qualified legal/privacy review.
W przeszukanych repo i Issue #114 nie znaleziono potwierdzenia zamknięcia tej oceny:
status **UNCONFIRMED**, nie twierdzenie, że ocena na pewno nie istnieje poza repo.

**Q-1:** uprawniony recenzent i właściciel potwierdzają na piśmie dopuszczenie
przypisania dokładnej v3.3 wyłącznie fikcyjnym osobom na dokładnym nowym QA,
przy zachowaniu zgody, wersji notice, kontroli draft/submitted i prawdziwej
ścieżki cofnięcia; albo utrzymują blokadę. Wskazać podstawę istniejącej oceny lub
kwalifikowany zakres dopuszczenia testu syntetycznego. Brak takiej decyzji: testować
odmowę przypisania i resztę procesu bez ankiety, ale pełna droga A pozostaje NOT RUN.
Decyzja QA nie zamyka bramki rzeczywistych danych ani nie zmienia produkcji.

## Kolejność testów po zgodach

1. SQL lokalny: `first_guidance_pwd_gate.sql` wyłącznie w izolowanym pustym lokalnym
   PostgreSQL z repozytoryjnym harness Auth/Storage; nie używać INSERT auth.users
   z tego harnessu w chmurowym Supabase. Bez zmian Windows/Docker/WSL; brak dostępnej
   lokalnej bazy oznacza NOT RUN, a nie substytut testu usług.
2. Rzeczywisty Supabase QA: SQL `qa_rls_aal1_aal2_cross_client_rollback.sql` z baseline
   3 kont/0 klientów, transakcja/ROLLBACK. Następnie seed i signed-JWT runner
   `__qa_security/`, AAL1 odmowa, Auth challenge AAL2, dwa klientowe JWT, obce rekordy,
   guarded cleanup/recheck. Symulowane claims SQL nie potwierdzają podpisanego JWT.
3. Droga A: nowy kontakt → kwalifikacja → karta/zaproszenie → odbiór e-maila i login →
   ankieta po Q-1 → PWD odroczenie/zezwolenie → szkic → approval → publication →
   odpowiedź → odrębne pytanie → uwaga → jawna decyzja → Review → datowany raport →
   osobne approval/publication → odczyt klienta. Po ponownym loginie porównać dokładne
   wersje, treści i liczniki. Używać istniejących skryptów i brakujące kroki wykonać
   jawnie w UI; nie dopisywać PASS dla kroków, których skrypt nie obejmuje.
4. Droga B: obcy klient, cofnięcie dostępu, nieuprawniona publikacja, brak PWD,
   decyzja odraczająca, niepewny zapis/retry bez duplikatów, zmiana wersji i recovery.
   Utrwalić aktora, wersję, marker i wynik bez danych wrażliwych/tokenów.

## Minimalne zgody i działania właściciela

| Decyzja | Zakres | Koszt / ryzyko / recovery |
| --- | --- | --- |
| I-1 | Eksport starego QA, pause tylko yips..., utworzenie nowego projektu o powyższej nazwie, 64 migracje i usługi/Auth tylko nowego ref | 0 USD start i 0 USD/mies. Free; przerwa starego QA; zachowany eksport i resume do 90 dni |
| I-2 | Próba przerwania i teardown wyłącznie nowego ref, ponowne czyste odtworzenie i późniejszy teardown końcowego QA | 0 USD Free; utrata wyłącznie danych syntetycznej próby; dokładne ref każdorazowo potwierdzone przed destrukcją |
| Q-1 | Wąskie dopuszczenie testu ankiety przez właściwą osobę + właściciela | Bez ceny za opinię w tej wycenie; bez decyzji brak aktywacji |
| P-1 | Publikacja dokładnego lokalnego HEAD wspólnego kandydata i zwykły niemutujący PR CI | 0 USD nowych zasobów Supabase; brak zgody na merge/deploy/cloud E2E |

Operator osobiście: zgoda na powyższe operacje, kontrolowana skrzynka, odbiór
zaproszenia i ustanowienie hasła/MFA lokalnie oraz wskazanie dokumentu/recenzenta Q-1.
Cała pozostała dozwolona automatyzacja po spełnieniu bramek należy do wykonawcy.
Nie przekazywać haseł, TOTP, tokenów ani linków zaproszeń do rozmowy.
