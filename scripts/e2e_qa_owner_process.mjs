// Continued acceptance of the exact owner-authorized synthetic inbox card.
// Uses existing UI/helpers; leaves fixed c720 suites and their cleanup untouched.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {assertE2eSafetyGate} from './e2e_safety_gate.mjs';
import {api,login,queue} from './attention_e2e_helpers.mjs';
import {studioToday} from './e2e_trainer_attention_staging.mjs';
assertE2eSafetyGate(process.env);
const ref='chhwfanicscwmfbdcutt',origin=`https://${ref}.supabase.co`,id='233ffac3-fc15-4d6c-b070-afee42b20cc7';
const inquiryId='eed1573d-1916-4e11-87c9-ba7249821e92';
const phase=process.env.STUDIO_LAS_QA_OWNER_PHASE;
assert.ok(['pwd-draft','approve','publish','review-report-draft','report-approve','report-publish','security-api','revoke','restore','technical-fixture','recovery-mail'].includes(phase));
assert.equal(process.env.STUDIO_LAS_E2E_PROJECT_REF,ref);assert.equal(process.env.STUDIO_LAS_E2E_SUPABASE_URL,origin);
assert.equal(process.env.STUDIO_LAS_E2E_URL,'http://127.0.0.1:8790/');
const dir=process.env.STUDIO_LAS_E2E_ARTIFACT_DIR;assert.ok(dir);await mkdir(dir,{recursive:true});
const path=`${dir}/owner-process.json`,marker=process.env.STUDIO_LAS_E2E_MARKER;
let report;try{report=JSON.parse(await readFile(path,'utf8'));}catch{}
report??={projectRef:ref,clientId:id,inquiryId,marker,checks:{}};
assert.equal(report.projectRef,ref);assert.equal(report.clientId,id);assert.equal(report.inquiryId,inquiryId);assert.equal(report.marker,marker);
assert.notEqual(report.checks[phase]?.status,'PASS','Completed phase must not be repeated');
if(phase==='recovery-mail')assert.ok(!report.recoveryMailAttemptedAt,'Reconcile the previous recovery request before any resend');
const save=()=>writeFile(path,JSON.stringify(report,null,2));
const title=`Guidance QA · ${marker}`,privateText=`Prywatna fikcyjna interpretacja PWD · ${marker}`;
const {chromium}=await import('playwright');const browser=await chromium.launch();let token,stage='login';
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 await context.route('**/*',r=>[origin,'http://127.0.0.1:8790'].includes(new URL(r.request().url()).origin)?r.continue():r.abort('blockedbyclient'));
 await context.routeWebSocket('**/*',ws=>ws.close());
 const t=await context.newPage();await t.goto(process.env.STUDIO_LAS_E2E_URL);
 assert.equal(await t.evaluate(()=>window.STUDIO_LAS_CONFIG?.supabase?.projectRef),ref);
 token=await login(t,process.env.STUDIO_LAS_QA_EMAIL,process.env.STUDIO_LAS_QA_PASSWORD,true);
 const q=(await api(`/rest/v1/inquiries?id=eq.${inquiryId}&select=id,source_request_key,submitted_name,inquiry_status,converted_client_id,owner_trainer_id`,token))[0];
 assert.equal(q.source_request_key,'93819372-ce7f-4ae6-b57c-a7dfd0cf9935');assert.equal(q.submitted_name,'QA zaproszenie · dane fikcyjne');
 assert.equal(q.inquiry_status,'converted');assert.equal(q.converted_client_id,id);assert.equal(q.owner_trainer_id,'2825dffc-1a53-462a-b5dc-9d29e93e2fbe');
 const client=(await api(`/rest/v1/clients?id=eq.${id}&select=id,name,owner_trainer_id`,token))[0];
 assert.equal(client.name,q.submitted_name);assert.equal(client.owner_trainer_id,q.owner_trainer_id);
 const readGate=async()=>(await api('/rest/v1/rpc/trainer_guidance_snapshot',token,'POST',{p_client_id:id})).startGate;
 if(phase==='recovery-mail'){
  stage='ordinary recovery through existing client login UI';
  const card=(await api(`/rest/v1/clients?id=eq.${id}&select=email`,token))[0];
  const submitted=(await api(`/rest/v1/inquiries?id=eq.${inquiryId}&select=submitted_email`,token))[0];
  assert.ok(card.email&&card.email===submitted.submitted_email.trim().toLowerCase());
  const clientContext=await browser.newContext({serviceWorkers:'block'});
  await clientContext.route('**/*',r=>[origin,'http://127.0.0.1:8790'].includes(new URL(r.request().url()).origin)?r.continue():r.abort('blockedbyclient'));
  await clientContext.routeWebSocket('**/*',ws=>ws.close());
  const recovery=await clientContext.newPage();await recovery.goto(process.env.STUDIO_LAS_E2E_URL);
  await recovery.getByRole('button',{name:'Nie pamiętam hasła',exact:true}).click();
  await recovery.getByRole('heading',{name:'Zresetuj hasło',exact:true}).waitFor();
  await recovery.getByLabel('Adres poczty elektronicznej',{exact:true}).fill(card.email);
  report.recoveryMailAttemptedAt=new Date().toISOString();await save();
  const received=recovery.waitForResponse(r=>r.url().startsWith(origin+'/auth/v1/recover')&&r.request().method()==='POST');
  await recovery.getByRole('button',{name:'Wyślij link odzyskiwania',exact:true}).click();
  const response=await received;assert.equal(response.status(),200);
  const target=new URL(response.request().url());assert.equal(target.searchParams.get('redirect_to'),'http://127.0.0.1:8790/');
  await recovery.getByText('Jeśli konto istnieje, wiadomość z linkiem została wysłana.',{exact:true}).waitFor();
  report.recoveryMail={httpStatus:200,ordinaryClientUi:true,adminPasswordOrConfirmationChange:false,exactQaLocalRedirect:true,mailboxReceipt:'NOT RUN',passwordChange:'NOT RUN',postRecoveryLogin:'NOT RUN'};
  await clientContext.close();
 }else if(phase==='restore'){
  stage='restore through existing authenticated service';report.restorationAttemptStarted=true;await save();
  assert.equal(report.checks.revoke?.status,'PASS');
  const links=await api(`/rest/v1/client_users?client_id=eq.${id}&select=status`,token);assert.ok(links.every(x=>x.status==='revoked'));
  const card=(await api(`/rest/v1/clients?id=eq.${id}&select=email`,token))[0];
  const result=await api('/functions/v1/client-access',token,'POST',{action:'invite',clientId:id,email:card.email});
  assert.equal(result.access.status,'active');assert.equal(result.access.invitationSent,false);assert.equal(result.access.existingAuthAccount,true);
  report.restore={status:'active',existingAuthenticatedService:true,newEmailSent:false};
 }else{
 await t.getByLabel('Wybierz klienta').selectOption(id);
 if(phase!=='restore')await t.getByText('Dostęp klienta do aplikacji: aktywny.',{exact:true}).waitFor();
 if(phase==='pwd-draft'){
  stage='negative questionnaire/PWD gates';assert.equal((await readGate()).reason,'pwd_required');
  if(!report.negativeGates){
  const denied=async(endpoint,body)=>{
   const r=await fetch(origin+endpoint,{method:'POST',redirect:'error',headers:{apikey:process.env.STUDIO_LAS_E2E_PUBLISHABLE_KEY,Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(body)});
   const data=await r.json();return {status:r.status,code:data.code,message:String(data.message||'')};
  };
  const assignment=await denied('/rest/v1/rpc/assign_active_questionnaire',{p_client_id:id,p_template_key:'pre_pwd_first_visit'});
  report.assignmentDenial={status:assignment.status,code:assignment.code,message:assignment.message};await save();
  assert.equal(assignment.status,400);assert.equal(assignment.code,'22023');assert.match(assignment.message,/active questionnaire version not found/);
  const missingPwd=await denied('/rest/v1/home_plans',{client_id:id,title:'Odmowa przed PWD · dane fikcyjne',status:'draft',guidance_channel:'app'});
  report.missingPwdDenial={status:missingPwd.status,code:missingPwd.code,message:missingPwd.message};await save();
  assert.equal(missingPwd.status,400);assert.equal(missingPwd.code,'23514');assert.match(missingPwd.message,/permitting PWD/);
  assert.deepEqual(await api(`/rest/v1/home_plans?client_id=eq.${id}&select=id`,token),[]);
  report.negativeGates={inactiveQuestionnaire:{status:assignment.status,code:assignment.code},missingPwd:{status:missingPwd.status,code:missingPwd.code}};await save();
  }
  const section=t.locator('section').filter({has:t.getByRole('heading',{name:'Pierwsza wizyta diagnostyczna',exact:true})});
  const composer=section.getByText('Przygotuj pierwszą wskazówkę z tej PWD',{exact:true});assert.equal(await composer.count(),0);
  async function pwd(label,decision,interpretation){
   await section.locator('summary').filter({hasText:label}).click();
   const form=section.locator('form').filter({has:t.locator('[name="realLifeGoal"]')});
   for(const [name,value] of Object.entries({date:studioToday(),realLifeGoal:'Fikcyjny cel ruchowy QA',whyImportant:'Wyłącznie syntetyczny scenariusz',contextBoundaries:'Fikcyjne granice do testu; tylko trener',trainerInterpretation:interpretation,nextStep:'Omówić fikcyjne ustalenia'}))await form.locator(`[name="${name}"]`).fill(value);
   await form.locator('[name="trainerDecision"]').selectOption(decision);await form.locator('button[type="submit"]').click();
   await section.getByText(interpretation,{exact:false}).first().waitFor();
  }
  stage='deferred PWD UI';await pwd('Zapisz pierwszą wizytę diagnostyczną','defer_or_refer',`Fikcyjne odroczenie QA · ${marker}`);
  assert.equal((await readGate()).reason,'pwd_defers_start');assert.equal(await composer.count(),0);
  report.deferredPwdBlocked=true;await save();
  stage='permitting PWD UI';await pwd('Dodaj korektę pierwszej wizyty diagnostycznej','continue_guidance',privateText);
  assert.equal((await readGate()).reason,'pwd_allows_start');
  await composer.click();const form=t.locator('.first-guidance-form');
  assert.match(await form.locator('[name="focus"]').inputValue(),/Fikcyjny cel ruchowy QA/);
  assert.equal(await form.locator('[name="instructions"]').inputValue(),'');
  const review=new Date(Date.now()+21*86400000).toISOString().slice(0,10);
  for(const [name,value] of Object.entries({title,frequency:'2 razy w tygodniu',reviewDate:review,instructions:'Wyłącznie fikcyjne ustalenia odbioru QA. Pytanie zgłoś osobno.'}))await form.locator(`[name="${name}"]`).fill(value);
  stage='Guidance draft UI';await form.getByRole('button',{name:'Zapisz szkic pierwszej wskazówki',exact:true}).click();
  await t.locator('.guidance-record').filter({hasText:title}).waitFor();
  const plan=(await api(`/rest/v1/home_plans?client_id=eq.${id}&select=*`,token))[0];
  assert.equal(plan.status,'draft');assert.equal(plan.approved_at,null);assert.equal(plan.published_at,null);
  assert.ok(!JSON.stringify(plan).includes(privateText));report.planId=plan.id;await save();
  await t.getByText('Dodaj działanie do szkicu',{exact:true}).click();
  const action=t.locator('form').filter({has:t.locator('[name="homePlanId"]')});
  await action.locator('[name="homePlanId"]').selectOption(plan.id);
  for(const [name,value] of Object.entries({name:'Działanie fikcyjne QA',dosage:'2 spokojne powtórzenia',frequency:'2 razy w tygodniu',clientCue:'Fikcyjna wskazówka testowa',stopCriteria:'Przerwij przy ustalonym sygnale'}))await action.locator(`[name="${name}"]`).fill(value);
  await action.locator('button[type="submit"]').click();await t.getByText('Działanie fikcyjne QA',{exact:true}).waitFor();
  report.pwdIds=(await api(`/rest/v1/sessions?client_id=eq.${id}&session_type=eq.pwd&select=id&order=created_at`,token)).map(x=>x.id);
  report.itemId=(await api(`/rest/v1/home_plan_items?home_plan_id=eq.${plan.id}&select=id`,token))[0].id;
  report.reviewDate=review;
 }else if(['approve','publish'].includes(phase)){
  assert.match(report.planId||'',/^[a-f0-9-]{36}$/i);
  const plan=(await api(`/rest/v1/home_plans?id=eq.${report.planId}&client_id=eq.${id}&select=*`,token))[0];assert.equal(plan.title,title);
  const card=t.locator('.guidance-record').filter({hasText:title});
  if(phase==='approve'){
   stage='Guidance approval UI';assert.equal(plan.status,'draft');assert.equal(plan.published_at,null);assert.equal(plan.approved_at,null);
   await card.getByRole('button',{name:'Zatwierdź tę treść do publikacji',exact:true}).click();
   await card.getByRole('button',{name:'Opublikuj jako aktualną wskazówkę',exact:true}).waitFor();
   const after=(await api(`/rest/v1/home_plans?id=eq.${plan.id}&select=*`,token))[0];
   assert.equal(after.status,'draft');assert.ok(after.approved_at);assert.equal(after.published_at,null);
  }else{
   stage='Guidance publication UI';assert.equal(plan.status,'draft');assert.ok(plan.approved_at);assert.equal(plan.published_at,null);
   await card.getByRole('button',{name:'Opublikuj jako aktualną wskazówkę',exact:true}).click();
   await card.getByRole('button',{name:'Wycofaj wskazówkę',exact:true}).waitFor();
   const after=(await api(`/rest/v1/home_plans?id=eq.${plan.id}&select=*`,token))[0];
   assert.equal(after.status,'active');assert.ok(after.published_at);assert.equal(after.release_version,1);
   assert.equal((await readGate()).reason,'publication_history');
  }
 }else if(phase==='review-report-draft'){
  const questions=await api(`/rest/v1/guidance_events?client_id=eq.${id}&kind=eq.client_contact_request&select=*`,token);
  const answers=await api(`/rest/v1/guidance_events?client_id=eq.${id}&kind=eq.client_checkin&select=id`,token);
  assert.equal(questions.length,1);assert.equal(answers.length,1);
  const questionText='Fikcyjne pytanie QA: omówmy ustalenie na następnym kontakcie.';
  assert.equal(questions[0].payload.note,questionText);
  report.questionId=questions[0].id;report.answerId=answers[0].id;await save();
  const privateNote=`Prywatne domknięcie fikcyjnego kontaktu QA · ${marker}`;
  if(!report.contactResolved){
   stage='trainer attention and explicit contact';await queue(t);
   let item=t.locator('.attention-case').filter({hasText:questionText});assert.equal(await item.count(),1);
   const key=await item.getAttribute('data-signal-key');assert.ok(key.includes(questions[0].id));
   await item.getByRole('button',{name:'Otwórz kontekst',exact:true}).click();
   await t.getByRole('heading',{name:'QA zaproszenie · dane fikcyjne',exact:true}).waitFor();
   await queue(t);item=t.locator('.attention-case').filter({hasText:questionText});assert.equal(await item.count(),1);
   await item.getByRole('button',{name:'Potrzebny kontakt',exact:true}).click();
   await item.getByText('Kontakt nadal wymaga domknięcia',{exact:true}).waitFor();
   await t.reload();item=t.locator('.attention-case').filter({hasText:questionText});
   await item.getByText('Kontakt nadal wymaga domknięcia',{exact:true}).waitFor();
   await item.locator('summary').click();await item.getByLabel('Co ustalono po kontakcie?').fill(privateNote);
   await item.locator('button[type="submit"]').click();await item.waitFor({state:'detached'});
   const reviews=await api(`/rest/v1/trainer_signal_reviews?client_id=eq.${id}&select=*`,token);
   const completed=reviews.find(r=>r.signal_key===key&&r.contact_resolved_at);
   assert.ok(completed);assert.equal(completed.contact_resolution_note,privateNote);
   report.contactReviewId=completed.id;report.contactResolved=true;report.openingContextDidNotCloseQuestion=true;report.contactPersistedAfterReload=true;await save();
  }
  await t.getByLabel('Wybierz klienta').selectOption(id);
  await t.getByText('Dostęp klienta do aplikacji: aktywny.',{exact:true}).waitFor();
  if(!report.reviewSessionId){
   stage='synthetic Review session and next trainer decision UI';
   const section=t.locator('section.panel').filter({has:t.getByRole('heading',{name:'Sesje',exact:true})});
   await section.locator('summary').filter({hasText:'Dodaj sesję'}).click();
   const form=section.locator('form').filter({has:t.locator('[name="trainerObservation"]')});
   for(const [name,value] of Object.entries({date:studioToday(),trainerObservation:`Review QA: omówiono fikcyjną odpowiedź i pytanie · ${marker}`,trainerDecision:'Dalsze 1:1 po omówieniu ustaleń — decyzja fikcyjna QA',clientSummary:'Fikcyjny Review QA — bez wnioskowania o poprawie',clientNextStep:'Wracamy do wspólnego omówienia na kolejnym spotkaniu'}))await form.locator(`[name="${name}"]`).fill(value);
   await form.locator('button[type="submit"]').click();
   await section.getByText(`Review QA: omówiono fikcyjną odpowiedź i pytanie · ${marker}`,{exact:true}).waitFor();
   const sessions=await api(`/rest/v1/sessions?client_id=eq.${id}&session_type=eq.session&select=id,client_visible`,token);
   assert.equal(sessions.length,1);assert.equal(sessions[0].client_visible,false);report.reviewSessionId=sessions[0].id;await save();
  }
  if(!report.cycleDecisionId){
   stage='explicit report stage and next decision UI';
   const now=t.locator('section.panel').filter({has:t.getByRole('heading',{name:'Teraz',exact:true})});
   await now.locator('summary').filter({hasText:'Zmień etap i terminy'}).click();
   const form=now.locator('form').filter({has:t.locator('[name="stage"]')});
   await form.locator('[name="stage"]').selectOption('4');
   await form.locator('[name="nextReviewDate"]').fill(report.reviewDate);
   await form.locator('button[type="submit"]').click();
   const decisionSection=t.locator('section.panel').filter({has:t.getByRole('heading',{name:'Decyzja co dalej',exact:true})});
   await decisionSection.locator('summary').filter({hasText:'Zapisz decyzję co dalej'}).click();
   const decision=decisionSection.locator('form');
   await decision.locator('[name="decision"]').selectOption('continue_1_to_1');
   await decision.locator('[name="rationale"]').fill(`Fikcyjna decyzja po Review QA · ${marker}`);
   await decision.locator('button[type="submit"]').click();
   await decisionSection.getByText(`Fikcyjna decyzja po Review QA · ${marker}`,{exact:true}).waitFor();
   const rows=await api(`/rest/v1/client_cycle_decisions?client_id=eq.${id}&select=id,decision`,token);
   assert.equal(rows.length,1);assert.equal(rows[0].decision,'continue_1_to_1');report.cycleDecisionId=rows[0].id;await save();
  }
  if(!report.reportId){
   stage='report draft with actual source snapshots UI';
   await t.locator('.report-composer > summary').click();const form=t.locator('.report-composer form');await form.waitFor();
   const sources=[report.pwdIds.at(-1),report.planId,report.questionId,report.reviewSessionId];
   for(const source of sources)await form.locator(`[data-source-id="${source}"] input[type="checkbox"]`).check();
   assert.equal(await form.locator('input[type="checkbox"]:checked').count(),4);
   const fields={title:`Raport odbioru QA · ${marker}`,start_goal:'Fikcyjny cel ruchowy QA',start_capability:'Wyłącznie fikcyjny punkt startowy; nie jest to ocena zdrowia',change:'Zapisano fikcyjne pytanie i Review. Nie wywodzimy z nich poprawy.',interpretation:`Prywatna interpretacja raportu QA · ${marker}`,decision:'Dalsze fikcyjne 1:1 zgodnie z osobno zapisaną decyzją',current_capability:'Brak nowej oceny możliwości; scenariusz oprogramowania QA',next_step:'Wrócić do wspólnego omówienia ustaleń',client_material:`Fikcyjne podsumowanie QA · ${marker}. Ustaliliśmy powrót do rozmowy i kolejnego przeglądu.`};
   for(const [name,value] of Object.entries(fields))await form.locator(`[name="${name}"]`).fill(value);
   await form.locator('button[type="submit"]').click();
   const card=t.locator('.report-record').filter({has:t.getByRole('heading',{name:fields.title,exact:true})});
   await card.getByText('Szkic — nieopublikowany',{exact:true}).waitFor();
   const reports=await api(`/rest/v1/reports?client_id=eq.${id}&select=*`,token);assert.equal(reports.length,1);
   const row=reports[0];assert.equal(row.evidence_snapshot.length,4);assert.equal(row.status,'draft');assert.equal(row.approved_at,null);assert.equal(row.published_at,null);
   assert.ok(sources.every(source=>row.evidence_snapshot.some(x=>x.id===source)));
   report.reportId=row.id;report.reportSourceIds=sources;report.reportWorkflowIsSyntheticNotElapsedTwelveWeeks=true;await save();
  }
 }else if(phase.startsWith('report-')){
  const title=`Raport odbioru QA · ${marker}`;
  const row=(await api(`/rest/v1/reports?id=eq.${report.reportId}&client_id=eq.${id}&select=*`,token))[0];assert.equal(row.title,title);assert.equal(row.status,'draft');assert.equal(row.published_at,null);
  const card=t.locator('.report-record').filter({has:t.getByRole('heading',{name:title,exact:true})});
  if(phase==='report-approve'){
   stage='separate report approval UI';assert.equal(row.approved_at,null);
   await card.getByRole('button',{name:'Zatwierdź dokładnie ten raport',exact:true}).click();
   await card.getByText('Zatwierdzony — jeszcze nieopublikowany',{exact:true}).waitFor();
  }else{
   stage='separate report publication UI';assert.ok(row.approved_at);
   await card.getByRole('button',{name:'Opublikuj zatwierdzony raport',exact:true}).click();
   await card.getByText('Opublikowany klientowi',{exact:true}).waitFor();
  }
 }else if(phase==='security-api'){
  stage='real foreign-client and AAL1 publication denials';
  const request=async(path,authToken,body,method='POST')=>{
   const r=await fetch(origin+path,{method,redirect:'error',headers:{apikey:process.env.STUDIO_LAS_E2E_PUBLISHABLE_KEY,...(authToken?{Authorization:`Bearer ${authToken}`} : {}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
   return {status:r.status,data:r.status===204?null:await r.json()};
  };
  report.securityApi=[];
  for(const [email,password] of [['qa.client@example.test',process.env.STUDIO_LAS_ATTENTION_CLIENT_PASSWORD],['qa.foreign@example.test',process.env.STUDIO_LAS_QA_FOREIGN_PASSWORD],['attention.trainer@example.test',process.env.STUDIO_LAS_QA_PASSWORD]]){
   const signed=await request('/auth/v1/token?grant_type=password',null,{email,password});assert.equal(signed.status,200);const restricted=signed.data.access_token;
   try{
    assert.equal(JSON.parse(Buffer.from(restricted.split('.')[1],'base64url')).aal,'aal1');
    const publish=await request('/rest/v1/rpc/publish_home_plan_guidance',restricted,{p_home_plan_id:report.planId});
    assert.equal(publish.status,403);assert.equal(publish.data.code,'42501');
    const read=await request(`/rest/v1/home_plans?client_id=eq.${id}&select=id`,restricted,undefined,'GET');
    assert.equal(read.status,200);assert.deepEqual(read.data,[]);
    const privateReviews=await request(`/rest/v1/trainer_signal_reviews?client_id=eq.${id}&select=id`,restricted,undefined,'GET');
    assert.equal(privateReviews.status,200);assert.deepEqual(privateReviews.data,[]);
    report.securityApi.push({actor:email==='attention.trainer@example.test'?'trainer AAL1':'foreign managed client',publicationStatus:publish.status,code:publish.data.code,ownedCardReadDenied:true,privateReviewReadDenied:true});
   }finally{
    // Main AAL2 global logout below also revokes the fresh trainer AAL1 session.
    if(email!=='attention.trainer@example.test')assert.equal((await request('/auth/v1/logout?scope=global',restricted)).status,204);
   }
  }
 }else if(phase==='revoke'){
  stage='existing access UI '+phase;
  await t.goto(process.env.STUDIO_LAS_E2E_URL+'tools/client-access-admin.html');
  await t.getByRole('heading',{name:'Konta klientów',exact:true}).waitFor();await t.getByLabel('Wybierz klienta').selectOption(id);
  const action='revoke';
  const responsePromise=t.waitForResponse(r=>r.url()===origin+'/functions/v1/client-access'&&r.request().method()==='POST'&&r.request().postDataJSON().action===action);
  await t.getByText('Dostęp aktywny',{exact:true}).waitFor();t.once('dialog',dialog=>dialog.accept());
  await t.getByRole('button',{name:'Cofnij dostęp',exact:true}).click();
  const response=await responsePromise;const body=await response.json();assert.equal(response.status(),200);
  assert.equal(body.access.status,'revoked');
  report[phase]={httpStatus:response.status(),status:body.access.status,newEmailSent:false};
 }else if(phase==='technical-fixture'){
  stage='fixed c720 regression fixture through real trainer RLS';
  assert.equal(report.checks['report-publish']?.status,'PASS');
  const technical='c7200000-0000-4000-8000-000000000001';
  const rows=await api(`/rest/v1/clients?id=eq.${technical}&select=id,name,email,owner_trainer_id`,token);assert.equal(rows.length,1);
  const row=rows[0];assert.equal(row.id,technical);assert.equal(row.name,'Osoba testowa · dane fikcyjne');assert.equal(row.email,'qa.client@example.test');assert.equal(row.owner_trainer_id,q.owner_trainer_id);
  assert.deepEqual(await api(`/rest/v1/home_plans?client_id=eq.${technical}&select=id`,token),[]);
  assert.deepEqual(await api(`/rest/v1/sessions?client_id=eq.${technical}&select=id`,token),[]);
  report.technicalClientId=technical;await save();
  await t.goto(process.env.STUDIO_LAS_E2E_URL+'tools/client-access-admin.html');
  await t.getByRole('heading',{name:'Konta klientów',exact:true}).waitFor();await t.getByLabel('Wybierz klienta').selectOption(technical);
  const pending=t.waitForResponse(r=>r.url()===origin+'/functions/v1/client-access'&&r.request().method()==='POST'&&r.request().postDataJSON().action==='invite');
  await t.getByRole('button',{name:'Wyślij lub aktywuj zaproszenie',exact:true}).click();
  const response=await pending,body=await response.json();assert.equal(response.status(),200);assert.equal(body.access.status,'active');assert.equal(body.access.existingAuthAccount,true);assert.equal(body.access.invitationSent,false);
  report.technicalFixture={administrativeFixtureSeed:true,ordinaryRlsInsert:'DENIED_42501_expected',existingManagedAccountLinked:true,emailSent:false,notOwnerInboxOnboardingEvidence:true};
 }
 }
 if(report.failure){report.resolvedRunnerFailures??=[];report.resolvedRunnerFailures.push({phase:report.failure.phase,stage:report.failure.stage,errorType:report.failure.errorType});delete report.failure;}
 report.checks[phase]={status:'PASS',realTrainerUi:true};await save();console.log('QA_OWNER_PROCESS_PHASE_PASS '+phase);
}catch(error){const errorType=['Error','AssertionError','TimeoutError','TypeError','RangeError','SyntaxError'].includes(error?.name)?error.name:'Error';report.failure={phase,stage,errorType};await save();throw Error('QA_OWNER_PROCESS_FAILED_SEE_SANITIZED_ARTIFACT');}
finally{if(token){try{await api('/auth/v1/logout?scope=global',token,'POST');report.trainerCleanup='PASS';}catch{report.trainerCleanup='FAIL';}await save();}await browser.close();}
