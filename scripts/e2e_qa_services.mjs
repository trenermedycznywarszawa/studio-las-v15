// D-1: real HTTP checks, same fail-closed gate and private credential wrapper.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {assertE2eSafetyGate} from './e2e_safety_gate.mjs';
import {QA_REF, QA_EMAILS} from './provision_qa_auth.mjs';
import {freshTotpCode} from './e2e_trainer_attention_staging.mjs';
assertE2eSafetyGate(process.env);
const origin=`https://${QA_REF}.supabase.co`, local='http://127.0.0.1:8790';
assert.equal(process.env.STUDIO_LAS_E2E_SUPABASE_URL,origin);
assert.equal(process.env.STUDIO_LAS_E2E_PROJECT_REF,QA_REF);
const key=process.env.STUDIO_LAS_E2E_PUBLISHABLE_KEY;
assert.match(key,/^sb_publishable_[A-Za-z0-9_-]+$/);
const dir=process.env.STUDIO_LAS_E2E_ARTIFACT_DIR;
assert.ok(dir);
await mkdir(dir,{recursive:true});
const results=[], tokens=[];
async function request(path,{token,body,method='POST',headers={}}={}) {
 const r=await fetch(origin+path,{method,redirect:'error',signal:AbortSignal.timeout(25000),headers:{apikey:key,'content-type':'application/json',...(token?{authorization:`Bearer ${token}`} : {}),...headers},body:body===undefined?undefined:JSON.stringify(body)});
 const text=await r.text();let data;try{data=JSON.parse(text);}catch{data=null;}
 return {status:r.status,data,allowOrigin:r.headers.get('access-control-allow-origin')};
}
function check(name,r,expected){results.push({case:name,status:r.status,expected,pass:r.status===expected});}
const service=(slug,token,body,headers={origin:local})=>request('/functions/v1/'+slug,{token,body,headers});
let success=false;
try {
 check('client missing JWT',await service('client-access',null,{}),401);
 check('client invalid JWT',await service('client-access','invalid-test-token',{}),401);
 for(const [name,headers] of [['missing origin',{}],['foreign origin',{origin:'https://unapproved.example'}],['production origin',{origin:'https://trenermedycznywarszawa.github.io'}]])
  check('ingress '+name,await service('public-inquiry-ingress',null,{},headers),403);
 const preflight=await request('/functions/v1/public-inquiry-ingress',{method:'OPTIONS',headers:{origin:local}});
 check('ingress localhost preflight',preflight,204);assert.equal(preflight.allowOrigin,local);
 check('ingress invalid consent',await service('public-inquiry-ingress',null,{}),400);
 const payload={requestId:process.env.STUDIO_LAS_E2E_MARKER+'-D1-ingress',name:'Osoba testowa · dane fikcyjne',phone:'+48 600 000 001',email:'qa.client@example.test',preferredContactWindow:'18:00–20:00',broadGoal:'Chcę najpierw porozmawiać',personWords:'Wyłącznie fikcyjny kontakt QA',contactConsent:true,privacyNoticeVersion:'first-contact-consent-v1',formVersion:'first-contact-v1',honeypot:''};
 check('ingress honeypot',await service('public-inquiry-ingress',null,{...payload,requestId:payload.requestId+'-bot',honeypot:'test'}),202);
 check('ingress valid synthetic contact',await service('public-inquiry-ingress',null,payload),202);
 check('ingress idempotent retry',await service('public-inquiry-ingress',null,payload),202);
 const passwords=[process.env.STUDIO_LAS_QA_PASSWORD,process.env.STUDIO_LAS_ATTENTION_CLIENT_PASSWORD];
 for(let i=0;i<2;i++){
  const signed=await request('/auth/v1/token?grant_type=password',{body:{email:QA_EMAILS[i],password:passwords[i]}});
  assert.equal(signed.status,200);let token=signed.data.access_token;tokens.push(token);
  const body={action:'status',clientId:'c7200000-0000-4000-8000-000000000001'};
  check(i===0?'trainer AAL1 refused':'client AAL1 refused',await service('client-access',token,body),403);
  if(i===0){
   const path='/auth/v1/factors/'+process.env.STUDIO_LAS_QA_E2E_FACTOR_ID;
   const challenge=await request(path+'/challenge',{token,body:{}});assert.equal(challenge.status,200);
   const verified=await request(path+'/verify',{token,body:{challenge_id:challenge.data.id,code:await freshTotpCode(process.env.STUDIO_LAS_QA_TOTP_SECRET)}});
   assert.equal(verified.status,200);token=verified.data.access_token;tokens[0]=token;
   assert.equal(JSON.parse(Buffer.from(token.split('.')[1],'base64url')).aal,'aal2');
   check('trainer AAL2 reaches owned-client lookup',await service('client-access',token,body),404);
   check('trainer foreign origin refused',await service('client-access',token,body,{origin:'https://unapproved.example'}),403);
   check('trainer invalid client identifier refused',await service('client-access',token,{...body,clientId:'invalid'}),400);
  }
 }
 success=results.every(r=>r.pass);
} finally {
 for(const token of tokens){try{const r=await request('/auth/v1/logout?scope=global',{token});check('global session cleanup',r,204);}catch{results.push({case:'global session cleanup',pass:false});}}
 success=success&&results.every(r=>r.pass);
 await writeFile(`${dir}/qa-services.json`,JSON.stringify({projectRef:QA_REF,status:success?'PASS':'FAIL',results,productionNotification:'excluded by exact runtime origin guard; no packet-level egress capture'},null,2));
}
assert.ok(success,'QA_SERVICES_CHECK_FAILED_SEE_SANITIZED_ARTIFACT');
console.log(`QA_SERVICES_PASS ${results.length}/${results.length}`);
