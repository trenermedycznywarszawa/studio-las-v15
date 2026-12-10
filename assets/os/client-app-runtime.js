import { ClientPortalController } from "./client-portal-controller.js";
import { ClientQuestionnaireController } from "./client-questionnaire-controller.js";
import { renderClient } from "./ui/client.js";
import { activeQuestionnaire } from "./ui/client-questionnaires.js";
import { mountClientTraining, unmountClientTraining, refreshWithTrainingDraft } from "./training-workspace.js";

export async function loadClientAppRuntime(root, state, { onLogout }) {
  const renderState = view => { const patchedQuestionnaire = renderClient(root, {
    ...view,
    profile: state.profile,
    questionnaire: state.clientQuestionnaire?.model || {},
    onReload: () => refreshWithTrainingDraft(root, () => state.clientPortal.load()),
    onLogout,
    onSaveCheckin: (id, text, contactRequested) => state.clientPortal.submit(id, text, contactRequested),
    onRetryResponse: id => state.clientPortal.retry(id),
    onStartContact: id => state.clientPortal.contacts.start(id),
    onCancelContact: id => state.clientPortal.contacts.cancel(id),
    onContactDraft: (id,text) => state.clientPortal.contacts.draft(id,text),
    onSendContact: (id,text) => state.clientPortal.contacts.submit(id,text),
    onRetryContact: id => state.clientPortal.contacts.retry(id)
  });
    if (view.accessClosed) unmountClientTraining(root);
    else if (!patchedQuestionnaire) void mountClientTraining(root, state);
  };

  state.clientPortal ||= new ClientPortalController(state.repository, renderState);
  state.clientQuestionnaire ||= new ClientQuestionnaireController(state.questionnaireApi, {
    onChange: () => {
      const q = state.clientQuestionnaire?.model;
      const pane = root.querySelector("[data-pwd34-root]");
      // Autosave updates its stable island. Do not detach input nodes or restart
      // the surrounding Guidance/training workspace on every network receipt.
      if (!state.clientPortal?.accessClosed && q?.candidate && q.assignment &&
          pane?.isConnected && pane.renderKey === q.renderKey && pane.dataset.assignmentId === q.assignment.id) {
        if (activeQuestionnaire(q) === pane) return;
      }
      state.clientPortal?.emit();
    },
    onPortalReload: () => state.clientPortal?.load(),
    onPortalInvalidated: (reason = "withdrawal") => {
      unmountClientTraining(root);
      state.clientPortal?.invalidateAccess(reason);
    }
  });
  await state.clientPortal.load();
}
