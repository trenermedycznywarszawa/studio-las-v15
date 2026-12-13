import { assertCurrentReviewOwner } from "./trainer-review-access.js";
import { clientUpdateAction } from "./client-update-action.js";
import { TrainerAttentionController } from "./trainer-attention-controller.js";
import { TrainerWorkspaceLoader } from "./trainer-workspace-loader.js";
import { collectWorkspaceSignals } from "./trainer-signals.js";
import { loadClientAppRuntime } from "./client-app-runtime.js";
import { QuestionnaireApi } from "./questionnaire-api.js";
import { guidanceActions, guidanceLoopActions } from "./guidance-actions.js";
import { assertNoPersistentHealthData, clearAuthArtifactsFromUrl, getPasswordSetupContext, getRuntimeConfig, isInsufficientAal, submitPasswordLogin, userSafeError } from "./runtime.js";
import { StudioLasRepository, SupabaseAuth } from "./data.js";
import { InquiryController } from "./inquiries-controller.js";
import { withoutReviewedSignals } from "./decision-support.js";
import { consumePasswordCallback, preparePasswordSetup, renderPasswordSetup, renderRecoveryRequest, requestPasswordRecovery, updatePassword } from "./password-auth.js";
import { renderFatal, renderLoading, renderLogin } from "./ui/common.js";
import { renderTrainer } from "./ui/trainer.js";
import { TrainerMfaController } from "./trainer-mfa.js";
import { savePwdWorkflow } from "./pwd.js";
import { renderTrainerMfa } from "./ui/trainer-mfa.js";
import { createRuntimeFeedback } from "./ui/runtime-feedback.js";
import { mountTrainerTraining } from "./training-workspace.js";

const root = document.getElementById("app");
const state = {
  config: null,
  auth: null,
  repository: null,
  questionnaireApi: null,
  clientQuestionnaire: null,
  inquiryController: null,
  mfa: null,
  mfaView: null,
  profile: null,
  clients: [],
  activeClientId: "",
  workspace: null,
  clientPortal: null,
  trainerAttentionEnabled: true, trainerAttentionView: true,
  snapshot: null
};

const { announce, withWrite, reset: resetFeedback } = createRuntimeFeedback(() => state.config?.mode);
const trainerLoader = new TrainerWorkspaceLoader(state, renderTrainerState);
const trainerAttentionController = new TrainerAttentionController(state, {
  render: renderTrainerState, withWrite,
  resetWorkspace: () => trainerLoader.reset(),
  resetInquirySelection: () => state.inquiryController.select(""),
  loadWorkspace: clientId => loadTrainerWorkspace(clientId, true),
  refreshInquiry: async () => { await state.inquiryController.refresh().catch(error => { state.inquiryController.error = error; }); }
});

async function logout() {
  trainerAttentionController.reset();
  trainerLoader.reset();
  resetFeedback();
  state.clientPortal?.reset();
  state.clientPortal = null;
  state.clientQuestionnaire?.reset();
  state.mfa?.clear();
  state.inquiryController?.reset();
  renderLoading(root, "Wylogowywanie…");
  await state.auth.logout();
  state.profile = null;
  state.clients = [];
  state.activeClientId = "";
  state.workspace = null;
  state.snapshot = null;
  state.mfaView = null;
  showLogin();
}

function showLogin(message = "") {
  renderLogin(root, {
    environment: state.config?.mode,
    message,
    onRecover: () => showRecoveryRequest(),
    onSubmit: async ({ email, password }) => {
      try {
        renderLoading(root, "Weryfikowanie konta…");
        await submitPasswordLogin(state.auth, { email, password });
        await loadAuthenticatedRuntime();
      } catch (error) {
        showLogin(userSafeError(error, state.config?.mode));
      }
    }
  });
}

function showRecoveryRequest({ sent = false, message = "" } = {}) {
  renderRecoveryRequest(root, {
    sent,
    message,
    onCancel: () => showLogin(),
    onSubmit: async email => {
      try {
        renderLoading(root, "Wysyłanie bezpiecznego linku…");
        const redirectTo = `${window.location.origin}${window.location.pathname}`;
        await requestPasswordRecovery(state.auth, email, redirectTo);
        showRecoveryRequest({ sent: true });
      } catch (error) {
        showRecoveryRequest({ message: userSafeError(error, state.config?.mode) });
      }
    }
  });
}

