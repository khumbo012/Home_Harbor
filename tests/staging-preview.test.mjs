import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {verifyStagingPreview} from '../scripts/verify-staging-preview.mjs';
import {releaseProjects} from '../scripts/release-check.mjs';
const origin='https://home-harbor-rc1-staging-20261229.vercel.app';
const html='<div id="root"></div><script src="/assets/app.js"></script><link href="/assets/app.css" rel="stylesheet">';
const js=`${origin} ${releaseProjects.staging}`;
const css='body{}';
const headers={'content-type':'text/html','cache-control':'no-store','referrer-policy':'no-referrer'};
async function fixture(run) {
  const dir=await mkdtemp(path.join(tmpdir(),'hh-stage-test-'));
  try {
    await mkdir(path.join(dir,'assets'));
    await writeFile(path.join(dir,'index.html'),html);
    await writeFile(path.join(dir,'assets/app.js'),js);
    await writeFile(path.join(dir,'assets/app.css'),css);
    await writeFile(path.join(dir,'assets/lazy.js'),'lazy');
    await run(dir);
  } finally { await rm(dir,{recursive:true,force:true}); }
}
function server(url,opts) {
  assert.equal(opts.redirect,'manual');
  if(url===releaseProjects.staging+'/functions/v1/tenant-intake') {
    assert.equal(opts.method,'OPTIONS');
    if(opts.headers.Origin!==origin)return new Response(null,{status:403});
    return new Response(null,{headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,x-intake-token,x-retry-key'}});
  }
  assert.equal(new URL(url).origin,origin);
  if(url.endsWith('/assets/lazy.js')) return new Response('lazy',{headers:{'content-type':'application/javascript'}});
  if(url.endsWith('/assets/app.js')) return new Response(js,{headers:{'content-type':'application/javascript'}});
  if(url.endsWith('/assets/app.css')) return new Response(css,{headers:{'content-type':'text/css'}});
  return new Response(html,{headers});
}
test('staging acceptance verifies exact package routes, byte-identical assets and intake origin allow/deny',()=>fixture(async dir=>{
  assert.deepEqual(await verifyStagingPreview(origin,dir,{fetcher:server}),{publicRoutes:4,exactBundleAssets:3,tenantIntakePreflight:'passed'});
}));
test('staging acceptance refuses production and wrong bundle before network requests',()=>fixture(async dir=>{
  let requests=0; const fetcher=()=>{requests++;throw Error('unexpected');};
  await assert.rejects(verifyStagingPreview('https://home-harbor.vercel.app',dir,{fetcher}));
  await writeFile(path.join(dir,'assets/app.js'),js+' '+releaseProjects.production);
  await assert.rejects(verifyStagingPreview(origin,dir,{fetcher}),/not the approved staging build/);
  assert.equal(requests,0);
}));
test('staging acceptance detects stale routes, missing assets, and mismatched CORS',()=>fixture(async dir=>{
  for(const [match,bad] of [
    [url=>url.endsWith('/request/'),()=>new Response(html+'stale',{headers})],
    [url=>url.endsWith('/assets/lazy.js'),()=>new Response('missing',{status:404})],
    [url=>url.endsWith('/assets/app.css'),()=>new Response('missing',{status:404})],
    [url=>url.endsWith('/assets/app.js'),()=>new Response(js+'stale',{headers:{'content-type':'application/javascript'}})],
    [(url,opts)=>opts.headers?.Origin===origin,()=>new Response(null,{status:403})],
    [(url,opts)=>opts.headers?.Origin==='https://unapproved.example.invalid',()=>new Response(null,{status:200})],
  ])await assert.rejects(verifyStagingPreview(origin,dir,{fetcher:(url,opts)=>match(url,opts)?bad():server(url,opts)}));
}));
