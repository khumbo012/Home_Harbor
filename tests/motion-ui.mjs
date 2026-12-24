import assert from "node:assert/strict";
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const browser = await chromium.launch({channel:"chrome",headless:true});
const base = process.env.APP_URL || "http://127.0.0.1:5194";
try {
  for (const width of [320,393,852,1280]) {
    const reduced = width===852;
    const page = await browser.newPage({viewport:{width,height:reduced?393:844},
      reducedMotion: reduced?"reduce":"no-preference",serviceWorkers:"block"});
    page.setDefaultTimeout(5000);
    const errors=[], statuses=[];
    page.on("pageerror",e=>errors.push(e.message));
    const tasks=["Inspect boiler","Renew lease"].map((title,i)=>({
      id:"t"+i,title,propertyId:"",type:"reminder",status:"pending",
      priority:i?"medium":"high",dueDate:"2026-01-01"
    }));
    let release;
    const slow = new Promise(resolve=>{release=resolve;});
    await page.route("**/*",async route=>{
      const req=route.request(), url=new URL(req.url());
      if (url.origin===new URL(base).origin) return route.continue();
      const json=data=>route.fulfill({json:data});
      if(url.pathname==="/auth/v1/token") return json({access_token:"fixture",refresh_token:"fixture",expires_in:3600,token_type:"bearer",
        user:{id:"owner",email:"test@example.com",app_metadata:{},user_metadata:{}}});
      if(url.pathname==="/rest/v1/user_portfolios") {
        if(req.method()==="GET") return json([{profile:{name:"Owner"},data:{tasks},onboarded:true,updated_at:"v0"}]);
        statuses.push(req.postDataJSON().data.tasks[0].status);
        if(statuses.length===1) await slow;
        return json({updated_at:"v"+statuses.length});
      }
      return json([]);
    });
    await page.goto(base);
    await page.getByRole('button',{name:'Sign In',exact:true}).click();
    const button=name=>page.getByRole("button",{name,exact:true});
    await page.locator("input[name=email]").fill("test@example.com");
    await page.locator("input[name=password]").fill("test-password");
    await button("Sign in").click();
    await button("Tasks").click();
    const complete=button("Complete Inspect boiler");
    await complete.waitFor();
    if(reduced) assert.equal(await page.locator(".hh-task-list").evaluate(el=>getComputedStyle(el).animationName),"none");
    await page.waitForTimeout(250);
    await page.screenshot({path:"/private/tmp/hh-tasks-"+width+".png"});
    assert.equal(await page.locator("main").evaluate(el=>el.scrollWidth>el.clientWidth),false);
    assert.equal(await page.locator(".hh-filters").evaluate(el=>el.scrollWidth<=el.clientWidth || getComputedStyle(el).overflowX==="auto"),true);
    await complete.focus();
    await page.keyboard.press("Enter");
    await button("Undo").waitFor();
    await page.getByText("Saving…",{exact:true}).waitFor();
    assert.equal(await button("Complete Renew lease").evaluate(el=>document.activeElement===el),true);
    await button("Undo").click();
    release();
    await complete.waitFor();
    await page.getByText("Cloud synced",{exact:true}).waitFor();
    assert.deepEqual(statuses,["done","pending"]);
    await complete.click();
    await complete.waitFor({state:"detached"});
    await button(/^done$/i).click();
    await button("Reopen Inspect boiler").click();
    await button("Undo").click();
    await button("Reopen Inspect boiler").waitFor();
    assert.deepEqual(errors,[]);
    await page.close();
  }
  console.log("Task completion, focus, pending-save undo, reopening, filters and reduced motion passed.");
} finally {await browser.close();}
