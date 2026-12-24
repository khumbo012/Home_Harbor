import React from 'react';


import {HarborContext} from '../src/app/components/harbor';
import {ScreenView,PanelView} from '../src/app/components/screens';
import {More} from '../src/app/components/operations-pages';
import {CompletionForm,Directory,RenewalForm} from '../src/app/components/operations-forms';
import {RequestStatus} from '../src/app/repairs/RequestStatus';
import {RepairInbox} from '../src/app/repairs/RepairInbox';
import {Entry,AuthScreen} from '../src/app/features/Auth';
import {OwnerWorkspace} from '../src/app/features/OwnerWorkspace';
import {Dashboard} from '../src/app/features/Dashboard';
import {SettingsScreen} from '../src/app/features/Settings';
import {PropertiesList,PropertyDetail} from '../src/app/features/Properties';
import {Tasks} from '../src/app/features/Tasks';
import {Documents} from '../src/app/features/Documents';
import {TenantRequestScreen} from '../src/app/features/TenantRequest';
import {TenantRequestDrawer} from '../src/app/features/RequestReview';
import {AppModal} from '../src/app/features/RecordEditor';

const empty={properties:[],tenants:[],maintenance:[],tasks:[],docs:[],activity:[]};
const task={id:'a',title:'Filter',status:'pending',repeat:'1m',priority:'medium',type:'maintenance',dueDate:'2026-01-31',propertyId:'p'};
const tenant={id:'t',propertyId:'p',name:'Resident',unit:'1',rent:875,status:'active',leaseEnd:''};
const data={...empty,properties:[{id:'p',name:'QA home',units:2,address:'Example',city:'Test',imageUrl:''}],
 tenants:[tenant],tasks:[task],assets:[{id:'x',propertyId:'p',name:'Heat pump',status:'Active'}],
 docs:[{id:'d',propertyId:'p',name:'Invoice',type:'invoice',date:'2026-01-01'}],
 maintenance:[{id:'m',title:'Leaking tap',propertyId:'p',priority:'high',status:'open'}]};
export const base={data,profile:{name:'Alex'},requests:[],tenantRequests:[],reminders:[],propertyId:'p',ready:true,back:()=>{},sync:'saved',preset:{}};

export function* screens(){
 for(const [id,screen,key,re] of [
 [1,'billing',null,/Billing is not connected/],[2,'cancel',null,/Confirm cancellation/],[3,'plans',null,/Annual/],[4,'limit',null,/portfolio is growing/],
 [7,'activation','t',/Step 3 of 3/],[12,'linkReady','t',/Finish setup/],[16,'contractors',null,/Contractor/i],[17,'link','t',/link/i],
 [19,'alerts',null,/Notifications/i],[20,'preferences',null,/Quiet hours/],[26,'asset','x',/Heat pump/],[27,'equipment','p',/Heat pump/],
 [28,'history','p',/Leaking tap/],[29,'document','d',/Invoice/],[35,'offline',null,/Retry sync/],[40,'task','a',/Filter/],
 [42,'templates',null,/templates/i],[47,'lease','t',/Lease detail/],[49,'tenant','t',/Tenant profile/]]){
  yield [id,ScreenView,{},{route:{screen,id:key},sync:id===35?'pending':'saved'},re];
 }
 for(const [id,kind,re] of [[21,'quick',/task/i],[25,'assetForm',/equipment/i],[31,'service',/service/i]]){
  yield [id,PanelView,{},{panel:{kind}},re];
 }
 for(const [id,view,props,re] of [
 [5,Dashboard,{data:empty},/caught up/],[6,Dashboard,{},/Attention Brief/],[10,AuthScreen,{signup:true},/Full name/],[13,AuthScreen,{},/Welcome back/],[14,Entry,{},/Get Started/],
 [15,CompletionForm,{task},/Next due/],[18,More,{},/Settings/],[22,SettingsScreen,{},/Edit profile/],[23,PropertyDetail,{},/Property Passport/],
 [24,PropertiesList,{},/QA home/],[30,Documents,{},/Invoice/],[32,AppModal,{kind:'document'},/Upload Document/],
 [33,RepairInbox,{data:empty},/No repairs/],[34,TenantRequestScreen,{route:{token:''}},/no longer available/],
 [37,RepairInbox,{},/Leaking tap/],[38,TenantRequestDrawer,{request:{title:'Tap',status:'open',createdAt:'2026-01-01'}},/Repair status/],
 [39,AppModal,{kind:'task'},/New Task/],[41,Tasks,{},/Filter/],[45,RequestStatus,{token:'fixture'},/Reference QA01/],
 [46,Directory,{},/Record decision/],[48,RenewalForm,{tenant},/Renewal agreed/]]){
  yield [id,view,props,{},re];
 }
}
