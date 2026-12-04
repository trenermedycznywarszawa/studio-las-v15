# E3 — korekty po eksperckiej symulacji E2-A

**Stan: E3 READY FOR REVIEW — lokalnie, bez commit/push.** Baza i bieżący HEAD: `5fefd2a702b37e257556f9e7ab441f97b290122e`. Istniejący Draft PR #122 pozostaje bez aktualizacji. CI 5/5 dotyczy bazy, nie niezatwierdzonego diffu E3. E2 Human Validation: **NOT RUN**. Wyniki Antigravity 64/100 i 78/100 są ocenami eksperckimi symulacji, nie wynikami uczestników.

Obowiązują Registry, Constitution, Product 06, Architecture 05/10, PRD 005 i decyzja E1 Minimal Completion. Master Prompt v1.1 oraz zatwierdzone Wizja/Aneks 25.10.2026 nie zmieniły hashy od odczytu E2. Raport nie zmienia doktryny ani kontraktów domenowych.

## Klasyfikacja dziewięciu grup

| Grupa | Rozstrzygnięcie i dowód |
|---|---|
| A1 — bezpieczeństwo i kontekst w Teraz | **PRODUCT DEFECT.** Bazowy renderer nie pokazuje `brief.safety` ani treści `openSignal.context`, mimo że fakty są już dostępne. Dodano istniejące fakty z etykietą, źródłem i datą oraz informację, że brak zapisu nie potwierdza braku ograniczeń. Treść sygnału korzysta z istniejącego formattera źródła, daty i rewizji. |
| A2 — tożsamość przy edycji | **PRODUCT DEFECT.** W bazie przy 360/390/768 px identyfikacja znika po przewinięciu do formularza. Zrzuty i pomiary przed/po: niewidoczna → widoczna przy tych samych czynnościach. Dodano wyłącznie kompaktowy identyfikator zgodnego, gotowego klienta w układzie mobilnym; brak go w kolejce/loading/error/niezgodnym kontekście. Wysoki nagłówek E1 nie wraca. |
| A3 — niezapisana edycja | **PRODUCT DEFECT.** Rzeczywiste `openClient()` i `refresh({clearSelection:true})` usuwają workspace i renderują ponownie, a `clear()` usuwa DOM formularzy. Dodano świadome opuszczenie edycji w jawnych przejściach UI. Anulowanie zachowuje DOM, tekst i wybór klienta; operacje bezpieczeństwa nie przechodzą przez guard. |
| B1 — Maria/Piotr/Ewa | **FIXTURE DEFECT**; produkcyjne filtrowanie i agregacja to **EXISTING EXPECTED BEHAVIOR**. Maria: raw fixture 1 sygnał, karta produktu 0, kolejka 0. Piotr: produkt zachowuje identyfikator otwartego kontaktu, raw fixture go pomija. Ewa: karta 1 sygnał gotowości, kolejka dodatkowo zawiera termin Review — nie należy sztucznie zrównywać liczników. Fixture korzysta teraz z istniejącego `withoutReviewedSignals` i czyści wybór po wejściu do kolejki. |
| B2 — dostarczenie | **FIXTURE DEFECT + PRODUCT DEFECT.** Anna miała błędne syntetyczne `recorded` w szkicu; seed poprawiono. Renderer prezentował dostarczenie także bez publikacji. Nieopublikowany szkic nie pokazuje go już; zapisany status i wartość wybrana do zapisania mają jawnie różne etykiety. Historyczne opublikowane statusy i reguły terminalne pozostają. |
| B3 — język | **PRODUCT DEFECT** dla technicznej etykiety i rozbieżnych etykiet kanałów. „Zapisz sesję” zastępuje nazwę technologii; selektory korzystają z `guidanceChannelLabel`. Polskie znane decyzje oraz dosłowne nieznane/historyczne teksty już działają: **EXISTING EXPECTED BEHAVIOR**, bez ponownego tłumaczenia lub zmiany danych. |
| C1 — granice kontaktu | **PRODUCT DEFECT.** Dodano późniejszy odczyt, brak obietnicy natychmiastowej odpowiedzi i wyraźne oddzielenie nagłej pomocy. Nie dodano SLA ani kierowania nagłego zagrożenia do telefonu trenera. |
| C2 — anulowanie pytania | **PRODUCT DEFECT.** Anulowanie dotyczy wyłącznie niewysłanej edycji/definitywnie odrzuconej próby bez receipt. Nie obejmuje saving/uncertain/saved. Aktualizuje tylko sekcję pytania, zachowuje równoległą niezapisaną odpowiedź i przywraca fokus. Nie usuwa wysłanych pytań. |
| C3 — nagłówek klienta | **PRODUCT DEFECT — odtworzone zasłanianie fokusu; NOT REPRODUCED — pusty nagłówek.** Na początkowej bazie nie odtworzono zasłaniania kontrolek, ale po dodaniu granic kontaktu identyczna sekwencja klawiatury odtwarza je z dawnym rendererem przy 768 i 1440 px. Minimalna korekta przewija aktywną kontrolkę pod rzeczywistą wysokość sticky nagłówka; nie zmienia wyglądu. Kontrpróba 768 px: przycisk top 41,78 px przy nagłówku do 80 px → top 91,78 px po poprawce. Pusty nagłówek nie wystąpił także po zapisie odpowiedzi przy 360/390/768/1440. Zwykłe ręczne przewijanie treści pod sticky nagłówkiem nie jest samo w sobie uznane za błąd. |

