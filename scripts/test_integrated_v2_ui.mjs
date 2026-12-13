import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {runV2Boundaries} from './test_integrated_v2_boundaries.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const out=path.resolve(process.argv[2] || '../evidence/v2-ui');await mkdir(out,{recursive:true});
const server=createServer(async(req,res)=>{
 try{
  const requested=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname));
  if(!requested.startsWith(root+path.sep))throw Error('path refused');
  const data=await readFile(requested);res.setHeader('Content-Type',requested.endsWith('.js')?'text/javascript':requested.endsWith('.css')?'text/css':'text/plain');res.end(data);
 }catch{res.statusCode=404;res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const mod=process.env.STUDIO_LAS_TEST_PLAYWRIGHT_MODULE || 'C:/Users/Damian/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';
let browser;
try{
 const {chromium}=await import(pathToFileURL(mod).href);
 browser=await chromium.launch({headless:true,executablePath:process.env.STUDIO_LAS_TEST_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'});
 console.log(JSON.stringify(await runV2Boundaries(browser,`http://127.0.0.1:${server.address().port}`,out),null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
