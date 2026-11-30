import { ClientPortalController } from "../../assets/os/client-portal-controller.js";
import { renderClient } from "../../assets/os/ui/client.js";
import { renderTrainer } from "../../assets/os/ui/trainer.js";

const params = new URLSearchParams(location.search);
const view = params.get("view") || "client";
const channel = params.get("channel") || "app";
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

  window.guidanceFixtureWorkspace = workspace;

  function renderTrainerView() {
    renderTrainer(root, {
      environment: "staging",
      profile: { id: "trainer-fixture", display_name: "Trener testowy" },
      clients: [workspace.client],
      activeClientId: workspace.client.id,
      workspace,
      attentionSignals: [],
      onSelectClient() {},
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
      onContactDraft: (id, text) => controller.contacts.draft(id, text),
      onSendContact: (id, text) => controller.contacts.submit(id, text),
      onRetryContact: id => controller.contacts.retry(id)
    });
  });

  window.guidanceClientSnapshot = () => structuredClone(snapshot);
  controller.load();
}
