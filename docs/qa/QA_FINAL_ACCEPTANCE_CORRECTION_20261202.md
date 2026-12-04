# Końcowe poprawki odbioru — 02.12.2026

Wyłącznie istniejący QA **chhwfanicscwmfbdcutt / studio-las-acceptance-20261201-r2**, ten sam worktree i PR #122. Baza zmian **6beceb95f0b48346fe6bbd3bb1f8318e7ee40d7b**, poprawki tworzą jeden ograniczony zestaw do zatwierdzonego commit/push w PR #122. Końcowy SHA jest commitem zawierającym ten dokument i head_sha PR; wynik CI należy odczytać dla tego dokładnego SHA. Nie przypisujemy wcześniejszych 5/5 CI nowym plikom.

Właściciel przekazał rezultat niezależnej obserwacji zalogowanego panelu klienta przez Antigravity: **ACCEPT WITH CONDITIONS**. To zgłoszony wynik obserwacji, nie własny świeży test zaproszenia/logowania wykonany przez Antigravity.

## Etykiety decyzji — PASS

`session-brief.js` i `ui/trainer.js` wyświetlały surowe `trainer_decision`. Tę samą ścieżkę znaleziono w historii PWD. Wspólny formatter wyświetlania rozpoznaje wyłącznie cztery dokładne kody PWD i korzysta z istniejącego `pwdDecisionLabel`: continue_guidance, clarify_or_observe, prepare_guidance_later, defer_or_refer. Historyczny tekst i nieznane wartości pozostają dosłowne; zachowane także spacje i podziały linii w wartości renderowanej. Brak decyzji zachowuje dotychczasowe komunikaty. Nie zmieniano walidacji zapisów, decyzji, schematu, danych ani semantyki cyklu.

Skupiony istniejący `test_session_brief.mjs`: znane kody, zwykły tekst, tekst wieloliniowy, brak wartości, nieznana historyczna wartość i tekst zawierający nazwę kodu; wykonanie obu rendererów i kontrola niezmienności wejścia PASS. Browser Guidance na 360/390/768/1440, app/paper/hybrid PASS, także rzeczywiste renderowanie polskiej etykiety zamiast kodu. [Wyniki](evidence/20261202/focused-regressions.json).

Nie zmieniono odpowiedzi klienta po zmianie dnia. Wariant na trudniejszy dzień nie stał się obowiązkowy. Bieżące pole odpowiedzi nowego dnia nie jest dowodem utraty historycznej odpowiedzi.

## Pozostałe wymagane SQL — 10/10 PASS lokalnie

Użyto **istniejącego** klastra PostgreSQL 17.10 `local-sql-f9bfec58ba`, odtworzonego wcześniej z 64 repozytoryjnych źródeł. Bez initdb, nowej bazy/projektu, migracji lub zmian Windows. Każdy test miał transakcję z ROLLBACK; po każdym Auth/clients fixture=0. Definicje funkcji, triggerów i polityk przed/po są zgodne. Własny serwer został zatrzymany.

Wykonano: atomic_pwd_workflow, decision_state_integrity_v1, stage2_production_runtime_security, public_inquiry_ingress_security, manual_report_evidence, paper_retirement_integrity, trainer_signal_contact, unanswered_assessment, imported_intake_source i private_client_documents. Poprzednich sześciu PASS, w tym 01B, nie powtarzano — wejścia pozostają zgodne. Łącznie 16 wskazanych regresji ma dowody; nie deklarujemy wykonania wszystkich historycznych plików katalogu SQL.

Pierwsze wykonanie dodatkowego zakresu: 7 PASS, 3 FAIL. Uzupełniono testowy profil klienta w lokalnym fixture. Paper retirement otrzymał brakującą świadomą PWD przez wspierany save_pwd_workflow. Test dokumentów sprawdza teraz właściwy prywatny helper po istniejącej migracji 019 i nadal wymaga odmowy publicznego wrappera dla anon/authenticated oraz granic publication/ownership. Ponowiono tylko trzy nieudane testy: 3 PASS. **Bez zmiany zabezpieczeń produktu.**

