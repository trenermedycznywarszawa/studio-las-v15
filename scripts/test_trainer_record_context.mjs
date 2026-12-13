import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { trainerRecordActions } from "../assets/os/trainer-record-actions.js";
import { writeThenRefresh } from "../assets/os/write-outcome.js";

const source = readFileSync(new URL("../assets/os/app.js", import.meta.url), "utf8");
const renderSource = source.slice(source.indexOf("function renderTrainerState()"), source.indexOf("function handleRuntimeError("));
const values = { date: "2026-12-13", realLifeGoal: "Synthetic goal", whyImportant: "Synthetic reason",
  contextBoundaries: "Synthetic limits", trainerInterpretation: "Synthetic interpretation",
  trainerDecision: "clarify_or_observe", nextStep: "Synthetic next step", resultText: "Synthetic A only", painBefore: 0 };
const cases = [
  ["onSavePwd", "savePwdWorkflow"], ["onSaveSession", "saveSession"],
  ["onSaveMeasurement", "saveMeasurement"], ["onSaveTrainingLoad", "saveTrainingLoad"],
  ["onSaveAssessment", "saveAssessment"], ["onSaveHomePlan", "saveHomePlan"],
  ["onSaveHomePlanItem", "saveHomePlanItem"], ["onSaveCycleDecision", "saveCycleDecision"], ["onSaveReport", "saveReport"]
];
const args = name => name === "onSaveHomePlanItem" ? ["synthetic-plan-A", values] : [values];
const stale = error => error.status === 409 && !error.writeUncertain && !error.writeConfirmed;
const tick = () => new Promise(resolve => setImmediate(resolve));
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return {promise, resolve}; };

function harness() {
  const writes = [], reads = [];
  const state = { activeClientId: "synthetic-A", profile: { id: "synthetic-trainer", role: "trainer" },
    workspace: { client: { id: "synthetic-A" } }, loading: false, loadError: "", mfaView: null,
    trainerAttentionView: false, inquiryController: { render() {} } };
  const repository = {};
  for (const [,method] of cases) repository[method] = async (...input) => { writes.push({method, input}); return {id: "synthetic-result"}; };
  state.repository = repository;
  const loader = {version: 1}, attention = {generation: 1, renderBindings: () => ({})};
  const h = {state, repository, loader, attention, writes, reads, writeEntries: 0};
  h.refresh = async clientId => { reads.push(clientId); loader.version++; state.workspace = {client: {id: clientId}}; };
  h.withWrite = async (_label, operation, refresh) => { h.writeEntries++; return writeThenRefresh(operation, refresh); };
  const context = {
    state, root: {querySelector: () => null}, trainerLoader: loader, trainerAttentionController: attention,
    collectWorkspaceSignals: () => [], withoutReviewedSignals: () => [], clientUpdateAction: () => () => {},
    guidanceActions: () => ({}), mountTrainerTraining() {}, handleRuntimeError() {}, loadTrainer() {},
    loadTrainerWorkspace: clientId => h.refresh(clientId), trainerRecordActions,
    renderTrainer: (_root, model) => { h.bindings = model; }, withWrite: (...input) => h.withWrite(...input)
  };
  // Exercise the real app wiring, not a separately reconstructed callback map.
  vm.runInNewContext(renderSource + "\nrenderTrainerState();", context);
  return h;
}
const results = [];
async function check(group, name, test) { await test(); results.push({group, name, status: "PASS"}); }

for (const [action,method] of cases) {
  await check("A", `${action}: current client, unchanged payload and one refresh`, async () => {
    const h = harness(); await h.bindings[action](...args(action));
    assert.equal(h.writes.length, 1); assert.equal(h.writes[0].method, method);
    const recorded = h.writes[0].input;
    if (["onSaveCycleDecision", "onSaveReport"].includes(action)) {
      assert.equal(recorded[0], "synthetic-trainer"); assert.equal(recorded[1], "synthetic-A"); assert.strictEqual(recorded[2], values);
    } else {
      assert.equal(recorded[0], "synthetic-A");
      if (action === "onSaveHomePlanItem") { assert.equal(recorded[1], "synthetic-plan-A"); assert.strictEqual(recorded[2], values); }
      else if (action !== "onSavePwd") assert.strictEqual(recorded[1], values);
      else { assert.equal(recorded[1].realLifeGoal, values.realLifeGoal); assert.equal(recorded[1].trainerDecision, values.trainerDecision); }
    }
    assert.deepEqual(h.reads, ["synthetic-A"]); assert.equal(h.writeEntries, 1);
  });
  await check("B", `${action}: retained A callback cannot write to B`, async () => {
    const h = harness(); h.state.activeClientId = "synthetic-B"; h.state.workspace = {client: {id: "synthetic-B"}};
    await assert.rejects(h.bindings[action](...args(action)), stale);
    assert.equal(h.writes.length, 0); assert.equal(h.reads.length, 0); assert.equal(h.writeEntries, 0);
  });
}

