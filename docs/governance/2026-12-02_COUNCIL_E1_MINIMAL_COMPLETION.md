# Decyzja Rady Modeli — Minimal Completion i E1

**Decyzja właściciela:** Council Decision / E1 Final UI Corrections, 02.12.2026.
**Status:** ACCEPT — lokalny zakres E1, niezależny odbiór ChatGPT potwierdzony przez właściciela 02.12.2026. Utrwalenie i freeze autoryzowane w odrębnym poleceniu poniżej.
**Baza:** PR #122, `e0e3631aebdb3dd7917a7f392bd07c20ee256da1` — zachowany punkt odniesienia.

To zapis ograniczonej decyzji wykonawczej w warstwie Governance, nie nowy właściciel prawdy produktu. Obowiązują [Registry](00_SOURCE_OF_TRUTH_REGISTRY.md), Constitution, Master Spec, szczegółowe Architecture i PRD 005 oraz zatwierdzone uzupełnienia doktryny z 25.10.2026. Przyjęto Minimal Completion; Comprehensive Redesign odrzucono. Rekomendacje R1–R4 raportu Codexa są wykorzystane tylko w poniższym zakresie.

## Zakres przyjęty i wykonany lokalnie — E1

- Brief: neutralne „Aktualne prowadzenie”; źródło opisuje istniejący kanał przez `guidanceChannelLabel`, również stan kanału nieustalonego. Bez nowej logiki wyboru kanału.
- Historia sygnałów: wynik przeglądu otrzymuje własną datę; późniejsze potwierdzenie kontaktu pozostaje osobnym faktem. Outcome, treść, daty i reguły kolejki bez zmian.
- `engagement_type` i `stage`: [Architecture 09](../architecture/09_SECURITY_RUNTIME_ARCHITECTURE.md) określa osobno canonical cooperation types i canonical stages. Etykieta „Typ współpracy” doprecyzowuje pierwsze pole; żadne pole nie zastępuje drugiego i nie korygujemy danych QA.
- Źródła raportu i historii: typy, daty i treści pozostają czytelne domyślnie. UUID źródeł i autorów pozostają w rozwijanych szczegółach technicznych/audycie. Bez pobierania profili i przypisywania domyślnych nazw autorów.
- Natywny wybór klienta pozostaje; pełna wybrana nazwa jest widoczna poniżej i powiązana przez `aria-describedby`.
- Jeden zestaw skrótów do istniejących sekcji: Teraz, Brief, Prowadzenie, Sygnały, Sesje, PWD, Historia, Review i raporty. Historia otwiera istniejący `details`; fokus przechodzi na nagłówek lub natywny summary. Bez routingu, nowej osi czasu i nowych ścieżek zapisu. Skróty nie są dostępne dla ładowanego/błędnego lub innego kontekstu klienta.
- Zachowane akapity celu, briefu i tekstów sesji. Guidance korzysta z całej szerokości przy braku szkiców oraz jednej kolumny do 1200 px. Pełny tekst wybranego statusu dostarczenia jest widoczny obok natywnego pola; wybór sam nie zapisuje danych.
- Fokus i przewijanie uwzględniają nagłówek. Nagłówek trenera przestaje być sticky do 1100 px, aby wielowierszowe kontrolki nie zasłaniały celu. Naturalny charakter i istniejące komponenty zachowane.

## Walidacja — wyniki rzeczywiście wykonane

