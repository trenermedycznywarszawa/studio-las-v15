export function guidanceLoopActions(repository, clientId, withWrite, reloadWorkspace) {
  return {
    onOpenGuidanceLoop: values => withWrite("Zapisywanie początku epizodu", () => repository.rpc("open_guidance_loop", values), reloadWorkspace),
    onSetGuidanceFocus: values => withWrite("Zapisywanie decyzji o focus", () => repository.rpc("set_guidance_focus", values), reloadWorkspace),
    onBindGuidanceFocus: values => withWrite("Wiązanie dokładnej wersji focus", () => repository.rpc("bind_guidance_focus", values), reloadWorkspace),
    onRecordGuidanceReview: values => withWrite("Zapisywanie świadomego Review", () => repository.rpc("record_guidance_review", values), reloadWorkspace),
    onReadGuidanceReviewContext: () => repository.getClientWorkspace(clientId),
    onCloseGuidanceLoop: values => withWrite("Zamykanie epizodu zgodnie z decyzją", () => repository.rpc("close_guidance_loop", values), reloadWorkspace)
  };
}

export function guidanceActions(repository, clientId, withWrite, reloadWorkspace) {
  return {
    onResolveSignalContact: async (id, note) => {
      await withWrite("Zapisywanie kontaktu", () => repository.rpc("resolve_trainer_signal_contact", {p_review_id:id,p_note:note}), reloadWorkspace);
    },
    onAddObservationNote: async (id, values) => {
      await withWrite("Zapisywanie uzupełnienia", () => repository.addGuidanceObservationNote(id, values), reloadWorkspace);
    },
    onApproveHomePlan: async (planId, revision) => {
      await withWrite("Zatwierdzanie treści", () => repository.approveHomePlanGuidance(planId, revision), reloadWorkspace);
    },
    onCloneHomePlan: async planId => {
      await withWrite("Tworzenie nowego szkicu", () => repository.cloneHomePlanGuidance(planId), reloadWorkspace);
    },
    onEditGuidanceDraft: async (planId, values) => {
      await withWrite("Zapisywanie szkicu", () => repository.editGuidanceDraft(clientId, planId, values), reloadWorkspace);
    },
    onEditGuidanceDraftItem: async (itemId, values) => {
      await withWrite("Zapisywanie działania", () => repository.editGuidanceDraftItem(clientId, itemId, values), reloadWorkspace);
    },
  };
}
