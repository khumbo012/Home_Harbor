import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || 'chrome' });
const base = process.env.APP_URL || 'http://127.0.0.1:5180';
try {
  for (const width of [390, 1280]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(`${base}/request/demo-owner/demo-property/Maple`);
    await page.getByRole('heading', { name: 'This maintenance link is no longer available.' }).waitFor();
    const token = '11111111-1111-4111-8111-111111111111';
    let sends = 0;
    await page.route('**/functions/v1/tenant-intake', route => {
      assert.equal(route.request().headers()['x-intake-token'],token);
      assert.match(route.request().headers()['content-type'],/^multipart\/form-data;/);
      assert.doesNotMatch(route.request().postData(), /ownerId|propertyId|filePath/);
      sends++;
      return route.fulfill(sends === 1 ? {status:429,json:{error:'Too many requests.'}} : {status:201,json:{submitted:true}});
    });
    await page.goto(base + '/request/#' + token);
    await page.getByText('Allow automatic scheduling for routine repairs', { exact: true }).click();
    assert.equal(await page.locator('input[name="autoBookingConsent"]').isChecked(), false);
    assert.equal(await page.locator('input[name="windowStart"]').getAttribute('required'), null);
    await page.screenshot({ path: `/private/tmp/home-harbor-intake-${width}.png`, fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    for (const [name,value] of Object.entries({title:'Leak',description:'Water under sink',tenantName:'Test',tenantPhone:'+15551234567',unit:'A'}))
      await page.locator('input[name='+name+'],textarea[name='+name+']').fill(value);
    await page.locator('input[name=file]').setInputFiles({name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.7')});
    await page.getByRole('button',{name:'Submit request'}).click();
    await page.getByText('Too many requests.',{exact:true}).waitFor();
    await page.getByRole('button',{name:'Retry submission'}).click();
    await page.getByText('Request submitted',{exact:true}).waitFor();
    assert.equal(sends,2);
    // Provider responses are intercepted only in this browser test, never in the application.
    let cancelled = false, replaced = false;
    const actions = [];
    await page.route('**/functions/v1/repair-api', route => {
      const body = route.request().postDataJSON();
      if (body.action !== 'view') actions.push(body);
      if (body.action === 'cannot_access') cancelled = true;
      if (body.action === 'availability') replaced = true;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'test-job', role: 'tenant', version: replaced ? 3 : cancelled ? 2 : 1, status: replaced ? 'rebooking' : cancelled ? 'awaiting_tenant_availability' : 'scheduled', title: 'Kitchen sink repair', property: 'Maple', unit: 'A', timezone: 'America/New_York', windows: [], appointment: cancelled ? null : { start: '2027-01-15T15:00:00Z', end: '2027-01-15T17:00:00Z' }, hasAccessDetails: false, vendorName: 'Test vendor' }) });
    });
    await page.goto(`${base}/repair/11111111-1111-4111-8111-111111111111`);
    await page.getByRole('button', { name: 'I cannot provide access — cancel visit' }).click();
    await page.getByText('Awaiting Tenant Availability', { exact: true }).waitFor();
    assert.equal(cancelled, true);
    await page.getByRole('button', { name: 'Provide replacement availability' }).click();
    await page.screenshot({ path: `/private/tmp/home-harbor-repair-${width}.png`, fullPage: true });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.locator('input[name="windowStart"]').fill('2027-03-15T10:00');
    await page.locator('input[name="windowEnd"]').fill('2027-03-15T12:00');
    await page.locator('input[name="consent"]').check();
    await page.getByRole('button', { name: 'Save availability', exact: true }).click();
    await page.getByText('Finding a replacement time', { exact: true }).waitFor();
    assert.equal(actions[0].action, 'cannot_access');
    assert.equal(actions[0].version, 1);
    assert.equal(actions[1].action, 'availability');
    assert.equal(actions[1].version, 2);
    assert.equal(actions[1].payload.consent, true);
    assert.equal(actions[1].payload.windows.length, 1);
    assert.ok(Date.parse(actions[1].payload.windows[0].end) > Date.parse(actions[1].payload.windows[0].start));
    await page.unroute('**/functions/v1/repair-api');
    let unattendedBooked = false, completed = false;
    const vendorActions = [];
    await page.route('**/functions/v1/repair-api', route => {
      const body = route.request().postDataJSON();
      if (body.action === 'upload_photo') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ path: 'owner/job/after.png', token: 'signed-test-upload' }) });
      if (body.action !== 'view') vendorActions.push(body);
      if (body.action === 'book_unattended') unattendedBooked = true;
      if (body.action === 'complete') completed = true;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'vendor-job', role: 'vendor', version: completed ? 5 : unattendedBooked ? 4 : 3, status: completed ? 'pending_tenant_confirmation' : unattendedBooked ? 'scheduled' : 'dispatching', title: 'Vendor test repair', property: 'Maple', unit: 'A', timezone: 'America/New_York', windows: [], unattendedAuthorized: true, hasAccessDetails: true }) });
    });
    await page.route('**/storage/v1/object/upload/sign/repair-photos/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ Key: 'repair-photos/owner/job/after.png' }) }));
    await page.goto(`${base}/repair/22222222-2222-4222-8222-222222222222`);
    await page.locator('input[name="start"]').fill('2027-03-15T10:00');
    await page.locator('input[name="end"]').fill('2027-03-15T12:00');
    await page.getByRole('button', { name: 'Book authorized unattended visit' }).click();
    await page.getByRole('heading', { name: 'Report completion' }).waitFor();
    await page.locator('input[name="photo"]').setInputFiles({ name: 'after.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jGDkAAAAASUVORK5CYII=', 'base64') });
    await page.locator('textarea[name="summary"]').fill('Leak repaired.');
    await page.getByRole('button', { name: 'Repair completed', exact: true }).click();
    await page.getByText('Pending Tenant Confirmation', { exact: true }).waitFor();
    assert.equal(vendorActions[0].action, 'book_unattended');
    assert.equal(vendorActions[0].version, 3);
    assert.equal(vendorActions[1].action, 'complete');
    assert.equal(vendorActions[1].version, 4);
    assert.equal(vendorActions[1].payload.photoPath, 'owner/job/after.png');
    assert.equal(vendorActions[1].payload.summary, 'Leak repaired.');
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log('Mobile/desktop intake consent, immediate cancellation without a form, replacement availability, rendering and overflow checks passed.');
} finally { await browser.close(); }
