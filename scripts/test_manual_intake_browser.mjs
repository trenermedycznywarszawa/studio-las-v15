import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {readFile, mkdir, writeFile} from "node:fs/promises";
import {resolve} from "node:path";
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.STUDIO_LAS_PLAYWRIGHT_MODULE || "playwright");
const out=resolve("output/intake-closure-20261203/browser");
await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:"msedge",headless:true});
const results=[];
try {
  for (const width of [390,1440]) {
    const page=await browser.newPage({viewport:{width,height:900}});
    const errors=[];
    page.on("pageerror",error=>errors.push(String(error)));
    await page.route("**/*",async route=>{
      const u=new URL(route.request().url());
      if(u.origin!=="http://127.0.0.1:19878") {errors.push("external request");return route.abort();}
      if(u.pathname==="/")return route.fulfill({contentType:"text/html",body:'<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/assets/os/styles.css"><main id="workspace"></main>'});
      if(!/^\/assets\/os\/[\w/.-]+\.(js|css)$/.test(u.pathname))return route.abort();
      return route.fulfill({contentType:u.pathname.endsWith(".js")?"text/javascript":"text/css",body:await readFile(resolve("."+u.pathname))});
    });
    await page.goto("http://127.0.0.1:19878");
    await page.evaluate(async()=>{
      const {InquiryController}=await import("/assets/os/inquiries-controller.js");
      const calls=[]; window.calls=calls;
      let enabled=false;
      const auth={request:async(path,options)=>{
        if(path.endsWith("manual_inquiry_capability"))return {enabled};
        if(path.endsWith("create_trainer_inquiry")){
          calls.push(options.body);
          if(calls.length===1)throw new TypeError("synthetic lost receipt");
          return {inquiryId:"fixture",alreadySaved:true};
        }
        if(path.startsWith("/rest/v1/inquiries?"))return [];
        throw Error("Unexpected request");
      }};
      const controller=new InquiryController({supabaseUrl:"http://127.0.0.1:19878"},auth);
      const root=document.querySelector("main");
      function redraw(){root.replaceChildren();controller.render(root,{rerender:redraw,onError:e=>{throw e;}});}
      await controller.refresh();redraw();
      window.enableFixture=async()=>{enabled=true;await controller.refresh();redraw();};
    });
    await page.getByText("Zapis kontaktu przez trenera czeka", {exact:false}).waitFor();
    assert.equal(await page.getByText("Dodaj pierwszy kontakt").count(),0);
    await page.evaluate(()=>window.enableFixture());
    await page.getByText("Dodaj pierwszy kontakt").click();
    await page.getByLabel("Jak zwracać się do osoby?").fill("Test syntetyczny");
    await page.getByLabel("Skąd zgłoszenie?").selectOption("in_person");
    await page.getByLabel("E-mail",{exact:true}).fill("synthetic@example.invalid");
    await page.getByLabel("Powód kontaktu w słowach osoby, zapisany przez trenera").fill("Spacer");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.screenshot({path:resolve(out,width+".png"),fullPage:true});
    await page.getByRole("button",{name:"Zapisz kontakt"}).click();
    await page.getByRole("button",{name:"Ponów ten sam zapis"}).click();
    await page.getByText("Zapisano kontakt.",{exact:true}).waitFor();
    const calls=await page.evaluate(()=>window.calls);
    assert.equal(calls.length,2);
    assert.deepEqual(calls[0],calls[1]);
    assert.deepEqual(errors,[]);
    results.push({width,gate:true,emailOnly:true,stableRetry:true,overflow:false});
    await page.close();
  }
} finally {await browser.close();}
await writeFile(resolve(out,"result.json"),JSON.stringify(results,null,2));
console.log(JSON.stringify(results));
