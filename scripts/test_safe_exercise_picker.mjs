import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {runLocalTraining} from './e2e_training_context_local.mjs';
const out=path.dirname(fileURLToPath(import.meta.url));
async function setup(page){
  await page.evaluate(async()=>{
    const {trainingEditor}=await import('/assets/os/ui/training-editor.js');
    const exercise=(id,extra={})=>({id,name:'Wiosłowanie — wariant '+id,name_en:'Row '+id,client_name:'Wiosłowanie',equipment:id==='seated'?'guma':'wyciąg',quality_status:'reviewed',text_review_status:'reviewed',client_instruction:'Zatwierdzona instrukcja '+id,video_review_status:'reviewed',rights_status:'confirmed',approved_video_url:'https://example.test/approved-'+id,video_url:'https://example.test/legacy-NEVER-SHOW',...extra});
    const data={catalog:[exercise('seated'),exercise('standing')],requests:[],pending:new Map(),saved:[]};
    const api={exercises:phrase=>{data.requests.push(phrase);return phrase==='wiosło'?Promise.resolve(structuredClone(data.catalog)):new Promise((resolve,reject)=>data.pending.set(phrase,{resolve,reject}));},saveDraft:async(id,revision,payload)=>data.saved.push(structuredClone({id,revision,payload}))};
    document.querySelector('#app').replaceChildren(trainingEditor({plan:{id:'draft-synthetic',status:'draft',content_revision:3,training_units:[{id:'home',label:'Trening domowy',form:'practice',when:'Według ustaleń',setting:'home',executionContext:'independent'}]},items:[]},api,async()=>{}));
    window.picker={data,exercise,resolve:(phrase,rows)=>data.pending.get(phrase).resolve(structuredClone(rows)),reject:phrase=>data.pending.get(phrase).reject(Error('synthetic old error'))};
  });
}
const mainPicker=page=>page.locator('.training-unit-editor > .training-exercise-picker');
async function search(picker,phrase,label='Wyszukaj w bibliotece'){
  await picker.locator('input[type=search]').fill(phrase);await picker.getByRole('button',{name:label,exact:true}).click();
}
async function suite(page,origin,artifactDir){
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/__exercise_picker__',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/os/styles.css"><main id="app"></main>'}));
  const results=[];
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
    await page.setViewportSize(viewport);await page.goto(origin+'/__exercise_picker__');await setup(page);
    const picker=mainPicker(page);
    await search(picker,'wiosło');
    const standing=picker.locator('[data-exercise-id=standing]'),seated=picker.locator('[data-exercise-id=seated]');
    await standing.waitFor();assert.match(await standing.innerText(),/Sprzęt: wyciąg.*Nazwa katalogowa: Wiosłowanie — wariant standing/);
    assert.match(await seated.innerText(),/Sprzęt: guma/);
    assert.equal(await standing.locator('details').evaluate(el=>el.open),false);
    await standing.getByText('Podgląd instrukcji i materiału',{exact:true}).click();
    await standing.getByText('Zatwierdzona instrukcja standing',{exact:true}).waitFor();
    assert.equal(await standing.getByRole('link',{name:'Zatwierdzony materiał'}).getAttribute('href'),'https://example.test/approved-standing');
    await standing.getByRole('link',{name:'Zatwierdzony materiał'}).scrollIntoViewIfNeeded();
    assert.equal(await page.locator('.training-item-editor').count(),0,'Preview must not add anything');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.screenshot({path:artifactDir+`/picker-${viewport.width}.png`,fullPage:true});
    await standing.getByRole('button',{name:'Wiosłowanie',exact:true}).click();
    assert.equal(await seated.locator('details').evaluate(el=>el.open),false);
    await seated.getByRole('button',{name:'Wiosłowanie',exact:true}).click();
    const cards=page.locator('.training-item-editor');assert.equal(await cards.count(),2);
    for(let i=0;i<2;i++){
      await cards.nth(i).getByLabel('Indywidualna wskazówka i cel',{exact:true}).fill('Syntetyczny cel');
      await cards.nth(i).getByLabel('Uzgodniona granica ograniczenia lub przerwania',{exact:true}).fill('Syntetyczna granica');
    }
    const substitute=cards.first().getByRole('group',{name:'Wariant zastępczy — opcjonalny',exact:true});
    const subPicker=substitute.locator('.training-exercise-picker');
    await search(subPicker,'zamiennik','Znajdź ćwiczenie zastępcze');
    await page.evaluate(()=>picker.resolve('zamiennik',[picker.exercise('replacement',{client_name:'Wiosłowanie zastępcze'})]));
    await subPicker.getByRole('button',{name:'Wiosłowanie zastępcze',exact:true}).click();
    await substitute.getByLabel('Granica wariantu',{exact:true}).fill('Granica zamiennika');
    await page.getByRole('button',{name:'Zapisz jednostki w szkicu',exact:true}).click();
    await page.waitForFunction(()=>picker.data.saved.length===1);
    const saved=await page.evaluate(()=>picker.data.saved[0]);
    assert.deepEqual(saved.payload.items.map(i=>i.exerciseId),['standing','seated']);
    assert.equal(saved.payload.items[0].trainingSpec.variants.substitute.exerciseId,'replacement');
    assert.equal(saved.payload.items[0].trainingSpec.variants.substitute.instruction,'Zatwierdzona instrukcja replacement');
    assert.ok(saved.payload.items.every(i=>i.useVideo===false),'Preview must not automatically attach video');
    results.push({test:'A',viewport,status:'PASS',exerciseIds:['standing','seated'],substituteId:'replacement',previewOptional:true,explicitVideoChoicePreserved:true});

    await setup(page);const race=mainPicker(page);
    await search(race,'wiosło');const stale=await race.locator('[data-exercise-id=seated] button').elementHandle();
    await search(race,'old');
    assert.match(await race.getByRole('status').innerText(),/Wyszukuję/);
    assert.equal(await race.locator('.training-search-results').getAttribute('aria-busy'),'true');
    await race.locator('input').fill('new');assert.equal(await race.locator('[data-exercise-id]').count(),0);
    await stale.evaluate(el=>el.click());assert.equal(await page.locator('.training-item-editor').count(),0);
    await race.getByRole('button',{name:'Wyszukaj w bibliotece',exact:true}).click();
    await page.evaluate(()=>picker.resolve('new',[
      picker.exercise('new',{client_name:'Nowe ćwiczenie'}),
      picker.exercise('draft-text',{text_review_status:'draft_needs_trainer_review',client_instruction:'DRAFT-SHOULD-NOT-APPEAR'}),
      picker.exercise('draft-quality',{quality_status:'draft',client_instruction:'UNQUALIFIED-SHOULD-NOT-APPEAR'}),
      picker.exercise('unreviewed-video',{video_review_status:'not_reviewed'}),
      picker.exercise('no-rights',{rights_status:'unconfirmed'}),
      picker.exercise('unsafe-url',{approved_video_url:'javascript:alert(1)'}),
      picker.exercise('http-url',{approved_video_url:'http://example.test/unsafe'}),
      picker.exercise('legacy-only',{approved_video_url:null})
    ]));
    await race.locator('[data-exercise-id=new]').waitFor();
    await page.evaluate(()=>picker.resolve('old',[picker.exercise('OLD-RESULT')]));
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    assert.equal(await race.locator('[data-exercise-id=OLD-RESULT]').count(),0);
    assert.equal(await race.locator('[data-exercise-id]').count(),8,'Rows are not filtered locally');
    assert.equal(await race.locator('[data-exercise-id=draft-text] button').isDisabled(),true);
    assert.equal(await race.locator('[data-exercise-id=draft-quality] button').isDisabled(),true);
    assert.doesNotMatch(await race.textContent(),/DRAFT-SHOULD-NOT-APPEAR|UNQUALIFIED-SHOULD-NOT-APPEAR/);
    assert.deepEqual(await race.locator('a').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),['https://example.test/approved-new']);
    await search(race,'error-old');await search(race,'latest');
    await page.evaluate(()=>picker.resolve('latest',[picker.exercise('latest',{client_name:'Najnowsze ćwiczenie'})]));
    await race.locator('[data-exercise-id=latest]').waitFor();await page.evaluate(()=>picker.reject('error-old'));
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    await race.getByRole('button',{name:'Najnowsze ćwiczenie',exact:true}).click();
    assert.equal(await page.locator('.training-item-editor').count(),1);
    assert.doesNotMatch(await race.getByRole('status').innerText(),/Nie udało/);
    // The replacement search uses the same stale-selection guard.
    const replacement=page.getByRole('group',{name:'Wariant zastępczy — opcjonalny',exact:true}).locator('.training-exercise-picker');
    await search(replacement,'sub-old','Znajdź ćwiczenie zastępcze');await search(replacement,'sub-new','Znajdź ćwiczenie zastępcze');
    await page.evaluate(()=>picker.resolve('sub-new',[picker.exercise('sub-new',{client_name:'Nowy zamiennik'})]));
    await replacement.getByRole('button',{name:'Nowy zamiennik',exact:true}).click();
    await page.evaluate(()=>picker.resolve('sub-old',[picker.exercise('sub-old',{client_name:'Stary zamiennik'})]));
    await page.evaluate(()=>new Promise(requestAnimationFrame));
    assert.equal(await replacement.getByRole('button',{name:'Stary zamiennik',exact:true}).count(),0);
    await page.getByText(/Wybrany zamiennik: Nowy zamiennik/).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    results.push({test:'B',viewport,status:'PASS',loadingState:true,oldSelectionsBlocked:true,outOfOrderSuccessAndErrorIgnored:true,replacementRace:'PASS',unqualifiedTextAndMediaHidden:true,noClientSideResultFilters:true});
  }
  assert.deepEqual(errors,[]);
  await writeFile(artifactDir+'/picker-results.json',JSON.stringify({results,pageErrors:errors,scope:'Real frontend/editor events in Edge; controlled synthetic API responses. No backend/Auth/Storage test.'},null,2));
  return {results,pageErrors:errors};
}
const result=await runLocalTraining({suite,artifactDir:path.resolve(process.env.STUDIO_LAS_E2E_ARTIFACT_DIR || out+'/../output/safe-release/exercise-picker')});
console.log(JSON.stringify({status:result.status,results:result.results,network:result.network}));
