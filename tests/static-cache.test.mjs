import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

test('service worker bypasses private, signed and non-shell requests', () => {
  const handlers = {};
  const origin = 'https://fixture.invalid';
  runInNewContext(readFileSync('public/sw.js','utf8'), {
    URL, self: { location: {origin}, addEventListener(name, fn) { handlers[name] = fn; } }
  });
  for (const [path, headers] of [
    ['/request/', {}], ['/repair/test', {}], ['/api/owner', {}],
    ['/assets/test?token=fixture', {}], ['/assets/private', {Authorization:'fixture'}],
    ['https://storage.invalid/assets/file', {}]
  ]) {
    handlers.fetch({request: new Request(new URL(path,origin), {headers}),
      respondWith: () => assert.fail('private request intercepted')});
  }
});
