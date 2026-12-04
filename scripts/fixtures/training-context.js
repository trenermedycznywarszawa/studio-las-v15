// Fictional transport fixture for the real app renderers, API adapter and controls.
// It is not a replacement for the separate PostgreSQL/RLS acceptance suite.
import { plansSection } from "../../assets/os/ui/trainer-guidance.js";
import { renderTrainer } from "../../assets/os/ui/trainer.js";
import { buildTrainerAttentionModel } from "../../assets/os/trainer-attention-model.js";
import { collectWorkspaceSignals } from "../../assets/os/trainer-signals.js";
import { renderClient } from "../../assets/os/ui/client.js";
import { mountTrainerTraining, mountClientTraining } from "../../assets/os/training-workspace.js";
import { create, button, clear } from "../../assets/os/ui/common.js";

const root = document.querySelector("#app"), copy = structuredClone;
const CLIENT = "c1000000-0000-4000-8000-000000000001";
let currentPlanId = "d1000000-0000-4000-8000-000000000001";
const exercisesCatalog = [
  {
    id: "e1000000-0000-4000-8000-000000000001",
    catalog_id: "sl-ex-chair-rise-fiction",
    name: "Chair rise — FICTION",
    name_en: "Chair rise",
    client_name: "Wstawanie z krzesła — FIKCJA",
    aliases: ["chair rise", "wstawanie z krzesła"],
    category: "strength",
    pattern: "squat",
    equipment: "chair",
    load_units: ["kg", "lb", "bodyweight"],
    client_instruction: "Fikcyjna instrukcja: wstań z przygotowanego krzesła według ustaleń.",
    cues: ["Kontrola ruchu w dół."],
    instruction_urls: ["https://example.invalid/chair-demo"],
    review_queue_rank: 1,
    content_revision: 1,
    content_sha256: "hash-chair-1",
    quality_status: "draft",
    text_review_status: "draft_needs_trainer_review",
    video_review_status: "not_reviewed",
    approved_video_url: null,
    rights_status: "unconfirmed",
    rights_usage_scope: null,
    rights_note: null,
    source: "studio_las_catalog_v3",
    updated_at: "2026-12-01T10:00:00Z"
  },
  {
    id: "e1000000-0000-4000-8000-000000000002",
    catalog_id: "sl-ex-band-pull-fiction",
    name: "Band row — FICTION",
    name_en: "Band row",
    client_name: "Przyciąganie gumy — FIKCJA",
    aliases: ["guma", "band row"],
    category: "soft_resistance_bodyweight",
    pattern: "pull_horizontal",
    equipment: "band",
    load_units: ["band_label"],
    client_instruction: "Fikcyjna instrukcja: przyciągnij gumę ze stabilnym tułowiem.",
    cues: ["Bez unoszenia barków."],
    instruction_urls: [],
    review_queue_rank: 2,
    content_revision: 1,
    content_sha256: "hash-band-1",
    quality_status: "reviewed",
    text_review_status: "reviewed",
    video_review_status: "no_source_video",
    approved_video_url: null,
    rights_status: "unconfirmed",
    rights_usage_scope: null,
    rights_note: null,
    source: "studio_las_catalog_v3",
    updated_at: "2026-12-01T10:00:00Z"
  },
  {
    id: "e1000000-0000-4000-8000-000000000003",
    catalog_id: "sl-ex-unreviewed-fiction",
    name: "Unreviewed movement — FICTION",
    name_en: "Unreviewed movement",
    client_name: "Niezatwierdzony szkic — FIKCJA",
    aliases: ["unreviewed"],
    category: "warmup",
    pattern: "mobility",
    equipment: "mat",
    load_units: [],
    client_instruction: "Niezatwierdzony opis roboczy.",
    cues: [],
    instruction_urls: [],
    review_queue_rank: 3,
    content_revision: 1,
    content_sha256: "hash-draft-1",
    quality_status: "draft",
    text_review_status: "draft_needs_trainer_review",
    video_review_status: "no_source_video",
    approved_video_url: null,
    rights_status: "unconfirmed",
    rights_usage_scope: null,
    rights_note: null,
    source: "studio_las_catalog_v3",
    updated_at: "2026-12-01T10:00:00Z"
  }
];
const plans = [{
  id: currentPlanId,
  client_id: CLIENT,
  title: "Fikcyjny program T1",
  focus: "Ważny fikcyjny cel funkcjonalny",
  status: "draft",
  guidance_channel: "app",
  content_revision: 1,
  release_version: 2,
  training_units: [],
  approved_at: null,
  published_at: null,
  qualified_pwd_session_id: null,
  qualified_pwd_version_hash: null
}];
let role = "trainer", items = [], executions = [], questions = [], decisions = [], dropNext = false;
let qualificationDecision = "START", reviewSessionsCount = 0, pwdVersion = 1, pwdSessionId = "pwd-session-1", pwdVersionHash = "pwd-hash-1";
const proof = { rpcCalls: [], starts: 0, checkpoints: 0, corrections: 0, questions: 0, decisions: 0, qualifiedText: 0, qualifiedMedia: 0, clones: 0, confirmations: 0 };

