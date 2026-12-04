import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, "..");
const DEFAULT_PREPARED_DIR = path.resolve(
  REPO,
  "..",
  "..",
  "output",
  "exercise-library-t1-20261202",
  "library",
  "prepared-v3"
);

/** Derive the exact same deterministic UUID as SQL private.training_catalog_uuid(catalog_id). */
export function catalogExerciseUuid(catalogId) {
  const clean = String(catalogId || "").trim();
  assert.match(clean, /^sl-ex-[a-z0-9-]+$/, `Invalid catalog id: ${catalogId}`);
  const hex = createHash("md5").update(`studio-las-exercise-catalog-v1:${clean}`, "utf8").digest("hex");
  const variantByte = (parseInt(hex.slice(16, 18), 16) & 0x03);
  const variantNibble = ["8", "9", "a", "b"][variantByte];
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `${variantNibble}${hex.slice(17, 20)}`,
    hex.slice(20, 32)
  ].join("-");
}

/** Validate and deterministically enrich prepared catalog DRAFT records for import_exercise_library_draft. */
export function mapPreparedCatalogToDraftImport(records, reviewQueue = []) {
  assert.ok(Array.isArray(records) && records.length > 0 && records.length <= 300, "Bounded catalog array required");
  const queueById = new Map();
  for (const item of reviewQueue) {
    assert.ok(item?.exercise_id && Number.isInteger(item?.rank), "Invalid review queue item");
    assert.ok(!queueById.has(item.exercise_id), `Duplicate review queue id: ${item.exercise_id}`);
    queueById.set(item.exercise_id, item);
  }
  const seen = new Set();
  const mapped = records.map(record => {
    assert.ok(record && typeof record === "object" && !Array.isArray(record), "Catalog record object required");
    const id = String(record.id || "").trim();
    assert.match(id, /^sl-ex-[a-z0-9-]+$/, `Invalid catalog id: ${record.id}`);
    assert.ok(!seen.has(id), `Duplicate catalog id: ${id}`);
    seen.add(id);
    assert.equal(record.status?.publication, "unpublished", `Refusing non-unpublished record: ${id}`);
    assert.equal(record.status?.text_review, "draft_needs_trainer_review", `Refusing auto-reviewed text: ${id}`);
    assert.ok(["not_reviewed", "no_source_video", "not_applicable"].includes(record.status?.video_review), `Invalid draft video status: ${id}`);
    assert.ok(["unconfirmed", "not_needed"].includes(record.status?.rights), `Invalid draft rights status: ${id}`);
    assert.equal(typeof record.content_sha256, "string");
    assert.equal(record.content_sha256.length, 64, `Expected 64-char content_sha256 for ${id}`);
    const queueEntry = queueById.get(id) || null;
    if (queueEntry && queueEntry.content_sha256) {
      assert.equal(queueEntry.content_sha256, record.content_sha256, `Review queue hash mismatch for ${id}`);
    }
    return {
      ...record,
      target_exercise_uuid: catalogExerciseUuid(id),
      review_queue_rank: queueEntry ? queueEntry.rank : null
    };
  });
  return {
    records: mapped,
    stats: {
      total: mapped.length,
      queueCount: mapped.filter(item => item.review_queue_rank !== null).length,
      withUrls: mapped.filter(item => Array.isArray(item.instruction_urls) && item.instruction_urls.length > 0).length,
      withoutUrls: mapped.filter(item => !Array.isArray(item.instruction_urls) || item.instruction_urls.length === 0).length,
      bandExercises: mapped.filter(item => Array.isArray(item.load_units) && item.load_units.includes("band_label")).length,
      variantRelationEdges: mapped.reduce((sum, item) => sum + (Array.isArray(item.variant_relations) ? item.variant_relations.length : 0), 0),
      variantRelations: new Set(mapped.flatMap(item => (item.variant_relations || []).map(rel => [item.id, rel.exercise_id].sort().join("::")))).size,
      atlasBacked: mapped.filter(item => String(item.origin || "").startsWith("atlas_")).length,
      gapAuthored: mapped.filter(item => !String(item.origin || "").startsWith("atlas_")).length
    }
  };
}

function parseCliArgs(argv) {
  const args = { dir: DEFAULT_PREPARED_DIR, out: null, check: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--dir" && argv[i + 1]) args.dir = path.resolve(argv[++i]);
    else if (argv[i] === "--out" && argv[i + 1]) args.out = path.resolve(argv[++i]);
    else if (argv[i] === "--check") args.check = true;
  }
  return args;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = parseCliArgs(process.argv.slice(2));
  const draftPath = path.join(args.dir, "exercise-library-draft.json");
  const queuePath = path.join(args.dir, "review-queue.json");
  if (!existsSync(draftPath) || !existsSync(queuePath)) {
    const sample = mapPreparedCatalogToDraftImport([{
      schema_version: "studio-las.exercise-library.draft.v1",
      id: "sl-ex-band-assisted-pull-up",
      content_revision: 1,
      names: { pl: "Podciąganie nachwytem z pomocą gumy", en: "Band-assisted pull-up" },
      aliases: ["podciąganie"],
      category: "soft_resistance_bodyweight",
      movement_patterns: ["pull_vertical"],
      work_areas: ["upper_body"],
      equipment: ["band"],
      settings: ["studio"],
      setting_requirements: [],
      dosage_units: ["repetitions"],
      load_units: ["band_label"],
      instruction: "Przykładowa fikcyjna instrukcja testowa.",
      cues: ["Kontrola zakresu."],
      family_id: "pullup",
      variant_relations: [],
      origin: "atlas_named_exercise_authored_text",
      gap_reason: null,
      authorship: {},
      provenance: [],
      instruction_urls: [],
      status: { text_review: "draft_needs_trainer_review", video_review: "not_applicable", rights: "not_needed", publication: "unpublished" },
      content_sha256: "a".repeat(64)
    }], [{ rank: 1, exercise_id: "sl-ex-band-assisted-pull-up", content_sha256: "a".repeat(64) }]);
    assert.equal(sample.stats.total, 1);
    assert.equal(sample.records[0].target_exercise_uuid, catalogExerciseUuid("sl-ex-band-assisted-pull-up"));
    console.log(JSON.stringify({ mode: "synthetic_fallback", ok: true, stats: sample.stats }));
  } else {
    const draft = JSON.parse(readFileSync(draftPath, "utf8"));
    const queue = JSON.parse(readFileSync(queuePath, "utf8"));
    const mapped = mapPreparedCatalogToDraftImport(draft, queue);
    assert.equal(mapped.stats.total, 200);
    assert.equal(mapped.stats.atlasBacked, 186);
    assert.equal(mapped.stats.gapAuthored, 14);
    assert.equal(mapped.stats.withUrls, 176);
    assert.equal(mapped.stats.withoutUrls, 24);
    assert.equal(mapped.stats.variantRelations, 121);
    assert.equal(mapped.stats.queueCount, 30);
    if (args.out) {
      writeFileSync(args.out, `${JSON.stringify(mapped.records, null, 2)}\n`, "utf8");
    }
    console.log(JSON.stringify({ mode: "prepared_v3", ok: true, stats: mapped.stats }));
  }
}
