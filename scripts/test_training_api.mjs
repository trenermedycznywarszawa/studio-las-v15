import assert from "node:assert/strict";
import {TrainingApi} from "../assets/os/training-api.js";
import {validateTrainingPayload,executionComparison} from "../assets/os/training-domain.js";
const calls=[],repo={auth:{request:async(path,input)=>{calls.push({path,input});return {id:"receipt",revision:1};}}};
const api=new TrainingApi(repo);
await api.saveDraft("plan",3,{units:[{id:"unit"}],items:[]});
assert.deepEqual(calls.at(-1).input.body,{p_home_plan_id:"plan",p_expected_revision:3,p_units:[{id:"unit"}],p_items:[]});
await api.program("plan");await api.current();await api.start("plan","unit","start");
assert.equal(calls.at(-1).input.body.p_session_id,null);
const payload={status:"in_progress",occurredAt:"2026-12-02T10:00:00Z",items:[]};
await api.checkpoint("execution",0,"submission",payload);
assert.strictEqual(calls.at(-1).input.body.p_payload,payload);
await api.correct("execution",1,"correction","Reported wrong value",payload);
assert.equal(calls.at(-1).input.body.p_reason,"Reported wrong value");
await api.history();
await api.historyPage("client", { startedAt: "2026-12-01T10:00:00Z", id: "exec-1" });
assert.deepEqual(calls.at(-1).input.body, { p_client_id: "client", p_limit: 50, p_before_started_at: "2026-12-01T10:00:00Z", p_before_id: "exec-1" });
await api.exerciseLibraryCatalog({ search: "guma", onlyQueue: true });
assert.deepEqual(calls.at(-1).input.body, { p_search: "guma", p_only_queue: true, p_limit: 60, p_offset: 0 });
await api.qualifyExerciseText({ exerciseId: "ex-1", expectedHash: "h1", decision: "reviewed" });
assert.equal(calls.at(-1).input.body.p_decision, "reviewed");
await api.qualifyExerciseMedia({ exerciseId: "ex-1", expectedRevision: 1, videoDecision: "reviewed", videoUrl: "https://example.invalid/v", rightsStatus: "confirmed", rightsScope: "external_link_only" });
assert.equal(calls.at(-1).input.body.p_rights_status, "confirmed");
await api.confirmQualification("plan-1", 2);
assert.deepEqual(calls.at(-1).input.body, { p_home_plan_id: "plan-1", p_expected_release_version: 2 });
assert.match(calls.at(-1).path, /confirm_home_plan_qualification/);
await api.decision("client","execution",2,"Meaning","Continue","decision-submission");
assert.equal(calls.at(-1).input.body.p_checkpoint_revision,2);
assert.equal(calls.at(-1).input.body.p_submission_id,"decision-submission");
assert.throws(()=>api.decision("client","execution",2,"Meaning","Continue"),/stable submission/);
assert.throws(()=>api.rpc("delete_everything"),/not allowed/);
await api.exercises("Ćwiczenie %(),");
assert.match(calls.at(-1).path,/quality_status=eq.reviewed/);
assert.ok(!calls.at(-1).path.includes("coach_notes"));
assert.throws(()=>new TrainingApi({}),/canonical/);

const snapshot={plan:{id:"v1"},items:[{id:"item",exercise_id:"exercise",training_spec:{unitId:"unit",recordingLevel:2,
  exerciseSnapshot:{id:"exercise"},requestedFields:{repetitions:"Decision",load:"Decision",rpe:"Client statement"},
  plannedSets:[{kind:"working",repetitionsMin:8,repetitionsMax:12,load:10,loadUnit:"kg"}],
  variants:{short:{plannedSets:[{kind:"working",repetitionsMin:4}],exerciseId:"substitute"}}}}]};
const actual={status:"stopped",occurredAt:"2026-12-02T10:00:00Z",items:[{itemId:"item",variant:"short",status:"changed_or_partial",sets:[
  {kind:"warmup",repetitions:10,load:0,loadUnit:"kg",confirmed:true},{kind:"working",repetitions:5,load:8,loadUnit:"kg",rpe:6,confirmed:true}]}]};
const before=JSON.stringify(snapshot);assert.deepEqual(validateTrainingPayload(snapshot,"unit",actual),actual);assert.equal(JSON.stringify(snapshot),before);
assert.throws(()=>validateTrainingPayload(snapshot,"unit",actual,"trainer"),/deklarację/);
const transcribed=structuredClone(actual);transcribed.items[0].clientEffortTranscribed=true;
assert.deepEqual(validateTrainingPayload(snapshot,"unit",transcribed,"trainer"),transcribed);
for(const patch of [{confirmed:false},{repetitions:null},{load:-1},{loadUnit:"unknown"},{rir:2},{rpe:Infinity}]){
 const broken=structuredClone(actual);Object.assign(broken.items[0].sets[0],patch);assert.throws(()=>validateTrainingPayload(snapshot,"unit",broken));
}
const comparison=executionComparison({instruction_snapshot:snapshot,latest_payload:actual,release_version:1,source_actor_type:"client"})[0];
assert.equal(comparison.performedExerciseId,"substitute");assert.equal(comparison.actualSets[0].load,0);assert.equal(comparison.plannedSets[0].repetitionsMin,4);
const noValues=structuredClone(actual);delete noValues.items[0].sets;
assert.equal(executionComparison({instruction_snapshot:snapshot,latest_payload:noValues})[0].actualSets,null);
const zero=structuredClone(snapshot);zero.items[0].training_spec.recordingLevel=0;assert.throws(()=>validateTrainingPayload(zero,"unit",actual));
const foreign=structuredClone(actual);foreign.items[0].itemId="foreign";assert.throws(()=>validateTrainingPayload(snapshot,"unit",foreign));
const bandActual={status:"completed",occurredAt:"2026-12-02T10:00:00Z",items:[{itemId:"item",variant:"standard",status:"done_as_planned",sets:[{kind:"working",loadUnit:"band_label",bandLabel:"Czerwona guma",confirmed:true}]}]};
assert.deepEqual(validateTrainingPayload(snapshot,"unit",bandActual),bandActual);
const badBand=structuredClone(bandActual);badBand.items[0].sets[0].load=5;
assert.throws(()=>validateTrainingPayload(snapshot,"unit",badBand),/kilogramach/);
console.log("TRAINING_API_DOMAIN_PASS: canonical transport, explicit values, variants, band_label, library qualification, pagination, no plan mutation, missing versus zero");
