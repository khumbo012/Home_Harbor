import { build } from 'esbuild';

import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
globalThis.location = new URL("https://fixture.invalid/");
globalThis.localStorage = { getItem:()=>null };
const source = `
export { saveRecord } from "./domain/saveRecord";
export { Entry, AuthScreen } from "./features/Auth";
export { Dashboard } from "./features/Dashboard";
export { TermsPage } from "./features/Settings";
export { HarborContext } from "./components/harbor";
export { ScreenView, PanelView } from "./components/screens";
export { More } from "./components/operations-pages";
export { CompletionForm, RenewalForm, TaskOptions, Directory } from "./components/operations-forms";
export { Tasks } from "./features/Tasks";
export { RequestStatus } from "./repairs/RequestStatus";
export { PropertiesList, PropertyDetail } from "./features/Properties";
export { OnboardingFlow } from "./features/Onboarding";
export { RepairInbox } from "./repairs/RepairInbox";
export { TenantRequestScreen } from "./features/TenantRequest";`;
const {outputFiles} = await build({
  stdin: {contents:source,loader:'tsx',resolveDir:process.cwd()+'/src/app'},
  write:false,bundle:true,platform:'node',format:'cjs',external:['react','react-dom'],
  define:{'import.meta.env':'{}'},jsx:'automatic'
});
const screens = {};
new Function('require','module','exports',outputFiles[0].text)(require,screens,{});
const root=screens.exports;
const empty={properties:[],tenants:[],maintenance:[],tasks:[],docs:[],activity:[]};
const data={...empty,properties:[{id:'p',name:'Test home',units:2,address:'Sample street',city:'Test',imageUrl:''}],
 tenants:[{id:'t',propertyId:'p',name:'Tenant',unit:'1',rent:875,status:'active',leaseEnd:''}],
 maintenance:[{id:'m',title:'Leaking tap',propertyId:'p',priority:'high',status:'open'}]};
const base = {data,profile:{name:'Test Owner'},requests:[],tenantRequests:[],reminders:[],propertyId:'p',email:'owner@example.com'};
const render = (name,props={})=>renderToStaticMarkup(React.createElement(root[name],{...base,...props}));
assert.match(render('Dashboard'),/Attention Brief/);
assert.match(render('Dashboard',{data:empty}),/caught up/);
assert.doesNotMatch(render('Dashboard',{data:empty,ready:false}),/caught up/);
assert.match(render('RepairInbox',{ready:true}),/Leaking tap/);
assert.match(render('PropertiesList'),/Test home/);
assert.match(render('PropertyDetail'),/Private maintenance link/);
assert.match(render('PropertyDetail'),/Property Passport/);
assert.match(render('OnboardingFlow'),/Full name/);
assert.match(render('AuthScreen'),/Welcome back/);
assert.match(render('TenantRequestScreen',{route:{token:'fixture'}}),/Report a maintenance issue/);
assert.match(render('RequestStatus',{token:'fixture'}),/Checking request/);
const task={id:'a',title:'Filter',status:'pending',repeat:'1m',priority:'medium',type:'maintenance',dueDate:'2026-01-31',propertyId:'p'};
assert.match(render('TaskOptions'),/Maintenance templates/);
assert.match(render('Tasks',{data:{...data,tasks:[task]}}),/Monthly/);
assert.match(render('CompletionForm',{task}),/Next due/);
assert.match(render('Directory'),/Record decision/);
assert.match(render('RenewalForm',{tenant:data.tenants[0]}),/Renewal agreed/);
const portfolio={...data,tasks:[task],assets:[{id:'x',propertyId:'p',name:'Heat pump',status:'active'}],
 docs:[{id:'d',propertyId:'p',name:'Warranty',type:'warranty',date:'2026-01-01'}]};
const routes={equipment:'p',history:'p',asset:'x',contractors:null,alerts:null,preferences:null,
 plans:null,billing:null,cancel:null,limit:null,document:'d',tenant:'t',lease:'t',link:'t',
 task:'a',templates:null,profile:null,linkReady:'t',activation:'t',offline:null};
function check(component,value,pattern){
 const html=renderToStaticMarkup(React.createElement(root.HarborContext.Provider,
  {value:{...base,back:()=>{},sync:'saved',...value}},React.createElement(root[component])));
 assert.match(html,pattern,JSON.stringify(value.route||value.panel));
}
assert.match(render('Entry'),/Sign In/i);
for(const data of [portfolio,empty]){
 check('More',{data},/Settings/i);
 for(const [screen,id] of Object.entries(routes)){
  const labels={asset:/Heat pump/,document:/Warranty/,tenant:/Tenant profile/,task:/Filter/,lease:/Lease detail/};
  check('ScreenView',{data,route:{screen,id}},data===portfolio && labels[screen] || /[a-z]/i);
 }
 for(const kind of ['assetForm','replacement','service','contractor','quick']){
  check('PanelView',{data,panel:{kind,id:kind==='replacement'?'x':undefined}},/<(button|form|p|div)/);
 }
}
console.log('React render checks passed including all 20 detail routes and 5 panels with populated and empty portfolios.');
assert.match(render('OnboardingFlow',{name:'Alex'}),/Step 1 of 3/);
assert.match(render('TenantRequestScreen',{route:{token:''}}),/no longer available/);
assert.match(render('TenantRequestScreen',{route:{token:'fixture'}}),/Add photo or PDF/);
assert.match(render('RenewalForm',{tenant:data.tenants[0]}),/type="radio"/);
for(const [screen,id,pattern] of [
 ['activation','t',/Step 3 of 3/],['linkReady','t',/Finish setup/],['tenant','t',/Active repairs/],
 ['preferences',undefined,/Quiet hours/],['billing',undefined,/Billing is not connected/],
 ['limit',undefined,/Your portfolio is growing/],['offline',undefined,/Retry sync/],
 ['document','d',/No file attached/],['history','p',/Leaking tap/]
])check('ScreenView',{data:portfolio,route:{screen,id},sync:'pending'},pattern);
console.log('Setup, lease, maintenance, billing, offline and document states passed.');

assert.match(render('TermsPage'), /Clear terms for beta use/);

const home = root.saveRecord(empty,'property',{name:'Sample',units:'2',address:'Street',city:'City'},null);
const propertyId = home.properties[0].id;
assert.equal(home.properties[0].units,2);
const occupied = root.saveRecord(home,'tenant',{name:'Resident',propertyId,unit:'1',rent:'900',status:'active'},null);
assert.equal(occupied.tenants[0].propertyId,propertyId);
assert.equal(occupied.tenants[0].rent,900);
const attached = root.saveRecord(occupied,'document',{propertyId,name:'Lease',type:'lease'},null,{filePath:'fixture/lease.pdf'});
const renamed = root.saveRecord(attached,'document',{propertyId,name:'Updated',type:'lease'},{kind:'document',item:attached.docs[0]});
assert.equal(renamed.docs.length,1);
assert.equal(renamed.docs[0].filePath,'fixture/lease.pdf');
assert.equal(attached.docs[0].name,'Lease');
console.log('Property, tenant and document command checks passed.');
