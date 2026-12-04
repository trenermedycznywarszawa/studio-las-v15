import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildTrainerSessionBrief } from "../assets/os/session-brief.js";
import { trainerDecisionText } from "../assets/os/pwd.js";

const workspace = {
  client: {
    goal: "Odzyskać zaufanie do kolana.",
    contraindications: "Bez skoków do czasu ponownej oceny.",
    red_flags_text: "Skonsultować każdy nowy obrzęk.",
    next_session_date: "2026-07-24",
    next_review_date: "2026-08-15",
    updated_at: "2026-07-20T09:00:00Z"
  },
  intakes: [{
    medical_flags: ["Po zabiegu kolana"],
    movement_limitations: ["Niepewność przy schodzeniu"],
    first_session_focus: "Spokojne obciążanie.",
    created_at: "2026-07-01T09:00:00Z"
  }],
  sessions: [
    { date: "2026-07-21", trainer_decision: "", created_at: "2026-07-21T12:00:00Z" },
    { date: "2026-07-18", trainer_decision: "Utrzymać spokojne tempo i obserwować schodzenie.", created_at: "2026-07-18T12:00:00Z" }
  ],
  homePlans: [
    { id: "draft", status: "draft", focus: "Nie pokazuj", created_at: "2026-07-22T10:00:00Z" },
    { id: "active", status: "active", title: "Kierunek tygodnia", focus: "Pewne wstawanie i spokojny spacer.", published_at: "2026-07-19T10:00:00Z" }
  ],
  homePlanItems: [
    { id: "hidden", home_plan_id: "active", name: "Nieopublikowane", status: "active", sort_order: 0 },
    { id: "walk", home_plan_id: "active", name: "Spokojny spacer", dosage: "10 minut", frequency: "3 razy", client_cue: "Zostaw zapas.", stop_criteria: "Przerwij przy nowym objawie.", status: "active", sort_order: 2, published_at: "2026-07-19T10:05:00Z" },
    { id: "chair", home_plan_id: "active", name: "Wstawanie z krzesła", dosage: "2 × 5", status: "active", sort_order: 1, published_at: "2026-07-19T10:04:00Z" }
  ],
  guidanceEvents: [
    { kind: "client_checkin", home_plan_item_id: "chair", event_date: "2026-07-20", completed: true, payload: { energyScore: 6, symptomScore: 2 } },
    { kind: "client_checkin", home_plan_item_id: "walk", event_date: "2026-07-21", completed: false, payload: { energyScore: 4, symptomScore: 3, note: "Zmęczenie po pracy." } }
  ]
};

const brief = buildTrainerSessionBrief(workspace);

assert.equal(brief.safety.length, 4);
assert.equal(brief.currentFocus.value, "Pewne wstawanie i spokojny spacer.");
assert.equal(brief.currentFocus.sourceType, "Aktywny plan domowy");
assert.equal(brief.lastDecision.value, "Utrzymać spokojne tempo i obserwować schodzenie.");
assert.equal(brief.lastDecision.sourceDate, "2026-07-18");
assert.match(brief.latestClientSignal.value, /Wykonane: nie/);
assert.match(brief.latestClientSignal.value, /Zmęczenie po pracy/);
assert.equal(brief.latestClientSignal.sourceType, "Odpowiedź klienta — Spokojny spacer");
assert.deepEqual(brief.activeGuidance.map(item => item.label), ["Wstawanie z krzesła", "Spokojny spacer"]);
assert.equal(brief.nextSession.value, "2026-07-24");
assert.equal(brief.reviewPoint.value, "2026-08-15");
for (const item of [...brief.safety, brief.currentFocus, brief.lastDecision, brief.latestClientSignal, ...brief.activeGuidance, brief.nextSession, brief.reviewPoint]) {
  assert.ok(item.sourceType);
  assert.ok(item.sourceDate);
}

const empty = buildTrainerSessionBrief({ client: {} });
assert.deepEqual(empty.safety, []);
assert.equal(empty.currentFocus, null);
assert.equal(empty.lastDecision, null);
assert.equal(empty.latestClientSignal, null);
assert.deepEqual(empty.activeGuidance, []);

for (const [channel, label] of [["app", "Aplikacja"], ["paper", "Papier"], ["hybrid", "Papier + aplikacja"], ["historical-channel", "Kanał nieustalony"]]) {
  const input = structuredClone(workspace);
  input.homePlans.find(plan => plan.id === "active").guidance_channel = channel;
  const before = JSON.stringify(input);
  const source = buildTrainerSessionBrief(input).activeGuidance[0].sourceType;
  assert.equal(source, `Opublikowane prowadzenie · ${label}`);
  assert.equal(JSON.stringify(input), before, "Channel presentation must not change source records");
}

const dataSource = readFileSync(new URL("../assets/os/data.js", import.meta.url), "utf8");
const workspaceSource = readFileSync(new URL("../assets/os/client-workspace-data.js", import.meta.url), "utf8");
assert.match(workspaceSource, /repository\.rest\("guidance_events"[^\n]*kind: "in\.\(client_checkin,client_contact_request\)"[^\n]*limit: 100\b/);
assert.doesNotMatch(workspaceSource, /insert\("guidance_events"/);
assert.doesNotMatch(dataSource, /insert\("guidance_events"/);

const trainerSource = readFileSync(new URL("../assets/os/ui/trainer.js", import.meta.url), "utf8");
const recordSource = trainerSource.slice(trainerSource.indexOf("function sessionRecord("), trainerSource.indexOf("function sessionsSection("));
const sessionRecord = new Function("create", "formatDate", "trainerDecisionText", `${recordSource}; return sessionRecord;`)(
  (tag, options, children) => ({ tag, ...options, children }), value => value, trainerDecisionText
);
const decisionCases = [
  ["continue_guidance", "Dalsze prowadzenie"],
  ["clarify_or_observe", "Dodatkowe wyjaśnienie lub obserwacja"],
  ["prepare_guidance_later", "Przygotowanie wskazówki później"],
  ["defer_or_refer", "Odroczenie decyzji lub skierowanie dalej"],
  ["Utrzymać spokojne tempo.", "Utrzymać spokojne tempo."],
  ["  Utrzymać tempo.\n\n  Wrócić do rozmowy.  ", "  Utrzymać tempo.\n\n  Wrócić do rozmowy.  "],
  ["historyczna_decyzja_v0", "historyczna_decyzja_v0"],
  ["toString", "toString"],
  ["Uzgodniono continue_guidance po rozmowie.", "Uzgodniono continue_guidance po rozmowie."],
  [null, ""], [undefined, ""], ["", ""], [" \n ", ""]
];
for (const [value, expected] of decisionCases) {
  const session = { date: "2026-07-18", trainer_decision: value };
  const before = JSON.stringify(session);
  assert.equal(trainerDecisionText(value), expected);
  assert.equal(buildTrainerSessionBrief({ sessions: [session] }).lastDecision?.value ?? "", expected);
  assert.equal(sessionRecord(session).children[2].text, expected || "Brak zapisanej decyzji trenera");
  assert.equal(JSON.stringify(session), before, "Display must not mutate historical decisions");
}
console.log("Trainer Session Brief PASS: exact PWD labels, verbatim historical text, missing and unknown decisions; both rendered surfaces, no data mutation");
