# 02 — Design / UX/UI: biblioteka referencji

**Status:** SUBORDINATE / inspiracje wizualne, 2026-11-30. Nie jest to design system, specyfikacja ekranów ani autoryzacja przebudowy.  
**Kolejność właściciela:** najpierw działający i zweryfikowany Studio Las OS, następnie odrębny etap Design.  
**Wzorce główne:** MOS Health i LonVit; pomocniczo LEIA, Liftly oraz wybrane marki premium.  
**Kanon:** [Master Spec, §19 UX / PREMIUM](../STUDIO_LAS_OS_MASTER_SPEC.md), [Client-Safe Surfaces](../architecture/04_CLIENT_SAFE_SURFACES.md), [Trainer Workspace](../architecture/05_TRAINER_WORKSPACE.md). Katalog linków: [README](README.md).

## 1. Gdzie wrócić po otwarciu etapu Design

| Referencja | URL | Ekrany / elementy do ponownego obejrzenia | Co adaptować do własnej identyfikacji | Dowód i ograniczenie |
|---|---|---|---|---|
| MOS Health — główna | [Aplikacja](https://moshealth.com/app/welcome), [strona](https://moshealth.com/), [Coaches](https://moshealth.com/pl/coaches) | My Day, Plan & Progress, wejście do rozmowy, karty danych, publiczne przykłady panelu trenerów | Spokojna hierarchia, karty, typografia, odstępy, jeden ważny kontekst i następny krok, dostęp do szczegółu na żądanie | Wcześniejszy audyt klienta raportował 21 screenów. Panel trenera niepotwierdzony. |
| LonVit — główna | [Band i FAQ](https://lonvit.pl/band/), [App Store](https://apps.apple.com/pl/app/lonvit/id6805067207) | Praktyka, harmonogram, materiał edukacyjny, wykonanie/refleksja, karty danych, prezentacja historii | Czytelny podział na cel, działanie, kiedy, dlaczego i odpowiedź; progresywne odkrywanie treści, estetyka kart | Publiczne materiały; część danych demonstracyjna, brak testu po zalogowaniu. |
| LEIA — pomocnicza | [Demo](https://demo.getleia.app/), [strona](https://getleia.app/), [Beta CGM](https://getleia.app/beta-cgm) | Narracja danych i interakcja z kontekstową wskazówką | Krótka historia od faktu do następnego kroku, bez kopiowania wykresów glukozy | Demo do ponownego potwierdzenia. |
| Liftly — panel specjalisty | [Strona](https://liftly.pl/) | „Do przejrzenia”, szczegół źródła, rozpatrzenie, pomiary, panel klienta | Mało kliknięć, jednoznaczne stany, łatwe wracanie do źródła | Wcześniejszy audyt raportował 42 screeny; pełnego raportu nie dołączono do GitHub. |
| DIAGME — pomocnicza | [Strona](https://diagme.online/) | Historia i sposób prezentowania wyników oraz korekta odczytu | Data, pochodzenie, jednostka, potwierdzenie odczytu | Publiczne materiały; nie kopiować dashboardu biomarkerów i rekomendacji handlowych. |
| Biograph | [Strona](https://www.biograph.com/), [proces](https://www.biograph.com/how-biograph-works) | Strona marki, narracja procesu, zdjęcia przestrzeni, spokojna hierarchia premium | Przejrzysta kompozycja, komunikowanie wartości i kolejnych kroków | Referencja wizualna strony, nie audyt aplikacji. |
| HOOKE | [Strona](https://hooke.london/) | Pozycjonowanie, język i prezentacja relacji z ekspertem | Spokojna komunikacja usługi premium | Publiczna strona, nie wzorzec klinicznych funkcji. |
| Longevity+ | [Strona](https://longevityplus.pl/) | Oferta, membership, raportowanie i proces opieki | Wizualna narracja ciągłości i podsumowania | Materiały ELEVATE / publiczna strona. |
| Kieser / The Exercise Coach | [Kieser](https://www.kieser.com/de-en/training/), [Exercise Coach](https://exercisecoach.com/) | Sposób komunikowania siły, sprawności i samodzielności | Język korzyści dla dorosłych, nie kulturystyczna estetyka | Publiczne strony; nie audyt interfejsu. |

To lista punktów wejścia i tematów do ponownego audytu, nie galeria aktualnych zrzutów. Nazwy ekranów pochodzą z wcześniejszych podsumowań i materiałów; mogą się zmienić.

## 2. Kierunek wizualny Studio Las — propozycja, nie zatwierdzona paleta

- Własna tożsamość Studio Las: spokojna, naturalna, profesjonalna, premium przez klarowność zamiast dekoracyjności.
- Typografia o wyraźnej hierarchii, komfortowy rozmiar tekstu, dobry kontrast, duże obszary dotykowe, dużo przestrzeni.
- Neutralne tło, ograniczona paleta akcentów; naturalna zieleń jako możliwy kierunek, nie zatwierdzony token kolorystyczny. Jasny/ciemny tryb tylko po sprawdzeniu potrzeb i czytelności.
- Karty, delikatne separatory, krótkie etykiety, jedno działanie dominujące na sekcję, szczegóły rozwijane na żądanie.
- Polska, ludzka terminologia bez technicznych enumów, języka winy, oceny dyscypliny i automatyzacji klinicznej.
- Kolor nie jest jedynym nośnikiem stanu; ikony i kontrast nie zastępują etykiet. Projekt testować z reprezentatywnymi użytkownikami, w tym 35–60+, bez założenia cyfrowej niekompetencji z powodu wieku.

Nie kopiować marek, logotypów, grafik, własnościowych tekstów, kodu, dokładnego wyglądu całych ekranów ani wzorców naruszających produkt. Inspirujemy się mechanizmem i jakością projektu, tworząc własną identyfikację.

## 3. Mapa przyszłych ekranów do zaprojektowania

Lista dotyczy istniejących odpowiedzialności funkcjonalnych, nie tworzy nowych zakładek.

| Powierzchnia | Inspiracja | Cel projektu | Kryterium |
|---|---|---|---|
| Panel klienta: „Teraz” / aktualne ustalenia | MOS My Day + LonVit praktyka | Jedna wskazówka i kontekst, warunki wykonania, ewentualna odpowiedź | Klient rozumie aktualne działanie, bez dashboardu, licznika produktywności lub obowiązkowej obecności online. |
| Odpowiedź / pytanie | LonVit + LEIA | Jasny zapis faktu i osobne pytanie | Nie utożsamiać odpowiedzi z wykonaniem; brak sygnału nie oznacza porażki. |
| Panel trenera: karta klienta i „Teraz” | MOS + Liftly | Aktualny cel, etap, safety, ostatnia decyzja i najważniejszy otwarty sygnał | Test zrozumienia w 5 sekund z Master Spec, pełny kontekst na żądanie; jedna kolejka uwagi. |
| PWD / przygotowanie do sesji | Liftly + MOS | Hierarchia formularzy i źródłowy brief, bez dublowania zapisów | Zachować pełne odpowiedzi, kwalifikację, jawne decyzje i integralność workflow. |
| Pomiary / Review | LonVit + VALD + DIAGME (tylko sposób prezentacji) | Właściwe porównanie wyniku, daty, źródła i kontekstu | Brak norm, wykresów i znaczenia bez właściwego źródła lub interpretacji trenera; bez automatycznych ocen zdrowia. |
| Raport 12 tygodni | Longevity+ + Biograph + MOS | Historia zmiany „Wtedy → Teraz”, co było ważne i co dalej | Raport zatwierdzony przez trenera, dowody śledzalne, nie eksport statystyk. |
| Strona publiczna i pierwsza wizyta | Biograph + HOOKE + Kieser | Zrozumiały opis metody, pierwszego kroku i relacji | Nie zmieniać zakresu usług, cen, obietnic zdrowotnych ani formularzy bez odpowiedniej decyzji. |

## 4. Bramka rozpoczęcia Design

Najpierw osobno potwierdzić działający przepływ od pierwszego kontaktu przez PWD, Guidance Release, odpowiedź, przegląd i raport; weryfikację bezpieczeństwa i rollout według obowiązujących kontraktów. Drobne poprawki czytelności potrzebne do odbioru funkcjonalnego nie muszą czekać na branding, ale nie powinny przeobrazić się w całościowy redesign.

Po decyzji właściciela:

1. Ustalić rzeczywiste problemy UX na istniejącym systemie; wykonać zrzuty na fikcyjnych danych i spisać ścieżki.
2. Ponownie otworzyć najważniejsze referencje; zaznaczyć co działa jako mechanizm, co tylko jako styl. Zachować datę, wersję, rolę i uprawnienie do użycia.
3. Zbudować własne warianty low-fi i porównać je z obecnym workflow bez zmiany jego semantyki.
4. Zaproponować Design System: typografia, kolor, spacing, radius, focus/hover, stany błędów, formularze, karty, nawigacja, mobile i desktop. Narzędzie (np. Figma) jest wyborem etapu projektowego, nie zmianą stosu produkcyjnego.
5. Odbiór makiet z trenerem i reprezentatywnymi klientami; sprawdzić klawiaturę, kontrast, touch, 360 px, pusty stan, loading/error/retry, wycofaną wskazówkę i brak danych.
6. Zatwierdzony design wdrażać warstwowo, małymi PR, w istniejących HTML/ES modules/CSS, chyba że osobna decyzja architektoniczna uzasadni zmianę. Testy regresji PWD, Guidance, klient-safe, RLS i raportów pozostają bramką.

## 5. Rejestr materiału wizualnego

W przyszłości każdy dozwolony zrzut lub opis referencji powinien mieć:

`REF-ID | produkt | ekran/rola | URL | data | źródło publiczne lub kontrolowany dostęp | co inspiruje | co odrzucamy | miejsce przechowywania | stan zgody/licencji`

Repozytorium jest publiczne. Nie commitować prywatnych screenów z zalogowanej aplikacji, danych zdrowotnych, tokenów, adresów klientów, kont testowych ani poufnych ofert. Jeśli potrzebna jest galeria, korzystać z legalnie dostępnych publicznych odnośników albo kontrolowanego prywatnego workspace, a w repo umieścić neutralny opis i identyfikator. Brak pliku nie powinien być udawany przez nieistniejący link.

## 6. Zasada końcowa

Design ma zwiększyć zrozumiałość, spokój i zaufanie. Nie może zmienić Studio Las w tracker zdrowia, aplikację fitness, platformę społecznościową ani AI coacha. Najpierw działa proces, potem dopracowujemy wygląd.
