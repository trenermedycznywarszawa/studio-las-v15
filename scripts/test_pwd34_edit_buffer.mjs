import assert from "node:assert/strict";
import { PwdV34CandidateController } from "../assets/os/pwd-v34-candidate-controller.js";
import { PRE_PWD_V34_CANDIDATE as d } from "../assets/os/questionnaires/pre-pwd-v34-candidate-definition.js";
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
const snapshot=(revision=0)=>({rendererKey:"pre_pwd_v34_candidate",draftEnabled:true,status:"in_progress",revision,
 noticeText:d.noticeText,noticeVersion:d.noticeVersion,noticeSha256:d.noticeSha256,noticeAcknowledged:true,healthConsentActive:true,
 answers:{safety_current:"none",safety_restrictions:"unknown",functional_goal:"Initial",life_context:"Synthetic day"},
 profileContext:{adultConfirmed:true,emergencyContactEnabled:false}});
const tick=()=>new Promise(resolve=>setTimeout(resolve,10));

// Text typed while a real request is pending stays in the local buffer. Only
// receipt metadata advances, then a second command uses the latest whole draft.
{
 const hold=deferred(),calls=[];let revision=0;
 const q=new PwdV34CandidateController({candidateSnapshot:async()=>snapshot(),candidateCommand:async op=>{
  calls.push(structuredClone(op));if(calls.length===1)return hold.promise;
  return{revision:++revision,status:"in_progress"};}});
 await q.open({id:"buffer"});q.editAnswer("functional_goal","before request");
 const saving=q.save();const first=structuredClone(calls[0]);
 q.editAnswer("functional_goal","before request and newest text");q.editProfile("emergencyContactEnabled",true);
 q.editProfile("emergencyContact.name","Synthetic optional contact");
 assert.deepEqual(calls[0],first);assert.equal(q.state.answers.functional_goal,"before request and newest text");
 revision=1;hold.resolve({revision:1,status:"in_progress"});await saving;
 assert.equal(q.state.answers.functional_goal,"before request and newest text");await q.flush();
 assert.equal(calls.length,2);assert.equal(calls[1].revision,1);assert.equal(calls[1].payload.answers.functional_goal,"before request and newest text");
 assert.equal(calls[1].payload.profileContext.emergencyContact.name,"Synthetic optional contact");
 assert.equal(q.model.dirty,false);q.reset();
}
// An uncertain committed save is retried byte-for-byte; newer edits form a NEW
// command after its receipt. No key is repurposed for the newer text.
{
 const calls=[],committed=new Map();let lose=true,revision=0;
 const q=new PwdV34CandidateController({candidateSnapshot:async()=>snapshot(),candidateCommand:async op=>{
  calls.push(structuredClone(op));if(committed.has(op.requestId))return committed.get(op.requestId);
  const result={revision:++revision,status:"in_progress"};committed.set(op.requestId,result);
  if(lose){lose=false;throw Object.assign(Error("lost reply"),{status:503});}return result;}});
 await q.open({id:"retry"});q.editAnswer("functional_goal","first");await q.save();
 const uncertain=structuredClone(q.pending);q.editAnswer("functional_goal","newest during uncertainty");
 assert.deepEqual(q.pending,uncertain);await q.retry();await q.flush();
 assert.deepEqual(calls[0],calls[1]);assert.notEqual(calls[2].requestId,calls[1].requestId);
 assert.equal(calls[2].payload.answers.functional_goal,"newest during uncertainty");assert.equal(q.model.dirty,false);q.reset();
}
// Stale revision pauses autosave, preserves latest input and requires an explicit
// decision after fetching current server revision. Reload does not overwrite it.
{
 const calls=[];let reject=true,serverRevision=7;
 const q=new PwdV34CandidateController({candidateSnapshot:async()=>snapshot(serverRevision),candidateCommand:async op=>{
  calls.push(structuredClone(op));if(reject)serverRevision=8;return reject?{conflict:true,currentRevision:8}:{revision:op.revision+1,status:"in_progress"};}});
 await q.open({id:"conflict"});q.editAnswer("functional_goal","local latest");await q.save();
 assert(q.state.conflict);q.editAnswer("functional_goal","local latest plus detail");
 const count=calls.length;await q.reload();await tick();
 assert.equal(q.state.answers.functional_goal,"local latest plus detail");assert(q.state.reviewRequired);assert.equal(calls.length,count);
 reject=false;await q.confirmLocalRevision();assert.equal(calls.at(-1).revision,8);assert.equal(q.state.snapshot.revision,9);q.reset();
}
// Withdraw intent cancels queued saves while one response is delayed. Only the
// withdrawal follows it; no save/reload/open can resurrect the closed state.
{
 const hold=deferred(),calls=[];let invalidated=0;
 const q=new PwdV34CandidateController({candidateSnapshot:async()=>snapshot(),candidateCommand:async op=>{
  calls.push(structuredClone(op));if(op.action==="save")return hold.promise;
  return{revision:1,status:"in_progress",withdrawn:true};}},{onPortalInvalidated:()=>invalidated++});
 await q.open({id:"withdraw"});q.editAnswer("functional_goal","save before withdrawal");const saving=q.save();
 q.editAnswer("functional_goal","buffer before intent");const withdrawal=q.setConsent(false);
 q.editAnswer("functional_goal","must never persist after intent");
 assert.equal(q.state.answers.functional_goal,"buffer before intent");
 hold.resolve({revision:1,status:"in_progress"});await saving;await withdrawal;await tick();
 assert.deepEqual(calls.map(op=>op.action),["save","withdraw"]);assert.equal(invalidated,1);
 assert.deepEqual(q.state.answers,{});assert.deepEqual(q.state.validationMissing,[]);assert.equal(q.timer,null);
 await q.open({id:"stale queued open"});await q.reload();await q.save();
 assert.deepEqual(calls.map(op=>op.action),["save","withdraw"]);assert(q.state.snapshot.withdrawnAt);q.reset();
}
// Missing notice never enables writes; validation flags clear immediately when
// corrected and after loading a new state, without weakening server contracts.
{
 const calls=[];let state=snapshot();
 const q=new PwdV34CandidateController({candidateSnapshot:async()=>state,candidateCommand:async op=>{calls.push(op);return{revision:op.revision+1,status:"in_progress"};}});
 await q.open({id:"validation"});q.editProfile("adultConfirmed",false);await q.submit();assert(q.state.validationMissing.includes("adultConfirmed"));
 q.editProfile("adultConfirmed",true);assert.deepEqual(q.state.validationMissing,[]);
 q.reset();state={...snapshot(),noticeText:""};await q.open({id:"no-notice"});q.editAnswer("functional_goal","forbidden");await q.save();
 assert.equal(calls.length,0);assert.equal(q.state.answers.functional_goal,"Initial");q.reset();
}
console.log("PASS: edit buffer, delayed receipt, immutable retry, explicit conflict reconciliation, withdrawal queue barrier, fail-closed notice, live validation");

