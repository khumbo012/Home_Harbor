import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {validateReleaseEnvironment, checkBuiltSite, checkHostedSite, releaseProjects, assertPrivateRouteConfig} from '../scripts/release-check.mjs';

const env = {
  HH_RELEASE_TARGET:'staging', VITE_SUPABASE_URL:releaseProjects.staging,
  VITE_SUPABASE_ANON_KEY:'sb_publishable_example', VITE_PUBLIC_APP_URL:'https://preview.example.invalid',
  VITE_REPAIR_AUTOMATION_PAUSED:'true', VITE_SUPPORT_EMAIL:'support@example.invalid',
};
const config = JSON.parse(await readFile('vercel.json','utf8'));
const html = '<div id="root"></div><script src="/assets/app.js"></script><link href="/assets/app.css" rel="stylesheet">';

test('release environment accepts intended project and rejects wrong project, secret, unpaused dispatch or missing public origin', () => {
  assert.equal(validateReleaseEnvironment(env).target,'staging');
  for (const bad of [
    {HH_RELEASE_TARGET:undefined}, {VITE_SUPABASE_URL:releaseProjects.production},
    {VITE_SUPABASE_ANON_KEY:'sb_secret_example'}, {VITE_REPAIR_AUTOMATION_PAUSED:'false'},
    {VITE_PUBLIC_APP_URL:'https://example.invalid/request/#token'}, {VITE_PUBLIC_APP_URL:'https://home-harbor.vercel.app'}, {VITE_SUPPORT_EMAIL:''},
  ]) assert.throws(()=>validateReleaseEnvironment({...env,...bad}));
});

test('private route rewrites and no-store config are required', () => {
  assertPrivateRouteConfig(config);
  assert.throws(()=>assertPrivateRouteConfig({...config,headers:[]}));
  assert.throws(()=>assertPrivateRouteConfig({...config,rewrites:[]}));
});

test('release build requires all physical route entries, current assets and correct compiled environment', async () => {
  const dir = await mkdtemp(path.join(tmpdir(),'home-harbor-release-test-'));
  try {
    for(const p of ['','assets','request','privacy','support']) await mkdir(path.join(dir,p),{recursive:true});
    await writeFile(path.join(dir,'index.html'),html);
    for(const p of ['request','privacy','support']) await writeFile(path.join(dir,p,'index.html'),html);
    await writeFile(path.join(dir,'assets/app.js'),[env.VITE_SUPABASE_URL,env.VITE_PUBLIC_APP_URL,env.VITE_SUPABASE_ANON_KEY].join(' '));
    await writeFile(path.join(dir,'assets/app.css'),'body{}');
    const release = validateReleaseEnvironment(env);
    await checkBuiltSite(dir,{config,release});
    await writeFile(path.join(dir,'request/index.html'),'stale');
    await assert.rejects(checkBuiltSite(dir,{config,release}));
    await writeFile(path.join(dir,'request/index.html'),html);
    await writeFile(path.join(dir,'assets/app.js'),'fixture build');
    await assert.rejects(checkBuiltSite(dir,{config,release}));
    await rm(path.join(dir,'assets/app.css'));
    await assert.rejects(checkBuiltSite(dir,{config}));
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('hosted smoke rejects 404, wrong app shell, cross-origin redirects and insecure request caching',async()=>{
  const base=env.VITE_PUBLIC_APP_URL;
  const ok=()=>new Response(html,{headers:{'content-type':'text/html','cache-control':'no-store','referrer-policy':'no-referrer'}});
  await checkHostedSite(base,{fetcher:async()=>ok()});
  for(const fail of [
    ()=>new Response('Not found',{status:404}),
    ()=>new Response('Moved',{status:302,headers:{location:'https://elsewhere.invalid'}}),
    ()=>new Response('<h1>Wrong app</h1>',{headers:{'content-type':'text/html'}}),
    ()=>new Response(html,{headers:{'content-type':'text/html'}}),
  ]) {
    await assert.rejects(checkHostedSite(base,{fetcher:async url=>url.endsWith('/request/')?fail():ok()}));
  }
});