async function showPasswordSetup(context, message = "") {
  const view = await preparePasswordSetup(state.auth, state.mfa);
  if (view.status !== "verified") {
    renderMfaView(view, message);
    return;
  }
  renderPasswordSetup(root, {
    context,
    message,
    onCancel: () => logout().catch(handleRuntimeError),
    onSubmit: async password => {
      try {
        renderLoading(root, "Zapisywanie nowego hasła…");
        await updatePassword(state.auth, password);
        await loadAuthenticatedRuntime();
      } catch (error) {
        await showPasswordSetup(context, userSafeError(error, state.config?.mode));
      }
    }
  });
}

async function loadAuthenticatedRuntime() {
  renderLoading(root, "Sprawdzanie uprawnień…");
  state.profile = await state.auth.getProfile();

  if (state.profile.role === "trainer") {
    if (state.auth.getAuthenticatorAssuranceLevel() !== "aal2") state.auth.suspendSessionPersistence();
    await enforceTrainerMfa();
    return;
  }

  if (state.profile.role === "client") {
    await loadClientAppRuntime(root, state, { onLogout: () => logout().catch(handleRuntimeError) });
    state.auth.persistCurrentSession();
    return;
  }
  throw new Error("Nieobsługiwana rola profilu");
}

function renderMfaView(view, message = "") {
  state.mfaView = view;
  renderTrainerMfa(root, {
    view,
    message,
    onStartEnrollment: () => advanceMfa(
      () => state.mfa.beginEnrollment(),
      "Przygotowywanie aplikacji uwierzytelniającej…"
    ),
    onVerify: code => advanceMfa(
      () => state.mfa.verify(code),
      "Sprawdzanie kodu z aplikacji uwierzytelniającej…"
    ),
    onRetry: () => advanceMfa(
      () => state.mfa.prepare(),
      "Tworzenie nowego wyzwania…"
    ),
    onLogout: () => logout().catch(handleRuntimeError),
    onRemoveFactor: index => removeMfaFactor(index),
    onBack: () => loadTrainer(state.activeClientId).catch(handleRuntimeError)
  });
}

async function advanceMfa(operation, loadingMessage) {
  try {
    renderLoading(root, loadingMessage);
    const next = await operation();
    if (next.status === "verified") {
      state.mfaView = null;
      const pending = getPasswordSetupContext();
      if (pending) await showPasswordSetup(pending);
      else await loadTrainer(state.activeClientId).catch(handleRuntimeError);
      return;
    }
    renderMfaView(next);
  } catch (error) {
    const fallback = state.mfaView || { status: "enrollment_required" };
    renderMfaView(fallback, userSafeError(error, state.config?.mode));
  }
}

async function enforceTrainerMfa() {
  await advanceMfa(() => state.mfa.prepare(), "Sprawdzanie dodatkowego zabezpieczenia…");
}

async function showMfaManagement() {
  try {
    renderLoading(root, "Ładowanie ustawień zabezpieczeń…");
    renderMfaView(await state.mfa.management());
  } catch (error) {
    handleRuntimeError(error);
  }
}

async function removeMfaFactor(index) {
  if (!window.confirm("Usunąć tę aplikację uwierzytelniającą z konta?")) return;
  try {
    renderLoading(root, "Usuwanie aplikacji uwierzytelniającej…");
    const next = await state.mfa.removeFactor(index);
    if (next.status === "verified") {
      state.mfaView = null;
      const pending = getPasswordSetupContext();
      if (pending) await showPasswordSetup(pending);
      else await loadTrainer(state.activeClientId).catch(handleRuntimeError);
      return;
    }
    renderMfaView(next);
  } catch (error) {
    const fallback = state.mfaView || { status: "management", factors: [] };
    renderMfaView(fallback, userSafeError(error, state.config?.mode));
  }
}

async function loadQuestionnaireSubmissionsForTrainer(workspace, clientId) {
  if (!workspace || !clientId) return;
  const [submissions, overview] = await Promise.all([state.questionnaireApi.trainerSubmissions(clientId), state.questionnaireApi.trainerOverview(clientId)]);
  workspace.questionnaireOverview = overview;
  workspace.questionnaireSubmissions = Array.isArray(submissions) ? submissions : [];
}

