import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkHostedSite, releaseProjects } from './release-check.mjs';

// Dedicated RC1 staging project only. No auth credentials, capabilities, or mutations.
const stagingHost = 'https://home-harbor-rc1-staging-20261229.vercel.app';
const hash = value => createHash('sha256').update(value).digest('hex');
const fetchOptions = () => ({ redirect: 'manual', signal: AbortSignal.timeout(15000) });
export async function buildStagingManifest(directory) {
  const origin = stagingHost;
  const local = await readFile(path.join(directory,'index.html'),'utf8');
  const entries = [...new Set([...local.matchAll(/(?:src|href)="(\/assets\/[A-Za-z0-9_.-]+\.(?:js|css))"/g)].map(m => m[1]))];
  assert.ok(entries.some(p=>p.endsWith('.js')) && entries.some(p=>p.endsWith('.css')), 'Missing local entry assets');
  const files = (await readdir(path.join(directory,'assets'))).filter(f=>/^[A-Za-z0-9_.-]+\.(js|css)$/.test(f)).map(f=>'/assets/'+f);
  assert.ok(entries.every(route=>files.includes(route)), 'Missing local entry file');
  // Verify expected bytes and target before contacting any remote service.
  const assets = await Promise.all(files.map(async route => ({route, bytes: await readFile(path.join(directory,route.slice(1)))})));
  const js = assets.filter(a=>a.route.endsWith('.js')).map(a=>a.bytes.toString()).join('\n');
  assert.ok(js.includes(releaseProjects.staging) && js.includes(origin) && !js.includes(releaseProjects.production), 'Local entry bundle is not the approved staging build');
  return { origin, backend: releaseProjects.staging, htmlSha256: hash(local), assets: assets.map(({route,bytes})=>({route,sha256:hash(bytes)})) };
}
export async function verifyStagingPreview(value, directory, options = {}) {
  assert.ok(value === stagingHost || value === stagingHost + '/', 'Use the approved isolated RC1 staging origin only');
  return verifyStagingManifest(await buildStagingManifest(directory), options);
}
export async function verifyStagingManifest(manifest, {fetcher = fetch} = {}) {
  const {origin,backend,htmlSha256,assets}=manifest;
  assert.equal(origin,stagingHost,'Invalid staging manifest origin');
  assert.equal(backend,releaseProjects.staging,'Invalid staging manifest backend');
  assert.match(htmlSha256,/^[a-f0-9]{64}$/);
  assert.ok(Array.isArray(assets) && assets.some(a=>a.route.endsWith('.js')) && assets.some(a=>a.route.endsWith('.css')));
  for (const asset of assets) {
    assert.match(asset.route,/^\/assets\/[A-Za-z0-9_.-]+\.(js|css)$/);
    assert.match(asset.sha256,/^[a-f0-9]{64}$/);
  }
  await checkHostedSite(origin,{fetcher: async (url,options) => {
    const response = await fetcher(url,options);
    if (response.status === 200) {
      const actual = await response.clone().text();
      assert.equal(hash(actual),htmlSha256,'Hosted HTML differs from validated package');
    }
    return response;
  }});
  for (const {route,sha256} of assets) {
    const response = await fetcher(origin+route,fetchOptions());
    assert.equal(response.status,200,'Entry asset unavailable');
    const type = response.headers.get('content-type') || '';
    assert.match(type,route.endsWith('.js') ? /(?:java|ecma)script/i : /text\/css/i,'Unexpected entry asset content type');
    assert.equal(hash(Buffer.from(await response.arrayBuffer())),sha256,'Hosted bundle asset differs from validated package');
  }
  const endpoint = releaseProjects.staging+'/functions/v1/tenant-intake';
  const preflight = source => fetcher(endpoint,{...fetchOptions(),method:'OPTIONS',headers:{Origin:source,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,apikey,content-type,x-intake-token,x-retry-key'}});
  const accepted = await preflight(origin);
  assert.ok(accepted.status >= 200 && accepted.status < 300,'Staging tenant intake preflight rejected approved origin');
  assert.equal(accepted.headers.get('access-control-allow-origin'),origin,'Tenant intake origin mismatch');
  assert.match(accepted.headers.get('access-control-allow-methods')||'', /\bPOST\b/i,'Tenant intake POST not allowed');
  const allowed = (accepted.headers.get('access-control-allow-headers')||'').toLowerCase().split(',').map(x=>x.trim());
  for(const name of ['authorization','apikey','content-type','x-intake-token','x-retry-key']) assert.ok(allowed.includes(name),'Missing required intake CORS header');
  const blocked = await preflight('https://unapproved.example.invalid');
  assert.equal(blocked.status,403,'Tenant intake did not reject an unapproved origin');
  assert.equal(blocked.headers.get('access-control-allow-origin'),null,'Unapproved origin received CORS permission');
  return {publicRoutes:4, exactBundleAssets:assets.length, tenantIntakePreflight:'passed'};
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if (process.argv[2] === '--manifest') console.log(JSON.stringify(await verifyStagingManifest(JSON.parse(await readFile(process.argv[3],'utf8')))));
    else if (process.argv[2] === '--create-manifest') console.log(JSON.stringify(await buildStagingManifest(process.argv[3]),null,2));
    else console.log(JSON.stringify(await verifyStagingPreview(process.argv[2],process.argv[3])));
  }
  catch (error) { console.error(error instanceof assert.AssertionError ? error.message : 'Staging verification failed: network or package unavailable'); process.exitCode=1; }
}
