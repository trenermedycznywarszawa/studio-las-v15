import { collectTrainerAttentionPages } from "./trainer-attention-snapshot.js";

// Canonical repository reads only; no separate Auth or persistence.
export async function loadClientWorkspace(repository,clientId,onCore=()=>{},ErrorType=Error) {
    const byClient = {client_id: `eq.${clientId}`, deleted_at: "is.null"};
    const read = (table, order) => repository.rest(table, {query: {...byClient, select: "*", order}});
    // Decision context is required. Deep report/measurement reads cannot erase it.
    const [client, intakes, sessions, preSessionChecks, trainingLoad, assessments,
      guidanceSnapshot, guidanceEvents, cycleDecisions, signalReviews, trainingAttentionSources, guidanceLoop] = await Promise.all([
      repository.getClient(clientId),
      read("client_intakes", "created_at.desc"),
      read("sessions", "date.desc,created_at.desc,id.desc"),
      read("pre_session_checks", "check_date.desc"),
      read("training_load_observations", "observed_at.desc"),
      read("assessment_results", "performed_at.desc"),
      repository.rpc("trainer_guidance_snapshot", {p_client_id: clientId}),
      repository.rest("guidance_events", {query: {...byClient, kind: "in.(client_checkin,client_contact_request)", select: "id,client_id,home_plan_item_id,event_date,kind,completed,payload,created_by,created_at,updated_at,guidance_observation_notes(*,profiles(display_name))", order: "event_date.desc,created_at.desc", limit: 100}}),
      repository.rest("client_cycle_decisions", {query: {client_id: `eq.${clientId}`, select: "*", order: "decided_at.desc,created_at.desc"}}),
      repository.rest("trainer_signal_reviews", {query: {client_id: `eq.${clientId}`, select: "*", order: "reviewed_at.desc,created_at.desc"}}),
      collectTrainerAttentionPages(({offset,limit})=>repository.rest("guidance_training_attention_sources",{query:{client_id:`eq.${clientId}`,select:"*",order:"id.asc",offset:String(offset),limit:String(limit)}})),
      repository.reviewLoopSnapshot ? repository.reviewLoopSnapshot(clientId) : null
    ]);
    if (!client) throw new ErrorType("Client not found or access denied", 404);
    const workspace = {client, intakes, sessions, preSessionChecks, trainingLoad, assessments, guidanceStartGate: guidanceSnapshot.startGate,
      homePlans: guidanceSnapshot.plans, homePlanItems: guidanceSnapshot.items,
      guidanceEvents, cycleDecisions, signalReviews, trainingAttentionSources, guidanceLoop, reports: [], measurements: [],
      sectionStatus: {reports: "loading", measurements: "loading"}};
    onCore(workspace);
    await Promise.all(["reports", "measurements"].map(async section => {
      try { Object.assign(workspace, await repository.getWorkspaceSection(clientId, section)); workspace.sectionStatus[section] = "ready"; }
      catch (error) {
        if ([401, 403].includes(Number(error?.status))) throw error;
        workspace.sectionStatus[section] = "failed";
      }
    }));
    return workspace;
}
