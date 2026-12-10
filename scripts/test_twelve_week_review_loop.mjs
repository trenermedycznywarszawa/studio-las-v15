import assert from "node:assert/strict";
import { currentLoopEpisode,currentLoopFocus,effectiveLoopAgreements,latestLoopTwelveWeekReview,loopReviewAnchors,loopReviewInput } from "../assets/os/guidance-review-loop.js";
import { reportCandidates,evidenceReference,reportInput,REPORT_QUESTIONS } from "../assets/os/report-evidence.js";
import { processReviewPoints,processChanges } from "../assets/os/process-history.js";
import { isCycleDecisionStage,CYCLE_DECISION_OPTIONS } from "../assets/os/decision-state.js";
import { guidanceReviewLoop,focusBindingForm } from "../assets/os/ui/guidance-review-loop.js";
import { loadClientWorkspace } from "../assets/os/client-workspace-data.js";
import { StudioLasRepository } from "../assets/os/data.js";

let assertions=0;
function eq(a,b) { assert.deepEqual(a,b);assertions++; }
function yes(a) { assert.ok(a);assertions++; }
const loop={enabled:true,episodes:[{id:"old",closed_at:"2026-09-01"},{id:"episode",started_on:"2026-09-13",presence_agreement:"Presence monthly",decisions_agreement:"Decisions as needed"}],
 focusVersions:[{id:"f0",episode_id:"episode",is_current:false,version:1},{id:"f1",episode_id:"episode",is_current:true,version:2,focus:"Functional focus"}],
 reviews:[{id:"old-review",episode_id:"old",anchor_week:12,recorded_at:"2026-09-01T10:00:00Z"}],trainingSources:[]};
const before=JSON.stringify(loop);
eq(currentLoopEpisode(loop).id,"episode");eq(currentLoopFocus(loop).id,"f1");eq(latestLoopTwelveWeekReview(loop),null);
eq(loopReviewAnchors(loop,"2026-12-06").map(x=>[x.week,x.dueOn,x.state]),[[4,"2026-10-11","due"],[8,"2026-11-08","due"],[12,"2026-12-06","due"]]);
eq(JSON.stringify(loop),before);eq(effectiveLoopAgreements(loop).presence,"Presence monthly");eq(isCycleDecisionStage({client:{stage:3},guidanceLoop:loop}),false);
const review={id:"r12",episode_id:"episode",anchor_week:12,reviewed_on:"2026-12-06",recorded_at:"2026-12-06T10:00:00Z",decision:"continue",interpretation:"Private interpretation",rationale:"Private rationale"};
loop.reviews.push(review);eq(latestLoopTwelveWeekReview(loop),review);eq(isCycleDecisionStage({client:{stage:3},guidanceLoop:loop}),true);
eq(CYCLE_DECISION_OPTIONS.map(x=>x.value),["independent","continue_1_to_1","next_cycle","hybrid"]);
loop.trainingSources=Array.from({length:3},(_,i)=>({table:i===2 ? "guidance_training_decisions":"guidance_training_checkpoints",id:`source-${i}`,revision:i+1,recorded_at:`2026-12-06T09:0${i}:00Z`,source_sha256:"a".repeat(64),status:"completed",payload:{status:"completed"},interpretation:"Private source interpretation",decision:"Conscious decision"}));
const agreementsFixture={...loop,reviews:[...loop.reviews,
 {id:"r4",episode_id:"episode",reviewed_on:"2026-10-11",recorded_at:"2026-10-11T10:00:00Z",presence_agreement:"Presence changed explicitly",decisions_agreement:"Decisions as needed"},
 {id:"r8",episode_id:"episode",reviewed_on:"2026-11-08",recorded_at:"2026-11-08T10:00:00Z",presence_agreement:"Presence changed explicitly",decisions_agreement:"Decisions changed independently"}]};
