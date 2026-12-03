import { createServer } from "node:http";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFile, mkdir, realpath, writeFile } from "node:fs/promises";
import { dirname, extname, resolve, relative, sep, isAbsolute } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import runTrainingContextSuite from "./fixtures/training-context.browser.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const inside = (root, file) => {const rel=relative(root,file);return !isAbsolute(rel)&&rel!==".."&&!rel.startsWith(`..${sep}`);};
const MIME={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8"};
const sha = data=>createHash("sha256").update(data).digest("hex");

export async function fixtureResources() {
  const resources=new Map(),pending=["scripts/fixtures/training-context.html","scripts/fixtures/training-context.js","assets/os/styles.css"];
  const root=await realpath(ROOT);
  while(pending.length){
    const name=pending.pop();if(resources.has(`/${name}`))continue;
    if(!["scripts/fixtures/training-context.html","scripts/fixtures/training-context.js"].includes(name)&&!/^assets\/os\/[\w/.-]+\.(js|css)$/.test(name))throw Error("Fixture dependency outside allowlist");
    const file=await realpath(resolve(ROOT,name));if(!inside(root,file))throw Error("Fixture symlink outside repository");
    const data=await readFile(file);resources.set(`/${name}`,{data,mime:MIME[extname(name)]});
    if(extname(name)===".js")for(const match of data.toString("utf8").matchAll(/(?:\bimport\s*(?:[^;]*?\sfrom\s*)?|\bexport\s+[^;]*?\sfrom\s*)["'](\.[^"']+)["']/g)){
      const dependency=resolve(dirname(file),match[1]);if(!inside(root,dependency))throw Error("Fixture dependency escapes repository");
      pending.push(relative(root,dependency).split(sep).join("/"));
    }
  }
  return resources;
}
export async function startFixtureServer() {
  const resources=await fixtureResources();
  const server=createServer((req,res)=>{
    const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer","X-Frame-Options":"DENY"};
    const deny=status=>res.writeHead(status,headers).end();
    const origin=`http://127.0.0.1:${server.address().port}`;
    if(req.headers.host!==new URL(origin).host||(req.headers.origin&&req.headers.origin!==origin))return deny(403);
    if(!["GET","HEAD"].includes(req.method))return deny(405);
    let path;try{path=decodeURIComponent(String(req.url||"").split("?")[0]);}catch{return deny(400);}
    if(!path.startsWith("/")||/[\\\0%]/.test(path)||path.split("/").includes(".."))return deny(403);
    const asset=resources.get(path);if(!asset)return deny(404);
    res.writeHead(200,{...headers,"Content-Type":asset.mime});res.end(req.method==="HEAD"?undefined:asset.data);
  });
  await new Promise((ok,fail)=>{server.once("error",fail);server.listen(0,"127.0.0.1",ok);});
  return {server,origin:`http://127.0.0.1:${server.address().port}`,resources};
}
export async function installOfflineRouting(context,origin,blocked) {
  await context.route("**/*",route=>{
    if(new URL(route.request().url()).origin===origin)return route.continue();
    blocked.push("external-http");return route.abort("blockedbyclient");
  });
  await context.routeWebSocket("**/*",socket=>{blocked.push("websocket");socket.close();});
}
export async function runLocalTraining({launch,suite=runTrainingContextSuite,onServerStarted=()=>{},artifactDir:givenDir}={}) {
  const artifactDir=resolve(givenDir||process.env.STUDIO_LAS_E2E_ARTIFACT_DIR||resolve(ROOT,"output/playwright/training-t1"));
  await mkdir(artifactDir,{recursive:true});
  const harnessSources=await Promise.all(["scripts/e2e_training_context_local.mjs","scripts/fixtures/training-context.browser.js"].map(async path=>({path,sha256:sha(await readFile(resolve(ROOT,path)))})));
  const {server,origin,resources}=await startFixtureServer();let browser,page;
  const servedSources=[...resources].map(([path,value])=>({path,sha256:sha(value.data)})).sort((a,b)=>a.path.localeCompare(b.path));
  let playwrightVersion="injected-launch",channel=process.env.STUDIO_LAS_E2E_BROWSER_CHANNEL||(process.platform==="win32"?"msedge":undefined);
  try{
    onServerStarted(origin);
    if(!launch){
      const require=createRequire(import.meta.url),moduleName=process.env.STUDIO_LAS_PLAYWRIGHT_MODULE||"playwright";
      const {chromium}=require(moduleName);playwrightVersion=require(`${moduleName}/package.json`).version;
      launch=()=>chromium.launch({headless:true,...(channel?{channel}:{})});
    }
    browser=await launch();
    const context=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:"block"});
    const blocked=[];await installOfflineRouting(context,origin,blocked);
    page=await context.newPage();
    const summary=await suite(page,origin,artifactDir);
    if(blocked.length)throw Error(`Fixture attempted ${blocked.length} forbidden network requests`);
    const result={status:"PASS",playwrightVersion,browserChannel:channel||"chromium",browserVersion:browser.version(),network:{blockedRequests:blocked.length,externalMessages:0,transport:"fictional_in_memory"},servedSources,harnessSources,...summary};
    await writeFile(resolve(artifactDir,"browser-result.json"),JSON.stringify(result,null,2)+"\n");return result;
  }catch(error){
    await page?.screenshot({path:resolve(artifactDir,"browser-failure-view.png"),fullPage:true}).catch(()=>{});
    await writeFile(resolve(artifactDir,"browser-failure.json"),JSON.stringify({status:"FAIL",message:error.message,playwrightVersion,servedSources,harnessSources},null,2)+"\n");throw error;
  }finally{
    try{await browser?.close();}finally{await new Promise((ok,fail)=>{server.close(error=>error?fail(error):ok());server.closeAllConnections();});}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const result=await runLocalTraining();console.log(JSON.stringify({status:result.status,widths:result.widths,playwrightVersion:result.playwrightVersion,artifacts:process.env.STUDIO_LAS_E2E_ARTIFACT_DIR||"output/playwright/training-t1"}));
}