// A server access denial or a closed contract drops the stale authorized source;
// transient failure keeps the buffer for an explicit retry. Closure is NOT consent withdrawal.
for(const failure of [Object.assign(Error("denied"),{status:403}),{...snapshot(),draftEnabled:false}]){
 let source=snapshot(),reason,calls=0;
 const q=new PwdV34CandidateController({candidateSnapshot:async()=>{if(source instanceof Error)throw source;return source;},
  candidateCommand:async()=>{calls++;}},{onPortalInvalidated:r=>reason=r});
 await q.open({id:"closed-source"});q.editAnswer("functional_goal","unsaved sensitive buffer");
 source=failure;await q.reload();
 assert.equal(reason,"access_unavailable");assert.equal(q.state.snapshot,null);assert.deepEqual(q.state.answers,{});
 assert.equal(q.editable(),false);assert.equal(q.canSave(),false);assert.equal(q.timer,null);
 await q.open({id:"stale-open"});await q.save();assert.equal(calls,0);assert(q.state.accessUnavailable);q.reset();
}
{
 let fail=false;const q=new PwdV34CandidateController({candidateSnapshot:async()=>{if(fail)throw Object.assign(Error("offline"),{status:503});return snapshot();}});
 await q.open({id:"offline"});q.editAnswer("functional_goal","keep on transient error");fail=true;await q.reload();
 assert.equal(q.state.answers.functional_goal,"keep on transient error");assert.equal(q.state.accessUnavailable,false);q.reset();
}
console.log("PASS: revoked/closed source is cleared and locked; transient read failure preserves buffer");
