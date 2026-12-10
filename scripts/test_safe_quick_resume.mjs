import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {runLocalTraining} from './e2e_training_context_local.mjs';

const out=path.dirname(fileURLToPath(import.meta.url));
const buttonName='Kontynuuj trening';
async function setup(page){
  await page.evaluate(async()=>{
    const {mountClientTraining,unmountClientTraining}=await import('/assets/os/training-workspace.js');
    const clone=structuredClone,root=document.querySelector('#app');
    const client='c1000000-0000-4000-8000-000000000001';
    const plan={id:'p-synthetic',client_id:client,status:'active',title:'Trening syntetyczny',published_at:'2026-12-01T10:00:00Z',release_version:1,training_units:[{id:'home',label:'Trening w domu',setting:'home',executionContext:'independent',when:'Według ustaleń'}]};
    const item={id:'item-synthetic',name:'Wstawanie syntetyczne',home_plan_id:plan.id,client_cue:'Instrukcja V2 przed treningiem',stop_criteria:'Przerwij zgodnie z ustaleniami',training_spec:{unitId:'home',recordingLevel:2,requestedFields:{repetitions:true,load:true,note:true},plannedSets:[{kind:'working',repetitionsMin:6,repetitionsMax:8,load:12,loadUnit:'kg'}],exerciseSnapshot:{instruction:'Instrukcja V2 przed treningiem',videoReview:'reviewed',rightsStatus:'confirmed',approvedVideoUrl:'https://example.test/authorized-video'},variants:{minimum:{label:'Wariant minimalny',instruction:'Instrukcja wariantu V2',stopCriteria:'Granica wariantu',plannedSets:[{kind:'working',repetitionsMin:1,repetitionsMax:2}]}}}};
    const state={program:{plan,items:[item]},executions:[],calls:[],delay:null};
    const request=async(url,{body:args={}}={})=>{
      const name=url.split('/').at(-1);state.calls.push({name,args:clone(args)});
      if(name==='current_guidance_training')return clone(state.program);
      if(name==='guidance_training_history')return clone(state.executions);
      if(name==='start_guidance_training_execution'){
        const existing=state.executions.find(e=>e.id===args.p_start_id);if(existing)return clone(existing);
        const e={id:args.p_start_id,client_id:state.program.plan.client_id,home_plan_id:args.p_home_plan_id,unit_id:args.p_unit_id,release_version:1,status:'in_progress',revision:0,source_actor_type:'client',started_at:new Date().toISOString(),instruction_snapshot:clone(state.program),checkpoints:[],decisions:[]};
        state.executions.unshift(e);return clone(e);
      }
      if(name==='save_guidance_training_checkpoint'){
        const e=state.executions.find(e=>e.id===args.p_execution_id);if(!e || args.p_expected_revision!==e.revision)throw Error('Wrong occurrence/revision');
        const receipt={id:args.p_submission_id,revision:++e.revision,payload:clone(args.p_payload),status:args.p_payload.status};
        e.status=receipt.status;e.latest_payload=clone(receipt.payload);e.checkpoints.push(receipt);return clone(receipt);
      }
      throw Error('Unexpected RPC '+name);
    };
    async function mount(){
      unmountClientTraining(root);root.replaceChildren();const main=document.createElement('main');main.className='client-workspace';main.innerHTML='<h1>Twój program</h1>';root.append(main);
      await mountClientTraining(root,{repository:{auth:{request}},clientPortal:{snapshot:{homePlan:clone(state.program.plan)},accessClosed:false}});
    }
    const seed=overrides=>({id:'e-synthetic',client_id:plan.client_id,home_plan_id:plan.id,unit_id:'home',release_version:1,source_actor_type:'client',status:'in_progress',revision:1,started_at:'2026-12-07T10:00:00Z',instruction_snapshot:clone(state.program),latest_payload:{status:'in_progress',items:[]},checkpoints:[],...overrides});
    window.quick={state,mount,seed,client,exit:()=>{unmountClientTraining(root);root.replaceChildren();}};
    await mount();
  });
}
async function addSet(page,repetitions){
  const form=page.locator('.training-execution-form');
  await form.getByLabel('Jak wykonano to działanie?',{exact:true}).selectOption('changed_or_partial');
  await form.getByRole('button',{name:'Dodaj wykonaną serię',exact:true}).click();
  const row=form.locator('.training-set').last();
  await row.getByLabel('Rodzaj serii',{exact:true}).selectOption('working');
  await row.getByLabel('Jednostka obciążenia',{exact:true}).selectOption('kg');
  await row.getByLabel('Powtórzenia',{exact:true}).fill(String(repetitions));
  await row.getByLabel('Obciążenie',{exact:true}).fill('12');
  await row.getByLabel('Potwierdzam rzeczywiste wartości tej serii',{exact:true}).check();
}
async function suite(page,origin,artifactDir){
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  page.on('dialog',dialog=>dialog.dismiss());
  await page.route('**/__quick_resume__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/os/styles.css"><div id="app"></div>'}));
  const results=[];
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(viewport);await page.goto(origin+'/__quick_resume__');await setup(page);
    assert.equal(await page.getByRole('button',{name:buttonName,exact:true}).count(),0);
    await page.getByRole('button',{name:'Zapisz wykonanie',exact:true}).click();await addSet(page,6);
    await page.getByLabel('Własna krótka odpowiedź (opcjonalna)',{exact:true}).fill('Zapisana część syntetyczna');
    await page.getByRole('button',{name:'Zapisz część treningu',exact:true}).click();
    await page.waitForFunction(()=>quick.state.executions[0]?.revision===1);
    await page.getByText('Wersja programu 1 · rewizja zapisu 1',{exact:true}).waitFor();
    const original=await page.evaluate(()=>structuredClone(quick.state.executions[0]));
    await page.getByRole('button',{name:'Wróć do jednostek i historii',exact:true}).click();
    await page.getByRole('button',{name:buttonName,exact:true}).waitFor();
    await page.evaluate(()=>quick.exit());await page.evaluate(()=>quick.mount());
    const resume=page.getByRole('button',{name:buttonName,exact:true});await resume.waitFor();
    assert.equal(await resume.evaluate(el=>el.closest('details')),null,'Quick action must not require opening history');
    assert.ok((await resume.getAttribute('class')).includes('primary'));
    assert.equal(await page.locator('.training-history').count(),1);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:artifactDir+`/quick-resume-${viewport.width}.png`,fullPage:true});
    await resume.click();
    assert.equal(await page.locator('.training-set').count(),1);
    assert.equal(await page.getByLabel('Powtórzenia',{exact:true}).inputValue(),'6');
    assert.equal(await page.getByLabel('Obciążenie',{exact:true}).inputValue(),'12');
    assert.equal(await page.getByLabel('Własna krótka odpowiedź (opcjonalna)',{exact:true}).inputValue(),'Zapisana część syntetyczna');
    await addSet(page,7);await page.getByRole('button',{name:'Zapisz część treningu',exact:true}).click();
    await page.waitForFunction(()=>quick.state.executions[0]?.revision===2);
    await page.getByText('Wersja programu 1 · rewizja zapisu 2',{exact:true}).waitFor();
    const after=await page.evaluate(()=>structuredClone(quick.state));
    assert.equal(after.executions.length,1);assert.equal(after.executions[0].id,original.id);
    assert.deepEqual(after.executions[0].latest_payload.items[0].sets.map(s=>s.repetitions),[6,7]);
    assert.equal(after.executions[0].checkpoints.length,2);
    const starts=after.calls.filter(c=>c.name==='start_guidance_training_execution');assert.equal(starts.length,1);
    const writes=after.calls.filter(c=>c.name==='save_guidance_training_checkpoint');
    assert.deepEqual(writes.map(c=>c.args.p_expected_revision),[0,1]);assert.ok(writes.every(c=>c.args.p_execution_id===original.id));
    await page.screenshot({path:artifactDir+`/continued-${viewport.width}.png`,fullPage:true});
    results.push({test:'A',viewport,status:'PASS',executionId:original.id,startCalls:1,revisions:[1,2],sets:[6,7]});

    const cases=['none','completed','stopped','level0','foreign-client','other-plan','other-unit','other-release','trainer-source','qualification-stopped'];
    for(const kind of cases){
      await setup(page);
      await page.evaluate(async kind=>{
        const {state,seed}=quick;state.calls=[];state.executions=kind==='none'?[]:[seed(kind==='completed'?{status:'completed'}:kind==='stopped'?{status:'stopped'}:kind==='foreign-client'?{client_id:'other-client'}:kind==='other-plan'?{home_plan_id:'other-plan'}:kind==='other-unit'?{unit_id:'other-unit'}:kind==='other-release'?{release_version:0}:kind==='trainer-source'?{source_actor_type:'trainer'}:{})];
        if(kind==='level0')state.program.items[0].training_spec.recordingLevel=0;
        if(kind==='qualification-stopped')state.program.guidanceStoppedByQualification=true;
        await quick.mount();
      },kind);
      assert.equal(await page.getByRole('button',{name:buttonName,exact:true}).count(),0,kind);
      assert.equal(await page.evaluate(()=>quick.state.calls.filter(c=>c.name==='start_guidance_training_execution').length),0,kind+' must not auto-start');
      if(kind==='level0'){
        assert.equal(await page.getByRole('button',{name:'Zapisz wykonanie',exact:true}).count(),0);
        await page.getByText('Zobacz ćwiczenia i ustaloną dawkę',{exact:true}).click();
        await page.getByText('Instrukcja V2 przed treningiem',{exact:true}).waitFor();
        assert.equal(await page.getByRole('link',{name:'Materiał instruktażowy',exact:true}).getAttribute('href'),'https://example.test/authorized-video');
        await page.getByText('Wariant minimalny',{exact:true}).click();
        await page.getByText('Instrukcja wariantu V2',{exact:true}).waitFor();
      }
    }
    // Change client context while the first client's async history response is pending.
    await setup(page);
    await page.evaluate(async()=>{
      const {mountClientTraining}=await import('/assets/os/training-workspace.js');
      const root=document.querySelector('#app'), main=root.querySelector('.client-workspace');
      let release;const old=new Promise(resolve=>{release=resolve;});
      const stale=mountClientTraining(root,{repository:{auth:{request:async url=>url.endsWith('current_guidance_training')?structuredClone(quick.state.program):old}},clientPortal:{snapshot:{},accessClosed:false}});
      quick.state.program.plan={...quick.state.program.plan,client_id:'client-b',id:'plan-b'};quick.state.executions=[];
      await quick.mount();release([quick.seed()]);await stale;
    });
    assert.equal(await page.locator('[data-client-training]').count(),1);
    assert.equal(await page.getByRole('button',{name:buttonName,exact:true}).count(),0);
    assert.equal(await page.locator('.training-execution').count(),0);
    results.push({test:'B',viewport,status:'PASS',cases:[...cases,'late-previous-client-response'],level0InstructionsAndVideo:'PASS',noAutomaticStarts:true});
  }
  assert.deepEqual(errors,[]);
  await writeFile(artifactDir+'/quick-resume-results.json',JSON.stringify({results,pageErrors:errors,transport:'Existing real frontend, API adapter and controller; synthetic in-memory repository responses; no backend changes or real Auth/Storage proof'},null,2));
  return {results,pageErrors:errors};
}
const result=await runLocalTraining({suite,artifactDir:path.resolve(process.env.STUDIO_LAS_E2E_ARTIFACT_DIR || out+'/../output/safe-release/quick-resume')});
console.log(JSON.stringify({status:result.status,results:result.results,network:result.network}));
