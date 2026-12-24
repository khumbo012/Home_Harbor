import React from 'react';
import { createRoot } from 'react-dom/client';
import { Dashboard } from '../src/app/features/Dashboard';
import { RepairTimeline } from '../src/app/repairs/RepairTimeline';
import '../src/styles/index.css';
const noop = () => {};
const common = {ownerId:'test',propertyId:'p1',propertyName:'Maple',unit:'A',tenantName:'Test tenant',tenantPhone:'',tenantEmail:'',description:'Test fixture only',permissionToEnter:false,preferredTimes:'',urgency:'low' as const,createdAt:'2026-12-01T12:00:00Z'};
const requests = [
  {...common,id:'decision',title:'Scheduling conflict',status:'in-progress' as const,repairStatus:'owner_review'},
  {...common,id:'handled',title:'Sink appointment',status:'in-progress' as const,repairStatus:'scheduled'},
  {...common,id:'finished',title:'Door repaired',status:'resolved' as const,repairStatus:'closed_confirmed'},
];
createRoot(document.getElementById('root')!).render(<><Dashboard data={{properties:[],tenants:[],tasks:[],maintenance:[],docs:[],activity:[]}} profile={{name:'Owner',email:'',portfolioName:''}} reminders={[]} tenantRequests={requests} notificationsEnabled={false} onNav={noop} onToggleNotifications={noop} onAddTask={noop} onAddMaintenance={noop} onAddDocument={noop} onOpenProperty={noop} onOpenTenantRequest={noop} /><div className="mx-auto max-w-lg p-4"><RepairTimeline createdAt={common.createdAt} job={{id:'test',state:{status:'scheduled',trade:'Plumbing',timezone:'America/New_York',history:[{at:'2026-12-02T12:00:00Z',action:'approve',status:'dispatching'},{at:'2026-12-03T12:00:00Z',action:'book',status:'scheduled'}]}}} /></div></>);
