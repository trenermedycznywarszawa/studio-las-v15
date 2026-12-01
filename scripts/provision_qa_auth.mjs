// Server-side Auth provisioning only. No app data, password resets, MFA or teardown.
import {pathToFileURL} from 'node:url';

export const QA_REF='chhwfanicscwmfbdcutt';
export const QA_EMAILS=Object.freeze(['attention.trainer@example.test','qa.client@example.test','qa.foreign@example.test']);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const blocked=code=>{throw new Error(code);};

export function selectQaAdminKey(keyList){
  if(!Array.isArray(keyList))blocked('CLI_KEY_INVENTORY_INVALID');
  const selected=keyList.find(k=>typeof k.api_key==='string'&&/^sb_secret_[A-Za-z0-9_-]+$/.test(k.api_key))||keyList.find(k=>k.name==='service_role');
  if(!selected?.api_key)blocked('CLI_ADMIN_KEY_UNAVAILABLE_NO_SECRET_OUTPUT');
  if(typeof selected.api_key!=='string'||/redact|\*{3}|…|\.\.\./i.test(selected.api_key))blocked('CLI_ADMIN_KEY_REDACTED_PRIVATE_OPERATOR_SECRET_REQUIRED');
  return selected.api_key;
}

export async function provisionQaAuth(input,{fetchImpl=fetch,onCreated=async()=>{}}={}) {
  if(input?.projectRef!==QA_REF||input?.origin!==`https://${QA_REF}.supabase.co`)blocked('WRONG_QA_TARGET');
  const key=input.adminKey;
  if(typeof key!=='string')blocked('ADMIN_KEY_REQUIRED');
  const modern=/^sb_secret_[A-Za-z0-9_-]+$/.test(key);
  if(!modern){
    let claims;try{claims=JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString());}catch{blocked('ADMIN_KEY_REQUIRED');}
    // This is a destination guard only; Auth must still validate the signed key.
    if(claims.role!=='service_role'||claims.ref!==QA_REF)blocked('ADMIN_KEY_TARGET_MISMATCH');
  }
  if(!input.accounts||Object.keys(input.accounts).length!==3||Object.keys(input.accounts).some(e=>!QA_EMAILS.includes(e)))blocked('EXACT_ACCOUNT_ALLOWLIST_REQUIRED');
  for(const email of QA_EMAILS){const a=input.accounts[email];if(typeof a.password!=='string'||a.password.length<32||(a.id&&!uuid.test(a.id)))blocked('INVALID_LOCAL_CREDENTIAL_STATE');}
  async function request(path,method='GET',body){
    if(!(path==='/auth/v1/settings'||/^\/auth\/v1\/admin\/users\?page=[12]&per_page=4$/.test(path)||(path==='/auth/v1/admin/users'&&method==='POST')))blocked('FORBIDDEN_ADMIN_ROUTE');
    let response;try{response=await fetchImpl(input.origin+path,{method,redirect:'error',signal:AbortSignal.timeout(20000),headers:{apikey:key,...(!modern?{Authorization:`Bearer ${key}`} : {}),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}catch{blocked('AUTH_TRANSPORT_UNCERTAIN_RECONCILE_BEFORE_RETRY');}
    if(!response.ok)blocked(`AUTH_HTTP_${response.status}`);
    try{return await response.json();}catch{blocked('AUTH_RESPONSE_INVALID');}
  }
  const settings=await request('/auth/v1/settings');
  if(settings.disable_signup!==true||settings.mailer_autoconfirm!==false||settings.external?.anonymous_users!==false||settings.external?.email!==true)blocked('AUTH_SAFETY_SETTINGS_MISMATCH');
  async function inventory(){
    const users=[];
    for(let page=1;page<=2;page++){
      const data=await request(`/auth/v1/admin/users?page=${page}&per_page=4`);
      if(!Array.isArray(data.users))blocked('AUTH_INVENTORY_INVALID');
      users.push(...data.users);
      if(users.length>3||data.users.some(u=>!QA_EMAILS.includes(u.email)||!uuid.test(u.id)))blocked('FOREIGN_OR_EXCESS_AUTH_USERS');
    }
    if(new Set(users.map(u=>u.id)).size!==users.length||new Set(users.map(u=>u.email)).size!==users.length)blocked('DUPLICATE_AUTH_USERS');
    return users;
  }
  let users=await inventory();
  // Validate ALL existing accounts before creating even the first missing user.
  for(const email of QA_EMAILS){
    const a=input.accounts[email],existing=users.find(u=>u.email===email);
    if(existing&&(!a.id||existing.id!==a.id||!existing.email_confirmed_at))blocked('UNMANAGED_EXISTING_ACCOUNT_RECONCILIATION_REQUIRED');
    if(a.id&&!existing)blocked('MANAGED_ACCOUNT_MISSING_NO_AUTOMATIC_RECREATE');
  }
  let created=0;
  for(const email of QA_EMAILS){
    if(users.some(u=>u.email===email))continue;
    const data=await request('/auth/v1/admin/users','POST',{email,password:input.accounts[email].password,email_confirm:true});
    const user=data.user||data;
    if(user.email!==email||!uuid.test(user.id)||!user.email_confirmed_at)blocked('CREATE_RESPONSE_UNCERTAIN_RECONCILIATION_REQUIRED');
    // Parent durably encrypts the ID before allowing the next creation.
    await onCreated({email,id:user.id});input.accounts[email].id=user.id;users.push(user);created++;
  }
  const final=await inventory();
  if(final.length!==3||QA_EMAILS.some(e=>!final.some(u=>u.email===e&&u.id===input.accounts[e].id&&u.email_confirmed_at)))blocked('FINAL_AUTH_INVENTORY_MISMATCH');
  return {status:'PASS',projectRef:QA_REF,created,reused:3-created,confirmedAccounts:3,mfaChanged:false,appDataWritten:false};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {createInterface}=await import('node:readline');
  const lines=createInterface({input:process.stdin,crlfDelay:Infinity});
  const iterator=lines[Symbol.asyncIterator]();
  let phase='READ_INPUT';
  let shape='';
  try{
    const first=await iterator.next();
    if(first.done||first.value.length>64000)blocked('INPUT_INVALID');
    phase='PARSE_INPUT';
    shape=`_OBJECT_${Number(first.value.trim().startsWith('{'))}_END_${Number(first.value.trim().endsWith('}'))}_NUL_${Number(first.value.includes('\0'))}`;
    const input=JSON.parse(first.value.replace(/^\uFEFF/,''));
    if(input.projectRef!==QA_REF||input.origin!==`https://${QA_REF}.supabase.co`)blocked('WRONG_QA_TARGET');
    // Load the privileged key inside the backend process. It never crosses the
    // PowerShell/Node credential pipe and is never persisted in the DPAPI vault.
    phase='LOAD_CLI_KEY';
    const {execFile}=await import('node:child_process');
    const {promisify}=await import('node:util');
    let keyList;
    try{
      const {stdout}=await promisify(execFile)('supabase',['projects','api-keys','--project-ref',QA_REF,'--output','json'],{windowsHide:true,maxBuffer:64000,timeout:20000});
      keyList=JSON.parse(stdout.replace(/^\uFEFF/,''));
    }catch{blocked('CLI_ADMIN_KEY_UNAVAILABLE_NO_SECRET_OUTPUT');}
    input.adminKey=selectQaAdminKey(keyList);keyList=null;
    phase='AUTH_PROVISION';
    const result=await provisionQaAuth(input,{onCreated:async event=>{
      process.stdout.write(JSON.stringify({type:'created',...event})+'\n');
      // Wait until the parent has atomically encrypted the checkpoint.
      const ack=await iterator.next();
      if(ack.done||JSON.parse(ack.value.replace(/^\uFEFF/,'')).persistedId!==event.id)blocked('DURABLE_CHECKPOINT_ACK_REQUIRED');
    }});
    process.stdout.write(JSON.stringify({type:'result',...result})+'\n');
  }catch(error){const position=String(error?.message||'').match(/position (\d+)/)?.[1]||'UNKNOWN';const code=/^[A-Z][A-Z0-9_]+$/.test(error?.message||'')?error.message:`QA_AUTH_FAILED_${phase}_${String(error?.name||'ERROR').replace(/[^A-Za-z]/g,'').toUpperCase()}${phase==='PARSE_INPUT'?shape+'_POS_'+position:''}`;process.stdout.write(JSON.stringify({type:'failure',code})+'\n');process.exitCode=1;}
  finally{lines.close();process.stdin.destroy();}
}
