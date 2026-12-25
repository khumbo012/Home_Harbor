import assert from 'node:assert/strict';
import { launchBrowser } from './launch-browser.mjs';
const browser = await launchBrowser();
const base = process.env.APP_URL || 'http://127.0.0.1:5194';
try {
  for (const width of [320,393,852,1280]) {
    const page = await browser.newPage({viewport:{width,height:width===852?393:844},hasTouch:width<640,serviceWorkers:'block'});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    let attempts=0,analytics=0;
    const user={id:'test-owner',email:'owner@example.com',app_metadata:{},user_metadata:{}};
    await page.route('**/*',route=>{
      const req=route.request(), url=new URL(req.url());
      if (url.origin === new URL(base).origin) return route.continue();
      const json=data=>route.fulfill({json:data});
      if (url.pathname==='/auth/v1/token') {
        if(req.postDataJSON().password==='bad-password') return route.fulfill({status:400,json:{message:'Invalid login credentials'}});
        return json({access_token:'fixture',refresh_token:'fixture',expires_in:3600,token_type:'bearer',user});
      }
      if (url.pathname==='/auth/v1/logout') return route.fulfill({status:204});
      if (url.pathname==='/rest/v1/user_portfolios') return json([{profile:{name:'Test'},data:{},onboarded:true,updated_at:'2026-01-01T00:00:00Z'}]);
      if (url.pathname==='/rest/v1/analytics_events') analytics++;
      if (url.pathname==='/functions/v1/delete-account') {
        assert.equal(req.headers()['x-confirm-deletion'],user.id);
        assert.equal(req.headers().authorization,'Bearer fixture');
        assert.deepEqual(req.postDataJSON(),{});
        attempts++;
        return attempts===1 ? route.fulfill({status:503,json:{deleted:false}}) : json({deleted:true});
      }
      return json([]);
    });
    const fits=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    for(const path of ['/privacy','/support']){
      await page.goto(base+path);
      await page.locator('h1').waitFor();
      await fits();
    }
    await page.goto(base);
    await page.getByRole('button',{name:'Sign In',exact:true}).click();
    const button=name=>page.getByRole('button',{name,exact:true});
    await page.locator('input[name=email]').fill(user.email);
    await page.locator('input[name=password]').fill('test-password');
    await button('Sign in').click();
    await button("Quick actions").first().waitFor();
    await page.screenshot({path:'/tmp/hh-today-'+width+'.png'});
    if (width < 850) {
      const point = async name => {
        const box = await button(name).boundingBox();
        return [box.x+box.width/2,box.y+box.height/2];
      };
      const start = await point('Today'), end = await point('Tasks');
      // WebKit exposes pointer events but not Chromium's touch protocol.
      const touch = process.env.HH_BROWSER === 'webkit' ? null : await page.context().newCDPSession(page);
      if (!touch) await page.evaluate(() => {
        document.addEventListener('pointerdown', e => { window.qaPointer = e.pointerId; }, true);
      });
      const send = async (type, point) => {
        if (!touch) {
          if (point) await page.mouse.move(...point);
          if (type === 'touchStart') await page.mouse.down();
          if (type === 'touchCancel') await button('Today').evaluate(el =>
            el.dispatchEvent(new PointerEvent('pointercancel',{pointerId:window.qaPointer,bubbles:true})));
          if (!point) await page.mouse.up();
          return;
        }
        return touch.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{x:point[0],y:point[1]}]:[]});
      };
      for (const finish of ['touchCancel','touchEnd']) {
        await send('touchStart', start);
        await send('touchMove', [(start[0]+end[0])/2,start[1]]);
        await send('touchMove',end);
        assert.equal(await button('Today').getAttribute('aria-current'),'page');
        await send(finish);
        if (finish === 'touchCancel') assert.equal(await button('Today').getAttribute('aria-current'),'page');
      }
      await page.locator('nav button[aria-current=page]').filter({hasText:'Tasks'}).waitFor();
      await button('Today').click();
    }
    if (width === 852) await page.emulateMedia({reducedMotion:'reduce'});
    await button('Tasks').click(); const add = button('Task').first();
    await add.click();
    const dialog=page.getByRole('dialog',{name:'New Task'});
    await dialog.waitFor();
    await page.waitForTimeout(400);
    await fits();
    await page.screenshot({path:'/tmp/hh-task-'+width+'.png'});
    await dialog.locator('input[name=title]').fill('Inspect boiler');
    await page.keyboard.press('Escape');
    await button('Keep editing').click();
    assert.equal(await dialog.locator('input[name=title]').inputValue(),'Inspect boiler');
    await button('Cancel').click();
    await button('Discard changes').click();
    await dialog.waitFor({state:'detached'});
    // Start with keyboard focus on the trigger, including on Safari where a click
    // alone may leave focus on the document body.
    await add.focus();
    await page.keyboard.press('Enter');
    await dialog.waitFor();
    await page.waitForFunction(()=>document.activeElement?.getAttribute('role') === 'dialog');
    if(width<640){
      await page.waitForTimeout(400);
      const box=await dialog.boundingBox();
      await page.mouse.move(width/2,box.y+22);
      await page.mouse.down();
      // Motion samples pointer movement on animation frames. WebKit can emit
      // all Playwright steps before the first frame when they are unpaced.
      for(let step=1;step<=12;step++){
        await page.mouse.move(width/2,box.y+22+(box.height*.7-22)*step/12);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
      }
      await page.mouse.up();
    } else await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    await page.waitForFunction(el=>document.activeElement===el,await add.elementHandle(),{timeout:2000});
    await button('More').click();
    await button('Settings').click();
    await button('Delete account').click();
    await button('Cancel').click();
    assert.equal(attempts,0);
    await button('Delete account').click();
    await fits();
    await page.screenshot({path:'/tmp/hh-delete-'+width+'.png',fullPage:true});
    const confirm=async password=>{
      await page.locator('input[name=password]').fill(password);
      await page.getByRole('checkbox').check();
      await button('Permanently delete account').click();
    };
    await confirm('bad-password');
    await page.getByText(/verify your password/i).waitFor();
    assert.equal(attempts,0);
    await confirm('test-password');
    await page.getByText(/Deletion wasn’t confirmed/).waitFor();
    await confirm('test-password');
    await page.getByText('Account deleted',{exact:true}).waitFor();
    assert.equal(attempts,2);
    assert.equal(analytics,0);
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log('Pointer navigation, sheet dismissal, focus recovery, public pages and account deletion passed.');
} finally {await browser.close();}
