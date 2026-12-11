import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { CYCLE_DECISION_OPTIONS, GUIDANCE_CHANNEL_LABELS } from '../assets/os/decision-state.js';
import { pwdDecisionLabel } from '../assets/os/pwd.js';

const fixtureUrl = new URL('./fixtures/december-20261206/synthetic-client-journeys.json', import.meta.url);
const fixture = JSON.parse(await readFile(fixtureUrl, 'utf8'));
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
let checks = 0;
function verify(condition, message) { assert.ok(condition, message); checks += 1; }
function validate(input) {
  verify(input.metadata.syntheticFromInception === true && input.metadata.copiedFromRealClient === false,
    'Fixtures must be invented from inception, never pseudonymized real records.');
  verify(input.metadata.adultOnly === true && input.metadata.remoteTargetsAllowed === false,
    'Only adults and isolated local targets are in scope.');
  verify(input.metadata.executionScope === 'disposable_local_only', 'Remote mutation must not be a fixture target.');
  verify(input.metadata.clinicalGuidance === false && input.metadata.legalApproval === false,
    'Fixtures are neither clinical guidance nor legally approved notices.');
  verify(input.metadata.runtimeAcceptanceClaimed === false, 'Fixture validation is not runtime E2E acceptance.');
  verify(input.metadata.legalBasisChosen === null && input.metadata.retentionDurationApproved === null,
    'Do not invent legal bases or retention periods.');
  verify(input.metadata.baselineCommit === '6b9b8d7c842ee463826d06bf4ebe0c5c5d730e21', 'Exact accepted baseline.');
  verify(input.metadata.baselineTree === '6f77226cf89411eb82eed36cc54e4fe1288f3dd8', 'Exact accepted baseline tree.');
  verify(input.candidateBindings.pwd33 === 'inactive' && input.candidateBindings.manualIntakeGate === 'closed',
    'Existing remote gates remain closed.');
  verify(input.candidateBindings.pwdRpc === 'pwd_v34_command', 'Bind to the real candidate contract, not an invented model.');

  const actors = input.actors;
  for (const actor of Object.values(actors)) {
    verify(actor.id === null || uuid.test(actor.id), 'Actor IDs must be local deterministic UUIDs.');
    verify(actor.email === null || /^[^@]+@(?:clients|staff)\.example\.test$/.test(actor.email),
      'No deliverable real email addresses in fixtures.');
  }
  verify(actors.trainer_owner.id === actors.trainer_owner_aal1.id && actors.trainer_owner.aal === 'aal2'
    && actors.trainer_owner_aal1.aal === 'aal1', 'AAL negative must vary authentication strength for the same owner.');
  verify(actors.trainer_owner.id !== actors.trainer_other.id, 'Cross-trainer negative needs a different identity.');
  verify(input.clients.length === 6, 'Six focused reusable cases.');
  const ids = new Set();
  const states = new Set();
  const clientKeys = new Set();
  for (const client of input.clients) {
    verify(/^SYN-[A-F]$/.test(client.key) && !clientKeys.has(client.key), 'Stable unique case key.');
    clientKeys.add(client.key);
    for (const field of ['clientId', 'inquiryId', 'pwdAssignmentId']) {
      verify(uuid.test(client[field]) && !ids.has(client[field]), 'Unique local object identities.');
      ids.add(client[field]);
    }
    verify(client.adultConfirmed === true && client.pwd.savePayload.profileContext.adultConfirmed === true,
      'No unapproved minor processing scenario.');
    verify(client.identity.displayName.startsWith('Syntetyczna osoba '), 'Fiction is visible in the displayed name.');
    verify(actors[client.actorKey].clientKey === client.key && actors[client.actorKey].email === client.identity.email,
      'Client account and identity belong to this client only.');
    const profile = client.pwd.savePayload.profileContext;
    verify(profile.emergencyContactEnabled === false && !('emergencyContact' in profile),
      'Emergency contact is not collected by default.');
    verify(!('birthDate' in profile) && !('medicalHistory' in profile), 'No unnecessary identity/history expansion.');
    const answers = client.pwd.savePayload.answers;
    for (const field of ['safety_current', 'safety_restrictions']) {
      verify(['none', 'needs_discussion', 'unknown', 'declined'].includes(answers[field]), 'Valid v3.4 safety answer.');
    }
    verify(typeof answers.functional_goal === 'string' && answers.functional_goal.length > 20,
      'Functional aim is preserved, rather than a contraindication-only fixture.');
    verify(typeof answers.life_context === 'string' && answers.life_context.length > 0, 'Life context or deliberate decline.');
    verify(client.presenceDecisionContext.automaticAdjustmentAllowed === false, 'Independent P/D is trainer decided.');
    verify(Object.hasOwn(GUIDANCE_CHANNEL_LABELS, client.channel.primary), 'Use the actual existing runtime guidance channel.');
    verify(Object.values(client.expectations).every(x => x === true), 'Every common safety expectation is explicit.');
    for (const item of client.pwd.answerStates) {
      verify(Object.hasOwn(input.answerStateVocabulary, item.state), 'Closed answer-state vocabulary.');
      states.add(item.state);
      if (item.state === 'not_applicable') verify(item.clientExplicitApplicabilityStatement === true,
        'N/A may not be inferred from silence or unasked information.');
      if (item.state === 'unknown' || item.state === 'declined') verify(answers[item.field] === item.state,
        'Explicit unknown/decline survives into the actual candidate input.');
    }
    const previous = new Map();
    for (const event of client.timeline) {
      verify(event.id.startsWith(`${client.key}-`) && event.clientKey === client.key && !previous.has(event.id),
        'Unique same-client event identity.');
      verify(Object.hasOwn(actors, event.actorKey), 'Every event has an explicit actor.');
      for (const source of event.sourceEventIds) verify(previous.has(source), 'Event sources must exist earlier for the same client.');
      if (['phone_decision', 'pwd_trainer_decision', 'guidance_approval', 'guidance_publication', 'next_decision'].includes(event.kind)) {
        verify(event.actorKey === 'trainer_owner' && event.explicitAction === true,
          'Meaning, qualification and publication require a conscious owning trainer action.');
      }
      if (event.kind === 'pwd_trainer_decision') verify(Boolean(pwdDecisionLabel(event.decision)),
        'Use the existing runtime PWD decision vocabulary, not a new schema enum.');
      if (event.kind === 'next_decision') verify(CYCLE_DECISION_OPTIONS.some(x => x.value === event.decision),
        'NextDecision uses the existing runtime option; guidance adjustment stays descriptive metadata.');
      if (event.kind === 'guidance_publication') {
        const approval = previous.get(event.sourceEventIds[0]);
        verify(approval?.kind === 'guidance_approval' && approval.exactVersion === event.exactVersion,
          'Separate exact-version approval must precede publication.');
      }
      if (event.kind === 'review') verify(event.automaticProgression === false, 'Review is a decision point, never automatic progression.');
      previous.set(event.id, event);
    }
  }
  verify(['provided', 'unknown', 'declined', 'not_asked', 'not_applicable'].every(x => states.has(x)),
    'All explicit missing/applicability states are represented without conflation.');
  for (const key of ['SYN-A', 'SYN-B']) {
    const kinds = input.clients.find(x => x.key === key).timeline.map(x => x.kind);
    verify(['inquiry_source', 'phone_decision', 'pwd_draft', 'pwd_submission', 'pwd_trainer_decision', 'guidance_draft',
      'guidance_approval', 'guidance_publication', 'execution_response', 'trainer_interpretation', 'review', 'next_decision']
      .every(x => kinds.includes(x)), 'Complete local journey input includes conscious meaning and the next decision.');
  }
  const operationIds = new Set();
  const operations = new Map(input.operations.map(x => [x.id, x]));
  for (const operation of input.operations) {
    verify(!operationIds.has(operation.id) && clientKeys.has(operation.case), 'Operation IDs and client scope are valid.');
    operationIds.add(operation.id);
    if (operation.actorKey) verify(Object.hasOwn(actors, operation.actorKey), 'Operation actor exists.');
    if (operation.requestId) verify(uuid.test(operation.requestId), 'Idempotency keys are UUIDs.');
    if (operation.targetClientKey) verify(operation.targetClientKey === operation.case, 'Target scope is explicit.');
  }
  verify(operations.get('pwd-save').requestId === operations.get('pwd-retry').requestId
    && operations.get('pwd-retry').samePayloadAs === 'pwd-save'
    && operations.get('pwd-retry').sameRevisionAs === 'pwd-save', 'Retry is exactly the same request, payload and expected revision.');
  verify(operations.get('pwd-stale-revision').requestId !== operations.get('pwd-save').requestId
    && operations.get('pwd-stale-revision').expected === 'conflict_no_overwrite', 'Revision conflict is separate from network retry.');
  for (const key of ['pwd-cross-client', 'pwd-other-trainer', 'pwd-owner-aal1', 'pwd-anonymous', 'lifecycle-cross-export', 'lifecycle-other-trainer']) {
    verify(operations.get(key)?.expected === 'denied', `Required isolation negative ${key}.`);
  }
  const cross = operations.get('pwd-cross-client');
  verify(actors[cross.actorKey].clientKey !== cross.targetClientKey, 'Cross-client actor cannot equal target client.');
  const privacyOrder = ['lifecycle-export', 'lifecycle-restrict', 'lifecycle-plan', 'lifecycle-authorize', 'lifecycle-hash-mismatch', 'lifecycle-erase'];
  verify(privacyOrder.every((key, index) => index === 0 || input.operations.indexOf(operations.get(privacyOrder[index - 1]))
    < input.operations.indexOf(operations.get(key))), 'Export, restrict, plan, authorize, deny wrong hash, then controlled erase.');
  for (const key of ['lifecycle-authorize', 'lifecycle-hash-mismatch', 'lifecycle-erase']) {
    verify(operations.get(key).planRequestId === operations.get('lifecycle-plan').requestId, 'Erasure actions bind to the exact plan.');
  }
  verify(operations.get('lifecycle-hash-mismatch').expected === 'denied_no_deletion'
    && operations.get('lifecycle-erase').confirmation === 'ERASE-APPLICATION-DATA', 'Erasure is fail-closed and explicit.');
  const erased = input.clients.find(x => x.key === 'SYN-F').timeline.find(x => x.kind === 'application_erasure');
  verify(erased.completeGlobalErasureClaimAllowed === false && ['auth', 'storage', 'providers', 'backups']
    .every(x => erased.residuals.includes(x)), 'Application erasure does not claim cloud-wide erasure.');
  verify(erased.otherClientsUnchanged.length === 5 && !erased.otherClientsUnchanged.includes('SYN-F'), 'Other clients remain unaffected.');
  verify(input.operationalPrivacyScenarios.length === 4 && input.operationalPrivacyScenarios.every(x => x.notClaimed.length > 0),
    'Operational scenarios state practical limits.');
}

