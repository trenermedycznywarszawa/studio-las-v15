import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";

const source=readFileSync(new URL("./qa_http_boundary_runner.mjs",import.meta.url),"utf8");
const A="a7300000-0000-4000-8000-000000000001", B="b7300000-0000-4000-8000-000000000002";
const jwt=(sub,aal)=>"fixture."+Buffer.from(JSON.stringify({sub,aal,role:"authenticated"})).toString("base64url")+".fixture";

async function fixture(failLogoutSubject=null) {
  const elements=new Map(), attempts=[], navigation=[];
  const element=id=>{
    if(!elements.has(id))elements.set(id,{value:"",disabled:false,textContent:"",handlers:{},addEventListener(type,fn){this.handlers[type]=fn;}});
    return elements.get(id);
  };
  const tokenSub=token=>JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString()).sub;
  let failurePending=!!failLogoutSubject;
  const fetch=async(url,options)=>{
    const u=new URL(url);assert.equal(u.origin,"https://chhwfanicscwmfbdcutt.supabase.co");
    const method=options.method, body=options.body?JSON.parse(options.body):null;
    const token=options.headers.Authorization?.slice(7);
    const claims=token?JSON.parse(Buffer.from(token.split(".")[1],"base64url").toString()):{};
    let status=200,data;
    if(u.pathname==="/auth/v1/token") {
      const sub=body.email==="attention.trainer@example.test"?"trainer":body.email==="qa.client@example.test"?"client-a":"client-b";
      data={access_token:jwt(sub,"aal1")};
    } else if(u.pathname==="/auth/v1/user")data={id:"trainer",factors:[{id:"factor",factor_type:"totp",status:"verified"}]};
    else if(u.pathname.endsWith("/challenge"))data={id:"challenge"};
    else if(u.pathname.endsWith("/verify"))data={access_token:jwt("trainer","aal2")};
    else if(u.pathname==="/auth/v1/logout") {
      assert.equal(method,"POST");assert.equal(u.searchParams.get("scope"),"global");
      attempts.push({sub:tokenSub(token),aal:claims.aal});
      if(failurePending&&claims.sub===failLogoutSubject){status=500;failurePending=false;}else status=204;
    } else if(u.pathname==="/rest/v1/profiles")data=[{id:claims.sub,role:claims.sub==="trainer"?"trainer":"client"}];
    else if(u.pathname==="/rest/v1/clients"&&method==="POST"){status=403;data={code:"42501"};}
    else if(u.pathname==="/rest/v1/clients")data=claims.sub==="trainer"&&claims.aal==="aal2"?[{id:A,name:"TestA QA"},{id:B,name:"TestB QA"}]:[];
    else if(u.pathname==="/rest/v1/client_users")data=method==="PATCH"?[]:[{client_id:claims.sub==="client-a"?A:B,user_id:claims.sub,status:"active"}];
    else if(u.pathname==="/rest/v1/rpc/client_portal_snapshot")data={client:{firstName:claims.sub==="client-a"?"TestA":"TestB"}};
    else throw new Error("Unexpected fixture route: "+u.pathname);
    return {ok:status>=200&&status<300,status,text:async()=>status===204?"":JSON.stringify(data)};
  };
  const window={STUDIO_LAS_CONFIG:{mode:"qa",supabase:{projectRef:"chhwfanicscwmfbdcutt",url:"https://chhwfanicscwmfbdcutt.supabase.co",publishableKey:"sb_publishable_fixture"}},location:{replace:url=>navigation.push(url)}};
  for(const name of ["localStorage","sessionStorage"])Object.defineProperty(window,name,{get(){throw new Error("Credential storage is forbidden");}});
  runInNewContext(source,{document:{getElementById:element},window,location:{hostname:"127.0.0.1"},fetch,atob:s=>Buffer.from(s,"base64").toString("binary")});
  for(const [button,input,value] of [["trainerAal1","trainerPass","fixture-password"],["trainerAal2","trainerCode","123456"],["clientATest","clientAPass","fixture-password"],["clientBTest","clientBPass","fixture-password"]]){
    element(input).value=value;await element(button).handlers.click();assert.equal(element(input).value,"");
  }
  return {element,attempts,navigation};
}

const success=await fixture();
assert.deepEqual(success.attempts,[{sub:"trainer",aal:"aal2"},{sub:"client-a",aal:"aal1"},{sub:"client-b",aal:"aal1"}]);
assert.match(success.element("results").textContent,/PASS · Wylogowanie sesji/);
assert.match(success.element("results").textContent,/PASS · Wynik końcowy: HTTP Auth\/REST: 4\/4/);
await success.element("reset").handlers.click();assert.equal(success.attempts.length,3);assert.deepEqual(success.navigation,["/__qa_security/"]);

const failure=await fixture("client-a");
assert.equal(failure.attempts.length,3,"Other identities must still be signed out after one failure");
assert.match(failure.element("results").textContent,/FAIL · Wylogowanie sesji/);
assert(!failure.element("results").textContent.includes("PASS · Wynik końcowy"));
await failure.element("reset").handlers.click();
assert.deepEqual(failure.attempts.map(x=>x.sub),["trainer","client-a","client-b","client-a"],"Retry only pending logout, without repeating any test");
assert.deepEqual(failure.navigation,["/__qa_security/"]);
console.log("PASS: boundary session cleanup uses global Auth logout, reports failure and retries only pending cleanup; local mocked services only");
