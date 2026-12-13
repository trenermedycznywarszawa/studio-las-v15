import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PRE_PWD_V34_CANDIDATE as definition, validatePwdV34 } from "../assets/os/questionnaires/pre-pwd-v34-candidate-definition.js";
import { PwdV34CandidateController } from "../assets/os/pwd-v34-candidate-controller.js";
import { ClientQuestionnaireController } from "../assets/os/client-questionnaire-controller.js";
import { QuestionnaireApi } from "../assets/os/questionnaire-api.js";
const answers={safety_current:"none",safety_restrictions:"unknown",functional_goal:"Synthetic walk",life_context:"Synthetic day"};
const profile={adultConfirmed:true,emergencyContactEnabled:false};
assert.equal(definition.releaseState,"candidate");
assert.equal(createHash("sha256").update(definition.noticeText).digest("hex"),definition.noticeSha256);
assert.equal(validatePwdV34(answers,profile,true).valid,true,"minimal fourprompt candidate needs no optional disclosures");
assert.equal(validatePwdV34({...answers,safety_current:"declined"},profile,true).valid,true,"declined is not coerced into negative");
assert.equal(validatePwdV34({...answers,safety_restrictions:"healthy"},profile,true).valid,false);
assert.equal(validatePwdV34({...answers,rawMedicalFile:"forbidden"},profile,true).valid,false);
assert.equal(validatePwdV34(answers,{...profile,emergencyContact:{name:"Synthetic"}},true).valid,false,"offdefault excludes contactpayload");
assert.equal(validatePwdV34(answers,{...profile,emergencyContactEnabled:true,emergencyContact:{name:"Synthetic"}},true).valid,true,"emergency fields optional");
assert.equal(validatePwdV34(answers,{...profile,emergencyContactEnabled:true,emergencyContact:{relation:"forbidden"}},true).valid,false);
assert.equal(validatePwdV34({},profile,true).missing.length,4);
assert.equal(validatePwdV34(null,profile).valid,false);
assert.equal(validatePwdV34(answers,{...profile,emergencyContact:null}).valid,false);
assert.equal(validatePwdV34(answers,[]).valid,false);
assert.equal(validatePwdV34({...answers,functional_goal:"x".repeat(2001)},profile).valid,false);
assert.equal(validatePwdV34(answers,{adultConfirmed:false},true).missing.includes("adultConfirmed"),true);

const snapshot=()=>({assignmentId:"a",versionCode:"3.4-candidate",rendererKey:"pre_pwd_v34_candidate",draftEnabled:true,submissionEnabled:true,status:"assigned",revision:0,answers:{},profileContext:{},noticeVersion:definition.noticeVersion,noticeSha256:definition.noticeSha256,noticeText:definition.noticeText,noticeAcknowledged:false,healthConsentActive:false});
const calls=[];
let revision=0;let failStatus=null;let conflict=false;let committed=new Map();
const api={candidateSnapshot:async()=>({...snapshot(),revision}),candidateCommand:async op=>{
 calls.push(structuredClone(op));
 if(committed.has(op.requestId))return committed.get(op.requestId);
 if(conflict)return{conflict:true,currentRevision:999};
 if(op.action==="save"||op.action==="submit")revision++;
 const result={revision,status:op.action==="submit"?"submitted":"in_progress",withdrawn:op.action==="withdraw"};
 committed.set(op.requestId,result);
 if(failStatus!==null){const e=new Error("response lost");e.status=failStatus;failStatus=null;throw e;}
 return result;
}};
const q=new PwdV34CandidateController(api);
await q.open({id:"a"});
q.editAnswer("functional_goal","mustnotpersist");q.editProfile("adultConfirmed",true);
assert.equal(calls.length,0,"no writes/entry before notice and consent");
await q.setConsent(true);assert.equal(calls.length,0,"grant disabled before notice");
await q.noticeRead();await q.setConsent(true);
assert.deepEqual(calls.map(x=>x.action),["notice","grant"]);
for(const [k,v]of Object.entries(answers))q.editAnswer(k,v);
q.editProfile("adultConfirmed",true);
await q.save();
assert.equal(calls.at(-1).action,"save");assert.deepEqual(calls.at(-1).payload,{answers,profileContext:profile});
assert.equal(q.state.snapshot.revision,1);
// Transport failure and HTTP5xx after commit reuse EXACT key,payload,revision.
for(const status of [503,408,undefined]){
 failStatus=status;
 await q.save();assert(q.pending);
 const uncertain=structuredClone(q.pending);const count=calls.length;
 q.editAnswer("functional_goal","newest while uncertain");assert.equal(q.state.answers.functional_goal,"newest while uncertain");assert.deepEqual(q.pending,uncertain,"typing cannot mutate the request being retried");
 await q.retry();assert.equal(calls.length,count+1);assert.deepEqual(calls.at(-1),uncertain);assert.equal(q.pending,null);
}
conflict=true;await q.save();assert.equal(q.state.conflict,true);assert.equal(q.state.snapshot.revision,4);
await q.reload({discardLocal:true});conflict=false;
// Load resets only from server; do not silently overwrite a conflict.
assert.equal(q.state.snapshot.revision,4);
q.state.answers={...answers};q.state.profileContext={...profile};q.state.consentAccepted=true;
await q.submit();assert.equal(q.state.snapshot.status,"submitted");
const before=calls.length;q.editAnswer("functional_goal","shouldnotchange");assert.equal(calls.length,before);
await q.setConsent(false);assert.equal(calls.at(-1).action,"withdraw");assert(q.state.snapshot.withdrawnAt);assert.deepEqual(q.state.answers,{});assert.equal(q.timer,null);
await q.save();assert.equal(calls.at(-1).action,"withdraw");