async function loadTrainerWorkspace(clientId, refreshClients = false) {
  await trainerLoader.load(clientId, refreshClients, loadQuestionnaireSubmissionsForTrainer);
}

async function loadTrainer(preferredClientId = state.activeClientId) {
  let mfaView;
  try { mfaView = await state.mfa.prepare(); }
  catch (error) {
    state.loading = false;
    state.loadError = "Nie udało się sprawdzić dostępu. Odśwież przed kolejnym zapisem.";
    renderTrainerState();
    throw error;
  }
  if (mfaView.status !== "verified") {
    renderMfaView(mfaView);
    return;
  }
  state.mfaView = null;
  if (state.trainerAttentionView) { await trainerAttentionController.refresh({clearSelection:true}); return; }
  await loadTrainerWorkspace(preferredClientId, true);
  await state.inquiryController.refresh().catch(error => { state.inquiryController.error = error; });
  renderTrainerState();
}

async function selectClient(clientId) {
  await trainerAttentionController.openClient(clientId);
}

function renderTrainerState() {
  const generatedSignals = collectWorkspaceSignals(state.workspace || {});
  const attentionSignals = withoutReviewedSignals(generatedSignals, state.workspace?.signalReviews);
  const clientId = state.activeClientId;
  const reloadWorkspace = () => loadTrainerWorkspace(clientId);

  renderTrainer(root, {
    ...trainerAttentionController.renderBindings(handleRuntimeError),
    environment: state.config?.mode,
    profile: state.profile,
    clients: state.clients,
    activeClientId: state.activeClientId,
    workspace: state.workspace,
    loading: state.loading,
    loadError: state.loadError,
    onRetrySection: section => trainerLoader.section(section).catch(handleRuntimeError),
    attentionSignals,
    onSelectClient: clientId => selectClient(clientId).catch(handleRuntimeError),
    onReload: () => loadTrainer(state.activeClientId).catch(handleRuntimeError),
    onLogout: () => logout().catch(handleRuntimeError),
    onManageMfa: () => showMfaManagement(),
    onUpdateClient: clientUpdateAction(state, trainerLoader, trainerAttentionController, withWrite, loadTrainerWorkspace),
    onAssignQuestionnaire: () => withWrite("Przypisywanie ankiety", () => state.questionnaireApi.assignActive(clientId), reloadWorkspace).catch(handleRuntimeError),
    onSavePwd: async values => {
      await withWrite("Zapisywanie pierwszej wizyty diagnostycznej", () => savePwdWorkflow(state.repository, state.activeClientId, values), reloadWorkspace);
    },
    onSaveSession: async values => {
      await withWrite("Zapisywanie sesji", () => state.repository.saveSession(state.activeClientId, values), reloadWorkspace);
    },
    onSaveMeasurement: async values => {
      await withWrite("Zapisywanie pomiaru", () => state.repository.saveMeasurement(state.activeClientId, values), reloadWorkspace);
    },
    onSaveTrainingLoad: async values => {
      await withWrite("Zapisywanie odczytu", () => state.repository.saveTrainingLoad(state.activeClientId, values), reloadWorkspace);
    },
    onSaveAssessment: async values => {
      await withWrite("Zapisywanie obserwacji", () => state.repository.saveAssessment(state.activeClientId, values), reloadWorkspace);
    },
    onSaveHomePlan: async values => {
      await withWrite("Zapisywanie planu", () => state.repository.saveHomePlan(state.activeClientId, values), reloadWorkspace);
    },
    onSaveHomePlanItem: async (homePlanId, values) => {
      await withWrite("Zapisywanie zadania", () =>
        state.repository.saveHomePlanItem(state.activeClientId, homePlanId, values), reloadWorkspace
      );
    },
    ...guidanceActions(state.repository, state.activeClientId, withWrite, reloadWorkspace),
    onResolveSignalContact: (id, note) => withWrite("Zapisywanie kontaktu", async () => {
      await assertCurrentReviewOwner(state.repository, clientId, state.profile.id);
      return state.repository.rpc("resolve_trainer_signal_contact", {p_review_id:id,p_note:note});
    }, reloadWorkspace),
    onPublishHomePlan: async homePlanId => {
      await withWrite("Publikowanie wskazówki", () => state.repository.publishHomePlanGuidance(homePlanId), reloadWorkspace);
    },
    onWithdrawHomePlan: async homePlanId => {
      await withWrite("Wycofywanie wskazówki", () => state.repository.withdrawHomePlanGuidance(homePlanId), reloadWorkspace);
    },
    onConfirmHomePlanPaperRetirement: async homePlanId => {
      await withWrite("Potwierdzanie wycofania poprzedniej kopii papierowej", () =>
        state.repository.confirmHomePlanPaperRetirement(homePlanId), reloadWorkspace
      );
    },
    onRecordGuidanceDelivery: async (homePlanId, deliveryStatus) => {
      await withWrite("Zapisywanie dostarczenia", () =>
        state.repository.recordHomePlanGuidanceDelivery(homePlanId, deliveryStatus), reloadWorkspace
      );
    },
    ...guidanceLoopActions(state.repository, clientId, withWrite, reloadWorkspace),
    onSaveCycleDecision: async values => {
      await withWrite("Zapisywanie decyzji co dalej", () => state.repository.saveCycleDecision(
        state.profile.id, state.activeClientId, values
      ), reloadWorkspace);
    },
    onReviewSignal: async (signalKey, outcome) => {
      await withWrite("Zapisywanie przeglądu sygnału", async () => {
        await assertCurrentReviewOwner(state.repository, clientId, state.profile.id);
        return state.repository.saveSignalReview(state.profile.id, clientId, signalKey, outcome);
      }, reloadWorkspace);
    },
    onTransitionReport: (report, action, reason) => withWrite(
      action === "approve" ? "Zatwierdzanie raportu" : action === "publish" ? "Publikowanie raportu" : "Wycofywanie raportu",
      () => state.repository.transitionReport(report, action, reason), reloadWorkspace),
    onSaveReport: async values => {
      await withWrite("Zapisywanie raportu", () =>
        state.repository.saveReport(state.profile.id, state.activeClientId, values), reloadWorkspace
      );
    }
  });

  if (!state.trainerAttentionView) state.inquiryController.render(root.querySelector(".workspace"), {
    activeClientId: state.activeClientId,
    rerender: renderTrainerState,
    loadTrainer,
    onError: handleRuntimeError
  });
  mountTrainerTraining(root, state, withWrite, reloadWorkspace);
}

