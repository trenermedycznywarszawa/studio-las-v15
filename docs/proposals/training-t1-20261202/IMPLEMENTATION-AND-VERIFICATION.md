# Studio Las OS — T1 Completion Gate: Implementation & Verification Notes

Status: **LOCAL CANDIDATE ONLY (T1 UNCOMMITTED, NOT DEPLOYED TO QA OR PRODUCTION).**
Base: E3 (`4f440294c1418dd068725f9cee37ee2a3c793f1f`), preserving existing T1 worktree state and integrating reviewed ChatGPT UI/domain follow-up fixes.

## 1. Zakres zaimplementowanych zmian

1. **Podłączenie biblioteki 200 rekordów DRAFT (`public.exercises`) i rzeczywista granica kwalifikacji**:
   - Zmiana domyślnego `exercises.quality_status` z `'reviewed'` na `'draft'` oraz rozdzielenie osi `text_review_status` (powiązanej z `text_reviewed_hash`), `video_review_status` (`not_reviewed`/`no_source_video`/`reviewed`/`rejected`/`not_applicable`) z powiązaniem `video_reviewed_for_hash` / `video_reviewed_for_revision` i `rights_status` (`unconfirmed`/`confirmed`/`rejected`/`not_needed`).
   - Deterministyczny maper `scripts/map_exercise_library_draft.mjs` (`200` rekordów: `186` atlasowych, `14` autorskich, `176` z odsyłaczami, `24` bez odsyłaczy, `121` par wariantów / `242` relacje, `30` w kolejce priorytetowej, `15` z `band_label`) oraz deterministyczne UUID `private.training_catalog_uuid(catalog_id)`.
   - `private.training_exercises_guard()` egzekwuje granicę uprawnień w PostgreSQL (`current_user = owner_role` bez zaufania do flag sesyjnych `set_config`): użytkownik `authenticated` (także trener AAL2) nie może bezpośrednio ustawić statusu `'reviewed'`/`'confirmed'` ani przez `INSERT` (z `catalog_id` lub bez niego), ani przez `UPDATE`, a edycja treści automatycznie unieważnia przegląd tekstu i powiązaną aprobatę wideo. Kontrolowane RPC trenera z AAL2: `import_exercise_library_draft`, `qualify_exercise_text`, `qualify_exercise_media`, `exercise_library_catalog` oraz panel kolejki `assets/os/ui/training-library-review.js`.
2. **Istniejące materiały wideo, izolacja wariantów i pełna bramka wydania**:
   - `save_guidance_training_draft` dopuszcza `approved_video_url` wyłącznie przy `useVideo = true` oraz `video_review_status = 'reviewed'`, `rights_status = 'confirmed'`, aktualnym `video_reviewed_for_revision` i `video_reviewed_for_hash` dla dokładnego ćwiczenia.
   - `private.training_validate_release_items` oraz `private.training_release_guard` weryfikują przed zatwierdzeniem, publikacją i ponownym potwierdzeniem aktualności zarówno ćwiczenie bazowe, jak i wszystkie użyte warianty (`minimum`, `short`, `substitute`). Wycofanie lub zmiana rewizji tekstu, wideo bądź praw wariantu blokuje wydanie. Zamiennik (`substitute`) bez własnego zatwierdzonego filmu nie dziedziczy filmu bazowego i domyślnie ma `inheritBaseCue = false`.
3. **Wariant A — ciągły exact START i trwałe wiązanie wersji decyzji PWD z Guidance**:
   - `private.guidance_start_state` i `first_guidance_start_state` usuwają wyjątek `publication_history` i wyliczają dokładny skrót wersji kwalifikującej decyzji `private.training_pwd_version_hash(public.sessions)`.
   - `home_plans` zapisuje `qualified_pwd_session_id` i `qualified_pwd_version_hash` przy zatwierdzeniu/publikacji/potwierdzeniu. `private.guidance_plan_currently_qualified` blokuje aktywny plan po `START_CONDITIONAL`/`DEFER_CONSULT`, a także po modyfikacji sesji PWD in-place lub zmianie decyzji na inny rekord PWD.
   - Ponowny `START` samoczynnie NIE reaktywuje starego programu (`guidanceRequiresTrainerConfirmation = true`): trener musi jawnie wywołać `confirm_home_plan_qualification` albo zatwierdzić i opublikować następcę. Zwykły `Review` (`session_type='session'`) zachowuje kwalifikację. Dotychczasowa historia i korekty historyczne pozostają dostępne bez reaktywacji zarchiwizowanego planu. Nie deklaruje to pełnego wdrożenia całego kontraktu `focus` z Architektury 18 poza tym wycinkiem.
4. **Ergonomia programowania, opór gum, stronicowanie >50 i retencja**:
   - Integracja poprawek z pakietu ChatGPT (`Studio_Las_T1_poprawki_ChatGPT.zip`): kolejność DOM jednostek i ćwiczeń, przenoszenie między jednostkami z przypomnieniem o kontekście, usuwanie omyłkowych pozycji (zarówno nowych, jak i zapisanych w niezatwierdzonym szkicu), usuwanie pustych jednostek, edycja sklonowanego szkicu bez mutacji historii oraz `Poprzednie porównywalne wykonanie` (`previousComparable` / `previousExerciseExecution`).
   - Jednostka `band_label` + `bandLabel` (bez fałszywych kg i bez zamiany braku wartości na `0`).
   - Stronicowanie keyset (`guidance_training_history(p_client_id, p_limit, p_before_started_at, p_before_id)`).
   - Zgodność z przyszłą retencją/usunięciem (Architektura 13): kaskadowe FK (`ON DELETE CASCADE`) i wąska serwerowa ścieżka `DELETE` w `private.training_immutable` wyłącznie dla `postgres`/`service_role` przy aktywnej transakcyjnej fladze `studio_las.lifecycle_erasure = 'approved_retention_or_erasure'` (zablokowana dla użytkowników `authenticated`/`anon` oraz zablokowana dla każdego `UPDATE`).

## 2. Granice i decyzje oczekujące na Właściciela

- Zatwierdzenie propozycji zmian dokumentów normatywnych w `T1-contracts-DRAFT.patch` oraz `T1-PRIVACY-LIFECYCLE-ADDENDUM.md` (szczególnie przypisanie klas retencji w `B-privacy/02-DECISIONS.csv` i akceptacja Wariantu A w dokumentach Product 09 / Architektura 18 / PRD 005).
- Nie wykonano wdrożenia produkcyjnego/QA, migracji zdalnej, importu produkcyjnego 200 rekordów DRAFT ani testów w realnym środowisku Auth/QA z żywymi użytkownikami.
