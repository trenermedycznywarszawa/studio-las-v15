import assert from "node:assert/strict";
import { createServer, request } from "node:http";
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { runLocalGuidance, startFixtureServer } from "./e2e_guidance_context_local.mjs";
import suite from "./fixtures/guidance-context.browser.js";

const rawRequest = (origin, path, options = {}) => new Promise((ok, fail) => {
  const url = new URL(origin);
  const req = request({hostname:url.hostname, port:url.port, path, ...options}, res => { res.resume(); res.on("end", () => ok(res.statusCode)); });
  req.on("error", fail); req.end();
});
const {server, origin} = await startFixtureServer();
try {
  assert.equal(await rawRequest(origin,"/scripts/fixtures/guidance-context.html"),200);
  assert.equal(await rawRequest(origin,"/assets/os/ui/client.js"),200);
  for (const path of ["/.env","/.git/config","/studio-las-config.js","/supabase/config.toml","/scripts/e2e_guidance_context_local.mjs","/output/report.json","/assets/os/data.js","/../.env","/%2e%2e/.env","/%252e%252e/.env","/assets%5c..%5c.env"]) {
    assert([403,404].includes(await rawRequest(origin,path)),`Unexpected fixture access: ${path}`);
  }
  assert.equal(await rawRequest(origin,"/scripts/fixtures/guidance-context.html",{method:"POST"}),405);
  assert.equal(await rawRequest(origin,"/scripts/fixtures/guidance-context.html",{headers:{host:"example.test"}}),403);
  assert.equal(await rawRequest(origin,"/scripts/fixtures/guidance-context.html",{headers:{origin:"https://example.test"}}),403);
} finally { await new Promise(ok=>server.close(ok)); }

// Rejected launch and a failing browser.close must both release the listener.
for (const mode of ["launch-rejected","launch-thrown","context-rejected"]) {
  let started;
  await assert.rejects(runLocalGuidance({
    onServerStarted:value=>{started=value;},
    launch:()=>{
      if(mode==="launch-thrown")throw Error(mode);
      if(mode==="launch-rejected")return Promise.reject(Error(mode));
      return {newContext:async()=>{throw Error(mode);},close:async()=>{throw Error("close-rejected");}};
    }
  }));
  await assert.rejects(fetch(started),"Fixture listener leaked after launch/close failure");
}

const {chromium}=createRequire(import.meta.url)("playwright");
const channel=process.env.STUDIO_LAS_E2E_BROWSER_CHANNEL || (process.platform==="win32"?"msedge":undefined);
const launch=()=>chromium.launch({headless:true,...(channel?{channel}:{})});
let sent=0;
const sentinel=createServer((_req,res)=>{sent++;res.end("forbidden network reached");});
sentinel.on("upgrade",(_req,socket)=>{sent++;socket.destroy();});
await new Promise(ok=>sentinel.listen(0,"127.0.0.1",ok));
try {
  const port=sentinel.address().port;
  await assert.rejects(runLocalGuidance({launch,suite:async(page,local)=>{
    await page.goto(local+"/scripts/fixtures/guidance-context.html");
    await page.evaluate(async p=>{
      await fetch(`http://127.0.0.1:${p}/must-not-send`).catch(()=>{});
      await new Promise(ok=>{const ws=new WebSocket(`ws://127.0.0.1:${p}/must-not-connect`);ws.onclose=ok;ws.onerror=ok;setTimeout(ok,2000);});
    },port);
    return {result:"attempted-forbidden-network"};
  }}),/forbidden network requests/);
  assert.equal(sent,0,"Forbidden HTTP/WebSocket was sent before being blocked");
} finally { await new Promise(ok=>sentinel.close(ok)); }

// Preserve Track B negative controls without modifying shared source files.
for (const module of ["client.js","trainer-guidance.js"]) {
  await assert.rejects(runLocalGuidance({launch,suite:async(page,local,artifacts)=>{
    const source=await readFile(new URL(`../assets/os/ui/${module}`,import.meta.url),"utf8");
    await page.route(`${local}/assets/os/ui/${module}`,route=>route.fulfill({contentType:"application/javascript",body:source.replaceAll("preserve-lines","negative-control")}));
    return suite(page,local,artifacts);
  }}),/preserve-lines|pre-wrap/,`Suite missed loss of line breaks in ${module}`);
}
console.log("GUIDANCE_RUNNER_SECURITY_PASS: allowlist, traversal/host/method denials, failed-launch cleanup, HTTP/WebSocket not sent, both line-break negative controls");
