import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {runLocalTraining} from './e2e_training_context_local.mjs';
const out=path.dirname(fileURLToPath(import.meta.url)),phase=process.argv[2] || 'after';
assert.ok(['before','after'].includes(phase));
const smoke=process.argv[3]==='training-smoke';
const evidence=path.resolve(process.env.STUDIO_LAS_E2E_ARTIFACT_DIR || out+'/../output/safe-release/product-experience')+(smoke?'/training-smoke':'/'+phase);await mkdir(evidence,{recursive:true});
// Reuse Anna/Marek legacy sources only; no candidate Review fixture or gate.
async function prepareExperienceSources(page){
 await page.evaluate(async()=>{
  const {reportsSection}=await import('/assets/os/ui/trainer-state.js');
  const {reportCandidates,REPORT_QUESTIONS}=await import('/assets/os/report-evidence.js');
  const {renderClient}=await import('/assets/os/ui/client.js');
  const make=name=>{
   const id='SYN-'+name.toUpperCase(),at='2026-12-07T10:00:00Z';
   const source=(suffix,extra)=>({id:id+'-'+suffix,client_id:id,updated_at:at,...extra});
   const start=source('measure-start',{measured_at:'2026-09-10',trainer_interpretation:name==='Anna'?'FIKCJA: pomiar początkowy próby — 7 powtórzeń.':'FIKCJA: tylko pomiar początkowy. Brak porównywalnego pomiaru końcowego.'});
   const ws={client:{id,name,stage:4},sectionStatus:{reports:'ready',measurements:'ready'},reports:[],cycleDecisions:[],assessments:[],trainingLoad:[],
    sessions:[source('pwd',{date:'2026-09-14',session_type:'pwd',trainer_observation:'Fikcyjny punkt startowy '+name})],
    homePlans:[source('plan',{title:'Fikcyjna wskazówka '+name,published_at:'2026-09-15T10:00:00Z',status:'withdrawn',focus:'Cel procesu '+name,release_version:1})],
    guidanceEvents:[source('question',{event_date:'2026-11-20',kind:'client_contact_request',payload:{note:'Własne pytanie '+name}})],
    measurements:[start,...(name==='Anna'?[source('measure-end',{measured_at:'2026-12-06',trainer_interpretation:'FIKCJA: porównywalna próba końcowa — 10 powtórzeń. Udokumentowany postęp.'})]:[])],
   };
   return ws;
  };
  const data={workspaces:{Anna:make('Anna'),Marek:make('Marek')},writes:[],transitions:[],planWrites:0};
  const root=document.querySelector('#app');
  function render(name){
   const ws=data.workspaces[name];data.current=name;root.replaceChildren();const main=document.createElement('main');main.className='workspace';root.append(main);
   const model={onSaveReport:async input=>{
    data.writes.push({clientId:ws.client.id,input:structuredClone(input)});
    const now='2026-12-07T12:00:00Z';
    ws.reports.push({id:'draft-'+name,title:input.title,type:'twelveWeeks',workflow_version:1,status:'draft',approved_at:null,published_at:null,created_at:now,updated_at:now,content:input.report.client_material,trainer_working_notes:input.report,evidence_snapshot:reportCandidates(ws).filter(s=>input.sources.some(r=>r.table===s.table && r.id===s.id))});
    render(name);
   },onTransitionReport:(report,action)=>data.transitions.push(action)};
   main.append(reportsSection(ws,model));
  }
  window.reviewReport={data,render,questions:Object.keys(REPORT_QUESTIONS),showClient:name=>{
   renderClient(root,{snapshot:{client:{firstName:name,goal:'Fikcyjny cel',stageLabel:'Proces'},homePlan:null,reports:[],measurements:[]},environment:'local',onReload:()=>{},onLogout:()=>{}});
  }};render('Anna');
 });
}
async function setup(page){
 await prepareExperienceSources(page);
 await page.evaluate(async()=>{
  const {renderClient}=await import('/assets/os/ui/client.js');
  const {renderTrainer}=await import('/assets/os/ui/trainer.js');
  const {trainerAttentionView}=await import('/assets/os/ui/trainer-attention.js');
  const {buildTrainerSessionBrief}=await import('/assets/os/session-brief.js');
  const {collectWorkspaceSignals}=await import('/assets/os/trainer-signals.js');
  const {ClientPortalController}=await import('/assets/os/client-portal-controller.js');
  const root=document.querySelector('#app'),data=reviewReport.data;
  data.actions=[];data.receipts=[];data.currentName='Anna';data.holdSave=false;
  // Additional context only; preserve historical plan, measurements and Review.
  for(const [name,ws] of Object.entries(data.workspaces)){
   ws.client={...ws.client,status:'active',owner_trainer_id:'SYN-TRAINER',goal:'FIKCJA: swobodne wstawanie i spacer — '+name};
   for(const key of ['homePlanItems','signalReviews','preSessionChecks','intakes','trainingAttentionSources'])ws[key]=[];
   ws.currentPlan={id:ws.client.id+'-current',client_id:ws.client.id,status:'active',published_at:'2026-12-10T09:00:00Z',release_version:1,title:'Uzgodnione działanie — '+name,focus:ws.client.goal,guidance_channel:name==='Anna'?'app':'paper'};
   ws.currentItems=[1,2,3].map(n=>({id:ws.client.id+'-current-item-'+n,home_plan_id:ws.currentPlan.id,client_id:ws.client.id,status:'active',published_at:ws.currentPlan.published_at,name:'Fikcyjne ćwiczenie '+n,dosage:'Według ustaleń trenera',client_cue:'Wykonuj spokojnie, w uzgodnionym zakresie. W razie wątpliwości zapytaj trenera.',stop_criteria:'Przerwij przy ustalonej granicy i skontaktuj się z trenerem.'}));
   ws.homePlans.push(ws.currentPlan);ws.homePlanItems.push(...ws.currentItems);
   ws.sessions.push({id:ws.client.id+'-decision',client_id:ws.client.id,date:'2026-12-09',trainer_decision:name==='Anna'?'Utrzymać plan bez zmiany. Rytm spotkań według wyboru Anny.':'Omówić przerwę. Bez nadrabiania i bez automatycznej zmiany obciążenia.',client_next_step:'Rozmowa według ustaleń',updated_at:'2026-12-09T10:00:00Z'});
  }
  function snapshot(name){
   const ws=data.workspaces[name];return {serverDate:'2026-12-10',client:{firstName:name,goal:ws.client.goal,stageLabel:'Prowadzenie',nextSessionDate:null},homePlan:{id:ws.currentPlan.id,title:ws.currentPlan.title,focus:ws.currentPlan.focus,instructions:'Działaj zgodnie z uzgodnionym planem. Odpowiedź jest opcjonalna.',guidanceChannel:ws.currentPlan.guidance_channel,items:ws.currentItems.map(i=>({id:i.id,name:i.name,dosage:i.dosage,clientCue:i.client_cue,stopCriteria:i.stop_criteria,todayResponse:data.receipts.find(r=>r.homePlanItemId===i.id)}))},reports:[],measurements:[]};
  }
  function client(name){
   data.portal?.reset();data.currentName=name;data.currentSnapshot=snapshot(name);
   const ws=data.workspaces[name];
   const repo={getClientPortalSnapshot:async()=>structuredClone(data.currentSnapshot),saveClientCheckin:async input=>{
    data.pendingInput=structuredClone(input);
    if(data.holdSave)await new Promise(resolve=>data.releaseSave=resolve);
    const receipt={id:input.submissionId,eventDate:'2026-12-10',savedAt:'2026-12-10T10:00:00Z',text:input.response,homePlanItemId:input.homePlanItemId};data.receipts.push(receipt);
    ws.guidanceEvents.push({id:receipt.id,client_id:ws.client.id,home_plan_item_id:input.homePlanItemId,event_date:receipt.eventDate,created_at:receipt.savedAt,kind:'client_checkin',completed:null,payload:{note:input.response,format:'observation-v2',contact_requested:false}});
    data.currentSnapshot=snapshot(name);return structuredClone(receipt);
   }};
   const paint=view=>renderClient(root,{...view,onReload:()=>data.portal.load(),onLogout:()=>{},onSaveCheckin:(id,text)=>data.portal.submit(id,text),onRetryResponse:id=>data.portal.retry(id),onStartContact:id=>data.actions.push({kind:'contact',name,id})});
   data.portal=new ClientPortalController(repo,paint);return data.portal.load();
  }
  function trainer(name){
   data.currentName=name;const ws=data.workspaces[name];
   const actions={onOpenClientContext:id=>{const selected=Object.values(data.workspaces).find(w=>w.client.id===id);data.actions.push({kind:'open',id});trainer(selected.client.name);},onAttentionReview:(item,outcome)=>data.actions.push({kind:'review',id:item.clientId,key:item.signalKey,outcome}),onAttentionContact:()=>{}};
   renderTrainer(root,{environment:'qa',profile:{id:'SYN-TRAINER',role:'trainer',display_name:'Trener — FIKCJA'},clients:Object.values(data.workspaces).map(w=>w.client),activeClientId:ws.client.id,workspace:ws,attentionSignals:collectWorkspaceSignals(ws),trainerAttentionView:false,loading:false,...actions,onSelectClient:id=>actions.onOpenClientContext(id),onReload:()=>{},onLogout:()=>{},onShowTrainerAttention:queue,onManageMfa:()=>{},onSaveReport:async input=>data.actions.push({kind:'save-report',name,input}),onTransitionReport:()=>data.actions.push({kind:'transition'})});
  }
  function queue(){
   root.replaceChildren(trainerAttentionView({today:'2026-12-10',attention:Object.entries(data.workspaces).map(([name,ws])=>({clientId:ws.client.id,client:name,reason:name==='Anna'?'Syntetyczna sprawa do przeglądu':'Pytanie po przerwie',context:name==='Anna'?'Nie zmieniaj planu ani rytmu spotkań automatycznie':'Brak porównywalnego retestu. Potrzebna rozmowa o przeszkodzie.',source:'Fikcyjny kontekst scenariusza · 10.12.2026',signalKey:ws.client.id+'-attention',canReview:true}))},{onOpenClientContext:id=>{data.actions.push({kind:'open',id});trainer(Object.values(data.workspaces).find(w=>w.client.id===id).client.name);},onAttentionReview:(item,outcome)=>data.actions.push({kind:'review',id:item.clientId,outcome}),onAttentionContact:()=>{}}));
  }
  window.experience={data,client,trainer,queue,snapshot,brief:name=>buildTrainerSessionBrief(data.workspaces[name])};
  await client('Anna');
 });
}
async function metrics(page){return page.evaluate(()=>{
 const stage=document.querySelector('.client-stage'),main=document.querySelector('.client-workspace'),contact=stage.querySelector('a');
 const controls=[...main.querySelectorAll('a,button,input,textarea,select,summary')].filter(e=>e.getClientRects().length && !e.disabled);
 return {goalDocumentY:Math.round(stage.getBoundingClientRect().top+scrollY),contactDocumentY:Math.round(contact.getBoundingClientRect().top+scrollY),controlsBeforeContact:controls.indexOf(contact),panelsBeforeGoal:[...main.children].indexOf(stage.closest('.panel')),horizontalOverflow:document.documentElement.scrollWidth>innerWidth};
});}
async function trainingSmoke(page,origin,artifactDir){
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 const results=[];
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);await page.goto(origin+'/scripts/fixtures/training-context.html');
  await page.evaluate(async()=>{
   const {renderClient}=await import('/assets/os/ui/client.js');
   const {mountClientTraining,unmountClientTraining}=await import('/assets/os/training-workspace.js');
   const root=document.querySelector('#app');unmountClientTraining(root);
   const plan={id:'SYN-ANNA-current',client_id:'SYN-ANNA',status:'active',published_at:'2026-12-10T09:00:00Z',release_version:1,training_units:[{id:'home',label:'Uzgodniony trening Anny',setting:'home',executionContext:'independent'}]};
   const item={id:'SYN-ANNA-item',name:'Wstawanie — FIKCJA',home_plan_id:plan.id,client_cue:'Uzgodniona instrukcja',stop_criteria:'Uzgodniona granica',training_spec:{unitId:'home',recordingLevel:2,requestedFields:{repetitions:true},plannedSets:[{kind:'working',repetitionsMin:5,repetitionsMax:6}],exerciseSnapshot:{instruction:'Uzgodniona instrukcja',videoReview:'reviewed',rightsStatus:'confirmed',approvedVideoUrl:'https://example.invalid/approved'},variants:{minimum:{label:'Uzgodniony wariant minimalny',instruction:'Zatwierdzona krótsza instrukcja',stopCriteria:'Uzgodniona granica wariantu',plannedSets:[{kind:'working',repetitionsMin:1,repetitionsMax:2}]}}}};
   const program={plan,items:[item]};
   const execution={id:'SYN-ANNA-existing',client_id:plan.client_id,home_plan_id:plan.id,unit_id:'home',release_version:1,status:'in_progress',revision:3,source_actor_type:'client',started_at:'2026-12-09T10:00:00Z',instruction_snapshot:structuredClone(program),checkpoints:[],latest_payload:{status:'in_progress',items:[{itemId:item.id,status:'changed_or_partial',variant:'standard',sets:[{kind:'working',repetitions:5,confirmed:true}]}]}};
   const state={program,history:[execution],calls:[]};
   const repo={auth:{request:async url=>{
    const name=url.split('/').at(-1);state.calls.push(name);
    if(name==='current_guidance_training')return structuredClone(state.program);
    if(name==='guidance_training_history')return structuredClone(state.history);
    throw Error('Unexpected write: '+name);
   }}};
   async function render(){
    unmountClientTraining(root);
    renderClient(root,{snapshot:{client:{firstName:'Anna',goal:'FIKCJA: swobodne wstawanie',stageLabel:'Prowadzenie'},homePlan:{id:plan.id,title:'Aktualne ustalenia',items:[{id:item.id,name:item.name,clientCue:item.client_cue}]},reports:[],measurements:[]},onLogout:()=>{},onReload:()=>{}});
    await mountClientTraining(root,{repository:repo,clientPortal:{snapshot:{homePlan:plan},accessClosed:false}});
   }
   window.placement={state,render};await render();
  });
  await page.getByRole('button',{name:'Kontynuuj trening',exact:true}).waitFor();
  assert.deepEqual(await page.locator('.client-workspace > .panel > .section-heading h2').allTextContents(),['Następne spotkanie i kierunek','Twój trening','Teraz · Twoje ustalenia','Ostatnie ustalenie']);
  await page.getByRole('button',{name:'Kontynuuj trening',exact:true}).click();
  await page.getByText('Wersja programu 1 · rewizja zapisu 3',{exact:true}).waitFor();
  assert.equal(await page.getByLabel('Powtórzenia',{exact:true}).inputValue(),'5');
  assert.equal(await page.evaluate(()=>placement.state.history[0].id),'SYN-ANNA-existing');
  assert.ok((await page.evaluate(()=>placement.state.calls)).every(n=>['current_guidance_training','guidance_training_history'].includes(n)));
  await page.evaluate(()=>{placement.state.program.items[0].training_spec.recordingLevel=0;return placement.render();});
  assert.equal(await page.getByRole('button',{name:/Kontynuuj trening|Zapisz wykonanie/}).count(),0);
  await page.getByText('Zobacz ćwiczenia i ustaloną dawkę',{exact:true}).click();
  await page.getByText('Uzgodniony wariant minimalny',{exact:true}).click();
  await page.getByText('Zatwierdzona krótsza instrukcja',{exact:true}).waitFor();
  assert.equal(await page.locator('a[href="https://example.invalid/approved"]').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:artifactDir+`/level-zero-${viewport.width}.png`});
  results.push({viewport,status:'PASS',existingExecutionId:'SYN-ANNA-existing',revision:3,repetitions:5,noNewExecution:true,levelZeroInstructionsAndVideo:true});
 }
 assert.deepEqual(errors,[]);await writeFile(artifactDir+'/results.json',JSON.stringify({results,pageErrors:errors,scope:'Layout integration smoke only; existing Quick Resume acceptance not repeated.'},null,2));
 return {results,pageErrors:errors};
}
async function suite(page,origin,artifactDir){
 const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 // The existing training harness follows static imports only. Serve these two
 // existing controller modules explicitly for this additional frontend scenario.
 for(const name of ['client-portal-controller.js','client-contact-controller.js']){
  const body=await readFile(out+'/../assets/os/'+name,'utf8');
  await page.route(origin+'/assets/os/'+name,route=>route.fulfill({contentType:'application/javascript',body}));
 }
 await page.route('**/__experience__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/os/styles.css"><div id="app"></div>'}));
 const results=[];
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  await page.setViewportSize(viewport);await page.goto(origin+'/__experience__');await setup(page);
  for(const name of ['Anna','Marek']){
   await page.evaluate(name=>experience.client(name),name);
   const initial=await metrics(page);assert.equal(initial.horizontalOverflow,false);
   if(phase==='after'){assert.equal(initial.panelsBeforeGoal,0);assert.equal(initial.controlsBeforeContact,0);}
   else assert.ok(initial.panelsBeforeGoal>0 && initial.controlsBeforeContact>0);
   await page.screenshot({path:artifactDir+`/client-${name}-${viewport.width}.png`});
   // Native keyboard navigation: header refresh/logout, then first main action.
   await page.getByRole('button',{name:'Wyloguj',exact:true}).focus();await page.keyboard.press('Tab');
   if(phase==='after')assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Zadzwoń do Damiana');
   assert.equal(await page.locator('.client-record').count(),3);
   if(name==='Marek')assert.match(await page.locator('.client-workspace').innerText(),/ustalenia przekazane na papierze/);
   await page.evaluate(()=>experience.data.holdSave=true);
   const response=name==='Anna'?'FIKCJA: wykonane według ustaleń. Plan pomaga.':'FIKCJA: przerwa, potrzebuję omówić powrót. Bez retestu.';
   await page.locator('.client-response textarea').first().fill(response);
   await page.locator('.client-response').first().getByRole('button',{name:'Zapisz odpowiedź',exact:true}).click();
   await page.getByText('Zapisywanie odpowiedzi…',{exact:true}).waitFor();
   assert.equal(await page.getByText(/^Odpowiedź zapisana/).count(),0,'No success before receipt');
   await page.evaluate(()=>experience.data.releaseSave());
   await page.getByText(/^Odpowiedź zapisana/).waitFor();
   await page.evaluate(name=>experience.trainer(name),name);
   assert.equal(await page.locator('.active-client-context').innerText(),'Klient: '+name);
   await page.getByRole('link',{name:'Brief',exact:true}).click();
   assert.equal(await page.evaluate(()=>document.activeElement?.textContent),'Aktualny kontekst');
   assert.match(await page.locator('#trainer-brief').innerText(),new RegExp(response.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
   const preserved=await page.evaluate(name=>({measurements:experience.data.workspaces[name].measurements.length}),name);
   assert.equal(preserved.measurements,name==='Anna'?2:1);
   assert.equal(await page.evaluate(()=>experience.data.actions.some(a=>['transition','save-report'].includes(a.kind))),false);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
   results.push({test:name==='Anna'?'A':'B',name,viewport,phase,status:'PASS',...initial,signalPreserved:true,noAutomaticWriteOrPublication:true,legacyMeasurements:preserved});
  }
  await page.evaluate(()=>experience.queue());
  const names=await page.locator('.attention-case > .attention-actions > button:first-child').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')||n.textContent));
  if(phase==='after'){assert.equal(new Set(names).size,2);assert.ok(names[0].includes('Anna') && names[1].includes('Marek'));}
  else assert.deepEqual(names,['Otwórz kontekst','Otwórz kontekst']);
  await page.screenshot({path:artifactDir+`/attention-${viewport.width}.png`});
  const open=page.locator('.attention-case').last().getByRole('button',{name:/Otwórz kontekst/});await open.focus();await page.keyboard.press('Enter');
  assert.equal(await page.locator('.active-client-context').innerText(),'Klient: Marek');
  await page.getByRole('link',{name:'Brief',exact:true}).click();
  assert.match(await page.locator('#trainer-brief').innerText(),/Bez nadrabiania/);
  assert.doesNotMatch(await page.locator('.workspace').innerText(),/swobodne wstawanie i spacer — Anna|PRIVATE_REVIEW_Anna/);
  await page.screenshot({path:artifactDir+`/trainer-Marek-${viewport.width}.png`});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  // Existing empty/loading/error views; no extra activity invented.
  await page.evaluate(async()=>{
   const {renderClient}=await import('/assets/os/ui/client.js');const root=document.querySelector('#app');
   renderClient(root,{snapshot:null,loading:true,onLogout:()=>{},onReload:()=>{}});
  });await page.getByText('Ładowanie Twoich ustaleń…',{exact:true}).waitFor();
  await page.evaluate(async()=>{const {renderClient}=await import('/assets/os/ui/client.js');renderClient(document.querySelector('#app'),{snapshot:{client:{firstName:'Marek'},homePlan:null,reports:[],measurements:[]},error:'Syntetyczny błąd odczytu',onLogout:()=>{},onReload:()=>experience.data.actions.push({kind:'retry'})});});
  await page.getByRole('alert').getByText('Syntetyczny błąd odczytu').waitFor();
  await page.getByText('Nie ma teraz opublikowanej wskazówki. Nie musisz wykonywać ani zgłaszać dodatkowego zadania.',{exact:true}).waitFor();
  assert.equal(await page.locator('form').count(),0);await page.getByRole('button',{name:'Odśwież',exact:true}).click();
  assert.equal(await page.evaluate(()=>experience.data.actions.at(-1).kind),'retry');
 }
 assert.deepEqual(errors,[]);
 await writeFile(artifactDir+'/results.json',JSON.stringify({phase,results,pageErrors:errors,scope:'Connected frontend interactions with in-memory synthetic receipts and projections; NOT full backend E2E. No gate activation. Existing Review/report evidence reused separately.'},null,2));
 return {phase,results,pageErrors:errors};
}
const result=await runLocalTraining({suite:smoke?trainingSmoke:suite,artifactDir:evidence});
console.log(JSON.stringify({status:result.status,results:result.results,network:result.network}));