validate(fixture);
const positiveChecks = checks;
for (const [label, mutate] of [
  ['real address', f => { f.actors.client_a.email = 'client@real-company.com'; }],
  ['silent publication', f => { f.clients[0].timeline.find(x => x.kind === 'guidance_publication').explicitAction = false; }],
  ['inferred N/A', f => { f.clients[1].pwd.answerStates.find(x => x.state === 'not_applicable').clientExplicitApplicabilityStatement = false; }],
  ['broken retry', f => { f.operations.find(x => x.id === 'pwd-retry').requestId = f.operations.find(x => x.id === 'pwd-stale-revision').requestId; }],
  ['cross-client lineage', f => { f.clients[0].timeline[1].sourceEventIds = ['SYN-B-contact']; }],
  ['missing provider residual', f => { f.clients[5].timeline.find(x => x.kind === 'application_erasure').residuals = []; }],
  ['remote gate opened', f => { f.candidateBindings.pwd33 = 'active'; }],
]) {
  const invalid = structuredClone(fixture);
  mutate(invalid);
  assert.throws(() => validate(invalid), undefined, `Validator must reject ${label}.`);
}
console.log(`PASS: ${fixture.clients.length} synthetic journeys, ${fixture.operations.length} operations, ${positiveChecks} coherence assertions, 7 corrupted-fixture negatives.`);
console.log('Scope: fixtures only; no browser, database, network call, or runtime acceptance was executed.');
