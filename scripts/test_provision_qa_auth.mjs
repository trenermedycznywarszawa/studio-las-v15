import assert from 'node:assert/strict';
import {provisionQaAuth,selectQaAdminKey,QA_REF,QA_EMAILS} from './provision_qa_auth.mjs';

const id=i=>`f0000000-0000-4000-8000-${String(i).padStart(12,'0')}`;
const input=()=>({projectRef:QA_REF,origin:`https://${QA_REF}.supabase.co`,adminKey:'sb_secret_fixture_only',accounts:Object.fromEntries(QA_EMAILS.map(e=>[e,{password:'fixture-only-strong-random-password-0123456789',id:null}]))});
function fixture(initial=[]){
  const users=structuredClone(initial),calls=[];
  const fetchImpl=async(url,o)=>{
    assert.equal(new URL(url).origin,`https://${QA_REF}.supabase.co`);
    assert.equal(o.redirect,'error');assert.equal(o.headers.Authorization,undefined,'Modern secret is not a bearer JWT');
    calls.push({path:new URL(url).pathname,method:o.method});
    if(url.endsWith('/settings'))return {ok:true,json:async()=>({disable_signup:true,mailer_autoconfirm:false,external:{anonymous_users:false,email:true}})};
    if(o.method==='GET')return {ok:true,json:async()=>({users:new URL(url).searchParams.get('page')==='1'?users:[]})};
    assert.equal(new URL(url).pathname,'/auth/v1/admin/users');assert.equal(o.method,'POST');
    const body=JSON.parse(o.body);assert.deepEqual(Object.keys(body).sort(),['email','email_confirm','password']);assert.equal(body.email_confirm,true);
    const u={id:id(users.length+1),email:body.email,email_confirmed_at:'fixture-date',factors:[]};users.push(u);return {ok:true,json:async()=>u};
  };
  return {users,calls,fetchImpl};
}
const s=input(),f=fixture(),persisted=[];
const r=await provisionQaAuth(s,{fetchImpl:f.fetchImpl,onCreated:async e=>persisted.push(e.id)});
assert.equal(r.created,3);assert.equal(r.mfaChanged,false);assert.equal(r.appDataWritten,false);assert.equal(persisted.length,3);
const n=f.calls.filter(c=>c.method==='POST').length;
const repeat=await provisionQaAuth(s,{fetchImpl:f.fetchImpl});assert.equal(repeat.created,0);assert.equal(repeat.reused,3);assert.equal(f.calls.filter(c=>c.method==='POST').length,n);
assert(f.calls.every(c=>!c.path.includes('factors')&&!c.path.startsWith('/rest/')));

for(const bad of [{projectRef:'ufcumhbnuyernuwepcij'},{projectRef:'yipsjvbgxdmdicijxcph'},{origin:'https://example.com'},{adminKey:'sb_publishable_invalid'},{accounts:{...input().accounts,'real@example.com':{password:'x'}}}]){
  let calls=0;await assert.rejects(provisionQaAuth({...input(),...bad},{fetchImpl:async()=>{calls++;}}));assert.equal(calls,0);
}
const jwt=claims=>'header.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.signature';
const legacy=jwt({role:'service_role',ref:QA_REF});
assert.equal(selectQaAdminKey([{api_key:'sb_secret_invalid\u2028'},{name:'service_role',api_key:legacy}]),legacy);
assert.throws(()=>selectQaAdminKey([{name:'service_role',api_key:'REDACTED'}]),/REDACTED/);
await assert.rejects(provisionQaAuth({...input(),adminKey:jwt({role:'service_role',ref:'ufcumhbnuyernuwepcij'})}),/ADMIN_KEY_TARGET_MISMATCH/);
const foreign=fixture([{id:id(1),email:'real@example.com'}]);await assert.rejects(provisionQaAuth(input(),foreign),/FOREIGN_OR_EXCESS/);assert(!foreign.calls.some(c=>c.method==='POST'));
const unmanaged=fixture([{id:id(1),email:QA_EMAILS[0],email_confirmed_at:'date'}]);await assert.rejects(provisionQaAuth(input(),unmanaged),/UNMANAGED_EXISTING/);assert(!unmanaged.calls.some(c=>c.method==='POST'));
const persistent=fixture([{id:id(1),email:QA_EMAILS[0],email_confirmed_at:'date',factors:[{id:'owner-factor',status:'verified'}]}]);const p=input();p.accounts[QA_EMAILS[0]].id=id(1);await provisionQaAuth(p,persistent);assert.equal(persistent.users[0].factors[0].id,'owner-factor');

// Interrupt after a durably acknowledged first creation, then resume only missing.
const interrupted=input(),g=fixture();
await assert.rejects(provisionQaAuth(interrupted,{fetchImpl:g.fetchImpl,onCreated:async e=>{interrupted.accounts[e.email].id=e.id;throw Error('SIMULATED_STOP_AFTER_CHECKPOINT');}}),/SIMULATED_STOP/);
assert.equal(g.users.length,1);
const resumed=await provisionQaAuth(interrupted,g);assert.equal(resumed.created,2);assert.equal(g.users.length,3);
// A lost response must not trigger an automatic POST retry or password rotation.
const ambiguous=fixture();let uncertainPosts=0;
await assert.rejects(provisionQaAuth(input(),{fetchImpl:async(u,o)=>{if(o.method==='POST'){uncertainPosts++;throw Error('SECRET_MUST_NOT_LEAK');}return ambiguous.fetchImpl(u,o);}}),/AUTH_TRANSPORT_UNCERTAIN/);assert.equal(uncertainPosts,1);
console.log('PASS: exact QA/allowlist guards, idempotency, interruption/resume, unknown-user refusal, secret-safe errors, real-MFA preservation and no app-data/admin bypass routes; mocked Auth only');
