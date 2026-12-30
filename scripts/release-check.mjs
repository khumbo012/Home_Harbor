import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const publicEntryPaths = ['/request/', '/privacy/', '/support/'];
export const releaseProjects = {
  staging: 'https://rimxpwofskvcylgcrrvw.supabase.co',
  production: 'https://kmgiztzhznmwrnrrcumw.supabase.co',
};
function origin(value) {
  const url = new URL(value);
  assert.equal(url.protocol, 'https:', 'Release origin must use HTTPS');
  assert.ok(!url.username && !url.password && !url.search && !url.hash && url.pathname === '/', 'Use an HTTPS origin only');
  return url.origin;
}
export function validateReleaseEnvironment(env) {
  const target = env.HH_RELEASE_TARGET;
  assert.ok(Object.hasOwn(releaseProjects, target), 'Specify HH_RELEASE_TARGET=staging or production');
  const supabase = origin(env.VITE_SUPABASE_URL);
  assert.equal(supabase, releaseProjects[target], 'Supabase project does not match release target');
  const key = env.VITE_SUPABASE_ANON_KEY?.trim() || '';
  let legacyAnon = false;
  try {
    const claims = JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString());
    legacyAnon = claims.role === 'anon' && claims.ref === new URL(supabase).hostname.split('.')[0];
  } catch { /* Not a legacy anon key. */ }
  assert.ok(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) || legacyAnon, 'Use the matching project publishable/anon key only; never a secret or service-role key');
  const app = origin(env.VITE_PUBLIC_APP_URL);
  assert.ok(target !== 'staging' || app !== 'https://home-harbor.vercel.app', 'Staging must not issue links to the production site');
  assert.equal(env.VITE_REPAIR_AUTOMATION_PAUSED, 'true', 'Repair automation must remain paused');
  assert.ok(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(env.VITE_SUPPORT_EMAIL || ''), 'Configure a monitored public support email');
  return { target, supabase, app, key };
}
export function assertPrivateRouteConfig(config) {
  for (const route of ['/request', '/repair']) {
    const matches = config.headers?.filter(h => h.source === route + '/:path*' ||
      h.source === route || h.source === route + '/');
    const hasNoStore = h => h.headers.some(v => v.key.toLowerCase() === 'cache-control' && v.value.toLowerCase().includes('no-store'));
    assert.ok(matches?.some(h => h.source === route + '/:path*' && hasNoStore(h)),
      'Missing nested no-store route: ' + route);
    assert.ok(config.rewrites?.some(r => r.source === route + '/:path*' && r.destination === '/index.html'),
      'Missing SPA rewrite: ' + route);
  }
}
export async function checkBuiltSite(directory, { release, config } = {}) {
  const root = path.resolve(directory);
  if(config) assertPrivateRouteConfig(config);
  const entry = await readFile(path.join(root,'index.html'),'utf8');
  const assets = [...entry.matchAll(/(?:src|href)="(\/assets\/[^"?#]+)"/g)].map(m=>m[1]);
  assert.ok(assets.some(v => v.endsWith('.js')), 'Missing bundled JavaScript entry');
  assert.ok(assets.some(v => v.endsWith('.css')), 'Missing bundled CSS entry');
  for (const file of assets) {
    const full = path.resolve(root, '.'+file);
    assert.ok(full.startsWith(root + path.sep), 'Invalid asset path');
    assert.ok((await stat(full)).size > 0, 'Empty build asset: ' + file);
  }
  for (const route of publicEntryPaths) {
    assert.equal(await readFile(path.join(root, route.slice(1), 'index.html'),'utf8'), entry,
      'Missing or stale public route: '+route);
  }
  if (release) {
    const files = await readdir(path.join(root,'assets'));
    const js = (await Promise.all(files.filter(f=>f.endsWith('.js')).map(f=>readFile(path.join(root,'assets',f),'utf8')))).join('\n');
    for (const value of [release.supabase, release.app, release.key]) {
      assert.ok(js.includes(value), 'Compiled build does not match the approved explicit release environment');
    }
    assert.ok(!js.includes('sb_publishable_test_fixture') && !js.includes('https://fixture.invalid'),
      'Refusing a fixture build');
    const otherTarget = releaseProjects[release.target === 'production'?'staging':'production'];
    assert.ok(!js.includes(otherTarget), 'Build contains another project URL');
  }
}
export async function checkHostedSite(value, { fetcher = fetch } = {}) {
  const base = origin(value);
  for (const route of ['/', ...publicEntryPaths]) {
    const response = await fetcher(base + route, { redirect:'manual', signal:AbortSignal.timeout(15000) });
    assert.equal(response.status, 200, route + ' did not return HTTP 200');
    assert.match(response.headers.get('content-type') || '', /text\/html/i, route+' did not return HTML');
    const html = await response.text();
    assert.match(html, /<div id="root"/, route+' is not the application entry');
    assert.match(html, /src="\/assets\/[^"]+\.js"/, route+' lacks a compiled asset');
    if (route === '/request/') {
      assert.match(response.headers.get('cache-control') || '', /no-store/i, 'Tenant route must not be cached');
      assert.match(response.headers.get('referrer-policy') || '', /^no-referrer$/i, 'Tenant route must not send referrers');
    }
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv[2] === '--hosted') {
    await checkHostedSite(process.argv[3]);
    console.log('Hosted public route smoke checks passed (no signup, token or data submitted).');
  } else {
    const config = JSON.parse(await readFile('vercel.json','utf8'));
    await checkBuiltSite('dist', { config });
    console.log('Built public route and asset checks passed.');
  }
}
