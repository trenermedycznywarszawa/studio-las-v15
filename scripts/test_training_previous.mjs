import assert from "node:assert/strict";
import { previousExerciseExecution, previousComparable } from "../assets/os/training-domain.js";

const exerciseSnapshot = { id: "exercise", sourceUpdatedAt: "2026-11-01T10:00:00Z", contentRevision: 1, contentSha256: "h1" };
const item = {
  id: "new-item",
  client_cue: "Ustalona wskazówka",
  stop_criteria: "Ustalona granica",
  training_spec: {
    exerciseSnapshot,
    variants: {
      short: { instruction: "Krótki wariant", stopCriteria: "Granica krótkiego" },
      substitute: {
        exerciseId: "other",
        exerciseSnapshot: { id: "other", sourceUpdatedAt: "2026-11-01T10:00:00Z", contentRevision: 1, contentSha256: "h2" },
        instruction: "Inny ruch",
        stopCriteria: "Inna granica",
        inheritBaseCue: false
      }
    }
  }
};
const current = { id: "current", started_at: "2026-12-02T10:00:00Z", instruction_snapshot: { plan: { client_id: "client" } } };
const older = {
  id: "old",
  client_id: "client",
  started_at: "2026-11-25T10:00:00Z",
  status: "completed",
  revision: 1,
  instruction_snapshot: { plan: { client_id: "client" }, items: [{ ...structuredClone(item), id: "old-item" }] },
  latest_payload: {
    occurredAt: "2026-11-25T10:30:00Z",
    items: [{
      itemId: "old-item",
      status: "done_as_planned",
      variant: "standard",
      sets: [{ kind: "working", load: 12, loadUnit: "kg", repetitions: 8, confirmed: true }]
    }]
  }
};
const before = JSON.stringify(older);
const match = previousExerciseExecution([older], current, item);
assert.equal(match.sets[0].load, 12);
match.sets[0].load = 99;
assert.equal(JSON.stringify(older), before);
assert.equal(previousExerciseExecution([older], current, item, "short"), null);
assert.equal(previousExerciseExecution([older], current, item, "substitute"), null);
for (const change of [
  e => { e.id = current.id; },
  e => { e.instruction_snapshot.plan.client_id = "foreign"; },
  e => { e.client_id = "foreign"; },
  e => { e.status = "in_progress"; },
  e => { e.started_at = "2026-12-03T10:00:00Z"; },
  e => { e.latest_payload.occurredAt = "2026-12-03T10:00:00Z"; },
  e => { e.instruction_snapshot.items[0].training_spec.exerciseSnapshot.contentSha256 = "different"; },
  e => { e.instruction_snapshot.items[0].client_cue = "different"; },
  e => { e.latest_payload.items[0].sets[0].confirmed = false; },
  e => { e.latest_payload.items[0].status = "not_done"; },
  e => { delete e.latest_payload.items[0].sets; },
  e => { e.latest_payload.items.push(structuredClone(e.latest_payload.items[0])); }
]) {
  const wrong = structuredClone(older);
  change(wrong);
  assert.equal(previousExerciseExecution([wrong], current, item), null);
}
const newer = structuredClone(older);
newer.id = "newer";
newer.latest_payload.occurredAt = "2026-11-26T10:30:00Z";
newer.latest_payload.items[0].sets[0].load = 15;
assert.equal(previousExerciseExecution([older, newer], current, item).sets[0].load, 15);
newer.latest_payload.occurredAt = older.latest_payload.occurredAt;
assert.equal(previousExerciseExecution([older, newer], current, item), null);

// Band resistance comparable match stays intact without converting label to kg
const bandItem = {
  id: "band-cur",
  client_cue: "Guma pod kontrolą",
  stop_criteria: "Stop",
  training_spec: { exerciseSnapshot: { id: "band-ex", contentRevision: 1, contentSha256: "b1" }, variants: {} }
};
const bandHist = {
  id: "bh1",
  client_id: "client",
  started_at: "2026-11-20T10:00:00Z",
  status: "stopped",
  revision: 2,
  instruction_snapshot: { plan: { client_id: "client" }, items: [{ ...structuredClone(bandItem), id: "band-old" }] },
  latest_payload: {
    occurredAt: "2026-11-20T10:20:00Z",
    items: [{
      itemId: "band-old",
      variant: "standard",
      status: "stopped",
      sets: [{ kind: "working", loadUnit: "band_label", bandLabel: "Zielona guma", confirmed: true }]
    }]
  }
};
const bandMatch = previousComparable([bandHist], bandItem, { variant: "standard", clientId: "client", executionId: "c2", before: "2026-12-02T10:00:00Z" });
assert.equal(bandMatch.actualSets[0].loadUnit, "band_label");
assert.equal(bandMatch.actualSets[0].bandLabel, "Zielona guma");
console.log("PASS: historical reference, newest comparable, band_label, no mutation, variants, same-client scope, time, confirmed actuals and ambiguity");