const activePlan = () => plans.find(p => p.id === currentPlanId) || plans[0];
const planCurrentlyQualified = p => Boolean(p && p.status === "active" && p.approved_at && p.published_at
  && qualificationDecision === "START" && p.qualified_pwd_session_id === pwdSessionId && p.qualified_pwd_version_hash === pwdVersionHash);
const error = (message, status = 409) => Object.assign(Error(message), { status });
const ownedExecution = id => {
  const e = executions.find(row => row.id === id);
  if (!e) throw error("Nie ma wykonania", 404);
  return e;
};
const startGateState = () => {
  if (qualificationDecision === "START") return { required: true, allowed: true, reason: "pwd_allows_start", decisionClass: "START", pwdSessionId, pwdVersionHash };
  return { required: true, allowed: false, reason: "pwd_defers_start", decisionClass: qualificationDecision, pwdSessionId, pwdVersionHash, message: "Brak aktualnej kwalifikacji START." };
};
const snapshotExercise = (ex, includeVideo = false) => ({
  id: ex.id,
  catalogId: ex.catalog_id,
  name: ex.name,
  clientName: ex.client_name,
  instruction: ex.client_instruction,
  source: ex.source,
  sourceUpdatedAt: ex.updated_at,
  contentRevision: ex.content_revision,
  contentSha256: ex.content_sha256,
  loadUnits: ex.load_units,
  instructionReview: "reviewed",
  videoReview: includeVideo && ex.video_review_status === "reviewed" ? "reviewed" : ex.video_review_status,
  rightsStatus: ex.rights_status,
  approvedVideoUrl: includeVideo && ex.video_review_status === "reviewed" && ex.rights_status === "confirmed" ? ex.approved_video_url : null
});
const catalogProjection = ex => ({
  id: ex.id,
  catalogId: ex.catalog_id,
  name: ex.client_name || ex.name,
  nameEn: ex.name_en,
  clientName: ex.client_name,
  aliases: ex.aliases,
  category: ex.category,
  movementPatterns: [ex.pattern],
  equipment: [ex.equipment],
  loadUnits: ex.load_units,
  instruction: ex.client_instruction,
  cues: ex.cues,
  instructionUrls: ex.instruction_urls,
  contentRevision: ex.content_revision,
  contentSha256: ex.content_sha256,
  reviewQueueRank: ex.review_queue_rank,
  qualityStatus: ex.quality_status,
  textReviewStatus: ex.text_review_status,
  videoReviewStatus: ex.video_review_status,
  approvedVideoUrl: ex.approved_video_url,
  rightsStatus: ex.rights_status,
  rightsUsageScope: ex.rights_usage_scope,
  rightsNote: ex.rights_note
});

function portalSnapshot() {
  const p = plans.find(row => row.status === "active" && row.published_at) || null;
  const allowed = qualificationDecision === "START";
  const planOk = allowed && (!p || planCurrentlyQualified(p));
  const planItems = p ? items.filter(i => i.home_plan_id === p.id) : [];
  return {
    client: { id: CLIENT, firstName: "Osobo Fikcyjna", stageLabel: "Prowadzenie", goal: "Fikcyjny cel" },
    serverDate: "2026-12-02",
    contactRequests: copy(questions),
    guidanceCurrent: allowed && Boolean(!p || planOk),
    guidanceStoppedByQualification: !allowed,
    guidanceRequiresTrainerConfirmation: allowed && Boolean(p && !planOk),
    homePlan: allowed && p && planOk ? {
      id: p.id, title: p.title, focus: p.focus, guidanceChannel: "app",
      items: planItems.map(item => ({ id: item.id, name: item.name, dosage: item.dosage, clientCue: item.client_cue, stopCriteria: item.stop_criteria, videoUrl: item.video_url }))
    } : null,
    reports: [],
    measurements: []
  };
}

