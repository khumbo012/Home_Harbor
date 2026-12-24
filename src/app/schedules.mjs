import {calendarKey, dateInput} from './calendar.mjs';

export const templates = [
  ['Replace HVAC filter','maintenance','90d'],
  ['Schedule furnace inspection','inspection','12m'],
  ['Test smoke detectors','inspection','1m'],
  ['Inspect gutters','maintenance','6m'],
  ['Check for plumbing leaks','inspection','6m'],
  ['Inspect water heater','inspection','12m'],
  ['Prepare property for winter','maintenance','12m'],
  ['Review upcoming lease expiration','lease',''],
];

export const intervals = {
  '7d':'Weekly','30d':'Every 30 days','90d':'Every 90 days',
  '1m':'Monthly','3m':'Every 3 months','6m':'Every 6 months','12m':'Annually'
};

// Work with calendar dates. UTC here avoids daylight-saving hour shifts.
function parse(value) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value) || dateInput(value)!==value)
    throw Error('Choose a valid calendar date.');
  return new Date(value+'T00:00:00Z');
}

export function nextOccurrence(task, completed, basis, today=calendarKey()) {
  if (!Object.hasOwn(intervals,task.repeat) || !['schedule','completion'].includes(basis))
    throw Error('Choose a repeat interval and schedule.');
  const actual=parse(completed);
  if (actual>parse(today)) throw Error('Completion date cannot be in the future.');
  const source=basis==='schedule'?parse(task.dueDate):actual;
  const step=parseInt(task.repeat,10);
  const anchorDay=basis==='schedule' && task.anchorDay || source.getUTCDate();
  const due=new Date(source);
  let skipped=0;
  if(task.repeat.endsWith('d')){
    skipped=Math.max(0,Math.floor((actual-source)/(86400000*step)));
    due.setUTCDate(source.getUTCDate()+step*(skipped+1));
  } else {
    const months=(actual.getUTCFullYear()-source.getUTCFullYear())*12+actual.getUTCMonth()-source.getUTCMonth();
    let count=Math.max(1,Math.floor(months/step));
    for(;;count++){
      due.setUTCFullYear(source.getUTCFullYear(),source.getUTCMonth()+step*count+1,0);
      due.setUTCDate(Math.min(anchorDay,due.getUTCDate()));
      if(due>actual) break;
    }
    skipped=count-1;
  }
  if(due.getUTCFullYear()>9999) throw Error('Next date is outside the supported range.');
  return {dueDate:due.toISOString().slice(0,10),anchorDay,skipped};
}

export function finishOccurrence(tasks,id,date,basis,note,today=calendarKey()){
  const task=tasks.find(t=>t.id===id);
  if(!task || task.status!=='pending') return tasks;
  const {dueDate,anchorDay,skipped}=nextOccurrence(task,date,basis,today);
  const series=task.series || id;
  const ordinal=task.ordinal || 0;
  const nextId=series+':'+(ordinal+1);
  if(tasks.some(t=>t.id===nextId || (t.id!==id && t.series===series && t.status==='pending')))
    throw Error('A successor already exists. Refresh your portfolio.');
  const done={...task,series,ordinal,status:'done',completedOn:date,completionNote:note.trim(),basis,skipped};
  const next={...task,series,ordinal:ordinal+1,id:nextId,basis,anchorDay,dueDate};
  return [...tasks.map(t=>t.id===id?done:t),next];
}

export const decisions=['Decision pending','Under discussion','Renewal agreed','Lease ending','Month-to-month'];
export function recordDecision(tenant,entry,today=calendarKey()){
  const {choice,apply,start,end,rent}=entry;
  if(!decisions.includes(choice)) throw Error('Select a decision.');
  if(tenant.history?.some(h=>h.id===entry.id)) return tenant;
  const previous={leaseStart:tenant.leaseStart,leaseEnd:tenant.leaseEnd,rent:tenant.rent,
    status:tenant.status,propertyId:tenant.propertyId,unit:tenant.unit};
  let terms={};
  if(start) parse(start);
  if(end) parse(end);
  if(start && end && end<start) throw Error('The end date must follow the start date.');
  if(rent && (!Number.isFinite(Number(rent)) || Number(rent)<0)) throw Error('Enter a valid contractual rent.');
  if(apply){
    if(choice!=='Renewal agreed' && choice!=='Month-to-month') throw Error('Confirm a renewal before applying terms.');
    parse(start);
    if(tenant.leaseEnd && start<=dateInput(tenant.leaseEnd)) throw Error('Start the new term after the existing lease ends.');
    if(choice==='Renewal agreed' && parse(end)<parse(start)) throw Error('The end date must follow the start date.');
    if(rent==='' || !Number.isFinite(Number(rent)) || Number(rent)<0) throw Error('Enter a valid contractual rent.');
    if(start>today) throw Error('Record the decision now. Apply the new terms on or after their start date.');
    if(choice==='Renewal agreed' && end<today) throw Error('The new term has already ended.');
    terms={leaseStart:start,leaseEnd:choice==='Month-to-month'?'':end,rent:Number(rent),status:'active'};
  }
  const history=[...(tenant.history || []),{...entry,previous,recordedOn:today}];
  return {...tenant,...terms,history};
}

// A correction to existing terms also retains the former values.
export function preserveTerm(previous,updated,id,today=calendarKey()){
  const keys=['leaseStart','leaseEnd','rent','status','propertyId','unit'];
  if(!previous || keys.every(k=>previous[k]===updated[k])) return updated;
  const entry={id,choice:'Lease details edited',apply:true,recordedOn:today,
    start:updated.leaseStart,end:updated.leaseEnd,rent:String(updated.rent),note:'',
    previous:Object.fromEntries(keys.map(key=>[key,previous[key]]))};
  return {...updated,history:[...(previous.history || []),entry]};
}

export function moveOut(data,id,date=calendarKey()){
  const resident=data.tenants.find(t=>t.id===id);
  if(!resident) return data;
  return {
    ...data,
    tenants:data.tenants.filter(t=>t.id!==id),
    formerTenants:[...(data.formerTenants || []),{...resident,movedOutOn:date}],
  };
}
