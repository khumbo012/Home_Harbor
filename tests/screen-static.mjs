import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
globalThis.location=new URL('https://fixture.invalid/');
globalThis.localStorage={getItem:()=>null};
const {outputFiles}=await build({
 stdin:{contents:`export {screens,base} from './tests/screen-cases';
 export {HarborContext} from './src/app/components/harbor';
 export {OnboardingFlow} from './src/app/features/Onboarding';
 export {TenantRequestScreen} from './src/app/features/TenantRequest';`,resolveDir:process.cwd()},
 bundle:true,write:false,external:['react','react-dom'],platform:'node',format:'cjs',jsx:'automatic',define:{'import.meta.env':'{}'}
});
const mod={exports:{}};
new Function('require','module','exports',outputFiles[0].text)(createRequire(import.meta.url),mod,mod.exports);
const {screens,base,HarborContext,OnboardingFlow,TenantRequestScreen}=mod.exports;
const cases=[...screens(),[8,OnboardingFlow,{name:'Alex'}, {},/Add your first property/],[44,TenantRequestScreen,{route:{token:'fixture'}},{},/Report a maintenance issue/]];
const passed=[];
for(const [id,view,props,context,pattern] of cases){
 // Dialog portals and post-effect tracking require a browser.
 if([32,38,39,45].includes(id))continue;
 try{
  const text=renderToStaticMarkup(React.createElement(HarborContext.Provider,{value:{...base,...context}},React.createElement(view,{...base,...props}))).replace(/<[^>]*>/g,'');
  if(!pattern.test(text)) throw Error(text.slice(0,140));
  passed.push(id);
 }catch(error){console.error(id,pattern,error.message);process.exitCode=1}
}
if(new Set(passed).size!==41) throw Error('Static screen coverage changed');
console.log('Static screen checks',passed.length,passed.sort((a,b)=>a-b).join(','));