const repository = {
  auth: {
    request: async (path, options = {}) => {
      if (path.startsWith("/rest/v1/exercises")) {
        const url = new URL(`http://local${path}`);
        const orParam = url.searchParams.get("or") || "";
        const terms = [...orParam.matchAll(/\*([^*]+)\*/g)].map(m => m[1].toLowerCase());
        const reviewed = exercisesCatalog.filter(ex => ex.quality_status === "reviewed" && ex.text_review_status === "reviewed");
        const matched = terms.length ? reviewed.filter(ex => terms.some(t => [ex.name, ex.name_en, ex.client_name, ex.pattern, ex.equipment].some(v => String(v || "").toLowerCase().includes(t)))) : reviewed;
        return copy(matched);
      }
      const name = path.split("/").at(-1), a = options.body || {};
      proof.rpcCalls.push(name);

      if (name === "exercise_library_catalog") {
        if (role !== "trainer") throw error("Brak dostępu", 403);
        const q = String(a.p_search || "").trim().toLowerCase();
        const filtered = exercisesCatalog.filter(ex => (!a.p_only_queue || ex.review_queue_rank != null)
          && (!q || [ex.name, ex.name_en, ex.client_name, ex.catalog_id, ex.equipment].some(v => String(v || "").toLowerCase().includes(q))));
        return {
          items: filtered.map(catalogProjection),
          total: exercisesCatalog.length,
          queueTotal: exercisesCatalog.filter(ex => ex.review_queue_rank != null).length,
          reviewedTextTotal: exercisesCatalog.filter(ex => ex.text_review_status === "reviewed").length,
          reviewedMediaTotal: exercisesCatalog.filter(ex => ex.video_review_status === "reviewed" && ex.rights_status === "confirmed").length
        };
      }
      if (name === "qualify_exercise_text") {
        if (role !== "trainer") throw error("Brak dostępu", 403);
        const ex = exercisesCatalog.find(row => row.id === a.p_exercise_id);
        if (!ex) throw error("Nie znaleziono ćwiczenia", 404);
        if (ex.content_sha256 && a.p_expected_hash !== ex.content_sha256) throw error("Hash treści uległ zmianie", 409);
        if (a.p_name) { ex.name = a.p_name; ex.client_name = a.p_name; }
        if (a.p_client_instruction) ex.client_instruction = a.p_client_instruction;
        ex.text_review_status = a.p_decision;
        ex.quality_status = a.p_decision === "reviewed" ? "reviewed" : a.p_decision === "rejected" ? "needs_review" : "draft";
        proof.qualifiedText++;
        return catalogProjection(ex);
      }
      if (name === "qualify_exercise_media") {
        if (role !== "trainer") throw error("Brak dostępu", 403);
        const ex = exercisesCatalog.find(row => row.id === a.p_exercise_id);
        if (!ex) throw error("Nie znaleziono ćwiczenia", 404);
        if (a.p_video_decision === "reviewed" && (a.p_rights_status !== "confirmed" || !String(a.p_video_url || "").startsWith("https://"))) {
          throw error("Zatwierdzenie wideo wymaga potwierdzonych praw i adresu HTTPS", 400);
        }
        ex.video_review_status = a.p_video_decision;
        ex.rights_status = a.p_rights_status;
        ex.rights_usage_scope = a.p_rights_scope;
        ex.rights_note = a.p_rights_note;
        ex.approved_video_url = a.p_video_decision === "reviewed" ? a.p_video_url : null;
        proof.qualifiedMedia++;
        return catalogProjection(ex);
      }
      if (name === "guidance_training_program") {
        const p = plans.find(row => row.id === a.p_home_plan_id) || activePlan();
        const allowed = qualificationDecision === "START";
        const planOk = planCurrentlyQualified(p);
        return {
          plan: copy(p),
          items: copy(items.filter(i => i.home_plan_id === p.id)),
          guidanceStoppedByQualification: p.status === "active" && !allowed,
          guidanceRequiresTrainerConfirmation: p.status === "active" && Boolean(p.published_at) && allowed && !planOk
        };
      }
      if (name === "current_guidance_training") {
        if (qualificationDecision !== "START") return { plan: null, items: [], guidanceStoppedByQualification: true, guidanceRequiresTrainerConfirmation: false };
        const p = plans.find(row => row.status === "active" && row.published_at);
        if (p && !planCurrentlyQualified(p)) return { plan: null, items: [], guidanceStoppedByQualification: false, guidanceRequiresTrainerConfirmation: true };
        return { plan: p ? copy(p) : null, items: p ? copy(items.filter(i => i.home_plan_id === p.id)) : [], guidanceStoppedByQualification: false, guidanceRequiresTrainerConfirmation: false };
      }
      if (name === "confirm_home_plan_qualification") {
        if (role !== "trainer") throw error("Brak dostępu", 403);
        if (qualificationDecision !== "START") throw error("Wymagana kwalifikacja START", 400);
        const p = plans.find(row => row.id === a.p_home_plan_id && row.status === "active" && row.published_at);
        if (!p) throw error("Brak aktywnego programu", 404);
        p.qualified_pwd_session_id = pwdSessionId;
        p.qualified_pwd_version_hash = pwdVersionHash;
        proof.confirmations++;
        return copy(p);
      }
      if (name === "guidance_training_history") {
        const visible = copy(executions.filter(e => role === "trainer" || e.source_actor_type === "client"))
          .sort((x, y) => String(y.started_at).localeCompare(String(x.started_at)) || String(y.id).localeCompare(String(x.id)));
        const limit = Math.max(1, Math.min(Number(a.p_limit || 50), 50));
        const filtered = a.p_before_started_at
          ? visible.filter(e => e.started_at < a.p_before_started_at || (e.started_at === a.p_before_started_at && e.id < (a.p_before_id || "zzzz")))
          : visible;
        return filtered.slice(0, limit);
      }
      if (name === "save_guidance_training_draft") {
        const p = plans.find(row => row.id === a.p_home_plan_id);
        if (role !== "trainer" || !p || p.approved_at || a.p_expected_revision !== p.content_revision) throw error("Szkic niedostępny");
        if (qualificationDecision !== "START") throw error("Wymagana kwalifikacja START");
        p.training_units = copy(a.p_units);
        p.content_revision++;
        const nextItems = a.p_items.map((item, idx) => {
          const baseEx = exercisesCatalog.find(ex => ex.id === item.exerciseId);
          if (!baseEx || baseEx.quality_status !== "reviewed" || baseEx.text_review_status !== "reviewed") {
            throw error("Wybierz zatwierdzone ćwiczenie z przeglądem tekstu", 400);
          }
          const useVid = Boolean(item.useVideo);
          if (useVid && (baseEx.video_review_status !== "reviewed" || baseEx.rights_status !== "confirmed" || !baseEx.approved_video_url)) {
            throw error("Film wymaga osobnego zatwierdzenia i praw", 400);
          }
          const variants = {};
          for (const [vk, v] of Object.entries(item.trainingSpec?.variants || {})) {
            const varEx = v.exerciseId ? exercisesCatalog.find(ex => ex.id === v.exerciseId) : null;
            if (v.exerciseId && (!varEx || varEx.quality_status !== "reviewed")) throw error("Wariant wymaga zatwierdzonego ćwiczenia", 400);
            const varSnap = varEx ? snapshotExercise(varEx, Boolean(v.useVideo)) : null;
            if (v.useVideo && (!varSnap || varSnap.videoReview !== "reviewed" || !varSnap.approvedVideoUrl)) {
              throw error("Zamiennik bez własnego zatwierdzonego wideo nie może użyć filmu bazowego", 400);
            }
            variants[vk] = {
              ...v,
              ...(varSnap ? { exerciseSnapshot: varSnap } : {}),
              ...(v.useVideo && varSnap?.approvedVideoUrl ? { videoUrl: varSnap.approvedVideoUrl } : {}),
              ...(vk === "substitute" && v.inheritBaseCue === undefined ? { inheritBaseCue: false } : {})
            };
          }
          return {
            id: item.id,
            home_plan_id: p.id,
            client_id: CLIENT,
            exercise_id: baseEx.id,
            name: item.name,
            dosage: item.dosage,
            frequency: item.frequency,
            client_cue: item.clientCue,
            stop_criteria: item.stopCriteria,
            sort_order: item.sortOrder ?? idx,
            status: "active",
            video_url: useVid ? baseEx.approved_video_url : null,
            training_spec: {
              ...item.trainingSpec,
              variants,
              exerciseSnapshot: snapshotExercise(baseEx, useVid)
            }
          };
        });
        items = [...items.filter(i => i.home_plan_id !== p.id), ...nextItems];
        return { plan: copy(p), items: copy(nextItems) };
      }
      if (name === "start_guidance_training_execution") {
        if (qualificationDecision !== "START") throw error("Wstrzymano prowadzenie — wymagana kwalifikacja START");
        const replay = executions.find(e => e.id === a.p_start_id);
        if (replay) return copy(replay);
        const p = plans.find(row => row.id === a.p_home_plan_id && row.status === "active");
        if (!p || !planCurrentlyQualified(p)) throw error("Wersja nie jest potwierdzona dla aktualnego START");
        const pItems = items.filter(i => i.home_plan_id === p.id);
        const e = {
          id: a.p_start_id,
          unit_id: a.p_unit_id,
          home_plan_id: p.id,
          client_id: CLIENT,
          revision: 0,
          status: "in_progress",
          source_actor_type: role,
          started_at: new Date().toISOString(),
          release_version: p.release_version,
          instruction_snapshot: { plan: copy(p), items: copy(pItems) },
          checkpoints: [],
          decisions: []
        };
        executions.push(e);
        proof.starts++;
        return copy(e);
      }
      if (["save_guidance_training_checkpoint", "correct_guidance_training_execution"].includes(name)) {
        const isCorr = name.startsWith("correct_");
        const e = ownedExecution(a.p_execution_id), existing = e.checkpoints.find(c => c.id === a.p_submission_id);
        if (existing) return copy(existing);
        const ep = plans.find(row => row.id === e.home_plan_id);
        if (!isCorr && !planCurrentlyQualified(ep)) throw error("Kwalifikacja utracona lub wymaga potwierdzenia trenera — dozwolona wyłącznie korekta historii");
        if (e.revision !== a.p_expected_revision) throw error("Konflikt rewizji");
        for (const result of a.p_payload.items || []) {
          for (const set of result.sets || []) {
            if (set.confirmed !== true) throw error("Wartość niepotwierdzona", 400);
          }
        }
        const checkpoint = {
          id: a.p_submission_id,
          execution_id: e.id,
          revision: e.revision + 1,
          payload: copy(a.p_payload),
          status: a.p_payload.status,
          kind: isCorr ? "correction" : "checkpoint",
          recorded_at: new Date().toISOString(),
          actor_role: role,
          reason: a.p_reason || null
        };
        e.checkpoints.push(checkpoint);
        e.revision = checkpoint.revision;
        e.status = checkpoint.status;
        e.latest_payload = copy(checkpoint.payload);
        proof.checkpoints++;
        if (isCorr) proof.corrections++;
        if (dropNext) { dropNext = false; throw error("Fikcyjna utrata odpowiedzi po zapisie", 0); }
        return copy(checkpoint);
      }
      if (name === "record_guidance_training_decision") {
        if (role !== "trainer") throw error("Odmowa", 403);
        const e = ownedExecution(a.p_execution_id);
        if (!e.checkpoints.some(c => c.revision === a.p_checkpoint_revision)) throw error("Brak dowodu");
        const d = { interpretation: a.p_interpretation, decision: a.p_decision, execution_id: e.id, checkpoint_revision: a.p_checkpoint_revision, created_at: new Date().toISOString() };
        decisions.push(d);
        e.decisions.push(d);
        proof.decisions++;
        return copy(d);
      }
      throw error("Nieznana operacja", 404);
    }
  },
  getClientPortalSnapshot: async () => portalSnapshot(),
  saveClientContactRequest: async input => {
    const prior = questions.find(q => q.id === input.submissionId);
    if (prior) return copy(prior);
    const p = plans.find(row => row.status === "active");
    if (!p || !items.some(item => item.home_plan_id === p.id && item.id === input.homePlanItemId)) throw error("Kontekst pytania nieaktualny");
    const receipt = { id: input.submissionId, homePlanItemId: input.homePlanItemId, savedAt: new Date().toISOString(), text: input.question };
    questions.push(receipt);
    proof.questions++;
    return copy(receipt);
  }
};

