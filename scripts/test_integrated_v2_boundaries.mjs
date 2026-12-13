import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';

export async function runV2Boundaries(browser,base,out){
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),errors=[];
 page.on('pageerror',error=>errors.push(String(error)));
 await context.route('**/__v2_boundary__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/os/styles.css"><main id="app"></main>'}));
 await page.goto(base+'/__v2_boundary__');
 const setup=await page.evaluate(async()=>{
  const {guidanceReviewLoop}=await import('/assets/os/ui/guidance-review-loop.js');
  const {processHistoryPanel}=await import('/assets/os/ui/process-history.js');
  const {createRuntimeFeedback}=await import('/assets/os/ui/runtime-feedback.js');
  const {guidanceLoopActions}=await import('/assets/os/guidance-actions.js');
  const {button,submitForm,field}=await import('/assets/os/ui/common.js');
  const {trainingQuestion}=await import('/assets/os/ui/training-question.js');
  const at=new Date().toISOString(),day=at.slice(0,10);
  const loop={enabled:true,contextSha256:'a'.repeat(64),episodes:[{id:'e1',started_on:day,opened_at:at,presence_agreement:'Presence original',decisions_agreement:'Decisions original'}],
   focusVersions:[{id:'f1',episode_id:'e1',version:1,is_current:false,focus:'Focus history one',rationale:'Private reason one'},{id:'f2',episode_id:'e1',version:2,is_current:true,focus:'Focus history two',rationale:'Private reason two'}],
   reviews:[{id:'r4',episode_id:'e1',focus_version_id:'f1',anchor_week:4,reviewed_on:day,recorded_at:at,interpretation:'Previous Review interpretation',rationale:'Previous Review reason',decision:'continue',presence_agreement:'Presence reviewed',decisions_agreement:'Decisions reviewed'}]};
  const ws={client:{id:'syn-a'},guidanceLoop:loop,homePlans:[{id:'plan',status:'withdrawn',focus_version_id:'f2',published_at:at,release_version:1,title:'SYN plan',focus:'Synthetic source',updated_at:at,created_at:at}],sectionStatus:{reports:'ready',measurements:'ready'}};
  const closed=structuredClone(ws);closed.guidanceLoop.episodes[0].closed_at=at;
  const next=structuredClone(closed);next.guidanceLoop.episodes.push({id:'e2',started_on:day,opened_at:at,presence_agreement:'P2',decisions_agreement:'D2'});
  const history=[ws,closed,next].map(w=>guidanceReviewLoop(w,{}).textContent);
  const process=processHistoryPanel(next).textContent;
  const feedback=createRuntimeFeedback(()=> 'local');
  const root=document.querySelector('#app');
  window.v2={calls:[],ws,feedback,button,submitForm,field,trainingQuestion,root,at};
  const fresh=structuredClone(ws);fresh.guidanceLoop.contextSha256='b'.repeat(64);fresh.homePlans[0].focus='New canonical signal';
  const repository={getClientWorkspace:async clientId=>{if(clientId!==ws.client.id)throw Error('wrong client');return fresh;},rpc:async(name,values)=>{
   if(name!=='record_guidance_review')throw Error('unexpected RPC');
   window.v2.calls.push(values);if(window.v2.calls.length===1){const e=Error('context changed');e.status=409;e.payload={code:'40001'};throw e;}return {id:values.p_review_id};
  }};
  const model=guidanceLoopActions(repository,ws.client.id,feedback.withWrite,undefined);
  root.append(guidanceReviewLoop(ws,model));
  return {history,process};
 });
 for(const text of [...setup.history,setup.process])for(const phrase of ['Focus history one','Focus history two','Previous Review interpretation','Presence reviewed','Decisions reviewed'])assert.ok(text.includes(phrase),phrase);
 await page.getByText('Historia epizodów, Focus i Review',{exact:true}).click();
 await page.getByText('Focus v1: Focus history one',{exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'390px history overflow');
 const review=page.locator('form').filter({has:page.locator('button[type=submit]').filter({hasText:/^Zapisz Review$/})});
 await review.evaluate(form=>{form.closest('details').open=true;for(const [name,value] of Object.entries({anchor_week:'4',home_plan_id:'plan',interpretation:'KEEP DRAFT',decision:'continue',rationale:'KEEP REASON'}))form.querySelector(`[name="${name}"]`).value=value;form.querySelector('[name=source_0]').checked=true;form.requestSubmit();});
 await review.locator('.form-error').waitFor();
 assert.equal(await review.locator('[name=interpretation]').inputValue(),'KEEP DRAFT');
 assert.match(await review.locator('.form-error').innerText(),/nowe sygnały|kontekst/);
 await review.evaluate(form=>form.requestSubmit());assert.equal(await page.evaluate(()=>v2.calls.length),1);
 await page.getByRole('button',{name:'Odczytaj nowe sygnały, zachowując szkic'}).click();
 await review.getByText('New canonical signal',{exact:false}).waitFor();
 assert.equal(await review.locator('[name=interpretation]').inputValue(),'KEEP DRAFT');
 await review.locator('[name=source_0]').check();
 await review.evaluate(form=>form.requestSubmit());assert.equal(await page.evaluate(()=>v2.calls.length),1);
 await review.locator('[name=review_context_confirmed]').check();
 await review.getByRole('button',{name:'Zapisz Review',exact:true}).click();
 await page.waitForFunction(()=>v2.calls.length===2);
 const calls=await page.evaluate(()=>v2.calls);assert.equal(calls[1].p_expected_context_sha256,'b'.repeat(64));assert.notEqual(calls[0].p_review_id,calls[1].p_review_id);assert.equal(calls[1].p_interpretation,'KEEP DRAFT');
 await page.evaluate(()=>{
  const {root,trainingQuestion,at}=v2;root.replaceChildren();let resolve;const receipt={id:null,savedAt:at,homePlanItemId:'item',text:'Question synthetic'};
  const repository={saveClientContactRequest:input=>new Promise(r=>{receipt.id=input.submissionId;resolve=r;}),getClientPortalSnapshot:async()=>({homePlan:{id:'plan',items:[{id:'item'}]},contactRequests:[receipt]})};
  v2.resolveContact=()=>resolve(receipt);root.append(trainingQuestion(repository,{id:'plan'},{id:'item'}));
 });
 await page.getByRole('button',{name:'Mam pytanie / potrzebuję kontaktu'}).click();
 await page.locator('textarea').fill('Question synthetic');await page.getByRole('button',{name:'Wyślij pytanie'}).click();
 assert.equal(await page.getByText('Pytanie zapisane. Jest dostępne dla Damiana.',{exact:true}).count(),0);
 await page.evaluate(()=>v2.resolveContact());
 await page.getByText('Pytanie zapisane. Jest dostępne dla Damiana.',{exact:true}).waitFor();
 await page.getByText('Wysłane pytania (1)',{exact:true}).click();await page.getByText('Question synthetic',{exact:true}).waitFor();
 await page.evaluate(()=>{
  const {root,button,feedback,submitForm,field}=v2;root.append(button('Negative write',{onclick:()=>feedback.withWrite('Negative',()=>{const e=Error('denied');e.status=400;throw e;})}));
  root.append(submitForm([field('Value','value','textarea',{value:'KEEP FAILED DRAFT'})],'Negative form',()=>feedback.withWrite('Negative',()=>{const e=Error('denied');e.status=400;throw e;})));
 });
 await page.getByRole('button',{name:'Negative write',exact:true}).click();await page.getByRole('button',{name:'Negative form',exact:true}).click();
 assert.equal(await page.locator('[name=value]').inputValue(),'KEEP FAILED DRAFT');
 await page.waitForTimeout(100);assert.deepEqual(errors,[]);
 const result={status:'PASS',B1:'canonical episode/focus/review and independent agreements visible before/between/after episodes and process history; no 390px overflow',B2:'409/40001 draft preserved; no blind retry; canonical read and explicit source reselection/confirmation; new request and context hash',B3:'existing server receipt code reused; no confirmation before receipt, visible confirmation and sent question after receipt',B4:'rejected withWrite button/form caught; draft retained; zero pageerror',scope:'real Edge rendering and events; controlled JS repository responses, NOT real Auth or Storage',pageErrors:errors};
 await page.screenshot({path:out+'/v2-boundaries-mobile.png',fullPage:true});
 await writeFile(out+'/v2-boundaries-result.json',JSON.stringify(result,null,2));await context.close();return result;
}
