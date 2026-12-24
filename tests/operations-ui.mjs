import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({channel:'chrome',headless:true});
try {
  for(const width of [390,1280]) {
    const page=await browser.newPage({viewport:{width,height:844}});
    const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto((process.env.APP_URL || 'http://127.0.0.1:5180')+'/tests/operations-preview.html');
    await page.getByText('Needs your decision (1)',{exact:true}).waitFor();
    const decisions=page.locator('section').filter({has:page.getByText('Needs your decision (1)',{exact:true})});
    assert.equal(await decisions.getByText('Sink appointment',{exact:true}).count(),0);
    await page.getByText('Repairs in progress',{exact:true}).waitFor();
    await page.getByText('Recently completed',{exact:true}).waitFor();
    const timeline=page.getByRole('region',{name:'Repair timeline'});
    await timeline.getByText('Vendor confirmed appointment',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    assert.deepEqual(errors,[]);
    await page.screenshot({path:`/private/tmp/home-harbor-operations-${width}.png`,fullPage:true});
    await page.close();
  }
  console.log('Exception-first dashboard and repair timeline render without errors or horizontal overflow on mobile and desktop.');
} finally {await browser.close();}