const state = { repository, profile: { id: "trainer-fictional" }, activeClientId: CLIENT, loading: false, loadError: null, trainerAttentionView: false, workspace: null };

function render() {
  clear(root);
  if (role === "trainer") {
    const workspace = {
      client: { id: CLIENT, name: "Osoba Fikcyjna" },
      homePlans: copy(plans),
      homePlanItems: copy(items),
      guidanceStartGate: startGateState(),
      guidanceObservationNotes: [],
      sessions: reviewSessionsCount ? [{ id: "rev-1", session_type: "session", date: "2026-12-02" }] : []
    };
    state.workspace = workspace;
    root.append(create("h1", { text: "Panel trenera — fikcyjny odbiór T1" }), create("main", { className: "workspace" }, [
      plansSection(workspace, {
        onApproveHomePlan: async id => {
          if (qualificationDecision !== "START") throw error("Brak aktualnej kwalifikacji START");
          const p = plans.find(row => row.id === id) || activePlan();
          if (!items.some(i => i.home_plan_id === p.id)) throw error("Brak działań");
          p.approved_at = new Date().toISOString();
          p.qualified_pwd_session_id = pwdSessionId;
          p.qualified_pwd_version_hash = pwdVersionHash;
          render();
        },
        onPublishHomePlan: async id => {
          if (qualificationDecision !== "START") throw error("Brak aktualnej kwalifikacji START");
          const p = plans.find(row => row.id === id) || activePlan();
          if (!p.approved_at) throw error("Brak zatwierdzenia");
          for (const prev of plans) if (prev.status === "active") prev.status = "archived";
          p.status = "active";
          p.published_at = new Date().toISOString();
          p.qualified_pwd_session_id = pwdSessionId;
          p.qualified_pwd_version_hash = pwdVersionHash;
          render();
        },
        onCloneHomePlan: async id => {
          if (qualificationDecision !== "START") throw error("Brak aktualnej kwalifikacji START");
          const src = plans.find(row => row.id === id) || activePlan();
          const clonedId = `d1000000-0000-4000-8000-00000000000${plans.length + 1}`;
          const copyPlan = { ...copy(src), id: clonedId, status: "draft", approved_at: null, published_at: null, content_revision: 1, release_version: src.release_version + 1 };
          plans.unshift(copyPlan);
          for (const it of items.filter(x => x.home_plan_id === src.id)) {
            items.push({ ...copy(it), id: crypto.randomUUID(), home_plan_id: clonedId });
          }
          currentPlanId = clonedId;
          proof.clones++;
          render();
        },
        onRecordGuidanceDelivery: () => {},
        onWithdrawHomePlan: () => {},
        onSaveHomePlan: () => {},
        onSaveHomePlanItem: () => {},
        onAddGuidanceObservation: () => {}
      })
    ]));
    mountTrainerTraining(root, state, async (_, operation) => operation(), async () => render());
  } else {
    const snapshot = portalSnapshot();
    state.clientPortal = { snapshot };
    renderClient(root, { snapshot, onReload: render, onLogout: () => {}, onStartContact: () => {} });
    void mountClientTraining(root, state);
  }
}

