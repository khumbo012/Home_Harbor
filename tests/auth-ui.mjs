import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  for (const width of [320, 393, 852, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: width === 852 ? 393 : 852 } });
    await page.route('**/auth/v1/token**', route => route.abort('failed'));
    await page.goto(process.env.APP_URL || 'http://127.0.0.1:5190');
    await page.getByRole('button',{name:'Sign In',exact:true}).click();
    const email = page.locator('input[name="email"]');
    const password = page.locator('input[name="password"]');
    await email.fill('test@example.com');
    await password.fill('test-password');
    assert.equal(await password.evaluate(el => getComputedStyle(el).fontSize), '16px');
    await page.getByRole('button', { name: 'Show password', exact: true }).click();
    assert.equal(await password.getAttribute('type'), 'text');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('alert').filter({ hasText: "We couldn't connect" }).waitFor({ timeout: 30000 });
    assert.equal(await email.inputValue(), 'test@example.com');
    assert.equal(await password.inputValue(), 'test-password');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.screenshot({ path: `/private/tmp/home-harbor-auth-${width}.png`, fullPage: true });
    await page.route('**/auth/v1/recover**', route => route.fulfill({json:{}}));
    await page.getByText('Forgot password?').click();
    assert.equal(await email.inputValue(), 'test@example.com');
    await page.getByText('Send reset link').click();
    await page.getByText(/check your email for a reset link/).waitFor({timeout:5000});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),false);
    if (width === 393) {
      let updated = false;
      const user = { id: 'owner', email: 'test@example.com', user_metadata:{}, app_metadata:{} };
      await page.route('**/auth/v1/user**', route => {
        if (route.request().method() === 'PUT') updated = true;
        return route.fulfill({json:user});
      });
      let writes = 0;
      await page.route('**/rest/v1/**', route => {
        if (!route.request().url().includes('user_portfolios')) return route.fulfill({json:[]});
        if (route.request().method() !== 'GET') writes++;
        return route.fulfill({json:[{profile:{},data:{},onboarded:true,updated_at:'2026-01-01T00:00:00Z'}]});
      });
      await page.goto('about:blank');
      await page.goto((process.env.APP_URL || 'http://127.0.0.1:5190') + '/#access_token=test&refresh_token=test&expires_in=3600&token_type=bearer&type=recovery');
      await password.fill('new-test-password',{timeout:5000});
      await page.getByText('Update password',{exact:true}).click({timeout:5000});
      await page.getByText('Cloud synced',{exact:true}).waitFor({timeout:5000});
      assert.equal(updated,true);
      assert.equal(writes,0);
    }
    await page.close();
  }
  console.log('Sign-in failure recovery, preserved inputs, password visibility and phone layout checks passed.');
} finally { await browser.close(); }
