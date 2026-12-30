import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monitorPublic} from '../scripts/monitor-public.mjs';
const headers = {'content-type':'text/html','cache-control':'no-store','referrer-policy':'no-referrer'};
const html = '<div id="root"></div><script src="/assets/index.js"></script>';
const ok = () => new Response(html,{headers});
test('public monitor checks all four routes without credentials or redirects', async () => {
  const seen = [];
  const results = await monitorPublic('https://example.invalid', {fetcher:async (url,options) => {
    seen.push(new URL(url).pathname);
    assert.equal(options.redirect,'manual');
    assert.ok(options.signal);
    return ok();
  }});
  assert.deepEqual(seen,['/','/request/','/privacy/','/support/']);
  assert.ok(results.every(r=>r.status===200 && !r.issues.length));
});
test('public monitor reports independent failures without sensitive response text', async () => {
  const results = await monitorPublic('https://example.invalid', {fetcher:async url=>{
    switch(new URL(url).pathname) {
      case '/': return new Response('private-response',{status:404});
      case '/request/': return new Response(html,{'headers':{'content-type':'text/html'}});
      case '/privacy/': throw Error('private exception');
      default: return new Response('wrong shell',{headers});
    }
  }});
  assert.deepEqual(results.map(r=>r.issues),[['HTTP_STATUS'],['CACHE_POLICY','REFERRER_POLICY'],['NETWORK_OR_TIMEOUT'],['APP_SHELL']]);
  assert.doesNotMatch(JSON.stringify(results),/private/);
});
test('public monitor rejects non-HTTPS origins and credentials, tokens or paths', async () => {
  for (const value of ['http://example.invalid','https://a:b@example.invalid','https://example.invalid/?token=x','https://example.invalid/#x','https://example.invalid/request/'])
    await assert.rejects(monitorPublic(value),/bare HTTPS origin/);
});
