import { savePwdWorkflow } from "./pwd.js";

// Bind basic record forms to the loaded client, never to a later selection.
// Server authorization remains authoritative; this guard only rejects stale UI work.
export function trainerRecordActions(state, loader, attention, withWrite, reloadWorkspace) {
  const { workspace, repository, profile, activeClientId: clientId } = state;
  const actorId = profile?.id, version = loader.version, generation = attention.generation;
  const stale = message => Object.assign(new Error(message), { status: 409, displayMessage: message });
  const assertSelection = () => {
    if (!clientId || !actorId || state.activeClientId !== clientId || state.repository !== repository
      || state.profile !== profile || profile.id !== actorId || profile.role !== "trainer" || state.mfaView
      || state.trainerAttentionView || attention.generation !== generation) {
      throw stale("Widok klienta zmienił się. Otwórz jego kartę ponownie.");
    }
  };
  const assertContext = () => {
    assertSelection();
    if (state.workspace !== workspace || workspace?.client?.id !== clientId
      || loader.version !== version || state.loading || state.loadError) {
      throw stale("Brak aktualnego odczytu klienta. Odśwież przed zapisem.");
    }
  };
  const refresh = async () => {
    assertSelection();
    const request = reloadWorkspace();
    const refreshVersion = loader.version;
    await request;
    assertSelection();
    if (loader.version !== refreshVersion || state.loading || state.loadError
      || state.workspace?.client?.id !== clientId) {
      throw stale("Nie udało się potwierdzić aktualnego odczytu klienta.");
    }
  };
  let pending = false;
  const action = (label, operation) => async (...args) => {
    if (pending) throw stale("Zapis trwa.");
    pending = true;
    try {
      // Check before withWrite so an unsent operation is never marked uncertain.
      assertContext();
      return await withWrite(label, () => { assertContext(); return operation(...args); }, refresh);
    } finally { pending = false; }
  };
  return {
    onSavePwd: action("Zapisywanie pierwszej wizyty diagnostycznej", values => savePwdWorkflow(repository, clientId, values)),
    onSaveSession: action("Zapisywanie sesji", values => repository.saveSession(clientId, values)),
    onSaveMeasurement: action("Zapisywanie pomiaru", values => repository.saveMeasurement(clientId, values)),
    onSaveTrainingLoad: action("Zapisywanie odczytu", values => repository.saveTrainingLoad(clientId, values)),
    onSaveAssessment: action("Zapisywanie obserwacji", values => repository.saveAssessment(clientId, values)),
    onSaveHomePlan: action("Zapisywanie planu", values => repository.saveHomePlan(clientId, values)),
    onSaveHomePlanItem: action("Zapisywanie zadania", (homePlanId, values) => repository.saveHomePlanItem(clientId, homePlanId, values)),
    onSaveCycleDecision: action("Zapisywanie decyzji co dalej", values => repository.saveCycleDecision(actorId, clientId, values)),
    onSaveReport: action("Zapisywanie raportu", values => repository.saveReport(actorId, clientId, values))
  };
}
