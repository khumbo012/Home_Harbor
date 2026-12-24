import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import {HarborContext} from '../src/app/components/harbor';
import {OwnerWorkspace} from '../src/app/features/OwnerWorkspace';
import {TenantRequestScreen} from '../src/app/features/TenantRequest';

import {base,screens} from './screen-cases';
const host=document.getElementById('app'), output=document.getElementById('results');
const results=new Map();
let root;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function mount(component,props={},context={}){
 root?.unmount();
 root=createRoot(host);
 flushSync(()=>root.render(<HarborContext.Provider value={{...base,...context}}>{React.createElement(component,{...base,...props})}</HarborContext.Provider>));
}
async function expect(id,pattern){
 for(let i=0;i<25;i++){
  if(pattern.test(document.body.innerText.replace(/\s+/g," "))){results.set(id,'PASS');return}
  await wait(20);
 }
 results.set(id,'FAIL '+document.body.innerText.slice(0,65).replace(/\n/g,' '));
}
function fill(input,value){
 Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,value);
 input.dispatchEvent(new Event('input',{bubbles:true}));
}
async function run(){
 for(const [id,view,props,context,pattern] of screens()){
  mount(view,props,context);
  if(id===46) Array.from(host.querySelectorAll('summary')).find(el=>el.textContent==='Tenant actions')?.click();
  await expect(id,pattern);
 }
 mount(TenantRequestScreen,{route:{token:'fixture'}});await expect(44,/Report a maintenance issue/);
 const form=host.querySelector('form');
 for(const [key,value] of Object.entries({title:'Tap',description:'Drip',unit:'1',tenantName:'Test',tenantPhone:'5550100'}))fill(form.elements.namedItem(key),value);
 form.requestSubmit();await expect(36,/Fixture connection interrupted/);
 form.requestSubmit();await expect(43,/Request submitted/);
 mount(OwnerWorkspace,{session:{user:{id:'qa-local',email:'test@example.invalid',user_metadata:{full_name:'Alex'}}}});
 await expect(8,/Add your first property/);
 host.querySelectorAll('form input[required]').forEach((el,i)=>fill(el,['QA home','Street','City'][i]));
 host.querySelector('form').requestSubmit();await expect(9,/Add your first tenant/);
 Array.from(host.querySelectorAll('button')).find(el=>el.innerText==='Skip for now')?.click();
 await expect(11,/Finish setting up/);
}
run().catch(e=>output.textContent=String(e)).finally(()=>{
 root?.unmount();
 const passed=[...results.values()].filter(v=>v==='PASS').length;
 document.title='Home Harbor QA '+passed+'/49';
 output.textContent+='\n'+document.title+'\n'+SCREEN_NAMES.map((name,i)=>[i+1,name,results.get(i+1)||'NOT RUN'].join(' ')).join('\n');
});
