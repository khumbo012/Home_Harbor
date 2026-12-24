import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountPortfolio } from '../src/app/portfolioBoundary.mjs';
import { readLimitedJson } from '../supabase/functions/_shared/request-body.mjs';

test('missing and partial portfolios never inherit cached or demonstration collections', () => {
  for (const portfolio of [null, { profile: null, data: null }, { data: { tasks: [{ id: 'current' }] }, onboarded: true }]) {
    const loaded = accountPortfolio(portfolio, { name: '', email: '', portfolioName: 'My portfolio' });
    assert.deepEqual(loaded.data.tenants, []);
    assert.deepEqual(loaded.data.properties, []);
    assert.deepEqual(loaded.data.docs, []);
    assert.equal(loaded.data.tasks.length, portfolio?.data?.tasks ? 1 : 0);
  }
});

test('cloud portfolio data is preserved rather than replaced by fixtures', () => {
  const data = { properties: [{ id: 'real-property' }], activity: [{ id: 'real-event' }] };
  const result = accountPortfolio({ profile: { name: 'Owner' }, data, onboarded: true }, {});
  assert.deepEqual(result.data.properties, data.properties);
  assert.deepEqual(result.data.activity, data.activity);
  assert.equal(result.profile.name, 'Owner');
  assert.equal(result.onboarded, true);
});

test('JSON byte limit rejects bodies even when content-length is absent or understated', async () => {
  for (const headers of [{}, { 'content-length': '1' }]) {
    const request = new Request('https://example.test', { method: 'POST', headers, body: JSON.stringify({ text: 'x'.repeat(100) }) });
    await assert.rejects(readLimitedJson(request, 40), /too large/);
  }
});

test('JSON reader accepts bounded objects and rejects arrays and invalid JSON', async () => {
  const request = body => new Request('https://example.test', { method: 'POST', body });
  assert.deepEqual(await readLimitedJson(request('{"action":"view"}')), { action: 'view' });
  await assert.rejects(readLimitedJson(request('[]')), /object/);
  await assert.rejects(readLimitedJson(request('invalid')), SyntaxError);
});

test('invalid cloud arrays fail before being treated as empty', () => {
  for (const data of [[], 'invalid', {assets:null}, {tenants:{}}])
    assert.throws(() => accountPortfolio({data}, {}), /Invalid portfolio/);
});
