import assert from "node:assert/strict";
import { TrainerAttentionController } from "../assets/os/trainer-attention-controller.js";
import { InquiryController } from "../assets/os/inquiries-controller.js";
import {
  loadTrainerAttention,
  studioBusinessDate,
  trainerAttentionPreviewEnabled,
  trainerAttentionPreviewQuery
} from "../assets/os/trainer-attention-runtime.js";

assert.equal(
  trainerAttentionPreviewEnabled({ mode: "production" }, { search: `?${trainerAttentionPreviewQuery()}` }),
  false,
  "Production must ignore the Trainer Attention preview query"
);
assert.equal(
  trainerAttentionPreviewEnabled({ mode: "staging" }, { search: "?trainer-ui=other" }),
  false,
  "Unknown staging presentation flags must stay off"
);
assert.equal(
  trainerAttentionPreviewEnabled({ mode: "staging" }, { search: `?x=1&${trainerAttentionPreviewQuery()}` }),
  true,
  "Canonical staging flag should enable the preview"
);
assert.equal(
  studioBusinessDate(new Date("2026-09-27T22:30:00Z")),
  "2026-09-28",
  "Business date must follow Europe/Warsaw rather than UTC"
);

let deniedReads = 0;
const aal1Repository = {
  auth: { getAuthenticatorAssuranceLevel: () => "aal1" },
  rest: async () => { deniedReads += 1; return []; }
};
await assert.rejects(
  () => loadTrainerAttention(aal1Repository, { today: "2026-09-27" }),
  error => Number(error?.status) === 403,
  "AAL1 must fail before any cross-client reads"
);
assert.equal(deniedReads, 0, "AAL1 attempted a Trainer Attention source read");

let stableAal2Reads = 0;
const aal2Repository = {
  auth: { getAuthenticatorAssuranceLevel: () => "aal2", getProfile: async () => ({id:"11111111-1111-4111-8111-111111111111",role:"trainer"}) },
  rest: async () => { stableAal2Reads += 1; return []; }
};
const empty = await loadTrainerAttention(aal2Repository, { today: "2026-09-27" });
assert.equal(empty.snapshot.clients.length, 0);
assert.equal(empty.model.counts.situations, 0);
assert.equal(stableAal2Reads, 8, "Each empty source should terminate after one page");

let capability;
const inquiry = new InquiryController({supabaseUrl:"https://synthetic.invalid"}, {
  async request(path) {
    if (path.endsWith("/rpc/manual_inquiry_capability")) {
      if (capability instanceof Error) throw capability;
      return capability;
    }
    if (path.startsWith("/rest/v1/inquiries?")) {
      const fields = new URL(path, "https://synthetic.invalid").searchParams.get("select").split(",");
      assert.equal(fields.includes("manual_revision"), Boolean(capability) && !(capability instanceof Error));
      return [{id:"previous-person"}];
    }
    throw new Error("Unexpected inquiry request");
  }
});
for (const state of [null, {enabled:false}, {enabled:true}]) {
  capability = state ?? Object.assign(new Error("Missing RPC"), {status:404});
  await inquiry.refresh();
  assert.equal(inquiry.manual.installed, Boolean(state));
  assert.equal(inquiry.manual.enabled, state?.enabled === true);
}
capability = Object.assign(new Error("Forbidden"), {status:403});
await assert.rejects(() => inquiry.refresh(), error => error === capability);
capability = {enabled:false};
inquiry.activeInquiryId = "previous-person";
inquiry.decisions = [{ id: "previous-decision" }];
const navigationState = {
  trainerAttentionEnabled: true,
  trainerAttentionView: false,
  activeClientId: "previous-client",
  workspace: { id: "previous-workspace" },
  repository: aal2Repository,
  config: { mode: "staging" }
};
const attentionController = new TrainerAttentionController(navigationState, {
  render: () => {},
  resetWorkspace: () => {},
  resetInquirySelection: () => inquiry.select(""),
  loadWorkspace: async clientId => { navigationState.activeClientId = clientId; },
  refreshInquiry: () => inquiry.refresh()
});
await attentionController.refresh({ clearSelection: true });
assert.equal(inquiry.activeInquiryId, "", "Entering Attention must clear the previous person's inquiry");
assert.deepEqual(inquiry.decisions, [], "Entering Attention must clear stale inquiry actions");
await attentionController.openClient("another-client");
assert.equal(inquiry.activeInquiryId, "", "Opening a client must not restore the previous inquiry");
await attentionController.refresh({ clearSelection: true });
assert.equal(inquiry.activeInquiryId, "", "Returning to Attention must keep inquiry selection clear");

let aalChecks = 0;
const downgradeRepository = {
  auth: {
    getProfile: async () => ({id:"11111111-1111-4111-8111-111111111111",role:"trainer"}),
    getAuthenticatorAssuranceLevel: () => (++aalChecks === 1 ? "aal2" : "aal1")
  },
  rest: async () => []
};
await assert.rejects(
  () => loadTrainerAttention(downgradeRepository, { today: "2026-09-27" }),
  error => Number(error?.status) === 403,
  "An AAL downgrade during reads must fail closed instead of rendering a quiet inbox"
);

console.log("TRAINER_ATTENTION_RUNTIME_PASS");
