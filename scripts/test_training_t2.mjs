import assert from 'node:assert/strict';
import {formatTrainingDose,trainingDateTime,trainingAuthor,trainingUnitContext} from '../assets/os/training-format.js';
import {validateTrainingPayload,previousComparable} from '../assets/os/training-domain.js';
import {collectTrainingSignals} from '../assets/os/training-signals.js';
import {collectWorkspaceSignals} from '../assets/os/trainer-signals.js';
import {buildTrainerAttentionModel} from '../assets/os/trainer-attention-model.js';
import {getTrainerAttentionReadContract,assembleTrainerAttentionSnapshot} from '../assets/os/trainer-attention-snapshot.js';
import {StudioLasRepository} from '../assets/os/data.js';
import {TrainingApi} from '../assets/os/training-api.js';

const spec={unitId:'unit',recordingLevel:2,requestedFields:{load:'purpose',repetitions:'purpose'},exerciseSnapshot:{id:'exercise',contentRevision:1,contentSha256:'hash'},variants:{short:{label:'Skrócony',instruction:'Short',stopCriteria:'Stop',plannedSets:[{kind:'working',loadUnit:'bodyweight'}]}}};
const item={id:'item',name:'Nazwa klienta',client_cue:'Cue',stop_criteria:'Stop',training_spec:spec};
const snapshot={plan:{client_id:'client'},items:[item]};
const payload=row=>({status:'completed',occurredAt:'2026-12-03T10:00:00Z',items:[{itemId:'item',status:'done_as_planned',variant:'short',sets:[{kind:'working',confirmed:true,...row}]}]});
for(const row of [{loadUnit:'bodyweight'},{loadUnit:'kg',load:0},{loadUnit:'lb',load:5},{loadUnit:'band_label',bandLabel:'Guma'}, {repetitions:0}]){
 const p=payload(row);assert.deepEqual(validateTrainingPayload(snapshot,'unit',p),p);
}
assert.throws(()=>validateTrainingPayload(snapshot,'unit',payload({loadUnit:'kg'})));
assert.throws(()=>validateTrainingPayload(snapshot,'unit',payload({loadUnit:'bodyweight',bandLabel:'Guma'})));
assert.throws(()=>validateTrainingPayload(snapshot,'unit',payload({load:null,loadUnit:'kg'})));
const dose=formatTrainingDose([{kind:'working',repetitionsMax:8,repetitionsMin:6,loadUnit:'bodyweight'}]);
assert.match(dose,/6–8/);assert.match(dose,/Masa ciała/);assert(!dose.includes('kg'));assert(!dose.includes('null'));
assert.match(formatTrainingDose([{kind:'working',load:0,loadUnit:'kg'}]),/0 kg/);
assert.match(formatTrainingDose([{kind:'working',repetitions:2}]),/Brak określonego obciążenia/);
assert.match(trainingDateTime('2026-12-03T12:42:00Z'),/13:42/);
assert.equal(trainingAuthor('client',true),'Twój zapis');assert.notEqual(trainingAuthor('client',false),'Twój zapis');
assert.match(trainingUnitContext({setting:'studio',executionContext:'coached'}),/z trenerem/);
const historical={id:'old',client_id:'client',status:'stopped',source_actor_type:'client',release_version:2,revision:3,started_at:'2026-12-01T10:00:00Z',instruction_snapshot:snapshot,latest_payload:{...payload({loadUnit:'bodyweight'}),occurredAt:'2026-12-01T10:30:00Z'}};
const matched=previousComparable([historical],item,{variant:'short',clientId:'client',executionId:'new',before:'2026-12-03T10:00:00Z'});
assert.equal(matched.exerciseName,'Nazwa klienta');assert.equal(matched.executionStatus,'stopped');assert.equal(matched.revision,3);