// Local T2 renderer checks. Source projection is independently exercised in SQL.
const trainerProfile={id:"a1000000-0000-4000-8000-000000000001",role:"trainer",display_name:"Trener fikcyjny"};
const signalReviews=[];
function t2Workspace(){
 const sources=executions.flatMap(e=>{
  const c=e.checkpoints.at(-1);if(!c)return [];
  return (c.payload.items.length?c.payload.items:[null]).map(result=>{
   const instruction=e.instruction_snapshot.items.find(i=>i.id===result?.itemId);
   const reason=c.status==="in_progress"?null:c.status==="stopped"&&result?.status!=="not_done"?"stopped":result?.status==="changed_or_partial"?"changed":null;
   return {id:e.id+"/"+(result?.itemId || e.unit_id),client_id:CLIENT,execution_id:e.id,home_plan_id:e.home_plan_id,unit_id:e.unit_id,item_id:result?.itemId || null,
    action_name:instruction?.name || "Jednostka",plan_title:e.instruction_snapshot.plan.title,release_version:e.release_version,checkpoint_id:c.id,revision:c.revision,
    source_revision:String(c.revision).padStart(10,"0")+"/"+c.id,occurred_at:c.payload.occurredAt,recorded_at:c.recorded_at,execution_status:c.status,item_status:result?.status || null,review_reason:reason};
  });
 });
 return {client:{id:CLIENT,name:"Osoba Fikcyjna",status:"active",stage:3,next_session_date:null,next_review_date:null,owner_trainer_id:trainerProfile.id},sessions:[],intakes:[],assessments:[],preSessionChecks:[],trainingLoad:[],reports:[],measurements:[],cycleDecisions:[],guidanceObservationNotes:[],
  guidanceEvents:questions.map(q=>({id:q.id,client_id:CLIENT,event_date:q.savedAt.slice(0,10),created_at:q.savedAt,kind:"client_contact_request",contact_requested:"true",note:q.text,payload:{note:q.text,contact_requested:true}})),
  signalReviews:copy(signalReviews),trainingAttentionSources:sources,homePlans:copy(plans),homePlanItems:copy(items),guidanceStartGate:startGateState(),questionnaireOverview:{hasActiveAccess:true,assignments:[]}};
}
function showT2Trainer(attention=false){
 role="trainer";const workspace=t2Workspace();
 const snapshot={clients:[workspace.client],sessions:[],trainingLoad:[],preSessionChecks:[],guidanceEvents:workspace.guidanceEvents,signalReviews:workspace.signalReviews,trainingAttentionSources:workspace.trainingAttentionSources,questionnaireAssignments:[]};
 const model=buildTrainerAttentionModel(snapshot,{today:"2026-12-03",trainerProfile});
 state.profile=trainerProfile;state.workspace=workspace;
 renderTrainer(root,{profile:trainerProfile,environment:"qa",clients:[workspace.client],activeClientId:CLIENT,workspace,attentionSignals:collectWorkspaceSignals(workspace),trainerAttentionView:attention,trainerAttention:model,
  onShowTrainerAttention:()=>showT2Trainer(true),onOpenClientContext:()=>showT2Trainer(false),onSelectClient:()=>showT2Trainer(false),onReload:()=>showT2Trainer(attention),
  onAttentionReview:(item,outcome)=>{signalReviews.push({id:crypto.randomUUID(),client_id:CLIENT,signal_key:item.signalKey,outcome,contact_resolved_at:null,reviewed_at:new Date().toISOString()});showT2Trainer(true);},
  onLogout:()=>{},onManageMfa:()=>{}});
 if(!attention)mountTrainerTraining(root,state,async(_,operation)=>operation(),async()=>showT2Trainer(false));
 return copy({attention:model.attention,reviews:signalReviews,plans,items});
}

