import assert from "node:assert/strict";
import { ClientPortalController } from "../assets/os/client-portal-controller.js";

const snapshot = () => ({client:{id:"synthetic-client"},homePlan:{id:"synthetic-plan",items:[{id:"item"}]},
  questionnaires:[{id:"assignment"}],serverDate:"2026-12-06",contactRequests:[]});
function deferred() { let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject}; }
function harness(overrides={}) {
  const calls={load:0,save:0,contact:0};const views=[];
  const repository={getClientPortalSnapshot:async()=>{calls.load++;return snapshot();},
    saveClientCheckin:async()=>{calls.save++;return{id:"receipt",savedAt:"now"};},
    saveClientContactRequest:async entry=>{calls.contact++;return{id:entry.submissionId,savedAt:"now"};},...overrides};
  const portal=new ClientPortalController(repository,view=>views.push(structuredClone(view)),()=>"stable-request");
  return{portal,calls,views};
}
function assertClosed(portal) {
  assert.equal(portal.accessClosed,true);assert.equal(portal.accessReason,"withdrawal");
  assert.equal(portal.snapshot,null);assert.deepEqual(portal.responses,{});assert.deepEqual(portal.contacts.states,{});
  assert.equal(portal.loading,false);assert.equal(portal.error,"");
}

// Clear the displayed snapshot and every stale action synchronously, without a
// new network read. The surrounding UI receives the closed state immediately.
{
  const{portal,calls,views}=harness();await portal.load();
  portal.responses.item={status:"uncertain",response:"synthetic unsent text"};
  portal.contacts.start("item");portal.contacts.draft("item","synthetic question");
  portal.invalidateAccess("withdrawal");assertClosed(portal);
  assert.equal(views.at(-1).snapshot,null);assert.equal(views.at(-1).accessClosed,true);
  const before={...calls};
  await portal.load();await portal.submit("item","must not send");await portal.retry("item");
  portal.contacts.start("item");portal.contacts.draft("item","must not retain");
  await portal.contacts.submit("item","must not send");await portal.contacts.retry("item");
  assert.deepEqual(calls,before);assertClosed(portal);
}

// An authorization/contract-closure notification uses the same cache barrier,
// but does not fabricate a confirmed consent withdrawal or a loading state.
{
  const {portal,calls,views}=harness();await portal.load();
  portal.responses.item={status:"uncertain",response:"synthetic local response"};
  portal.invalidateAccess("access_unavailable");
  assert.equal(portal.accessClosed,true);assert.equal(portal.accessReason,"access_unavailable");
  assert.equal(portal.snapshot,null);assert.deepEqual(portal.responses,{});
  assert.equal(portal.loading,false);assert.equal(views.at(-1).accessReason,"access_unavailable");
  const reads=calls.load;await portal.load();assert.equal(calls.load,reads);
}

// A pre-withdrawal authorized portal response or rejection cannot resurrect the
// old Guidance, questionnaire list or contradictory authentication error.
for(const outcome of ["resolve","reject"]) {
  const read=deferred();const{portal,views}=harness({getClientPortalSnapshot:()=>read.promise});
  portal.snapshot=snapshot();const loading=portal.load();
  portal.invalidateAccess();const count=views.length;
  if(outcome==="resolve")read.resolve(snapshot());else read.reject(Object.assign(new Error("old forbidden"),{status:403}));
  await loading;assertClosed(portal);assert.equal(views.length,count);
}

// In-flight response/contact writes may have reached the server. Their late UI
// receipt/error is discarded and does not issue another portal read after the
// server-confirmed withdrawal. No new domain operation is inferred from this.
for(const kind of ["response","contact"]) for(const outcome of ["resolve","reject"]) {
  const write=deferred();const{portal,calls,views}=harness(kind==="response"
    ?{saveClientCheckin:()=>write.promise}:{saveClientContactRequest:()=>write.promise});
  await portal.load();
  const saving=kind==="response"?portal.submit("item","synthetic text"):portal.contacts.submit("item","synthetic question");
  portal.invalidateAccess();const count=views.length,reads=calls.load;
  if(outcome==="resolve")write.resolve({id:"stable-request",savedAt:"now"});
  else write.reject(Object.assign(new Error("late forbidden"),{status:403}));
  await saving;assertClosed(portal);assert.equal(views.length,count);assert.equal(calls.load,reads);
}

// Logout/dispose invalidates the same asynchronous reads. Normal independent
// refreshes still keep the most recent response, rather than locking the portal.
{
  const old=deferred();const{portal,views}=harness({getClientPortalSnapshot:()=>old.promise});
  const loading=portal.load();portal.reset();const count=views.length;old.resolve(snapshot());await loading;
  assert.equal(portal.snapshot,null);assert.equal(views.length,count);
}
{
  const first=deferred(),second=deferred();let n=0;
  const{portal}=harness({getClientPortalSnapshot:()=>++n===1?first.promise:second.promise});
  const a=portal.load(),b=portal.load();second.resolve({...snapshot(),marker:"latest"});await b;
  first.resolve({...snapshot(),marker:"stale"});await a;assert.equal(portal.snapshot.marker,"latest");
  assert.equal(portal.accessClosed,false);
}
console.log("PASS: portal withdrawal invalidation, no stale Guidance/actions, late read/write/contact rejection, sticky closure and logout races");
