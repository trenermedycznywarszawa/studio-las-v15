# Studio Las — katalog benchmarków, technologii i inspiracji

**Data aktualizacji:** 2026-11-30  
**Klasyfikacja:** SUBORDINATE / research reference (materiał pomocniczy, nie źródło prawdy produktu).  
**Pochodzenie:** wcześniejsze benchmarki Studio Las, materiały ELEVATE Health & Longevity Summit z 29.11.2026, publiczne strony dostawców i podsumowania audytów aplikacji.  
**Stan:** propozycja dokumentacyjna; nie upoważnia do implementacji, zakupu, integracji, publikacji ani przekazywania danych.

## Jak korzystać

- [01 — adaptacja MOS Health i LonVit](01_FUNCTIONAL_ADAPTATION_MOS_LONVIT.md): konkretne wzorce, mapa istniejącego kodu, priorytety i bramki.
- [02 — biblioteka referencji Design / UX/UI](02_DESIGN_REFERENCE_LIBRARY.md): ekrany do obejrzenia i zasady późniejszej pracy wizualnej.
- [Master Spec 1.1](../STUDIO_LAS_OS_MASTER_SPEC.md) i [Source of Truth Registry](../governance/00_SOURCE_OF_TRUTH_REGISTRY.md) pozostają nadrzędne wobec tego katalogu.

Katalog gromadzi inspiracje, nie wymagania. Wzorzec z konkurencyjnego produktu może zostać zastosowany tylko wtedy, gdy pomaga w konkretnej decyzji trenera, usuwa tarcie klienta, zachowuje minimalizację danych i nie opóźnia ukończenia OS.

### Statusy dowodów

- **TEST-REPORTED** — wcześniejszy audyt raportował rzeczywistą interakcję z produktem; w tej aktualizacji nie powtórzono testu i nie odtworzono pełnych załączników.
- **PUBLIC** — opis publiczny, demo, materiały producenta lub wcześniej zanotowana publiczna oferta; nie potwierdza działania po zalogowaniu.
- **EVENT** — materiały/zapowiedzi z konferencji ELEVATE; deklaracje producenta.
- **REFERENCE** — punkt odniesienia do przyszłego sprawdzenia; nie oznacza potwierdzonego audytu funkcji.
- **UNVERIFIED** — brak potwierdzenia określonej funkcji, warunków handlowych, API, certyfikacji lub skuteczności.

### Statusy decyzji o inspiracji

- **KEEP**: wzorzec odpowiada istniejącej funkcji OS.
- **ADAPT / TEST**: najpierw sprawdzić prostą adaptację istniejącego procesu.
- **LATER**: odłożone do czasu spełnienia warunków i odrębnej decyzji.
- **OBSERVE**: obserwować technologię lub model bez wdrażania.
- **REJECT**: nie przenosić do OS w ramach obecnych granic produktu.

## A. Aplikacje — główne punkty odniesienia

