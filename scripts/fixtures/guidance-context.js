import { ClientPortalController } from "../../assets/os/client-portal-controller.js";
import { renderClient } from "../../assets/os/ui/client.js";
import { renderTrainer } from "../../assets/os/ui/trainer.js";

const params = new URLSearchParams(location.search);
const view = params.get("view") || "client";
const channel = params.get("channel") || "app";
const presentation = params.get("scenario") === "e1";
const fixtureState = params.get("state") || "ready";
const root = document.getElementById("fixture-root");

const recordedCallbacks = {
  createPlans: [],
  createItems: [],
  editPlans: [],
  editItems: []
};
window.guidanceFixtureCallbacks = recordedCallbacks;

if (view === "trainer") {
  const workspace = {
    client: {
      id: "client-fixture",
      name: "Anna Przykładowa",
      engagement_type: "twelve_week_process",
      stage: 3,
      goal: "Swobodniejsze wchodzenie po schodach",
      next_review_date: "2026-12-14",
      start_date: "2026-11-30",
      created_at: "2026-11-01T09:00:00Z",
      updated_at: "2026-11-30T09:00:00Z"
    },
    intakes: [],
    preSessionChecks: [],
    postSessionObservations: [],
    tasks: [],
    documents: [],
    sessions: [
      {
        id: "pwd-1",
        session_type: "pwd",
        date: "2026-11-28",
        client_summary: "Pewniejsze wstawanie z krzesła i spokojne wejście na pierwsze piętro.",
        trainer_observation: "Stabilna kontrola kolana przy wolnym tempie.",
        trainer_decision: "continue_guidance",
        client_next_step: "Jedno działanie w domu."
      }
    ],
    measurements: [],
    trainingLoad: [],
    assessments: [
      {
        id: "assess-1",
        session_id: "pwd-1",
        observation_type: "trainer_observation",
        test_name: "Wstawanie z krzesła",
        result_text: "5 powtórzeń bez bólu",
        reaction_text: "Dobra tolerancja"
      }
    ],
    homePlans: [
      {
        id: "plan-draft-1",
        status: "draft",
        title: "Pierwsze 2–3 tygodnie",
        focus: "Pewniejsze wstawanie z krzesła.\nPo co: żeby odciążyć kolano na schodach.",
        instructions: "Stań stabilnie przed krzesłem.\nWariant na trudniejszy dzień: 3 powtórzenia bez pośpiechu.",
        frequency: "Po porannej kawie · wtorek i piątek",
        duration: "Pierwsze 2–3 tygodnie",
        guidance_channel: "hybrid",
        release_version: 1,
        content_revision: 1,
        approved_at: null,
        published_at: null,
        created_at: "2026-11-29T10:00:00Z"
      }
    ],
    homePlanItems: [
      {
        id: "item-draft-1",
        home_plan_id: "plan-draft-1",
        name: "Wstawanie z krzesła",
        dosage: "2 × 6 powtórzeń",
        frequency: "Po porannej kawie · wtorek i piątek",
        client_cue: "Stopy na szerokość bioder, spokojny wydech przy wstawaniu.\nWariant na trudniejszy dzień: 1 × 3 powtórzenia.",
        stop_criteria: "Przerwij przy ostrym bólu kolana.\nZgłoś utrzymujący się obrzęk.",
        video_url: "",
        status: "active",
        sort_order: 1
      }
    ],
    guidanceEvents: [],
    guidanceStartGate: {
      required: true,
      allowed: true,
      reason: "pwd_allows_start",
      pwdSessionId: "pwd-1"
    },
    reports: [],
    cycleDecisions: [],
    signalReviews: []
  };

  if (presentation) {
    // In-memory fictional presentation cases; no Auth, repository or service calls.
    const trainerId = "e1000000-0000-4000-8000-000000000001";
    const stamp = "2026-12-01T10:00:00Z";
    Object.assign(workspace.client, {
      name: "Aleksandra Przykładowa-Kowalska · wyłącznie fikcyjne dane odbioru E1",
      owner_trainer_id: trainerId,
      engagement_type: "diagnostic_visit", stage: 4,
      goal: "Swobodnie wejść po schodach.\n\nBez pośpiechu wrócić do spacerów.",
      contraindications: "Fikcyjna granica uzgodniona z trenerem.\nNie jest zaleceniem medycznym."
    });
    workspace.sectionStatus = { reports: "ready", measurements: "ready" };
    workspace.homePlans = [{
      id: "e1000000-0000-4000-8000-000000000002", status: "active",
      title: "Aktualne ustalenia · fikcyjny scenariusz E1",
      focus: workspace.client.goal, instructions: "Fikcyjna instrukcja.\n\nDrugi akapit ustaleń.",
      frequency: "Dwa uzgodnione dni", duration: "Do wspólnego przeglądu",
      guidance_channel: channel, delivery_status: "pending", release_version: 1,
      approved_at: stamp, published_at: stamp, created_at: stamp, updated_at: stamp
    }];
    workspace.homePlanItems = [{
      id: "e1000000-0000-4000-8000-000000000003", home_plan_id: workspace.homePlans[0].id,
      name: "Fikcyjne działanie", dosage: "Uzgodniona dawka", frequency: "Dwa dni",
      client_cue: "Pierwsza linia.\n\nDrugi akapit.", stop_criteria: "Fikcyjna granica przerwania.",
      status: "active", sort_order: 1, published_at: stamp, updated_at: stamp
    }];
    workspace.sessions[0].updated_at = stamp;
    workspace.sessions.push({
      id: "e1000000-0000-4000-8000-000000000004", session_type: "review", date: "2026-12-01",
      trainer_observation: "Fikcyjny Review bez oceny skuteczności.",
      trainer_decision: "  Zachować historyczne ustalenie.\n\n  Wrócić do rozmowy.  ",
      created_at: stamp, updated_at: stamp
    });
    workspace.signalReviews = [
      { id: "review-closed", signal_key: "client-observation::client-response::2026-11-30", outcome: "contact_required",
        reviewed_at: "2026-11-30T10:00:00Z", contact_resolved_at: stamp,
        contact_resolution_note: "Fikcyjny kontakt wykonano; historycznej decyzji nie zmieniono." },
      { id: "review-open", signal_key: "client-observation::client-response::2026-12-01", outcome: "contact_required",
        reviewed_at: stamp, contact_resolved_at: null }
    ];
    workspace.reports = [{
      id: "e1000000-0000-4000-8000-000000000005", workflow_version: 1, type: "twelveWeeks",
      title: "Raport fikcyjnego odbioru E1", status: "published", content: "Fikcyjne podsumowanie.\n\nKolejny krok: wspólna rozmowa.",
      trainer_working_notes: { interpretation: "Fikcyjna interpretacja; bez danych rzeczywistych." },
      created_at: stamp, updated_at: stamp, approved_at: stamp, approved_by: trainerId,
      published_at: stamp, published_by: trainerId,
      evidence_snapshot: [{ table: "sessions", id: workspace.sessions[1].id, date: "2026-12-01",
        excerpt: workspace.sessions[1].trainer_decision, source_updated_at: stamp, captured_at: stamp }]
    }];
    if (fixtureState === "empty") {
      for (const key of ["homePlans", "homePlanItems", "sessions", "assessments", "reports", "signalReviews"]) workspace[key] = [];
    }
    if (fixtureState.startsWith("section-")) workspace.sectionStatus.reports = fixtureState === "section-error" ? "failed" : "loading";
  }
  window.guidanceFixtureWorkspace = workspace;

  function renderTrainerView() {
    renderTrainer(root, {
      environment: "staging",
      profile: { id: presentation ? (fixtureState === "foreign" ? "e1000000-0000-4000-8000-000000000099" : "e1000000-0000-4000-8000-000000000001") : "trainer-fixture", role: "trainer", display_name: "Trener testowy" },
      clients: [workspace.client],
      activeClientId: workspace.client.id,
      workspace,
      loading: presentation && fixtureState === "loading",
      loadError: presentation && fixtureState === "error" ? "Fikcyjny błąd odczytu. Odśwież widok." : "",
      attentionSignals: presentation && ["contact-open", "foreign"].includes(fixtureState) ? { signals: [{
        label: "Odpowiedź klienta do przeglądu", source: "client-response", sourceDate: "2026-12-01",
        signalKey: "client-observation::client-response::2026-12-01", contactReviewId: "review-open",
        trainerQuestion: "Co uzgodnić w kontakcie?"
      }] } : [],
      onSelectClient() {},
      onShowTrainerAttention() {},
      onOpenClientContext() {},
      onReload() {},
      onLogout() {},
      onManageMfa() {},
      onCreateClient() {},
      onSavePwd() {},
      onSaveSession() {},
      onSaveMeasurement() {},
      onSaveTrainingLoad() {},
      onSaveAssessment() {},
      async onSaveHomePlan(values) {
        recordedCallbacks.createPlans.push(structuredClone(values));
        workspace.homePlans.unshift({
          id: `plan-${workspace.homePlans.length + 1}`,
          status: "draft",
          title: values.title,
          focus: values.focus,
          instructions: values.instructions || "",
          frequency: values.frequency || "",
          duration: values.duration || "",
          guidance_channel: values.guidanceChannel || "app",
          release_version: 1,
          content_revision: 1,
          approved_at: null,
          published_at: null,
          created_at: new Date().toISOString()
        });
        renderTrainerView();
      },
      async onSaveHomePlanItem(homePlanId, values) {
        recordedCallbacks.createItems.push({ homePlanId, values: structuredClone(values) });
        workspace.homePlanItems.push({
          id: `item-${workspace.homePlanItems.length + 1}`,
          home_plan_id: homePlanId,
          name: values.name,
          dosage: values.dosage || "",
          frequency: values.frequency || "",
          client_cue: values.clientCue || "",
          stop_criteria: values.stopCriteria || "",
          video_url: values.videoUrl || "",
          status: "active",
          sort_order: workspace.homePlanItems.length + 1
        });
        renderTrainerView();
      },
      async onEditGuidanceDraft(planId, values) {
        recordedCallbacks.editPlans.push({ planId, values: structuredClone(values) });
        const plan = workspace.homePlans.find(row => row.id === planId);
        if (plan) Object.assign(plan, values);
        renderTrainerView();
      },
      async onEditGuidanceDraftItem(itemId, values) {
        recordedCallbacks.editItems.push({ itemId, values: structuredClone(values) });
        const item = workspace.homePlanItems.find(row => row.id === itemId);
        if (item) Object.assign(item, values);
        renderTrainerView();
      },
      onApproveHomePlan() {},
      onCloneHomePlan() {},
      onPublishHomePlan() {},
      onWithdrawHomePlan() {},
      onConfirmHomePlanPaperRetirement() {},
      onRecordGuidanceDelivery() {},
      onSaveReport() {},
      onReviewSignal() {},
      onSaveCycleDecision() {}
    });
  }

  renderTrainerView();
} else {
  const snapshot = {
    serverDate: "2026-11-30",
    client: {
      firstName: "Anna Przykładowa",
      goal: "Swobodniejsze wchodzenie po schodach",
      stageLabel: "Aktualny kierunek",
      nextSessionDate: "2026-12-03"
    },
    homePlan: {
      id: "plan-active",
      title: "Pierwsze 2–3 tygodnie",
      focus: "Pewniejsze wstawanie z krzesła.\nPo co: żeby odciążyć kolano na schodach.",
      instructions: "Wykonuj w dni bez treningu na sali.\nTekst literalny: <script>alert(1)</script>",
      frequency: "Po porannej kawie · wtorek i piątek",
      duration: "Pierwsze 2–3 tygodnie",
      guidanceChannel: channel,
      items: [
        {
          id: "item-active",
          name: "Wstawanie z krzesła",
          dosage: "2 × 6 powtórzeń",
          frequency: "Po porannej kawie · wtorek i piątek",
          clientCue: "Stopy na szerokość bioder, spokojny wydech przy wstawaniu.\nWariant na trudniejszy dzień: 1 × 3 powtórzenia bez pośpiechu.",
          stopCriteria: "Przerwij przy ostrym bólu kolana.\nZgłoś utrzymujący się obrzęk.",
          todayResponse: null
        }
      ]
    },
    contactRequests: [],
    reports: [],
    measurements: []
  };

  const repo = {
    async getClientPortalSnapshot() {
      return structuredClone(snapshot);
    },
    async saveClientCheckin(input) {
      const receipt = {
        id: input.submissionId,
        eventDate: snapshot.serverDate,
        savedAt: new Date().toISOString(),
        text: input.response,
        contactRequested: input.contactRequested === true
      };
      snapshot.homePlan.items[0].todayResponse = receipt;
      return receipt;
    },
    async saveClientContactRequest(input) {
      const receipt = {
        id: input.submissionId,
        homePlanItemId: input.homePlanItemId,
        eventDate: snapshot.serverDate,
        savedAt: new Date().toISOString(),
        text: input.question
      };
      snapshot.contactRequests.unshift(receipt);
      return receipt;
    }
  };

  const controller = new ClientPortalController(repo, state => {
    renderClient(root, {
      ...state,
      onReload: () => controller.load(),
      onLogout: () => {},
      onSaveCheckin: (id, text, contactRequested) => controller.submit(id, text, contactRequested),
      onRetryResponse: id => controller.retry(id),
      onStartContact: id => controller.contacts.start(id),
      onCancelContact: id => controller.contacts.cancel(id),
      onContactDraft: (id, text) => controller.contacts.draft(id, text),
      onSendContact: (id, text) => controller.contacts.submit(id, text),
      onRetryContact: id => controller.contacts.retry(id)
    });
  });

  window.guidanceClientSnapshot = () => structuredClone(snapshot);
  controller.load();
}
