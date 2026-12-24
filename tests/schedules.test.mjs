import {test} from 'node:test';
import assert from 'node:assert/strict';
import {moveOut,nextOccurrence,finishOccurrence,recordDecision,preserveTerm,templates,intervals} from '../src/app/schedules.mjs';
const task={id:'task',status:'pending',dueDate:'2026-01-31',repeat:'1m',title:'Inspect'};
const today='2026-12-21';
const next=(date,basis='schedule',t=task)=>nextOccurrence(t,date,basis,today);
test('fixed month-end series clamps February then restores the original day',()=>{
  const first=finishOccurrence([task],task.id,'2026-01-31','schedule','checked',today);
  assert.equal(first[1].dueDate,'2026-02-28');
  assert.equal(first[0].completionNote,'checked');
  assert.equal(next('2026-02-28','schedule',first[1]).dueDate,'2026-03-31');
  assert.equal(next('2026-02-28','completion',first[1]).dueDate,'2026-03-28');
});
test('duplicate completion returns the same records and never changes the original input',()=>{
  const done=finishOccurrence([task],task.id,today,'completion','',today);
  assert.equal(finishOccurrence(done,task.id,today,'schedule','',today),done);
  assert.equal(task.status,'pending');
  assert.throws(()=>finishOccurrence([task,done[1]],task.id,today,'schedule','',today));
});
test('late completion skips missed intervals without claiming they were performed',()=>{
  assert.deepEqual(next('2026-04-30'),{dueDate:'2026-05-31',anchorDay:31,skipped:3});
  assert.equal(next('2026-01-05','completion').dueDate,'2026-02-05');
  assert.equal(next('2026-01-05').dueDate,'2026-02-28');
});
test('weekly and annual intervals handle DST and leap years',()=>{
  for(const tz of ['America/Kentucky/Louisville','Pacific/Auckland','UTC']){
    process.env.TZ=tz;
    assert.equal(next('2026-03-07','completion',{repeat:'7d'}).dueDate,'2026-03-14');
    assert.equal(next('2024-02-29','completion',{repeat:'12m'}).dueDate,'2025-02-28');
    assert.equal(next('2026-11-01','completion',{repeat:'90d'}).dueDate,'2027-01-30');
  }
});
test('reject invalid dates, unsupported intervals and future completion',()=>{
  assert.throws(()=>next('2026-12-22'));
  assert.throws(()=>next('2026-02-29'));
  assert.throws(()=>next(today,'completion',{repeat:'0m'}));
  for(const [, ,repeat] of templates) assert.ok(!repeat || intervals[repeat]);
});
const tenant={id:'A',propertyId:'p',unit:'2A',leaseStart:'2025-12-01',leaseEnd:'2026-11-30',rent:800,status:'expired'};
const entry={id:'new',choice:'Renewal agreed',apply:false,start:'2026-12-01',end:'2027-11-30',rent:'900'};
test('recording a decision leaves occupancy, dates and rent intact unless confirmed',()=>{
  const noted=recordDecision(tenant,entry,today);
  assert.equal(noted.status,'expired');
  assert.equal(noted.rent,800);
  const renewed=recordDecision(noted,{...entry,apply:true,id:'yes'},today);
  assert.equal(renewed.status,'active');
  assert.equal(renewed.rent,900);
  assert.equal(renewed.history[1].previous.rent,800);
  assert.equal(recordDecision(renewed,{...entry,id:'yes'},today),renewed);
});
test('a future renewal may be recorded but cannot replace the active lease early',()=>{
  const future={...entry,start:'2027-01-01'};
  assert.equal(recordDecision(tenant,future,today).leaseEnd,tenant.leaseEnd);
  assert.throws(()=>recordDecision(tenant,{...future,apply:true},today));
  assert.throws(()=>recordDecision(tenant,{...entry,apply:true,start:tenant.leaseEnd},today));
  assert.throws(()=>recordDecision(tenant,{...entry,end:'2026-05-01'},today));
});
test('month-to-month clears expiration only on confirmation and edits retain earlier terms',()=>{
  const updated=recordDecision(tenant,{...entry,choice:'Month-to-month',end:'',apply:true},today);
  assert.equal(updated.leaseEnd,'');
  const edited=preserveTerm(updated,{...updated,rent:975},'edit',today);
  assert.equal(edited.history.length,2);
  assert.equal(edited.history[1].previous.rent,900);
  assert.equal(preserveTerm(edited,{...edited,phone:'123'},'contact',today).history.length,2);
});

test('move-out preserves history and removes only the selected occupant once',()=>{
  const recorded=recordDecision(tenant,entry,today);
  const other={...tenant,id:'B'};
  const updated=moveOut({tenants:[recorded,other]},tenant.id,today);
  assert.deepEqual(updated.tenants,[other]);
  assert.equal(updated.formerTenants[0].history[0].id,entry.id);
  assert.equal(updated.formerTenants[0].movedOutOn,today);
  assert.equal(moveOut(updated,tenant.id,today),updated);
});
