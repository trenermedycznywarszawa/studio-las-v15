"""Generate a reviewable DRAFT normative diff without editing accepted contracts."""
from pathlib import Path
import difflib,hashlib,json

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'docs/proposals/training-t1-20261202'
OUT.mkdir(parents=True,exist_ok=True)
AMENDMENTS={
'docs/product/06_HOME_GUIDANCE_SYSTEM.md':'''## Proposed T1 amendment — DRAFT, not accepted

**Truth owner: Product, Damian. Compatibility: additive organization inside the existing Guidance.**

A single authoritative Guidance release may contain several deliberately named and ordered units: a daily practice, a short complementary unit, studio work, or an independent full unit. These are forms and contexts inside one programme, not separate products or competing plans. Paper/app/deliberate hybrid remains the delivery-channel choice; venue and trainer presence are independent attributes.

The trainer defines a clear action, client-safe purpose, individual dose, natural anchor/day/frequency, relevant stop/reduction boundary and only the response fields that can change a named decision. Minimum/short/substitute variants must be assigned and approved in advance. No minute range, training frequency, failure protocol, intensity or progression rule is universal.

The trainer may select no recording, a minimal useful response, or selected structured set records for each action. No response is not a report of non-execution. A missing parameter is not zero. Ordinary set records remain in history and do not populate Trainer Attention by default. A contextual question remains a separate source governed by the existing non-emergency contact contract.

This proposal permits preparation of the organization and recording capability only when separately accepted. It does not approve any exercise, instruction, video, clinical dose, library licence, provider, or deployment. An exercise catalogue review and the approval/publication of a client-specific instruction are separate actions.
''',
'docs/product/10_TWELVE_WEEK_GUIDANCE_AND_ADAPTATION_LOOP.md':'''## Proposed T1 amendment — DRAFT, not accepted

**Truth owner: Product, Damian. Compatibility: no second plan and no automatic adaptation.**

Within one authoritative release, a trainer may organize exact instructions into named units and deliberately request structured execution values. Preserve separately: planned dose; actual reported execution; the client's original statement; a trainer observation; interpretation; and the next explicit trainer decision. A source entered by a trainer is not automatically a client statement or published client material.

Actual warmup/working sets, repetitions, load/unit, duration, distance and selected rest or RPE/RIR may be recorded only for an assigned decision purpose. Set kind is explicit and is never inferred from RPE. Client-reported RPE/RIR and the trainer's assessment are distinct. A trainer transcribing the client's effort declaration must attribute it explicitly; the trainer's own assessment is a separate observation/interpretation.

Partial checkpoints, a stopped unit and an attributed correction are ordinary valid outcomes. Each acknowledged source version remains immutable. A corrected value appends an exact successor with author, time, reason and predecessor. Idempotent retries must preserve the same source identity and content. A material programme change creates a newly approved/published Guidance version; old execution never redirects to it.

The complete manual loop remains available. Calendar position, ordinary completion, silence, load or effort never selects a trainer decision, safety clearance, diagnosis or progression. The separate current-entry/focus rule is unchanged by this DRAFT and requires the explicit reconciliation described in the Architecture proposal before activation.
''',
'docs/architecture/18_STAGE_5_TWELVE_WEEK_GUIDANCE_AND_ADAPTATION_LOOP_CONTRACT.md':'''## Proposed T1 amendment — DRAFT, not accepted

**Truth owner: Architecture, Damian after Product acceptance. Scope: Guidance unit organization and versioned execution.**

A training unit is an ordered operational grouping of exact client-material instructions within the existing Guidance release. It does not own programme currentness, channel authority or independent publication. A personalized instruction freezes the exact reviewed base instruction, its provenance/version, selected dose, cue, group, variants and safety boundary. Updating the catalogue cannot alter a released instruction.

An execution occurrence binds the same client, exact release/content revision, unit and item instruction snapshots, source actor/type, start time and optionally the existing same-client coached Session. Independent and coached execution share one execution contract; Session remains the existing trainer context. No second Session or Plan domain is introduced.

Each acknowledged checkpoint is a new immutable source version. Save uses expected revision plus a stable submission identity. The same authorized actor/key/content/context must return the original receipt; a conflicting payload or stale revision must fail before mutation. Finishing or stopping does not delete partial sources. A subsequent correction is attributed and references the exact predecessor and reason. Revocation and current owner authorization must be revalidated before replay.

Starting new work requires the exact current published Guidance. An already-started occurrence may later record historical facts against its immutable original snapshot after a release replacement; it cannot make the predecessor actionable or satisfy a successor instruction. Existing text response/question RPC semantics remain unchanged. A source author may append their own execution/correction; a trainer cannot rewrite the client's statement as if the client had authored the change.

**Variant A — continuous exact START & PWD version digest binding (DRAFT awaiting owner acceptance):** this candidate implements continuous exact qualifying `START` via `private.guidance_start_state` / `first_guidance_start_state` without the `publication_history` exemption and binds published/active Guidance to exact PWD version identity (`qualified_pwd_session_id`, `qualified_pwd_version_hash` computed from `id`, `date`, `session_type`, `trainer_decision`, `trainer_observation`, `client_summary`, `client_next_step`, `created_at`, `updated_at`): `'Dalsze prowadzenie'` (`continue_guidance`/`START`) permits Guidance creation/publication; `'Dodatkowe wyjaśnienie lub obserwacja'` / `'Przygotowanie wskazówki później'` (`clarify_or_observe`/`prepare_guidance_later`/`START_CONDITIONAL`) and `'Odroczenie decyzji lub skierowanie dalej'` (`defer_or_refer`/`DEFER_CONSULT`/`NOT_THIS_PRODUCT`) close/block active Guidance across `home_plans`, `approve_home_plan_guidance`, `publish_home_plan_guidance`, `clone_home_plan_guidance`, `save_guidance_training_draft`, `client_portal_snapshot`, `current_guidance_training`, `start_guidance_training_execution`, and forward `save_guidance_training_checkpoint`. A subsequent `START` alone never auto-reactivates an interrupted prior program (`guidanceRequiresTrainerConfirmation = true`): the trainer must explicitly confirm currentness via `confirm_home_plan_qualification` or approve and publish a successor. Ordinary `Review` (`session_type='session'`) never invalidates PWD qualification or breaks program binding. Loss of qualification leaves permitted historical records (`guidance_training_history`, keyset-paginated `p_limit<=50`) and factual historical corrections (`correct_guidance_training_execution`) intact without reactivating archived plans. Broader Architecture 18 `focus` / automated signal-loop rules remain out of scope for this candidate. No competing decision system, no Auth/RLS shortcut, no raw client answers in audit logs, and approved server-only `studio_las.lifecycle_erasure` cascading deletion remain owner-governed.

Existing flat Guidance remains readable without inferred structured doses and preserves `paper`/`app`/`hybrid` channel choice (including paper retirement checks on successor publication). Exercise qualification (`public.exercises` extended deterministically with `catalog_id`, `content_sha256`, `text_review_status`, `video_review_status`, `video_reviewed_for_hash`, `video_reviewed_for_revision`, `rights_status`) defaults to `'draft'` (`draft_needs_trainer_review`); PostgreSQL trigger `training_exercises_guard()` enforces real `current_user = owner_role` boundaries (ignoring session flags) so direct `authenticated` `INSERT`/`UPDATE` cannot bypass controlled qualification RPCs; material text edits invalidate stale video approvals; `training_release_guard` + `confirm_home_plan_qualification` validate BOTH the base exercise and ALL used variants (`minimum`, `short`, `substitute`); substitutes never inherit base video or `client_cue` automatically; `band_label` + `bandLabel` represent band resistance without synthetic numeric `kg`/`0`; and unapproved draft items can be deleted or reordered cleanly without mutating published history.
''',
'docs/architecture/10_INFORMATION_PROVENANCE_AND_APPROVAL_CONTRACT.md':'''## Proposed T1 amendment — DRAFT, not accepted

**Truth owner: Architecture provenance/approval. Closed information vocabulary remains unchanged.**

Original client execution or contextual response is a `source_fact` and/or `source_artifact`. A normalized/converted value, if created, is an `extracted_fact` linked to that exact source; it is not trainer meaning. A fact recorded by the trainer preserves that actor and source context. The trainer's observation, interpretation and decision remain separate information roles and exact references. Planned instructions and their client-safe expression remain exact approved/published `client_material`.

Instruction snapshot fields must be an allowlisted client-safe projection. Raw trainer notes, catalogue coaching notes, draft rationale, audit content and decision text must not enter that projection. The client's permitted own-source history does not authorize disclosure of trainer-entered executions or private notes. Such trainer material requires a separate intentionally approved/published client-safe projection; it is fail-closed in the first candidate.

Text instruction review, video-material review, rights status and client publication are independent. A browser-provided approved flag is not an approval event. The first candidate may assign only an existing reviewed exercise with its reviewed text; an unreviewed video is excluded. Working catalogue DRAFT records are not automatically usable client material. Corrections preserve original source and exact successor provenance and never approve new meaning.
''',
'docs/architecture/13_DATA_LIFECYCLE_ACCESS_AUDIT_AND_DELETION_CONTRACT.md':'''## Proposed T1 amendment — DRAFT, not accepted

**Truth owner: Architecture lifecycle plus qualified Privacy Governance. No retention period is approved.**

Execution start receipts, checkpoints and corrections belong to the existing purpose-bound source/process-record retention classes. Their purpose is continuity and a named trainer decision, not universal monitoring. Immutable in normal application operations means no silent rewrite; it does not create permanent retention or override lawful erasure, restriction, correction, export or backup disposition decisions.

Trainer access reuses owner scope and AAL2. Client access reuses the active same-client account relationship. An execution receipt is not a bearer token. Access closure must also deny retry/history and must not be bypassed by a historical release or cached receipt. Trainer-entered private records and decisions remain trainer-only until a separate client-safe publication path exists.

Audit records for training operations contain actor/type, operation, timestamps, exact source/version references, outcome and correlation identity, without copying set payloads, notes or health-related content. Disposition must include dependent source versions, selected report evidence and restored backups under the existing qualified lifecycle process. Numerical retention, backup expiry and legal conclusions remain open in the privacy decision package.
''',
'docs/prd/005_TWELVE_WEEK_GUIDANCE_AND_ADAPTATION_LOOP_V1.md':'''## Proposed T1 requirements — DRAFT, not accepted

**Truth owner: PRD under accepted Product/Architecture. Candidate implementation is not acceptance of these requirements.**

- **T1-01:** One authoritative Guidance release supports a no-record daily practice, a coached studio unit and two different home units with arbitrary labels/order. No second plan is created.
- **T1-02:** A trainer may search reviewed exercises and personalize their instruction, purpose, dose, safety boundary and assigned variants; released content preserves the exact reviewed base snapshot.
- **T1-03:** Every unit/parameter/variant/recording-request change belongs to the existing content revision and exact separate approval/publication. Approved/published content cannot be patched through legacy editors or direct REST.
- **T1-04:** Actual set kind and individually confirmed values are separate from planned values. Missing data remains absent; explicit zero is preserved. Parameters require a named purpose and are not universally required.
- **T1-05:** The same execution contract captures independent and trainer-entered facts, with source actor, time, exact release/unit/item and optional existing same-client Session; trainer interpretation stays private.
- **T1-06:** Durable partial checkpoints and a stop append source history. Expected revision and stable submission identity prevent lost updates and duplicates. A correction appends an attributed successor/reason; originals remain exact.
- **T1-07:** Replacing Guidance blocks new starts on its predecessor but preserves already-started historical source context. Retrying never redirects facts to a newer plan.
- **T1-08:** Contextual questions reuse the separate existing contact mechanism. Ordinary sets do not create an attention event or external notification. Client effort declarations are not trainer assessment.
- **T1-09:** The trainer reads exact plan versus execution and records an explicit interpretation and next decision referencing an exact checkpoint. A stable decision submission identity also prevents duplicate decisions after response loss. Recording a decision never changes or publishes a plan automatically.
- **T1-10:** Anonymous, foreign-client, unrelated-trainer, trainer-AAL1, revoked-account, stale-plan, conflicting-submission, unauthorized direct mutation and private-content exposure attempts fail closed.

Acceptance uses fictional cases A and B from the T1 owner request. A combines practice/studio/home A/home B within one release. B records different per-set values, a partial checkpoint, an assigned variant, stop, separate question, attributed correction, version replacement and explicit trainer decision. Verify durable reload and source history alongside denial tests. Existing human-validation, privacy, paper-retirement and rollout gates remain separate; this candidate does not satisfy them by passing local SQL/Node/browser tests.
'''
}
patch=[];manifest=[]
for name,addition in AMENDMENTS.items():
    original=(ROOT/name).read_text(encoding='utf-8-sig')
    proposed=original.rstrip()+'\n\n'+addition.rstrip()+'\n'
    patch.extend(difflib.unified_diff(original.splitlines(keepends=True),proposed.splitlines(keepends=True),fromfile='a/'+name,tofile='b/'+name))
    manifest.append({'source':name,'owner':'existing scoped owner; Damian acceptance required','sha256':hashlib.sha256((ROOT/name).read_bytes()).hexdigest(),'status':'DRAFT NOT APPLIED'})
(OUT/'T1-contracts-DRAFT.patch').write_text(''.join(patch),encoding='utf-8')
(OUT/'source-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('DRAFT_NORMATIVE_DIFF_PREPARED',len(manifest),'sources; no accepted contract modified')