document.querySelector("#fixture-controls").append(
  button("Widok trenera", { onclick: () => { role = "trainer"; render(); } }),
  button("Widok klienta", { onclick: () => { role = "client"; render(); } }),
  button("Utrać następną odpowiedź zapisu", { onclick: () => { dropNext = true; } })
);

window.trainingFixture = {
  proof,
  showT2Trainer,
  signalReviews:()=>copy(signalReviews),
  read: () => copy({ plan: activePlan(), plans, items, executions, questions, decisions, exercisesCatalog, qualificationDecision, proof }),
  role: value => { role = value; render(); },
  selectPlan: id => { currentPlanId = id; render(); },
  setQualification: next => {
    pwdVersion++;
    pwdSessionId = `pwd-session-${pwdVersion}`;
    pwdVersionHash = `pwd-hash-${pwdVersion}`;
    qualificationDecision = next;
    render();
  },
  recordReviewSession: () => { reviewSessionsCount++; render(); },
  seedOldExecutions: count => {
    const basePlan = plans.find(p => p.status === "active") || activePlan();
    for (let i = 1; i <= count; i++) {
      const ts = new Date(Date.UTC(2026, 10, 1, 8, 0, i)).toISOString();
      executions.push({
        id: `10000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        unit_id: basePlan.training_units[0]?.id || "unit-1",
        home_plan_id: basePlan.id,
        client_id: CLIENT,
        revision: 1,
        status: "completed",
        source_actor_type: "client",
        started_at: ts,
        release_version: basePlan.release_version,
        instruction_snapshot: { plan: copy(basePlan), items: [] },
        checkpoints: [],
        latest_payload: { status: "completed", occurredAt: ts, items: [] },
        decisions: []
      });
    }
    render();
  }
};
render();
