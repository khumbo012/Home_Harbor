import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
const {outputFiles}=await build({entryPoints:['src/app/domain/requestRoute.tsx'],write:false,format:'esm'});
const {getTenantRequestRoute}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const id='00000000-0000-4000-8000-000000000001';
for(const path of ['/request','/request/']){
  test(path+' distinguishes submission, tracking and invalid links',()=>{
    for(const tracking of [false,true]){
      globalThis.location=new URL('https://fixture.invalid'+path+'#'+(tracking?'track/':'')+id);
      assert.deepEqual(getTenantRequestRoute(),{token:id,tracking});
    }
    globalThis.location=new URL('https://fixture.invalid'+path+'?token='+id);
    assert.equal(getTenantRequestRoute().token,'');
  });
}