const owner={id:'11111111-1111-4111-8111-111111111111',role:'trainer'};
const source={id:'execution/item',client_id:'client',execution_id:'execution',home_plan_id:'plan',unit_id:'unit',item_id:'item',action_name:'Nazwa klienta',plan_title:'FIKCJA',release_version:2,checkpoint_id:'checkpoint-2',revision:2,source_revision:'0000000002/checkpoint-2',occurred_at:'2026-12-03T10:00:00Z',recorded_at:'2026-12-03T10:01:00Z',execution_status:'stopped',item_status:'changed_or_partial',review_reason:'stopped'};
const base={clients:[{id:'client',name:'Fikcja',status:'active',owner_trainer_id:owner.id,stage:null,next_session_date:null,next_review_date:null}],sessions:[],trainingLoad:[],preSessionChecks:[],guidanceEvents:[],signalReviews:[],questionnaireAssignments:[],trainingAttentionSources:[source]};
const model=s=>buildTrainerAttentionModel(s,{today:'2026-12-03',trainerProfile:owner});
const first=model(base).attention[0];assert(first);assert(!first.source.includes("T10:"));assert.match(first.source,/11:00/);assert.deepEqual(first.trainingContext,{executionId:'execution',homePlanId:'plan',unitId:'unit',itemId:'item',checkpointId:'checkpoint-2',revision:2,releaseVersion:2});
assert.equal(collectWorkspaceSignals({trainingAttentionSources:[source]}).signals[0].signalKey,first.signalKey);
const reviewed=structuredClone(base);reviewed.signalReviews=[{id:'review',client_id:'client',signal_key:first.signalKey,outcome:'noted_no_change',contact_resolved_at:null}];
assert.equal(model(reviewed).attention.length,0);assert.equal(model(structuredClone(base)).attention.length,1,'Reading a context is not acknowledgement');
reviewed.trainingAttentionSources=[{...source,checkpoint_id:'checkpoint-3',revision:3,source_revision:'0000000003/checkpoint-3'}];
assert.equal(model(reviewed).attention.length,1,'Correction cannot inherit review');
for(const row of [{...source,execution_status:'in_progress',review_reason:null},{...source,execution_status:'completed',item_status:'done_as_planned',review_reason:null},{...source,execution_status:'completed',item_status:'not_done',review_reason:null}])assert.equal(collectTrainingSignals([row]).length,0);
assert.throws(()=>model({...base,trainingAttentionSources:[{...source,client_id:'foreign'}]}),/outside the snapshot/);
const reads=Object.fromEntries(Object.entries(base).map(([k,data])=>[k,{data,error:null}]));
reads.trainingAttentionSources={data:[],error:Error('failure')};assert.throws(()=>assembleTrainerAttentionSnapshot(reads),/trainingAttentionSources read failed/);
assert(!/payload|sets|interpretation|decision/.test(getTrainerAttentionReadContract().trainingAttentionSources.select));
let request;await new TrainingApi({auth:{request:async(path)=>{request=path;return [];}}}).exercises('guma');
const search=new URL(request,'http://fixture.invalid').searchParams;assert.match(search.get('or'),/\*gum\*/);assert.match(search.get('or'),/aliases\.cs/);
assert.equal(search.get('quality_status'),'eq.reviewed');
console.log('T2_DOMAIN_ATTENTION_PASS: units, missing/zero, Polish search, historical context, revision-bound review, quiet variants/nonexecution, isolation and fail-closed read');

const repositoryCalls=[];
const repository=new StudioLasRepository({supabaseUrl:'https://fixture.invalid'},{request:async(path,options)=>{repositoryCalls.push({path,options});return path.includes('/rpc/')?{plans:[],items:[]}:[];}});
repository.getClient=async()=>({id:'client'});
await repository.getClientWorkspace('client');
const metadataRead=repositoryCalls.find(call=>call.path.startsWith('/rest/v1/guidance_training_attention_sources?'));
assert(metadataRead);assert.equal(new URL(metadataRead.path,'https://fixture.invalid').searchParams.get('client_id'),'eq.client');
assert.equal(metadataRead.options.method,'GET');
await assert.rejects(repository.rest('guidance_training_attention_sources',{method:'PATCH',body:{review_reason:null}}),/Table is not available/);
console.log('T2_REPOSITORY_PASS: canonical same-client metadata GET allowed; mutations rejected');

const unitSource={...source,id:'execution/unit',item_id:null,item_status:null,action_name:'Dom A'};
const unitSignal=collectTrainingSignals([unitSource]);assert.equal(unitSignal.length,1);assert.equal(unitSignal[0].trainingContext.itemId,null);
const unitCorrection=collectTrainingSignals([{...unitSource,review_reason:'corrected',revision:3,checkpoint_id:'unit-correction',source_revision:'0000000003/unit-correction'}]);
assert.notEqual(unitSignal[0].signalKey,unitCorrection[0].signalKey);assert.equal(unitSignal[0].sourceId,unitCorrection[0].sourceId);
console.log('T2_UNIT_STOP_IDENTITY_PASS');