| ID | Produkt / gdzie wejść | Co obejrzeć | Wniosek dla Studio Las | Dowód / decyzja |
|---|---|---|---|---|
| APP-01 | **MOS Health** · [strona](https://moshealth.com/) · [aplikacja](https://moshealth.com/app/welcome) · [dla trenerów](https://moshealth.com/pl/coaches) | My Day, Plan & Progress, Lab Results, Wearables, krótki sygnał samopoczucia, konwersacja AI; publiczne materiały dla trenerów | Jedna ważna informacja, jej źródło i kontekst, jawna decyzja trenera. Minimalny panel premium jako wzorzec wizualny. | TEST-REPORTED: klient, 28.11; panel trenera PUBLIC; KEEP / ADAPT |
| APP-02 | **LonVit** · [strona](https://lonvit.pl/) · [Band + FAQ](https://lonvit.pl/band/) · [App Store](https://apps.apple.com/pl/app/lonvit/id6805067207) | Praktyka, edukacja, czas i dni, rozpoczęcie działania, zapis wykonania/refleksji; sen i aktywność; Community | Jedno uzgodnione działanie osadzone w realnym dniu klienta. Krótkie wyjaśnienie przy wskazówce. | PUBLIC / EVENT; ADAPT / TEST; brak testu logowania, synchronizacji, B2B |
| APP-03 | **LEIA** · [strona](https://getleia.app/) · [demo](https://demo.getleia.app/) · [Early Access](https://getleia.app/early-access) · [Beta CGM](https://getleia.app/beta-cgm) | Dane w kontekście zachowania, odpowiedź ≠ wykonanie, jasna komunikacja następnego kroku, demonstracja produktu | Oddzielić fakt od interpretacji i sygnał od działania; nie wdrażać CGM. | PUBLIC / EVENT; ADAPT / TEST; zakres demo do ponownego potwierdzenia |
| APP-04 | **Liftly** · [strona](https://liftly.pl/) | Panel trenera i klienta, „Do przejrzenia”, przejście od sygnału do szczegółu i rozstrzygnięcia, pomiary | Jedna kolejka uwagi trenera, szybki dostęp do źródła, zamknięcie sprawy. Bez CRM/task-manager drift. | TEST-REPORTED: 28.11; KEEP / ADAPT |
| APP-05 | **DIAGME** · [strona](https://diagme.online/) · [program biznesowy](https://diagme.online/pl/business) | Historia danych, czytelność parametrów, korekta odczytu, partnerstwo | Źródło i data pomiaru, potwierdzenie odczytu przed zapisem. Nie kopiować komercyjnego mechanizmu rekomendacji suplementów. | PUBLIC / EVENT; OBSERVE; prowizje i niezależność rekomendacji do weryfikacji |
| APP-06 | **RevoCure** · [strona](https://revocure.com/) | Trening ruchowo-poznawczy, zadania, pomiary reakcji, VR | Praktyki koordynacyjne i dual-task w studio; VR nie jest warunkiem. | PUBLIC / EVENT; LATER |
| APP-07 | **FitPros** | Wcześniejszy punkt odniesienia odnotowany w raporcie reconciliation z 07.09.2026. | Nie zastępuje Master Spec; dokładna tożsamość produktu, link i artefakty do ponownego ustalenia. | REFERENCE / UNVERIFIED |

**Priorytet wizualny:** MOS Health i LonVit, wskazane przez właściciela jako szczególnie atrakcyjne wizualnie. LEIA i Liftly są pomocniczymi referencjami odpowiednio dla interakcji klienta i pracy trenera.

### Wcześniejsze audyty interaktywne — gdzie szukać

- Liftly: wcześniejsze podsumowanie audytu z 28.11.2026 raportowało 42 zrzuty, macierz 53 pozycji, przejście z „Do przejrzenia” do rozpatrzenia i trwałość przykładowego zapisu pomiaru. Nazwa raportu: `Audyt_Liftly_Studio_Las.docx`.
- MOS Health: wcześniejsze podsumowanie audytu z 28.11.2026 raportowało 21 zrzutów, macierz 28 funkcji i trwałość przykładowej oceny samopoczucia oraz rozmowy AI w roli klienta. Nie potwierdzono panelu trenera.
- LonVit: wcześniejszy publiczny audyt z 30.11.2026 obejmował FAQ Band i opis App Store. Nie testowano po zalogowaniu, opaski, synchronizacji ani panelu pracodawcy.
- Pełnych raportów i obrazów nie dodano do repozytorium w tym pass. W razie potrzeby należy odszukać je w projekcie benchmarkowym lub ponownie wykonać audyt na danych fikcyjnych. Nie udostępniać prywatnych ekranów i danych w publicznym GitHub.

## B. Modele biznesowe i usługi

| ID | Organizacja / link | Wzorzec do obserwacji | Granica adaptacji |
|---|---|---|---|
| BIZ-01 | [Longevity+](https://longevityplus.pl/) | Membership, pakiety startowe, raport, kontakt z ekspertem, regularne przeglądy; materiały ELEVATE | Adaptacja ciągłości opieki, nie kopiowanie medycznych pakietów lub diagnostyki bez wskazań. |
| BIZ-02 | [Longevity Sport Lab](https://longevitysportlab.com/) | Pierwsza wizyta, sprawność i pozycjonowanie premium | Potencjalny benchmark lokalny; proces i cennik wymagają niezależnej weryfikacji. |
| BIZ-03 | [The Exercise Coach](https://exercisecoach.com/) | Prosta komunikacja treningu siłowego i korzyści wraz ze starzeniem; indywidualizacja | Nie kopiować protokołu, obietnic ani czasu treningu bez uzasadnienia. |
| BIZ-04 | [Kieser](https://www.kieser.com/de-en/training/) | Siła, samodzielność i jakość życia | Komunikacja sprawności zamiast estetyki; nie kopiować sprzętu ani modelu sieciowego. |
| BIZ-05 | [Biograph](https://www.biograph.com/) · [proces](https://www.biograph.com/how-biograph-works) | Spokojny premium design i komunikacja procesu oceny | Referencja prezentacji i doświadczenia; nie zakres badań medycznych. |
| BIZ-06 | [HOOKE London](https://hooke.london/) | Prywatna profilaktyka, relacja, membership, premium | Inspiracja komunikacyjna, nie kompetencje medyczne. |
| BIZ-07 | [Fountain Life](https://www.fountainlife.com/) · [How it works](https://www.fountainlife.com/how-it-works) | Organizacja wieloetapowej usługi i narracja długoterminowej opieki | Nie kopiować AI medycznego ani obietnic długowieczności. |
| BIZ-08 | [MDVIP](https://www.mdvip.com/) · [membership](https://www.mdvip.com/patients/membership-overview) | Relacja z dedykowanym specjalistą, plan i przegląd roczny | Nie importować modelu opieki lekarskiej. |
| BIZ-09 | [Medcan](https://medcan.com/) · [Annual Health Assessment](https://medcan.com/annual-health-assessment/) | Zrozumiałe obszary zdrowia, cykliczne podsumowania | Raport sprawności i decyzja trenera, nie pakiet badań. |
| BIZ-10 | [Dobrostan Hub](https://dobrostanhub.pl/) | Programy dobrostanu pracowników, możliwość przyszłej współpracy B2B | Brak potwierdzonej oferty partnerskiej; dane pracowników nie mogą być dostępne pracodawcy bez właściwej podstawy i granic. |
| BIZ-11 | [Centrum Respo](https://centrumrespo.pl/) | Opieka dietetyczna, edukacja i relacja z podopiecznym | Referencja organizacji opieki; nie autonomiczna dietetyka w OS. |

## C. Technologie i sprzęt — osobny rejestr obserwacji

| ID | Technologia / producent | Znaczenie i decyzja |
|---|---|---|
| TECH-01 | [VALD](https://valdhealth.com/) — DynaMo, ForceDecks, HumanTrak | Wysoki potencjał pomiarów funkcjonalnych; najpierw protokół pomiaru, ręczny zapis, interpretacja. Koszt, licencja, API i warunki użycia do osobnej weryfikacji. |
| TECH-02 | [TANITA](https://tanita.eu/) — w tym RD-545 | Skład ciała jako kontekst, nie cel sam w sobie. Manualny workflow i decyzja trenera; integracja odłożona w Master Spec. |
| TECH-03 | [Polar](https://www.polar.com/) | HR w kontekście zadania, RPE i reakcji; nie samodzielna decyzja. |
| TECH-04 | [LonVit Band](https://lonvit.pl/band/) | Obserwacja użyteczności i prezentacji sygnałów; dokładność i eksport/API niepotwierdzone. |
| TECH-05 | [Inoko Vision](https://inoko.vision/) — NeuroFET | Obserwacja badań nad mikroruchami oczu; nie rutynowy screening w studio. Status kliniczny i regulacyjny wymagają weryfikacji. |
| TECH-06 | [GlycanAge](https://glycanage.com/) | Wzorzec prezentacji zmian biomarkera; nie implementować wieku biologicznego jako miary sprawności. |
| TECH-07 | [Onebiome](https://www.onebiome.pl/) | Obserwacja badań mikrobiomu; nie rutynowe testy komercyjne w Studio Las. |
| TECH-08 | [Eye Defender](https://www.eyedefender.pl/) | Oświetlenie jako element doświadczenia przestrzeni; parametry, komfort i bezpieczeństwo ważniejsze od marki. |
| TECH-09 | [Sonica Wellness](https://www.sonicawellness.com/) | Wibroakustyczna poduszka/materac; obserwować jako doświadczenie relaksacyjne, nie obietnicę leczenia. |
| TECH-10 | [Wibroakustyka.ai](https://wibroakustyka.ai/) | Fotel Graal; niski priorytet, miejsce i koszty, brak potwierdzonego zwrotu. |
| TECH-11 | [Mitowell](https://www.mitowell.pl/) | Fotobiomodulacja; zależność skuteczności od wskazania i dawki, nie priorytet. |
| TECH-12 | [BioceriQ](https://bioceriq.pl/) | Przejrzystość ilości, kosztów i deklaracji jakości; nie model sprzedaży suplementów. |
| TECH-13 | [Dexcom](https://www.dexcom.com/) / LEIA CGM | Obserwacja prezentacji danych; brak podstaw do rutynowego monitoringu glukozy u wszystkich klientów. |
| TECH-14 | [Garmin](https://www.garmin.com/) / [Apple Health](https://www.apple.com/ios/health/) | Potencjalne źródła zewnętrzne, nie zatwierdzona integracja. Brak wearable ingestion w aktualnym zakresie OS. |

Wszystkie powyższe odnośniki są adresami nawigacyjnymi; publiczne linki części podmiotów pochodzą z wcześniejszych materiałów i mogą ulec zmianie. Nie jest to ponowna walidacja całej oferty, cen, badań naukowych ani API każdego producenta.

## D. Technologia własnego OS — KEEP

Aktualny fundament opisuje [README repozytorium](../../README.md): statyczne HTML, native ES modules, Supabase Auth/Postgres/REST/RPC/RLS, Netlify. Bez nowego frameworka, równoległej bazy, localStorage dla danych zdrowotnych lub migracji tylko dlatego, że benchmark ma atrakcyjny wygląd. Figma lub inne narzędzie projektowe może służyć późniejszemu etapowi wizualnemu, ale nie jest zatwierdzoną zmianą architektury.

## E. Jak dopisywać kolejny benchmark

Każdy wpis: ID; nazwa i URL; data i wersja/rola produktu; status dowodu; konkretna funkcja/ekran; problem użytkownika; odniesienie do istniejącego OS; KEEP / ADAPT / LATER / OBSERVE / REJECT; koszt i ryzyko, jeśli znane; warunek ewentualnego dalszego działania; odnośnik do dozwolonego materiału źródłowego.

Nie przechowywać w tym publicznym repo prywatnych screenów, danych klientów, tokenów, poufnych ofert ani nieuprawnionych kopii kodu, logo i materiałów graficznych. Nowa informacja aktualizuje katalog, a nie automatycznie Master Spec. Partnerstwo, dostawca API i zakup zawsze wymagają osobnej weryfikacji i decyzji.