function handleRuntimeError(error) {
  const message = error?.displayMessage || userSafeError(error, state.config?.mode);
  announce(message, "error", error?.retryRefresh);
  const status = Number(error?.status || 0);
  if (isInsufficientAal(error)) {
    const pending = getPasswordSetupContext();
    if (pending) showPasswordSetup(pending, message).catch(() => showLogin(message));
    else enforceTrainerMfa().catch(() => showLogin(message));
  } else if (status === 401) showLogin(message);
  else if (status === 403 && state.profile?.role === "trainer"
    && state.auth.getAuthenticatorAssuranceLevel() !== "aal2") {
    enforceTrainerMfa().catch(() => showLogin(message));
  }
}

async function initialize() {
  try {
    state.config = getRuntimeConfig();
    state.auth = new SupabaseAuth(state.config);
    state.repository = new StudioLasRepository(state.config, state.auth);
    state.questionnaireApi = new QuestionnaireApi(state.repository);
    state.inquiryController = new InquiryController(state.config, state.auth, withWrite);
    state.mfa = new TrainerMfaController(state.auth);
    const callback = consumePasswordCallback(state.auth);
    assertNoPersistentHealthData();

    if (callback) {
      renderLoading(root, "Weryfikowanie bezpiecznego linku…");
      await state.auth.getUser();
      await showPasswordSetup(callback.type);
      return;
    }

    clearAuthArtifactsFromUrl();
    renderLoading(root);
    const restored = await state.auth.restore();
    if (!restored) {
      showLogin();
      return;
    }

    const pendingContext = getPasswordSetupContext();
    if (pendingContext) {
      await state.auth.getUser();
      await showPasswordSetup(pendingContext);
      return;
    }
    await loadAuthenticatedRuntime();
  } catch (error) {
    if (error?.name === "RuntimeConfigurationError") {
      renderFatal(root, error.message);
      return;
    }
    if (Number(error?.status || 0) === 401) {
      showLogin(userSafeError(error, state.config?.mode));
      return;
    }
    renderFatal(root, userSafeError(error, state.config?.mode));
  }
}

window.addEventListener("unhandledrejection", event => {
  event.preventDefault();
  handleRuntimeError(event.reason);
});

initialize();
