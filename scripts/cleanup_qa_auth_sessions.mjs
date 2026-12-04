import {pathToFileURL} from 'node:url';
import {QA_REF,QA_EMAILS} from './provision_qa_auth.mjs';
import {freshTotpCode} from './e2e_trainer_attention_staging.mjs';
import {assertE2eSafetyGate} from './e2e_safety_gate.mjs';

export async function cleanupQaAuthSessions(env,{fetchImpl=fetch,totp=freshTotpCode}={}){
  if(env.STUDIO_LAS_E2E_PROJECT_REF!==QA_REF||env.STUDIO_LAS_E2E_SUPABASE_URL!==`https://${QA_REF}.supabase.co`||!/^sb_publishable_[A-Za-z0-9_-]+$/.test(env.STUDIO_LAS_E2E_PUBLISHABLE_KEY||''))throw Error('WRONG_QA_PUBLIC_TARGET');
  const passwords=[env.STUDIO_LAS_QA_PASSWORD,env.STUDIO_LAS_ATTENTION_CLIENT_PASSWORD,env.STUDIO_LAS_QA_FOREIGN_PASSWORD];
  if(passwords.some(p=>!p)||!env.STUDIO_LAS_QA_TOTP_SECRET||!/^[a-f0-9-]{36}$/i.test(env.STUDIO_LAS_QA_E2E_FACTOR_ID||''))throw Error('QA_CLEANUP_CREDENTIALS_MISSING');
  const request=async(path,token,body)=>{
    const r=await fetchImpl(env.STUDIO_LAS_E2E_SUPABASE_URL+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(20000),headers:{apikey:env.STUDIO_LAS_E2E_PUBLISHABLE_KEY,...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
    if(!r.ok)throw Error('AUTH_CLEANUP_REQUEST_FAILED');
    return r.status===204?null:await r.json();
  };
  let failures=0;
  for(let i=0;i<QA_EMAILS.length;i++){
    let token;
    try{
      token=(await request('/auth/v1/token?grant_type=password',null,{email:QA_EMAILS[i],password:passwords[i]})).access_token;
      if(!token)throw Error('TOKEN_MISSING');
      if(i===0){
        const path='/auth/v1/factors/'+env.STUDIO_LAS_QA_E2E_FACTOR_ID;
        const challenge=await request(path+'/challenge',token,{});
        const verified=await request(path+'/verify',token,{challenge_id:challenge.id,code:await totp(env.STUDIO_LAS_QA_TOTP_SECRET)});
        token=verified.access_token||verified.session?.access_token;
        if(!token||JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString()).aal!=='aal2')throw Error('AAL2_REQUIRED');
      }
      await request('/auth/v1/logout?scope=global',token);token=null;
    }catch{failures++;}
  }
  if(failures)throw Error('QA_GLOBAL_LOGOUT_INCOMPLETE');
  return {status:'PASS',projectRef:QA_REF,globalLogouts:3,mfaFactorPreserved:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{assertE2eSafetyGate(process.env);console.log(JSON.stringify(await cleanupQaAuthSessions(process.env)));}
  catch{console.log('QA_GLOBAL_LOGOUT_FAILED_NO_RAW_AUTH_OUTPUT');process.exitCode=1;}
}
