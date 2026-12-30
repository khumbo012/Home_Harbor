import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertScreenReport, screenInventory } from './verify-qa-report.mjs';
const inventory = screenInventory(readFileSync('docs/ui-review/HomeHarbor-QA.md','utf8'));
const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const engines = { chrome:chromium, webkit };
const names = process.env.HH_BROWSER ? [process.env.HH_BROWSER] : Object.keys(engines);
const dir = mkdtempSync(join(tmpdir(), 'harbor-screen-'));
process.env.HH_QA_OUTPUT = join(dir,'index.html');
let fixture;
try {
  await import('./screen-build.mjs');
  fixture = readFileSync(process.env.HH_QA_OUTPUT);
} finally { rmSync(dir,{recursive:true,force:true}); }

for(const name of names){
 let browser;
 try {
  browser=await engines[name].launch(name==='chrome'?{channel:'chrome'}:{});
  for(const [width,height] of [[320,800],[393,852],[852,393],[1280,900]]){
   const page=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
   try {
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    // Serve only the bundled synthetic document. Never forward requests to a backend.
    const url='https://fixture.invalid/';
    await page.route('**/*',route=>route.request().url()===url
      ? route.fulfill({contentType:'text/html',body:fixture}) : route.abort());
    await page.goto(url);
    await page.waitForFunction(()=>document.title.endsWith('/49'));
    const report=await page.locator('#results').innerText();
    console.log(name,width,report);
    assertScreenReport(report, inventory);
    if((await page.title())!=='Home Harbor QA 49/49'||errors.length){
      console.error(errors);
      process.exitCode=1;
    }
   } catch(error){console.error(name,width,error.message);process.exitCode=1}
   finally{await page.close()}
  }
 }catch(error){console.error(name,error.message.split('\n')[0]);process.exitCode=1}
 finally{await browser?.close()}
}