const invalidations = [
  ["A to B to A", h => { h.attention.generation += 2; }],
  ["same-client newer read", h => { h.loader.version++; }],
  ["workspace replaced", h => { h.state.workspace = {client: {id: "synthetic-A"}}; }],
  ["mismatched loaded subject", h => { h.state.workspace.client.id = "synthetic-B"; }],
  ["loading", h => { h.state.loading = true; }], ["failed read", h => { h.state.loadError = "403 fixture"; }],
  ["logout", h => { h.state.profile = null; }], ["changed actor", h => { h.state.profile.id = "other-actor"; }],
  ["client role", h => { h.state.profile.role = "client"; }], ["MFA screen", h => { h.state.mfaView = {status: "challenge"}; }],
  ["repository changed", h => { h.state.repository = {}; }], ["attention view", h => { h.state.trainerAttentionView = true; }]
];
for (const [name, invalidate] of invalidations) await check("B", name, async () => {
  const h = harness(); invalidate(h);
  await assert.rejects(h.bindings.onSaveAssessment(values), stale);
  assert.equal(h.writes.length, 0); assert.equal(h.writeEntries, 0);
});

await check("B", "recheck at write boundary", async () => {
  const h = harness();
  h.withWrite = (_label, operation, refresh) => { h.state.activeClientId = "synthetic-B"; return writeThenRefresh(operation, refresh); };
  await assert.rejects(h.bindings.onSaveAssessment(values), stale); assert.equal(h.writes.length, 0);
});
await check("A", "double submit sends only one mutation", async () => {
  const h = harness(), wait = deferred();
  h.repository.saveSession = async (...input) => { h.writes.push({input}); return wait.promise; };
  const first = h.bindings.onSaveSession(values);
  await assert.rejects(h.bindings.onSaveSession(values), stale); assert.equal(h.writes.length, 1);
  wait.resolve({id: "saved"}); await first; assert.deepEqual(h.reads, ["synthetic-A"]);
});
await check("B", "delayed success cannot refresh or reopen B; retry is read-only and context-bound", async () => {
  const h = harness(), wait = deferred();
  h.repository.saveSession = async (...input) => { h.writes.push({input}); return wait.promise; };
  const first = h.bindings.onSaveSession(values); await tick();
  h.state.activeClientId = "synthetic-B"; h.state.workspace = {client: {id: "synthetic-B"}}; h.attention.generation++;
  wait.resolve({id: "saved-A"});
  let failure; await assert.rejects(first, error => { failure = error; return error.writeConfirmed === true && !error.writeUncertain; });
  assert.equal(h.writes[0].input[0], "synthetic-A"); assert.equal(h.reads.length, 0);
  await assert.rejects(failure.retryRefresh(), stale); assert.equal(h.writes.length, 1); assert.equal(h.reads.length, 0);
  assert.equal(h.state.activeClientId, "synthetic-B");
});
await check("B", "superseded refresh cannot confirm the wrong view", async () => {
  const h = harness(); h.refresh = async () => { h.loader.version++; await tick(); h.loader.version++; };
  await assert.rejects(h.bindings.onSaveSession(values), error => error.writeConfirmed === true);
  assert.equal(h.writes.length, 1);
});
for (const [status, uncertain] of [[403,false],[500,true]]) await check("B", `server ${status}: existing refusal/uncertain semantics, no retry`, async () => {
  const h = harness(); let calls = 0;
  h.repository.saveAssessment = async () => { calls++; throw Object.assign(new Error("synthetic server refusal"), {status}); };
  await assert.rejects(h.bindings.onSaveAssessment(values), error => error.status === status && error.writeUncertain === uncertain);
  assert.equal(calls, 1); assert.equal(h.reads.length, 0);
});
await check("B", "confirmed write and failed refresh stay confirmed, never repeated", async () => {
  const h = harness(); h.refresh = async () => { throw Object.assign(new Error("synthetic read refusal"), {status: 403}); };
  await assert.rejects(h.bindings.onSaveAssessment(values), error => error.writeConfirmed === true);
  assert.equal(h.writes.length, 1);
});
console.log(JSON.stringify({status:"PASS",checks:results.length,results},null,2));
