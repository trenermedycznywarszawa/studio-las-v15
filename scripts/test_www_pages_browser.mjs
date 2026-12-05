// Local WWW acceptance only. All remote requests are blocked or mocked before transport.
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const moduleName=process.env.PLAYWRIGHT_MODULE;
const {chromium}=await import(moduleName?pathToFileURL(moduleName).href:'playwright');
const base=process.env.WWW_PREVIEW_URL||'http://127.0.0.1:8806/studio-las-v15/';
const allowlist=JSON.parse(await readFile(new URL('../config/www-pages-allowlist.json',import.meta.url),'utf8'));
let localHttpFiles=0;
for(const row of [...allowlist.files,...Object.entries(allowlist.generated).map(([path,value])=>({path,outputSha256:createHash('sha256').update(value).digest('hex')}))]){
 const response=await fetch(new URL(row.path,base),{headers:{Connection:'close'}});const bytes=Buffer.from(await response.arrayBuffer());
 if(response.status!==200||createHash('sha256').update(bytes).digest('hex')!==row.outputSha256)throw new Error('HTTP/hash mismatch: '+row.path);localHttpFiles++;
}
const forbidden=['studio-las-os.html','studio-management-os-3.0.html','studio-las-config.js','ankieta-pelna.html','assets/os/app.js','tools/client-access-admin.html','docs/constitution/README.md','supabase/config.toml','.git/config','netlify.toml'];
for(const path of forbidden){const response=await fetch(new URL(path,base),{headers:{Connection:'close'}});if(response.status!==404)throw new Error('Forbidden path available: '+path);}
const ingress='https://ufcumhbnuyernuwepcij.supabase.co/functions/v1/public-inquiry-ingress';
const browser=await chromium.launch({headless:true,...(process.env.WWW_BROWSER_EXECUTABLE?{executablePath:process.env.WWW_BROWSER_EXECUTABLE}:{})});
const context=await browser.newContext();
const external=new Set();let mockedSubmissions=0;const localFailures=[];const pageErrors=[];
await context.route('**/*',async route=>{
 const req=route.request(),url=req.url();
 if(url.startsWith(base)){return route.continue();}
 if(url===ingress&&req.method()==='OPTIONS')return route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':new URL(base).origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type'}});
 if(url===ingress&&req.method()==='POST'){
  const body=req.postDataJSON();
  if(body.name!=='WWW Synthetic Check'||body.email!=='www-check@example.test')throw new Error('Unexpected non-synthetic fixture');
  mockedSubmissions++;return route.fulfill({status:202,headers:{'Access-Control-Allow-Origin':new URL(base).origin},contentType:'application/json',body:'{"ok":true}'});
 }
 external.add(new URL(url).hostname);return route.abort('blockedbyclient');
});
const page=await context.newPage();
page.on('pageerror',e=>pageErrors.push(e.message));
page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)localFailures.push({url:r.url(),status:r.status()});});
const pages=['index.html','ankieta-kontakt.html','blog.html','metoda-i-pakiety.html','dla-kogo.html','oferta.html','o-mnie.html','trening-po-leczeniu-onkologicznym.html','nowa.html','v2.html','blog/post-urazy-na-nartach.html','blog/post-dlaczego-trening-300.html'];
try{
 for(const name of pages){
  const response=await page.goto(new URL(name,base).href,{waitUntil:"domcontentloaded"});await page.waitForLoadState('networkidle');
  if(response.status()!==200||!(await page.title()).trim())throw new Error('Page unavailable: '+name);
 }
 await page.goto(new URL('ankieta-kontakt.html',base).href,{waitUntil:'domcontentloaded'});await page.waitForLoadState('networkidle');
 await page.locator('#imie').fill('WWW Synthetic Check');await page.locator('#telefon').fill('000000000');await page.locator('#email').fill('www-check@example.test');
 await page.locator('#pora').selectOption({index:1});await page.locator('#mainForm input[type=radio]').first().check();await page.locator('#zgoda').check();
 await page.locator('#mainForm button[type="submit"]').click();await page.locator('#formSuccess').waitFor({state:'visible'});
 if(mockedSubmissions!==1||localFailures.length||pageErrors.length)throw new Error(JSON.stringify({mockedSubmissions,localFailures,pageErrors}));
 const result={status:'PASS',browserPages:pages.length,localHttpFiles,forbiddenHttp404:forbidden.length,syntheticForm:'PASS - intercepted locally before transport',mockedSubmissions,productionRequestsSent:0,externalHostsBlocked:[...external].sort(),localFailures,pageErrors};
 await writeFile(process.env.WWW_BROWSER_RESULT||'www-browser-result.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await context.close();await browser.close();}
