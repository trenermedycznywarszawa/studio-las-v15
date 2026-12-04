// Automate the existing four-stage tester; do not copy its security assertions.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {assertE2eSafetyGate} from './e2e_safety_gate.mjs';
import {freshTotpCode} from './e2e_trainer_attention_staging.mjs';
assertE2eSafetyGate(process.env);
assert.equal(process.env.STUDIO_LAS_E2E_PROJECT_REF,'chhwfanicscwmfbdcutt');
const {chromium}=await import('playwright');
const dir=process.env.STUDIO_LAS_E2E_ARTIFACT_DIR;
await mkdir(dir,{recursive:true});
const browser=await chromium.launch();
let result='NOT COMPLETED';
let page, stage='browser';
try{
 page=await browser.newPage();
 stage='trainer AAL1';
 await page.goto(new URL('/__qa_security/',process.env.STUDIO_LAS_E2E_URL).href);
 await page.locator('#trainerPass').fill(process.env.STUDIO_LAS_QA_PASSWORD);
 await page.locator('#trainerAal1').click();
 await page.locator('#results').filter({hasText:'PASS · Trener AAL1'}).waitFor();
 stage='trainer AAL2';
 await page.locator('#trainerCode').fill(await freshTotpCode(process.env.STUDIO_LAS_QA_TOTP_SECRET));
 await page.locator('#trainerAal2').click();
 await page.locator('#results').filter({hasText:'PASS · Trener AAL2'}).waitFor();
 stage='client A';
 await page.locator('#clientAPass').fill(process.env.STUDIO_LAS_ATTENTION_CLIENT_PASSWORD);
 await page.locator('#clientATest').click();
 await page.locator('#results').filter({hasText:'PASS · Klient A'}).waitFor();
 stage='client B';
 await page.locator('#clientBPass').fill(process.env.STUDIO_LAS_QA_FOREIGN_PASSWORD);
 await page.locator('#clientBTest').click();
 await page.locator('#results').filter({hasText:'HTTP Auth/REST: 4/4; sesje Auth wylogowane'}).waitFor();
 result=await page.locator('#results').innerText();
 assert(!result.includes('FAIL'));
 await page.screenshot({path:`${dir}/rls-aal2-result.png`,fullPage:true});
 await writeFile(`${dir}/rls-aal2-result.txt`,result+'\n');
 await writeFile(`${dir}/rls-aal2.json`,JSON.stringify({projectRef:process.env.STUDIO_LAS_E2E_PROJECT_REF,status:'PASS',stages:4,signedJwt:true,automaticTotp:true,existingBrowserTester:true},null,2));
 console.log('QA_BROWSER_BOUNDARY_4_OF_4_PASS');
}catch(error){
 await writeFile(`${dir}/rls-aal2-failure.json`,JSON.stringify({status:'FAIL',stage,errorType:error.name,testerResult:await page?.locator('#results').innerText().catch(()=>null)},null,2));
 throw Error('QA_BOUNDARY_FAILED_SEE_SANITIZED_ARTIFACT');
}finally{await browser.close();}
