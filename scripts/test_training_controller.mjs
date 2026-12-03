import assert from "node:assert/strict";
import { test } from "node:test";
import { TrainingExecutionController } from "../assets/os/training-controller.js";

const payload=()=>({status:"in_progress",occurredAt:"2026-12-02T18:00:00Z",items:[{itemId:"i",status:"changed_or_partial",variant:"short",sets:[{kind:"working",repetitions:7,load:12,loadUnit:"kg",confirmed:true}]}]});
function setup(api){let next=0;return new TrainingExecutionController(api,()=>{},()=>`attempt-${++next}`);}
test("partial checkpoint and append correction use exact revisions without editing plan",async()=>{
  const calls=[],api={start:async()=>({id:"e",revision:0}),checkpoint:async(...args)=>{calls.push(args);return {revision:1};},correct:async(...args)=>{calls.push(args);return {revision:2};}};
  const c=setup(api);await c.start("v1","unit");await c.save(payload());assert.equal(c.execution.revision,1);
  await c.save({...payload(),status:"stopped"},"Sprostowanie źródła");assert.equal(c.execution.revision,2);
  assert.equal(calls[0][1],0);assert.equal(calls[1][1],1);assert.equal(calls[1][3],"Sprostowanie źródła");assert.equal(calls[0][3].items[0].sets[0].repetitions,7);
});
test("uncertain checkpoint retries exact frozen key payload and revision",async()=>{
  const calls=[];let first=true;const c=setup({checkpoint:async(...args)=>{calls.push(structuredClone(args));if(first){first=false;throw Error("timeout after commit");}return {revision:1};}});
  c.resume({id:"e",revision:0});const source=payload();await c.save(source);source.items[0].sets[0].load=99;
  assert.ok(c.pending);await c.retry();assert.deepEqual(calls[0],calls[1]);assert.equal(calls[1][3].items[0].sets[0].load,12);assert.equal(c.pending,null);
});
test("conflict retains rejected draft, leaves server revision unchanged, requires refresh",async()=>{
  const c=setup({checkpoint:async()=>{throw Object.assign(Error("conflict"),{status:409});}});c.resume({id:"e",revision:1});await c.save(payload());
  assert.equal(c.execution.revision,1);assert.equal(c.pending,null);assert.deepEqual(c.draftPayload.items,payload().items);
});
test("revoked authorization removes execution and unsent sensitive values",async()=>{
  const c=setup({checkpoint:async()=>{throw Object.assign(Error("revoked"),{status:403});}});c.resume({id:"e",revision:0});await c.save(payload());
  assert.equal(c.accessDenied,true);assert.equal(c.execution,null);assert.equal(c.draftPayload,null);assert.equal(c.pending,null);
});
test("unknown start keeps identity and cannot redirect to another unit",async()=>{
  const calls=[];let first=true;const c=setup({start:async(...args)=>{calls.push(args);if(first){first=false;throw Error("unknown");}return {id:"e",revision:0};}});
  await c.start("v1","u1");await assert.rejects(()=>c.start("v1","u2"));await c.start("v1","u1");assert.deepEqual(calls[0],calls[1]);assert.equal(c.execution.id,"e");
});
test("dispose prevents a late acknowledgment from repopulating a closed context",async()=>{
  let release;const c=setup({checkpoint:()=>new Promise(resolve=>{release=resolve;})});c.resume({id:"e",revision:0});
  const saving=c.save(payload());c.dispose();release({revision:1});await saving;assert.equal(c.execution.revision,0);
});

test("unknown start freezes its linked Session even when the selector resets",async()=>{
  const calls=[];let first=true;
  const c=setup({start:async(...args)=>{calls.push(args);if(first){first=false;throw Error("timeout after committed start");}return {id:"same-execution",revision:0,session_id:args[3]};}});
  await c.start("v1","studio","session-1");
  assert.equal(c.startAttempt.sessionId,"session-1");
  await c.start("v1","studio",null);
  assert.deepEqual(calls[0],calls[1]);assert.equal(calls[1][3],"session-1");
  assert.equal(c.execution.id,"same-execution");assert.equal(c.execution.session_id,"session-1");assert.equal(c.startAttempt,null);
});
test("unconfirmed actuals reject before transport using the exact start snapshot",async()=>{
  let writes=0;const c=setup({checkpoint:async()=>{writes++;return {revision:1};}});
  c.resume({id:"e",revision:0,unit_id:"unit",source_actor_type:"client",instruction_snapshot:{items:[{id:"i",training_spec:{unitId:"unit",recordingLevel:2,requestedFields:{repetitions:"Decision",load:"Decision"},variants:{short:{}}}}]}});
  const invalid=payload();invalid.items[0].sets[0].confirmed=false;await assert.rejects(()=>c.save(invalid),/potwierdź/);
  assert.equal(writes,0);assert.equal(c.pending,null);
});