// Real public controller routes candidate API without invoking legacy profile autosave.
const integrated=new ClientQuestionnaireController(api);
await integrated.open({id:"a",canOpen:true,rendererKey:"pre_pwd_v34_candidate"});
assert.equal(integrated.model.candidate,true);
integrated.candidateController.state.answers={...answers};
integrated.reset();
assert.equal(integrated.model.assignment,null);
assert.equal(integrated.model.candidate,undefined);
assert.deepEqual(integrated.candidateController.state.answers,{},"logout/global reset clears candidate content");

// A logout/reset must invalidate every outstanding async branch. No stale payload
// may return as pending retry, a source snapshot, or a late notification.
function deferred() { let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject}; }
for (const outcome of ["error","success"]) {
 const delayed=deferred();const events=[];
 const late=new PwdV34CandidateController({candidateSnapshot:async()=>snapshot(),candidateCommand:()=>delayed.promise},{onChange:model=>events.push(structuredClone(model.answers))});
 await late.open({id:"logout-source"});late.state.consentAccepted=true;late.state.answers={...answers};late.state.profileContext={...profile};
 const pendingSave=late.save();assert.equal(late.state.busy,true);
 late.reset();const clean=structuredClone(late.state);const eventCount=events.length;
 if(outcome==="error") delayed.reject(Object.assign(new Error("late503"),{status:503}));
 else delayed.resolve({revision:42,status:"in_progress"});
 await pendingSave;
 assert.equal(late.pending,null,`late ${outcome} cannot retain personal retry payload after reset`);
 assert.deepEqual(late.state,clean,`late ${outcome} cannot mutate reset state`);
 assert.equal(events.length,eventCount,`late ${outcome} cannot notify stale personal data`);
}
for (const method of ["open","reload"]) {
 for (const outcome of ["error","success"]) {
  const delayed=deferred();const events=[];let delay=false;
  const late=new PwdV34CandidateController({candidateSnapshot:()=>delay?delayed.promise:Promise.resolve(snapshot())},{onChange:model=>events.push(structuredClone(model.answers))});
  if(method==="reload") await late.open({id:"logout-source"});
  delay=true;
  const pendingRead=method==="open"?late.open({id:"logout-source"}):late.reload();
  late.reset();const clean=structuredClone(late.state);const eventCount=events.length;
  if(outcome==="error") delayed.reject(Object.assign(new Error("late503"),{status:503}));
  else delayed.resolve({...snapshot(),answers:{functional_goal:"mustneverrestore"}});
  await pendingRead;
  assert.equal(late.pending,null);assert.deepEqual(late.state,clean,`${method} ignores late ${outcome}`);assert.equal(events.length,eventCount);
 }
}

const transport=[];
const qa=new QuestionnaireApi({auth:{request:async(...args)=>{transport.push(args);return{};}}});
await qa.candidateCommand({assignmentId:"a",action:"save",payload:{answers,profileContext:profile},revision:3,requestId:"r"});
assert.equal(transport[0][0],"/rest/v1/rpc/pwd_v34_command");assert.equal(transport[0][1].body.p_request_id,"r");
const migration=readFileSync(new URL("../supabase/migrations/20261206162717_pwd_v34_candidate_privacy_boundary.sql",import.meta.url),"utf8");
assert.match(migration,/values \(true,false\)/);
assert.doesNotMatch(migration,/set active\s*=\s*true|manual_intake_ready|update public.questionnaire_versions/i,"migration must not activate remote/historygates");
console.log("PWD v3.4 candidate unit contracts PASS (validation, API, controller, transport retry, revision, withdrawal)");
