import assert from "node:assert/strict";
import { clear, confirmFormNavigation, field, renderLogin, submitForm, trackFormEdits } from "../assets/os/ui/common.js";
import { renderTrainer } from "../assets/os/ui/trainer.js";

// Exercise the real form lifecycle and renderer callbacks with an ephemeral DOM.
// No service, browser storage, user data or controller implementation is mocked twice.
class Element {
  constructor(tag) { this.tagName = tag.toUpperCase(); this.children = []; this.attributes = {}; this.events = {}; this.value = ""; this.checked = false; this.className = ""; }
  setAttribute(name, value) { this.attributes[name] = String(value); if (["name", "type", "id"].includes(name)) this[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node); } }
  prepend(node) { node.parentElement = this; this.children.unshift(node); }
  get firstChild() { return this.children[0] || null; }
  removeChild(node) { this.children.splice(this.children.indexOf(node), 1); node.parentElement = null; }
  remove() { this.parentElement?.removeChild(this); }
  set textContent(value) { this.text = String(value ?? ""); this.children = []; }
  get textContent() { return (this.text || "") + this.children.map(node => node.textContent).join(""); }
  get classList() { return {add:value => { this.className += ` ${value}`; }}; }
  addEventListener(name, callback) { (this.events[name] ||= []).push(callback); }
  async dispatch(name) { for (const callback of this.events[name] || []) await callback({preventDefault() {}}); }
  reportValidity() { return this.valid !== false; }
  get elements() { return {namedItem:name => this.querySelectorAll("input, select, textarea").find(node => node.name === name)}; }
  focus() {}
  reset() { for (const control of this.querySelectorAll("input, select, textarea")) { control.value = ""; control.checked = false; } for (const callback of this.events.reset || []) callback({}); }
  querySelectorAll(selector) {
    const matches = node => selector.split(",").some(part => {
      const clean = part.trim();
      if (clean.startsWith(".")) return node.className.split(/\s+/).includes(clean.slice(1));
      const match = clean.match(/^(\w+)(?:\[(\w+)(?:="([^"]*)")?\])?/);
      return match && node.tagName.toLowerCase() === match[1] && (!match[2] || (match[3] === undefined ? node.getAttribute(match[2]) !== null : node.getAttribute(match[2]) === match[3]));
    });
    const walk = node => node.children.flatMap(child => [...(matches(child) ? [child] : []), ...walk(child)]);
    return walk(this);
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}
globalThis.Node = Element;
globalThis.document = {createElement:tag => new Element(tag), createTextNode:text => { const node = new Element("text"); node.textContent = text; return node; }};
let answer = false;
const confirmations = [];
globalThis.window = {confirm:message => { confirmations.push(message); return answer; }, location:{assign() {}}};
for (const name of ["localStorage", "sessionStorage"]) Object.defineProperty(globalThis, name, {get() { throw Error("No persistent draft storage permitted"); }});
globalThis.FormData = class {
  constructor(form) { this.form = form; }
  entries() { return this.form.querySelectorAll("input, select, textarea").filter(node => node.name).map(node => [node.name, node.value])[Symbol.iterator](); }
};
function noteForm(root, operation = async () => {}) {
  const submissions = [];
  const form = submitForm([field("Notatka", "note", "textarea", {value:"Zapisany kontekst"})], "Zapisz", values => {
    submissions.push(values);
    return operation(values);
  });
  root.append(form);
  return {form, input:form.querySelector("textarea"), submissions};
}
function setup() {
  const root = new Element("div"), calls = [];
  const clients = [{id:"a",name:"Fikcyjna A"},{id:"b",name:"Fikcyjna B"}];
  const model = {profile:{display_name:"Fikcyjny trener"},environment:"qa",clients,activeClientId:"a",workspace:null,trainerAttentionView:false};
  const rerender = () => renderTrainer(root, model);
  Object.assign(model, {
    onSelectClient:id => { calls.push(["client",id]); model.activeClientId = id; rerender(); },
    onShowTrainerAttention:() => { calls.push(["queue"]); model.trainerAttentionView = true; model.activeClientId = ""; model.trainerAttention = {today:"2026-12-02",attention:[]}; rerender(); },
    onOpenClientContext:id => { calls.push(["context",id]); rerender(); },
    onReload:() => { calls.push(["reload"]); rerender(); },
    onManageMfa:() => { calls.push(["security"]); clear(root); },
    onLogout:() => { calls.push(["logout"]); clear(root); }
  });
  rerender();
  const note = noteForm(root.querySelector("main"));
  return {root, calls, model, ...note};
}
const button = (root, text) => root.querySelectorAll("button").find(node => node.textContent === text);

// Rehydrating a rejected training checkpoint creates a new DOM baseline, but the
// retained values are still unsaved. A definite conflict is not an uncertain send.
const restoredRoot = new Element("div"), restored = noteForm(restoredRoot);
const restoredGuard = trackFormEdits(restored.form);restoredGuard.dirty();
answer = false;assert.equal(confirmFormNavigation(restoredRoot), false);
assert.match(confirmations.at(-1), /niezapisane/);assert.doesNotMatch(confirmations.at(-1), /Nie potwierdzono/);
answer = true;assert.equal(confirmFormNavigation(restoredRoot), true);
restoredGuard.saved();answer = false;assert.equal(confirmFormNavigation(restoredRoot), true);
confirmations.length = 0;

// Initial values and a genuine undo do not create a false warning.
const initial = setup();
assert.equal(confirmFormNavigation(initial.root), true);
assert.equal(confirmations.length, 0);
initial.input.value = "Niezapisany tekst";
assert.equal(confirmFormNavigation(initial.root), false);
assert.match(confirmations.at(-1), /niezapisane/);
initial.input.value = "Zapisany kontekst";
const beforeUndo = confirmations.length;
assert.equal(confirmFormNavigation(initial.root), true);
assert.equal(confirmations.length, beforeUndo);

// Cancel a real renderer navigation: retain the original DOM/text and selected person.
for (const navigation of ["client", "queue", "reload", "inquiry"]) {
  const state = setup(); state.input.value = "Fikcyjny szkic do zachowania"; answer = false;
  const select = state.root.querySelector(".client-select");
  const act = async () => {
    if (navigation === "client") { select.value = "b"; await select.dispatch("change"); }
    else await button(state.root, {queue:"Uwaga trenera",reload:"Odśwież",inquiry:"Zgłoszenia"}[navigation]).dispatch("click");
  };
  await act();
  assert.deepEqual(state.calls, [], navigation);
  assert.equal(select.value, "a", navigation);
  assert.equal(state.root.querySelector("form"), state.form, navigation);
  assert.equal(state.input.value, "Fikcyjny szkic do zachowania", navigation);
  answer = true; await act();
  assert.equal(state.calls.length, 1, navigation);
  assert.equal(state.root.querySelector("form"), null, navigation);
}

// Successful and confirmed writes are clean; a definite failure retains the edit.
const saved = setup(); saved.input.value = "Nowa notatka";
await saved.form.dispatch("submit");
assert.equal(confirmFormNavigation(saved.root), true);
const failed = setup(); failed.form.remove();
const failedNote = noteForm(failed.root, async () => { throw Object.assign(Error("denied"), {status:400}); });
failedNote.input.value = "Do ponownego sprawdzenia";
await assert.doesNotReject(() => failedNote.form.dispatch("submit"));
assert.match(failedNote.form.querySelector(".form-error")?.textContent || "", /Nie udało się zapisać/);
assert.equal(failedNote.form.querySelector('button[type="submit"]').disabled, false);
answer = false; assert.equal(confirmFormNavigation(failed.root), false);
assert.match(confirmations.at(-1), /niezapisane/);
assert.doesNotMatch(confirmations.at(-1), /Nie potwierdzono/);
assert.equal(failedNote.input.value, "Do ponownego sprawdzenia");
assert.deepEqual(failedNote.submissions, [{note:"Do ponownego sprawdzenia"}], "No automatic write retry");
const confirmed = setup(); confirmed.form.remove();
const confirmedNote = noteForm(confirmed.root, async () => { throw Object.assign(Error("refresh failed"), {writeConfirmed:true}); });
confirmedNote.input.value = "Zapisany, ale bez odświeżenia";
await assert.doesNotReject(() => confirmedNote.form.dispatch("submit"));
assert.match(confirmedNote.form.querySelector(".form-error")?.textContent || "", /Nie udało się zapisać/);
assert.equal(confirmedNote.input.value, "", "Confirmed write clears the local edit even if refresh failed");
assert.deepEqual(confirmedNote.submissions, [{note:"Zapisany, ale bez odświeżenia"}]);
const beforeConfirmed = confirmations.length;
assert.equal(confirmFormNavigation(confirmed.root), true);
assert.equal(confirmations.length, beforeConfirmed);
assert.equal(confirmedNote.form.querySelector('button[type="submit"]').disabled, true);

// In-flight operations cannot be abandoned by this UI; uncertain outcomes are
// explicitly distinct from a safe discard of local, never-sent editing.
const pending = setup(); pending.form.remove(); let rejectWrite;
const pendingNote = noteForm(pending.root, () => new Promise((ok, fail) => { rejectWrite = fail; }));
pendingNote.input.value = "Niepewny wynik";
const submission = pendingNote.form.dispatch("submit");
const beforePending = confirmations.length;
assert.equal(confirmFormNavigation(pending.root), false);
assert.equal(confirmations.length, beforePending);
rejectWrite(Object.assign(Error("network"), {writeUncertain:true}));
await assert.doesNotReject(() => submission);
assert.match(pendingNote.form.querySelector(".form-error")?.textContent || "", /Nie udało się zapisać/);
assert.equal(pendingNote.form.querySelector('button[type="submit"]').disabled, true, "Uncertain send cannot be submitted again");
answer = false; assert.equal(confirmFormNavigation(pending.root), false);
assert.match(confirmations.at(-1), /nie anuluje tej operacji/);
assert.match(confirmations.at(-1), /sprawdź zapis przed ponowieniem/);
assert.equal(pendingNote.input.value, "Niepewny wynik");
answer = true; assert.equal(confirmFormNavigation(pending.root), true);
assert.deepEqual(pendingNote.submissions, [{note:"Niepewny wynik"}], "Navigation must not retry a write");

// Logout, permission/error replacement and MFA do not pass through the guard.
for (const action of ["Wyloguj", "Bezpieczeństwo"]) {
  const state = setup(); state.input.value = "Nie zachowuj po opuszczeniu sesji"; answer = false;
  const before = confirmations.length;
  await button(state.root, action).dispatch("click");
  assert.equal(confirmations.length, before);
  assert.equal(state.root.querySelector("form"), null);
}
const denied = setup(); denied.input.value = "Nie zachowuj przy utracie uprawnień";
const beforeDenied = confirmations.length;
renderLogin(denied.root, {environment:"qa",onSubmit:async () => {},message:"Dostęp wygasł"});
assert.equal(confirmations.length, beforeDenied);
assert.notEqual(denied.root.querySelector("form"), denied.form);
assert.equal(confirmFormNavigation(denied.root), true);

// Test semantic presence of the compact identity, not CSS visibility/geometry.
const identity = setup();
const readyWorkspace = client => ({
  client:{...client,stage:3,goal:"Fikcyjny cel"},
  sessions:[],intakes:[],assessments:[],homePlans:[],homePlanItems:[],guidanceEvents:[],signalReviews:[],reports:[],cycleDecisions:[],measurements:[],trainingLoad:[],
  guidanceStartGate:{required:false,allowed:true,reason:"publication_history"},
  sectionStatus:{reports:"ready",measurements:"ready"}
});
const showIdentity = changes => renderTrainer(identity.root, {
  ...identity.model, workspace:readyWorkspace(identity.model.clients[0]), ...changes
});
showIdentity({});
assert.equal(identity.root.querySelector(".active-client-context")?.textContent, "Klient: Fikcyjna A");
for (const state of [
  {trainerAttentionView:true,trainerAttention:{today:"2026-12-02",attention:[]}},
  {loading:true},
  {loadError:"Fikcyjny błąd odczytu"},
  {activeClientId:"b"},
  {workspace:null}
]) {
  showIdentity(state);
  assert.equal(identity.root.querySelector(".active-client-context"), null, JSON.stringify(state));
}
showIdentity({activeClientId:"b",workspace:readyWorkspace(identity.model.clients[1])});
assert.equal(identity.root.querySelector(".active-client-context")?.textContent, "Klient: Fikcyjna B");

console.log("TRAINER_UNSAVED_NAVIGATION_PASS: initial/undo, cancel/allow client/queue/reload, saved/failed/confirmed/uncertain, in-flight and security bypass; compact identity ready/loading/error/queue/mismatch/change; no persistence or CSS geometry claim");
