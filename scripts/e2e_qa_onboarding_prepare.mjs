// Owner-authorized inbox onboarding, separate from the fixed c720 mutation suite.
// Exact submitted inquiry binding, real UI qualification, real AAL2, no admin key.
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {assertE2eSafetyGate} from './e2e_safety_gate.mjs';
import {api,login} from './attention_e2e_helpers.mjs';
assertE2eSafetyGate(process.env);
const ref='chhwfanicscwmfbdcutt', origin=`https://${ref}.supabase.co`;
assert.equal(process.env.STUDIO_LAS_E2E_PROJECT_REF,ref);
assert.equal(process.env.STUDIO_LAS_E2E_SUPABASE_URL,origin);
assert.equal(process.env.STUDIO_LAS_E2E_URL,'http://127.0.0.1:8790/');
const inquiryId='eed1573d-1916-4e11-87c9-ba7249821e92';
const requestKey='93819372-ce7f-4ae6-b57c-a7dfd0cf9935';
const syntheticName='QA zaproszenie · dane fikcyjne';
const dir=process.env.STUDIO_LAS_E2E_ARTIFACT_DIR;
assert.ok(dir);await mkdir(dir,{recursive:true});
const evidencePath=`${dir}/onboarding-prepare.json`;
let previous;try{previous=JSON.parse(await readFile(evidencePath,'utf8'));}catch{}
if(previous)assert.equal(previous.inquiryId,inquiryId);
const report={projectRef:ref,inquiryId,requestKey,syntheticName,status:'IN_PROGRESS',steps:previous?.steps||[],clientId:previous?.clientId||null,invitationSent:previous?.invitationSent||false};
const persist=()=>writeFile(evidencePath,JSON.stringify(report,null,2));
let phase='browser', token, page;
const {chromium}=await import('playwright');
const browser=await chromium.launch();
try{
 const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 await context.route('**/*',route=>[origin,'http://127.0.0.1:8790'].includes(new URL(route.request().url()).origin)?route.continue():route.abort('blockedbyclient'));
 page=await context.newPage();
 await page.goto(process.env.STUDIO_LAS_E2E_URL);
 assert.equal(await page.evaluate(()=>window.STUDIO_LAS_CONFIG?.supabase?.projectRef),ref);
 phase='trainer real login and MFA';
 token=await login(page,process.env.STUDIO_LAS_QA_EMAIL,process.env.STUDIO_LAS_QA_PASSWORD,true);
 const readInquiry=async()=>{
  const rows=await api(`/rest/v1/inquiries?id=eq.${inquiryId}&select=*`,token);
  assert.equal(rows.length,1);const q=rows[0];
  assert.equal(q.submitted_name,syntheticName);assert.equal(q.source_request_key,requestKey);
  assert.equal(q.source_channel,'public_first_contact');assert.equal(q.form_version,'first-contact-v1');
  assert.ok(q.submitted_email && !q.submitted_email.endsWith('@example.test'));
  return q;
 };
 let inquiry=await readInquiry();
 if(!inquiry.converted_client_id){
  assert.equal(inquiry.inquiry_status,'open');
  assert.deepEqual(await api('/rest/v1/clients?select=id',token),[]);
  phase='UI contact selection';
  await page.getByRole('button',{name:'Zgłoszenia',exact:true}).click();
  await page.getByLabel('Wybierz pierwszy kontakt').selectOption(inquiryId);
  if(inquiry.contact_status==='pending')await page.getByRole('button',{name:'Kontakt w toku',exact:true}).click();
  await page.locator('.summary-item').filter({hasText:'Status kontaktu'}).getByText('Kontakt w toku',{exact:true}).waitFor();
  const decisions=await api(`/rest/v1/inquiry_decisions?inquiry_id=eq.${inquiryId}&select=decision,decision_status`,token);
  if(!decisions.some(d=>d.decision==='PWD'&&d.decision_status==='active')){
   phase='UI synthetic qualification decision';
   await page.getByLabel('Co ta osoba chce realnie odzyskać?').fill('Fikcyjny cel odbioru oprogramowania QA.');
   await page.getByLabel('Co dziś najbardziej utrudnia kolejny krok?').fill('Wyłącznie fikcyjna rozmowa testowa; bez oceny zdrowia.');
   await page.getByLabel('Jaki jest właściwy kolejny krok?').selectOption('PWD');
   await page.getByLabel('Decyzja i powód').fill('Scenariusz syntetyczny: uzgodniona wizyta QA. Nie jest to kwalifikacja rzeczywistej osoby.');
   await page.getByRole('button',{name:'Zapisz decyzję',exact:true}).click();
   await page.getByText('v1 · PWD · aktualna',{exact:true}).waitFor();
  }
  assert.deepEqual(await api('/rest/v1/clients?select=id',token),[],'Decision alone created a client');
  phase='UI explicit conversion';
  page.once('dialog',dialog=>dialog.accept());
  await page.getByRole('button',{name:'Utwórz klienta do pierwszej wizyty diagnostycznej',exact:true}).click();
  await page.getByRole('heading',{name:syntheticName,exact:true}).waitFor();
  inquiry=await readInquiry();
  report.steps.push('UI contact -> explicit fictional PWD decision -> separate conversion');
 }
 assert.equal(inquiry.inquiry_status,'converted');
 const id=inquiry.converted_client_id;assert.match(id,/^[a-f0-9-]{36}$/i);
 if(report.clientId)assert.equal(id,report.clientId);
 report.clientId=id;await persist();
 const cards=await api(`/rest/v1/clients?id=eq.${id}&select=id,name,email`,token);
 assert.equal(cards.length,1);assert.equal(cards[0].name,syntheticName);
 assert.equal(cards[0].email,inquiry.submitted_email.trim().toLowerCase());
 for(const table of ['sessions','home_plans','questionnaire_assignments','reports'])assert.deepEqual(await api(`/rest/v1/${table}?client_id=eq.${id}&select=id`,token),[],'New client is not clean');
 phase='conversion idempotency';
 const replay=await api('/rest/v1/rpc/convert_inquiry_to_pwd_client',token,'POST',{p_inquiry_id:inquiryId});
 assert.equal(replay.clientId,id);assert.equal(replay.alreadyConverted,true);
 report.steps.push('Clean card and idempotent conversion confirmed');await persist();
 phase='browser client-access admin';
 await page.goto(process.env.STUDIO_LAS_E2E_URL+'tools/client-access-admin.html');
 await page.getByRole('heading',{name:'Konta klientów',exact:true}).waitFor();
 await page.getByLabel('Wybierz klienta').selectOption(id);
 const invite=page.getByRole('button',{name:'Wyślij lub aktywuj zaproszenie',exact:true});
 await invite.waitFor();
 if(!report.invitationSent){
  // Never resend an uncertain invitation. An active link requires reconciliation.
  const links=await api(`/rest/v1/client_users?client_id=eq.${id}&status=eq.active&select=id`,token);
  assert.equal(links.length,0,'Existing link: reconcile prior send; do not resend');
  phase='new invitation through existing UI';
  const responsePromise=page.waitForResponse(r=>r.url()===origin+'/functions/v1/client-access'&&r.request().method()==='POST'&&r.request().postDataJSON().action==='invite');
  await invite.click();const response=await responsePromise;const body=await response.json();
  report.invitationHttpStatus=response.status();
  if(!response.ok()){report.invitationError=/^[a-z_]+$/.test(body?.error||'')?body.error:'sanitized_service_failure';await persist();throw Error('INVITATION_FAILED_RECONCILE_BEFORE_RETRY');}
  assert.equal(body.access.status,'active');assert.equal(body.access.invitationSent,true);assert.equal(body.access.existingAuthAccount,false);
  report.invitationSent=true;await persist();
  await page.getByText('Zaproszenie zostało obsłużone przez usługę bezpiecznego logowania.',{exact:true}).waitFor();
 }
 report.status='PASS_TO_MAILBOX_HANDOFF';report.mailboxReceipt='NOT RUN';await persist();
 console.log('QA_ONBOARDING_PREPARED_INVITATION_SENT');
}catch(error){report.status='BLOCKED';report.phase=phase;
 report.errorType=['Error','AssertionError','TimeoutError','TypeError','RangeError','SyntaxError'].includes(error?.name)?error.name:'Error';
 delete report.uiDiagnostic;
 await persist();throw Error('QA_ONBOARDING_BLOCKED_SEE_SANITIZED_ARTIFACT');}
finally{
 if(token){try{await api('/auth/v1/logout?scope=global',token,'POST');report.trainerSessionCleanup='PASS';}catch{report.trainerSessionCleanup='FAIL';}await persist();}
 await browser.close();
}