// r12's test record has no agreements and falls back; canonical SQL rows require both.
agreementsFixture.reviews=agreementsFixture.reviews.filter(r=>r.id!=="r12");
eq(effectiveLoopAgreements(agreementsFixture),{presence:"Presence changed explicitly",decisions:"Decisions changed independently",sourceId:"r8"});
eq(loop.episodes[1].presence_agreement,"Presence monthly");
const workspace={client:{id:"synthetic",stage:3},guidanceLoop:loop,homePlans:[{id:"plan",title:"Synthetic",status:"active",focus_version_id:"f1",published_at:"2026-09-13",release_version:1}],cycleDecisions:[]};
const sources=reportCandidates(workspace);eq(sources.length,3);yes(sources.every(s=>s.immutable && !s.updated_at));
eq(Object.keys(evidenceReference(sources[0])).sort(),["id","recorded_at","revision","source_sha256","table"]);
let values={title:"Manual report",client_material:"Deliberate safe material",evidence_0:true,evidence_1:true,evidence_2:true,...Object.fromEntries(Object.keys(REPORT_QUESTIONS).map(k=>[k,"Manual answer"]))};
const report=reportInput(values,sources);eq(report.sources.length,3);eq(report.report.client_material,"Deliberate safe material");
yes(!JSON.stringify(report.report).includes("Private source interpretation"));
assert.throws(()=>loopReviewInput({decision:""},sources,currentLoopEpisode(loop),currentLoopFocus(loop),"request"));assertions++;
const input=loopReviewInput({decision:"continue",source_0:true,anchor_week:"12",reviewed_on:"2026-12-06",home_plan_id:"plan",presence:"Independent Presence",decisions:"Independent Decisions"},sources,currentLoopEpisode(loop),currentLoopFocus(loop),"request","b".repeat(64));
eq(input.p_expected_context_sha256,"b".repeat(64));eq(input.p_focus_version_id,"f1");eq(input.p_sources,[evidenceReference(sources[0])]);eq(input.p_presence,"Independent Presence");eq(input.p_decisions,"Independent Decisions");
eq(processReviewPoints(workspace)[0].id,"loop-review:r12");eq(processChanges(workspace,processReviewPoints(workspace)[0]).recent.length,0);

// Small synthetic DOM: presentation/callback projection, not real browser acceptance.
class N {
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.events={};this.className="";this.value="";}
 set textContent(x){this.text=String(x??"");this.children=[];}
 get textContent(){return (this.text||"")+this.children.map(n=>n.textContent).join("");}
 append(...nodes){this.children.push(...nodes);} prepend(...nodes){this.children.unshift(...nodes);}
 setAttribute(k,v){this.attributes[k]=String(v);} addEventListener(k,v){this.events[k]=v;}
 querySelectorAll(selector){return this.children.flatMap(n=>[(selector.includes(n.tagName)?[n]:[]),n.querySelectorAll(selector)]).flat(Infinity);}
 get classList(){return {add:()=>{}};}
}
globalThis.Node=N;globalThis.document={createElement:t=>new N(t),createTextNode:t=>{const n=new N("text");n.textContent=t;return n;}};
eq(guidanceReviewLoop({guidanceLoop:{enabled:false}},{}),null);
const panel=guidanceReviewLoop(workspace,{});yes(panel.textContent.includes("Review to rozmowa"));yes(panel.textContent.includes("Presence monthly"));
yes(panel.textContent.includes("Private interpretation"));yes(panel.textContent.includes("Przerwa, skierowanie dalej"));
const binding=focusBindingForm({id:"draft",status:"draft",content_revision:2},workspace,{});yes(binding.textContent.includes("Focus v2"));
eq(focusBindingForm({...workspace.homePlans[0],approved_at:"2026-10-01"},workspace,{}),null);

// New read is required when migrated; only absent API (404) is a legacy fallback.
const repository=Object.create(StudioLasRepository.prototype);
repository.rpc=async()=>{const e=new Error();e.status=404;throw e;};eq(await repository.reviewLoopSnapshot("synthetic"),null);
repository.rpc=async()=>{const e=new Error();e.status=403;throw e;};await assert.rejects(repository.reviewLoopSnapshot("synthetic"),e=>e.status===403);assertions++;
console.log(JSON.stringify({status:"PASS",assertions,scope:"projection, exact evidence, independent agreements, UI synthetic DOM; SQL tests separate"}));