[Zestawienie i hashe](evidence/20261202/remaining-local-sql.json). To lokalny harness Auth/Storage i symulowane claims; nie tworzy kont prawdziwej usługi Auth i nie zastępuje wcześniejszego podpisanego RLS/AAL2 4/4 na QA. Usunięta blokada potoku startowego lokalnego testera dotyczyła przekierowania stdout; nie zmieniano systemu ani klastra. Pierwotne wyniki i logi zachowano.

## Rzeczywisty recovery klienta — PASS

Istniejący owner-process ma ograniczoną fazę recovery-mail: dokładny projekt, karta i zgłoszenie; trener loguje się ze swoim istniejącym MFA, odczytuje potwierdzony adres w pamięci, a osobny kontekst klienta używa zwykłego „Nie pamiętam hasła”. Bez sekretów/trace/screenshotów i bez admin key do danych aplikacji. Pole recoveryMailAttemptedAt zapisane przed wysyłką blokuje automatyczne ponowienie również po niepewnej odpowiedzi. Skupiona regresja tego zakazu PASS.

Rzeczywiste POST /auth/v1/recover przez UI: **200**, redirect_to=http://127.0.0.1:8790/. Niezależny odczyt QA: recovery_sent_at=**2026-12-02 09:23:16.974016 UTC**; sesje trzech kont technicznych=0 po logout. Nie używano ręcznej aktywacji ani administracyjnej zmiany hasła. [Dowód](evidence/20261202/recovery-mail.json).

Właściciel potwierdził odbiór wiadomości, osobiste ustanowienie nowego hasła i ponowny login. Niezależne logi dokładnego konta: **user_updated_password 09:39:06.703235049 UTC**, user_modified i HTTP 200; w oknie po tej zmianie są dwa udane grant_type=password / HTTP 200 oraz login_method=password. Odczyt 09:41:24 UTC potwierdził cztery konta Auth, zachowany jeden verified TOTP, zero sesji technicznych i aktywne powiązanie klienta. recovery_sent_at po zużyciu linku jest wyczyszczone; pierwotny dowód wysyłki zachowany.

Agent odczytał rzeczywisty panel po powrocie sterowania: to samo pytanie i opublikowany raport są widoczne. Ta sama historyczna odpowiedź, pytanie i raport zachowały identyfikatory oraz daty w bazie. Dzisiaj widoczne jest nowe opcjonalne pole odpowiedzi; nie zapisano nowej odpowiedzi i nie zmieniono semantyki zmiany dnia. Nie odczytano ani nie utrwalono hasła, linku lub tokenów. Nie ponawiano wysyłki, konfiguracji MFA ani całego E2E. To domknięcie rzeczywistej drogi recovery **klienta**, nie deklaracja rzeczywistego SMTP recovery trenera.

## Granice i następny krok

Ankieta v3.3 pozostaje nieaktywna, jej kwalifikowana bramka prywatności bez zmian. R-1 pozostaje RECOVERY_VERIFIED według własnych dowodów tego QA; nie wykonywać kolejnej próby odtworzenia. Brak nowych środowisk, rzeczywistych kont, konfiguracji MFA, zmian produkcji, merge lub deploymentu.

Recovery klienta domknięte PASS. Opublikować jeden zatwierdzony zestaw poprawek w PR #122 i odczytać niemutujące CI końcowego SHA. Nie ponawiać zakończonych testów. Starszy manifest closeout opisuje poprzedni snapshot; te ograniczone zmiany UI mają osobne nowe regresje. Pozostałe wcześniejsze dowody zachowują swój rzeczywisty zakres. Nie deklarować Functional Complete na podstawie samego ACCEPT WITH CONDITIONS.