| Zakres | Wynik i ograniczenie |
|---|---|
| 13 dobranych skryptów Node | PASS: brief, historia procesu, raport, Guidance/release/transport, pierwsza wskazówka i gate, client loop, integralność decyzji, PWD, aktualizacja procesu, model i runtime uwagi. Część asercji ma charakter statyczny/mockowany; nie jest to SQL/RLS na usłudze. |
| Browser Guidance + E1 | PASS: istniejący harness i Playwright 1.55.0; tworzenie/edycja fikcyjnego szkicu bez autopublikacji, panel klienta, odpowiedź i osobne pytanie, kanały app/paper/hybrid, polskie i historyczne decyzje. |
| E1 — geometria i klawiatura | PASS: 360, 390, 768, 1038 i 1440 px; również kontrola potomków poza viewportem, a nie samo `overflow-x:hidden`. Wszystkie skróty przez Enter, otwarcie historii, widoczny fokus, przejście Tab do formularza, niezmienność wejściowych rekordów i brak callbacków zapisu. |
| E1 — szczególne stany | PASS: pusty, loading, error, niezależny loading/error raportów, kontakt otwarty, UI obcego właściciela. UUID niewidoczne przy zwykłym czytaniu, dostępne po otwarciu audytu; zachowany dokładny tekst historyczny. |
| Powiększenie | PASS w zakresie reflow 720×450 CSS px i tekstu 200%. Nie jest to certyfikacja natywnego zoomu przeglądarki ani pełnego WCAG 2.2 AA. |
| Negatywne kontrole runnera | PASS: allowlist, traversal/host/method, brak wysłania zabronionego HTTP/WS, sprzątanie przy nieudanym starcie i zamknięciu, oba negatywne przypadki utraty podziałów linii. |
| Build | PASS na oddzielnej kopii wejść pod `output/playwright/e1-20261202/build-source`; nie nadpisano `.deploy/studio-las-os` działającego QA. |
| Stan w chwili lokalnego odbioru: CI nowego zestawu / pełne E2E / SQL / recovery / MFA | NOT RUN w tym punkcie. Obecne zmiany nie dotyczą backendu lub Auth. Późniejsze CI musi być przypisane do dokładnego SHA publikacji; wcześniejsze wyniki pozostają przypisane do ich wersji i zakresu. |

Pierwsze wykonania nowych asercji wymagały doprecyzowania testu: `innerText` uwzględnia CSS uppercase, historia może prawidłowo nie mieć nowych źródeł, fokus klawiatury sprawdzamy po Enter, a przycisk kontaktu po rozwinięciu formularza. Końcowy pełny przebieg oraz negatywne kontrole zakończyły się kodem 0; nie osłabiano bramek produktu.

[Zanonimizowany manifest wyników i hashy](../qa/evidence/20261202/e1-presentation.json).
Materiał lokalny: `output/playwright/e1-20261202/README.md` — porównywalne zrzuty przed/po tych samych fikcyjnych danych i rzeczywistych rendererów. To fixture offline, nie nowa obserwacja rzeczywistej usługi QA. Obrazy nie trafiają do publicznego Git.

## E1–E4 — granice dalszej realizacji

| Etap | Cel i warunek zakończenia | Autoryzacja |
|---|---|---|
| E1 | Zaakceptowany ograniczony diff, utrwalenie i CI dokładnego SHA; bez dalszej rozbudowy. | Lokalny odbiór ACCEPT. Właściciel osobno autoryzował jeden commit i push do istniejącej gałęzi PR #122 po potwierdzeniu braku deploymentu. Bez merge, Ready for review i deploymentu. |
| E2 | Dwie próby użyteczności: dzień trenera oraz rozumienie ustaleń przez reprezentatywne osoby zgodnie z PRD 005. Wynik: czasy, pomyłki, pomoc i obciążenie dokumentacją. | Warunkowa propozycja; nie rozpoczęto i nie przyznano zgody na rzeczywiste dane lub nowe konta. |
| E3 | Wyłącznie poprawki potwierdzonych problemów z E2. Elementy Controlled Design Excellence tylko po dowodzie potrzeby i osobnej decyzji. | Warunkowe, poza E1. |
| E4 | Odbiór określonej wersji i domknięcie wymaganych bramek; powiązanie dowodów z końcowym SHA. Decyzja o wydaniu pozostaje odrębna. | Warunkowe, poza E1; brak merge/deploymentu. |

## Granice zachowane i pozostałe warunki

