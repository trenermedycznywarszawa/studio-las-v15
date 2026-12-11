import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {runLocalTraining} from "./e2e_training_context_local.mjs";

async function setup(page) {
 await page.evaluate(async () => {
  const {libraryReviewPanel} = await import("/assets/os/ui/training-library-review.js");
  const rows = Array.from({length:800}, (_,i) => ({
   id:`exercise-${String(i).padStart(4,"0")}`, catalogId:`synthetic-${i}`,
   name:i===701?"Wiosłowanie długie — FIKCJA":`Ćwiczenie ${String(i).padStart(4,"0")} — FIKCJA`,
   nameEn:i===701?"Long row":`Exercise ${i}`, reviewQueueRank:i>=770?i-769:null,
   instruction:`Instrukcja syntetyczna ${i}`, instructionUrls:[], cues:[], loadUnits:["kg"],
   textReviewStatus:"draft_needs_trainer_review",videoReviewStatus:"not_reviewed",rightsStatus:"unconfirmed",
   contentRevision:1,contentSha256:`synthetic-hash-${i}`, approvedVideoUrl:null
  }));
  const state={rows,requests:[],writes:[],pending:new Map(),notifications:[],deny:false,holdWrite:false,outcome:null};
  const catalog = args => {
   const search=(args.search || "").toLocaleLowerCase("pl");
   // Synthetic server projection, not a production search implementation.
   const selected=rows.filter(r=>(!args.onlyQueue || r.reviewQueueRank!==null) &&
    (!search || r.name.toLocaleLowerCase("pl").includes(search) || r.nameEn.toLocaleLowerCase("pl").includes(search)))
    .sort((a,b)=>(a.reviewQueueRank??99999)-(b.reviewQueueRank??99999)||a.name.localeCompare(b.name));
   return {items:structuredClone(selected.slice(args.offset,args.offset+args.limit)),total:800,queueTotal:30,reviewedTextTotal:0,reviewedMediaTotal:0};
  };
  const api={exerciseLibraryCatalog:args=>{
   state.requests.push(structuredClone(args));
   if(String(args.search).startsWith("slow"))return new Promise((ok,fail)=>state.pending.set(args.search,{ok,fail}));
   return Promise.resolve(catalog(args));
  },qualifyExerciseText:async args=>{
   if(state.deny)throw Object.assign(Error("Brak dostępu trenera"),{status:403});
   state.writes.push({kind:"text",...args});const row=rows.find(r=>r.id===args.exerciseId);
   if(args.expectedHash!==row.contentSha256)throw Error("Stale hash");
   if(state.holdWrite)await new Promise(ok=>{state.releaseWrite=ok;});
   const outcome=state.outcome;state.outcome=null;
   if(outcome==="uncertain")throw TypeError("FIKCJA lost response");
   row.instruction=args.clientInstruction;row.textReviewStatus=args.decision;
   if(outcome==="confirmed")throw Object.assign(Error("FIKCJA saved, refresh failed"),{writeConfirmed:true});
   return structuredClone(row);
  },qualifyExerciseMedia:async args=>{
   if(state.deny)throw Object.assign(Error("Brak dostępu trenera"),{status:403});
   state.writes.push({kind:"media",...args});const row=rows.find(r=>r.id===args.exerciseId);
   if(args.expectedRevision!==row.contentRevision || args.rightsStatus!=="confirmed" || !args.videoUrl.startsWith("https://"))throw Error("Denied qualification");
   Object.assign(row,{videoReviewStatus:args.videoDecision,rightsStatus:args.rightsStatus,approvedVideoUrl:args.videoUrl});return structuredClone(row);
  }};
  document.querySelector("#app").replaceChildren(libraryReviewPanel(api,row=>state.notifications.push(row.id)));
  window.libraryFixture={state,catalog};
 });
}
const cards=page=>page.locator(".training-library-item");
const next=page=>page.getByRole("button",{name:"Następna strona",exact:true});
const prev=page=>page.getByRole("button",{name:"Poprzednia strona",exact:true});
const waitPage=(page,n)=>page.getByText(new RegExp(`^Strona ${n} ·`)).waitFor();
const search=async(page,text)=>{await page.locator('input[type="search"]').fill(text);await page.locator('input[type="search"]').press("Enter");};
async function guardRegression(page) {
 const card=cards(page).first(), other=cards(page).nth(1);
 const approve=()=>card.getByRole("button",{name:"Zatwierdź wersję tekstu",exact:true});
 const refresh=()=>page.getByRole("button",{name:"Odśwież katalog",exact:true}).click();
 const count=()=>page.evaluate(()=>libraryFixture.state.requests.length);
 const answer=async(action,accept=false,pattern=/Masz niezapisane zmiany/)=>{
  const response=page.waitForEvent("dialog").then(async d=>{const message=d.message();await (accept?d.accept():d.dismiss());return message;});
  await action();assert.match(await response,pattern);
 };
 await card.locator("summary").click();await card.locator("textarea").fill("Szkic chroniony — FIKCJA");
 const requests=await count();
 await answer(()=>prev(page).click());await waitPage(page,2);
 assert.equal(await card.locator("textarea").inputValue(),"Szkic chroniony — FIKCJA");
 await answer(()=>page.locator('input[type="search"]').fill("Long row"));
 assert.equal(await page.locator('input[type="search"]').inputValue(),"");
 await answer(()=>page.locator('input[type="checkbox"]').click());
 assert.equal(await page.locator('input[type="checkbox"]').isChecked(),false);
 assert.equal(await count(),requests);
 await answer(()=>next(page).click(),true);await waitPage(page,3);
 assert.equal(await page.evaluate(()=>libraryFixture.state.writes.length),0);
 await prev(page).click();await waitPage(page,2);
 // The saved text must not acknowledge unsaved media or another card's text.
 await card.locator("textarea").fill("Wysyłana instrukcja — FIKCJA");
 await card.locator('input[type="url"]').fill("https://example.invalid/unsaved-media");
 await other.locator("summary").click();await other.locator("textarea").fill("Drugi szkic — FIKCJA");
 await page.evaluate(()=>{libraryFixture.state.holdWrite=true;});
 const beforeSave=await count();await approve().click();
 await page.waitForFunction(()=>typeof libraryFixture.state.releaseWrite==="function");
 assert.equal(await card.locator("textarea").isDisabled(),true);assert.equal(await approve().isDisabled(),true);
 await next(page).click();await prev(page).click();await refresh();
 await page.locator('input[type="search"]').fill("Long row");
 await page.locator('input[type="checkbox"]').click();
 assert.equal(await page.locator('input[type="search"]').inputValue(),"");
 assert.equal(await page.locator('input[type="checkbox"]').isChecked(),false);
 assert.equal(await count(),beforeSave);await waitPage(page,2);
 assert.equal(await page.getByText(/^Zapisano kwalifikację/).count(),0);
 await answer(()=>page.evaluate(()=>{libraryFixture.state.holdWrite=false;libraryFixture.state.releaseWrite();}));
 await page.getByText("Zapisano kwalifikację tekstu (reviewed).",{exact:true}).waitFor();
 assert.equal(await card.locator("textarea").inputValue(),"Wysyłana instrukcja — FIKCJA");
 assert.equal(await card.locator('input[type="url"]').inputValue(),"https://example.invalid/unsaved-media");
 assert.equal(await other.locator("textarea").inputValue(),"Drugi szkic — FIKCJA");
 await answer(()=>next(page).click());await answer(()=>next(page).click(),true);await waitPage(page,3);
 await prev(page).click();await waitPage(page,2);
 // Lost response: retain draft, prevent repeat writes, and require an uncertainty warning.
 await card.locator("textarea").fill("Niepewny zapis — FIKCJA");
 await page.evaluate(()=>{libraryFixture.state.outcome="uncertain";});await approve().click();
 await page.getByText(/^Nie potwierdzono wyniku zapisu/).waitFor();
 const attempts=await page.evaluate(()=>libraryFixture.state.writes.length);
 assert.equal(await approve().isDisabled(),true);
 await approve().evaluate(button=>button.click());
 assert.equal(await page.evaluate(()=>libraryFixture.state.writes.length),attempts);
 await answer(()=>next(page).click(),false,/Nie potwierdzono wyniku wysłanego zapisu/);
 assert.equal(await card.locator("textarea").inputValue(),"Niepewny zapis — FIKCJA");
 await answer(refresh,true,/Nie potwierdzono wyniku wysłanego zapisu/);await waitPage(page,1);
 await next(page).click();await waitPage(page,2);
 // A known confirmed write has a different message and cannot be submitted again.
 await card.locator("textarea").fill("Potwierdzony zapis — FIKCJA");
 await page.evaluate(()=>{libraryFixture.state.outcome="confirmed";});await approve().click();
 await page.getByText(/^Zapis potwierdzony, ale odświeżenie/).waitFor();
 assert.equal(await approve().isDisabled(),true);await refresh();await waitPage(page,1);
 await next(page).click();await waitPage(page,2);
 assert.equal(await card.locator("textarea").inputValue(),"Potwierdzony zapis — FIKCJA");
 assert.equal(await approve().isEnabled(),true);await card.locator("summary").click();
 return {cancelRetainsDraft:true,explicitDiscardNavigates:true,savingBlocksNavigation:true,independentFormDraftsRetained:true,uncertainWriteRetainedAndRetryBlocked:true,confirmedWriteDistinguished:true};
}
async function suite(page,origin,artifactDir) {
 const errors=[],results=[];page.on("pageerror",e=>errors.push(e.message));
 await page.route(origin+"/__library_paging__",route=>route.fulfill({contentType:"text/html",body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/os/styles.css"><main id="app"></main>'}));
 for(const width of [1440,390]){
  await page.setViewportSize({width,height:900});await page.goto(origin+"/__library_paging__");await setup(page);
  await page.locator("summary").first().click();await waitPage(page,1);
  assert.equal(await cards(page).count(),30);assert.equal(await next(page).isEnabled(),false);
  assert.match(await cards(page).first().locator("strong").innerText(),/0770/);
  await page.locator('input[type="checkbox"]').uncheck();await waitPage(page,1);
  const names=[];
  for(let n=1;n<=14;n++){
   await waitPage(page,n);names.push(...await cards(page).locator(".training-item-head strong").allTextContents());
   assert.equal(await cards(page).count(),n===14?20:60);
   if(n<14)await next(page).click();
  }
  assert.equal(new Set(names).size,800);assert.equal(names.length,800);assert.equal(await next(page).isEnabled(),false);
  await prev(page).click();await waitPage(page,13);
  await search(page,"wiosłowanie");await waitPage(page,1);assert.equal(await cards(page).count(),1);
  assert.match(await cards(page).innerText(),/Long row/);assert.equal(await next(page).isEnabled(),false);
  await search(page,"Long row");await waitPage(page,1);assert.equal(await cards(page).count(),1);
  await page.locator('input[type="checkbox"]').check();await page.getByText("Brak pasujących rekordów w tym widoku.",{exact:true}).waitFor();
  await page.locator('input[type="checkbox"]').uncheck();await waitPage(page,1);
  await cards(page).locator("summary").click();
  await page.evaluate(()=>{window.staleQualification=[...document.querySelectorAll("button")].find(b=>b.textContent==="Zatwierdź wersję tekstu");});
  await search(page,"slow-old");await page.getByText("Wczytuję katalog ćwiczeń…",{exact:true}).waitFor();
  assert.equal(await next(page).isEnabled(),false);assert.equal(await prev(page).isEnabled(),false);
  await page.evaluate(()=>window.staleQualification.click());assert.equal(await page.evaluate(()=>libraryFixture.state.writes.length),0);
  await search(page,"Ćwiczenie 0001");await waitPage(page,1);
  await page.evaluate(()=>libraryFixture.state.pending.get("slow-old").ok({items:[libraryFixture.state.rows[701]],total:800}));
  await page.waitForTimeout(20);assert.match(await cards(page).innerText(),/0001/);assert.doesNotMatch(await cards(page).innerText(),/Long row/);
  await search(page,"slow-error");await search(page,"Ćwiczenie 0002");await waitPage(page,1);
  await page.evaluate(()=>libraryFixture.state.pending.get("slow-error").fail(Error("Stale error must not render")));
  await page.waitForTimeout(20);assert.match(await cards(page).innerText(),/0002/);assert.equal(await page.getByText("Stale error must not render",{exact:true}).count(),0);
  await search(page,"");await waitPage(page,1);await next(page).click();await waitPage(page,2);
  const guards=await guardRegression(page), baselineWrites=await page.evaluate(()=>libraryFixture.state.writes.length);
  const card=cards(page).first(),name=await card.locator("strong").innerText();await card.locator("summary").click();
  await card.locator("textarea").fill("Nowa instrukcja — FIKCJA");await card.getByRole("button",{name:"Zatwierdź wersję tekstu",exact:true}).click();await waitPage(page,2);
  assert.equal(await cards(page).first().locator("strong").innerText(),name);
  await cards(page).first().getByRole("button",{name:"Zatwierdź wideo i prawa",exact:true}).waitFor();
  await cards(page).first().locator('input[type="url"]').fill("https://example.invalid/synthetic-approved-video");
  await cards(page).first().getByRole("button",{name:"Zatwierdź wideo i prawa",exact:true}).click();await waitPage(page,2);
  const writes=await page.evaluate(()=>structuredClone(libraryFixture.state.writes));assert.equal(writes.length,baselineWrites+2);assert.equal(writes.at(-2).exerciseId,writes.at(-1).exerciseId);
  await page.evaluate(()=>{libraryFixture.state.deny=true;});
  await cards(page).first().getByRole("button",{name:"Wycofaj do szkicu",exact:true}).click();await page.getByText("Brak dostępu trenera",{exact:true}).waitFor();
  assert.equal(await page.evaluate(()=>libraryFixture.state.writes.length),baselineWrites+2);
  await cards(page).first().locator("summary").click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:resolve(artifactDir,`library-${width}.png`),fullPage:true});
  const requests=await page.evaluate(()=>structuredClone(libraryFixture.state.requests));assert(requests.every(r=>r.limit===61));assert(requests.some(r=>r.offset===780));
  // Removing the view while a request is pending must never revive the old view.
  await search(page,"slow-detached");await page.evaluate(()=>{document.querySelector("#app").replaceChildren();libraryFixture.state.pending.get("slow-detached").ok({items:[libraryFixture.state.rows[0]]});});
  await page.waitForTimeout(20);assert.equal(await cards(page).count(),0);
  results.push({width,status:"PASS",uniqueRecords:800,pages:14,queue:30,serverSearchPLandEN:true,qualificationTargetPreserved:true,staleResponsesAndWritesBlocked:true,...guards});
 }
 assert.deepEqual(errors,[]);await writeFile(resolve(artifactDir,"library-paging-results.json"),JSON.stringify({results,errors,scope:"Real frontend and existing API shape; synthetic server projection, NOT real SQL/Auth acceptance"},null,2));
 return {results,pageErrors:errors};
}
const result=await runLocalTraining({suite,artifactDir:resolve(process.env.STUDIO_LAS_E2E_ARTIFACT_DIR || "output/library-paging")});
console.log(JSON.stringify({status:result.status,results:result.results,network:result.network}));
