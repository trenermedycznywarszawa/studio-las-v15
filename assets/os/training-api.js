// Uses the existing authenticated repository. No parallel Auth client or key store.
const RPCS = new Set([
  "save_guidance_training_draft", "guidance_training_program", "current_guidance_training",
  "start_guidance_training_execution", "save_guidance_training_checkpoint",
  "correct_guidance_training_execution", "guidance_training_history", "record_guidance_training_decision",
  "exercise_library_catalog", "qualify_exercise_text", "qualify_exercise_media", "import_exercise_library_draft",
  "confirm_home_plan_qualification"
]);

export class TrainingApi {
  constructor(repository) {
    if (!repository?.auth?.request) throw new Error("Training API requires the canonical authenticated repository");
    this.repository=repository;this.auth=repository.auth;
  }
  rpc(name,args={}) {
    if(!RPCS.has(name))throw new Error(`Training RPC is not allowed: ${name}`);
    return this.auth.request(`/rest/v1/rpc/${name}`,{method:"POST",headers:{Prefer:"return=representation"},body:args});
  }
  saveDraft(planId,expectedRevision,payload) {
    return this.rpc("save_guidance_training_draft",{p_home_plan_id:planId,p_expected_revision:expectedRevision,p_units:payload.units,p_items:payload.items});
  }
  program(planId) { return this.rpc("guidance_training_program",{p_home_plan_id:planId}); }
  current() { return this.rpc("current_guidance_training"); }
  start(planId,unitId,startId,sessionId=null) {
    return this.rpc("start_guidance_training_execution",{p_home_plan_id:planId,p_unit_id:unitId,p_start_id:startId,p_session_id:sessionId});
  }
  checkpoint(executionId,expectedRevision,submissionId,payload) {
    return this.rpc("save_guidance_training_checkpoint",{p_execution_id:executionId,p_expected_revision:expectedRevision,p_submission_id:submissionId,p_payload:payload});
  }
  correct(executionId,expectedRevision,submissionId,reason,payload) {
    return this.rpc("correct_guidance_training_execution",{p_execution_id:executionId,p_expected_revision:expectedRevision,p_submission_id:submissionId,p_reason:reason,p_payload:payload});
  }
  historyPage(clientId=null,cursor=null){
    if(cursor && (!cursor.startedAt || !cursor.id || !Number.isFinite(Date.parse(cursor.startedAt))))throw Error("Nieprawidłowy punkt historii.");
    return this.rpc("guidance_training_history",{p_client_id:clientId,p_limit:50,p_before_started_at:cursor?.startedAt || null,p_before_id:cursor?.id || null});
  }
  history(clientId=null,cursor=null) {
    if(cursor)return this.historyPage(clientId,cursor);
    return this.rpc("guidance_training_history",{p_client_id:clientId});
  }
  exerciseLibraryCatalog({search=null,onlyQueue=false,limit=60,offset=0}={}) {
    return this.rpc("exercise_library_catalog",{p_search:search,p_only_queue:Boolean(onlyQueue),p_limit:limit,p_offset:offset});
  }
  qualifyExerciseText({exerciseId,expectedHash=null,decision,name=null,clientInstruction=null,cues=null}={}) {
    return this.rpc("qualify_exercise_text",{p_exercise_id:exerciseId,p_expected_hash:expectedHash,p_decision:decision,p_name:name,p_client_instruction:clientInstruction,p_cues:cues});
  }
  qualifyExerciseMedia({exerciseId,expectedRevision,videoDecision,videoUrl=null,rightsStatus="unconfirmed",rightsScope=null,rightsNote=null}={}) {
    return this.rpc("qualify_exercise_media",{p_exercise_id:exerciseId,p_expected_revision:expectedRevision,p_video_decision:videoDecision,p_video_url:videoUrl,p_rights_status:rightsStatus,p_rights_scope:rightsScope,p_rights_note:rightsNote});
  }
  importExerciseLibraryDraft(records) {
    return this.rpc("import_exercise_library_draft",{p_records:records});
  }
  confirmQualification(planId,expectedReleaseVersion=null) {
    return this.rpc("confirm_home_plan_qualification",{p_home_plan_id:planId,p_expected_release_version:expectedReleaseVersion});
  }
  decision(clientId,executionId,checkpointRevision,interpretation,decision,submissionId) {
    if(!submissionId)throw new Error("Trainer decision requires a stable submission identity");
    return this.rpc("record_guidance_training_decision",{p_client_id:clientId,p_execution_id:executionId,p_checkpoint_revision:checkpointRevision,p_interpretation:interpretation,p_decision:decision,p_submission_id:submissionId});
  }
  exercises(query="") {
    // RLS remains authoritative; this bounded query exposes no coach notes.
    const params=new URLSearchParams({
      select:"id,catalog_id,name,name_en,client_name,aliases,category,pattern,equipment,load_units,cues,client_instruction,stop_criteria,video_url,approved_video_url,text_review_status,video_review_status,rights_status,rights_usage_scope,content_revision,content_sha256,source,quality_status,updated_at",
      quality_status:"eq.reviewed",deleted_at:"is.null",order:"name.asc",limit:"100"
    });
    const literal=String(query).toLocaleLowerCase("pl-PL").replace(/[^\p{L}\p{N}\s-]/gu," ").slice(0,100).trim();
    const phrase=literal.replace(/\bgum(?:a|y|e|ie|ach|ami|om)\b/gu,"gum").replace(/\bkrzes[łl][oaeyu]\b/gu,"krzes");
    if(phrase)params.set("or",`(name.ilike.*${phrase}*,name_en.ilike.*${phrase}*,client_name.ilike.*${phrase}*,pattern.ilike.*${phrase}*,equipment.ilike.*${phrase}*,aliases.cs.{"${literal}"})`);
    return this.auth.request(`/rest/v1/exercises?${params}`);
  }
}