Bez zmian backendu, schematu, RPC, RLS/AAL2, Auth/MFA, oddzielnego zatwierdzenia i publikacji, źródeł, historii i wersjonowania, odpowiedzi po zmianie dnia, opcjonalności krótszego wariantu oraz Presence/Decisions. Bez nowych frameworków, zależności, integracji lub AI. Istniejące QA zachowane bez mutacji.

Natywne select mogą nadal ucinać tekst wewnątrz samej kontrolki; pełna wybrana nazwa i status są teraz dostępne bez hover. Nie dodano wyszukiwarki ani własnego comboboxa. Karta pozostaje długa; E1 zapewnia skróty, nie redesign. Typ współpracy PWD obok etapu 4 nie jest administracyjnie poprawiany. Zmiana znaczenia pola wymagałaby osobnej decyzji domenowej.

Ankieta v3.3 pozostaje nieaktywna. Kwalifikowana bramka prywatności i brakujący rzeczywisty odcinek z ankietą nadal otwarte; rzeczywisty SMTP recovery trenera pozostaje NOT RUN. R-1 zachowuje wcześniejszy własny dowód RECOVERY_VERIFIED; nie wykonano nowej próby. Nie deklarujemy Functional Complete, gotowości produkcyjnej ani pełnego WCAG.

## Odbiór E1 i freeze — decyzja właściciela 02.12.2026

Właściciel przekazał niezależny przegląd ChatGPT i decyzję **ACCEPT — lokalny zakres E1**. Zaakceptowany `E1-review.patch` ma SHA-256 `0246ba778b3f438eb0d225a759c68784b658d780c3b3939ba77db890645c59ed`. Przed wpisem odbioru potwierdzono dokładną zgodność bajtów odtworzonego diffu, 13 plików zakresu i wszystkich 12 źródeł z manifestu E1. Jedynym późniejszym dodatkiem do zaakceptowanego pakietu jest niniejszy wpis governance; nie zmieniono UI, stylów, testów ani manifestu wcześniejszych dowodów.

Oryginalny manifest jest snapshotem sprzed wpisu odbioru; jego hash dokumentu governance opisuje wcześniejszą wersję dokumentu. Hashe kodu, stylów i testów pozostają zgodne. Odbiór lokalny nie jest wynikiem zdalnego CI ani zgodą produkcyjną. Nowy commit zawierający ten zapis wiąże zaakceptowane źródła i dowody; dokładne SHA, runy CI i artefakty należy wskazać w [PR #122](https://github.com/trenermedycznywarszawa/studio-las-v15/pull/122).

Autoryzacja obejmuje jeden commit oraz zwykły, fast-forward push z lokalnej `codex/combined-acceptance-20261130` do istniejącej `codex/track-a-release-candidate-20261130`. Bez force push. Przed publikacją odczytano ustawienia: GitHub Pages używa wyłącznie `main` i `/`, repo nie ma webhooków; trzy projekty OS/preview/staging Netlify nie mają ustawień Git CD, a podłączony projekt `studiolas` dotyczy innego repozytorium `trenermedycznywarszawa/StudioLas`. Workflow PR wykonują kontrole niemutujące, a zdalne testy usług pozostają wyłączone lub manual-dispatch-only. Commit dodatkowo oznaczyć `[skip netlify]`; nie stosować `[skip ci]`.

Po publikacji sprawdzić istniejące CI dla dokładnego SHA i pozostawić PR Draft. Wyniku wcześniejszych 5/5 nie przenosić na nowy commit. Pełnego E2E, recovery, SQL, RLS i MFA nie powtarzać bez przesłanki. Działający QA i jego bazowy bundle pozostają bez zmian, ankieta nieaktywna. E2 nie rozpoczęto.

**Uwaga warunkowa do E2:** sprawdzić, czy trener rozróżnia zapisany status dostarczenia od wartości wybranej do zapisania. Nie jest to przyjęty nowy błąd ani zgoda na dalszą zmianę kodu E1.

Rollback po publikacji: po właściwej decyzji odwrócić wyłącznie ograniczony commit przez revert, bez force push. Nie resetować worktree, QA, historii, kont lub MFA. Bazowy commit pozostaje zachowany.