Zrozumienie, czas pracy i preferencje ludzi nadal wymagają **HUMAN VALIDATION REQUIRED**. Nie wdrażano estetycznych preferencji, dodatkowych dashboardów, osi czasu lub rozbudowy Review.

## Granice implementacji

- Nie zmieniono `decision-support.js`, `trainer-signals.js`, modelu/kontrolera uwagi, `session-brief.js` ani `decision-state.js`. Nie ma drugiego filtra, nowych decyzji, diagnoz lub rekomendacji.
- Guard używa efemerycznego `WeakMap` formularzy. Nie ma autosave, trwałego magazynu ani przechowywania nowego draftu. Wykrywa cofnięcie edycji, trwający zapis oraz niepewny wynik. Opuścić widok nie oznacza anulować wysłaną operację. Logout/MFA/utrata dostępu mogą natychmiast zastąpić widok. Nie dodano globalnego `beforeunload` ani zabezpieczenia zamykania przeglądarki.
- Dla zachowania limitu `trainer-state.js` zastąpiono lokalny, powielony helper istniejącym `detailsForm`. DOM historii pozostaje identyczny: details → summary + div.details-content; treści i kolejność bez zmian.
- Zatwierdzanie, publikacja, zapis dostarczenia, terminalne stany, retry i submission ID nie zmieniają kontraktu. Anulowanie nie wywołuje pełnego renderu klienta, aby nie usuwać równoległego tekstu odpowiedzi.
- Pytanie i odpowiedź pozostają osobne. Semantyka zmiany dnia, opcjonalny krótszy wariant, historia i dane źródłowe nie zostały zmienione.

## Wykonana walidacja

| Zakres | Wynik |
|---|---|
| TEST A — realne funkcje UI/modelu, fikcyjne dane | **PASS**: obsłużony i nowy/zmieniony sygnał, kontakt otwarty/zakończony, zachowana historia, uzasadniona różnica kolejki i karty, źródła/bezpieczeństwo/brak danych, identyfikacja, cancel/allow nawigacji, szkic/aktywna/historyczna wskazówka i wybrany/zapisany status. |
| TEST B — kontroler i renderer klienta | **PASS**: osobna odpowiedź/pytanie, anulowanie bez utraty równoległej odpowiedzi, saving/saved/failed/uncertain, brak anulowania niepewnej wysyłki, ten sam submission ID przy retry, brak podwójnego zapisu, granice kontaktu i fokus. |
| 10 dobranych regresji Node | **PASS**: Guidance release/transport, session brief, attention model/runtime, signal followthrough, contact requests, response state/day rollover, unsaved navigation. Nowa regresja obejmuje również semantyczną widoczność identyfikacji w loading/error/queue/mismatch. |
| Istniejący Browser Guidance/E1 | **PASS**: 360/390/768/1038/1440, app/paper/hybrid, siedem stanów. Późniejszą sześcioliniową korektę przewinięcia klienta sprawdzono oddzielnie przez TEST B i kontrpróbę C3; nie powtarzano niezwiązanego TEST A. |
| Składnia, importy, limity, build, diff | **PASS**; build wyłącznie w oddzielnej kopii wejść w output. Limity nie zostały zmienione. |
| Pełne usługi E2E, recovery, SQL, RLS/Auth/MFA, CI E3 | **NOT RUN**, zgodnie z lokalną autoryzacją. Testy kontrolerów/stany mockowane nie dowodzą ponownego wykonania usług. |
| E2 Human Validation | **NOT RUN**; agent i Playwright nie zastępują ludzi. |

Dowody lokalne: `output/playwright/e3-20261202/README.md`, `fixture-vs-product.json`, `before/`, `after/`, `c3-focus-comparison.json`, logi, manifest finalnych hashy i kompletny `E3-review.patch`. Pierwszy zapis browser-result w after opisuje stan przed końcową korektą C3; końcowy TEST B jest w client-result, a kontrpróba w c3-focus-comparison. Nie przepisano wcześniejszych dowodów jako nowych PASS.

## Stan i odbiór

Istniejące QA oraz jego bundle i 70 plików payloadu zachowano bez zmian. Nie wykonano operacji na Supabase, kontach, MFA, produkcji ani konfiguracji usług. Ankieta pozostaje nieaktywna. Bez nowych zależności, commit/push, merge, Ready for review i deploymentu.

Lokalny fixture E2 ma poprawki zgodności z produktem, ale jego serwer nadal czyta kod E1 z zamrożonego SHA. Nie jest podglądem niezatwierdzonego produktu E3. Testy E3 używają tego samego istniejącego harnessu z jawnym podstawieniem lokalnych źródeł i blokowaniem sieci, a zrzuty porównują te same dane. Oryginalny fixture i manifest E2 są zachowane jako dowód historyczny.

Następny krok: niezależny przegląd kompletnego lokalnego diffu E3 i dowodów. Publikacja lub ponowny freeze wymagają odrębnej autoryzacji. Nie deklarujemy Functional Complete ani gotowości produkcyjnej.
