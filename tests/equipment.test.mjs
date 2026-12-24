import assert from 'node:assert/strict';
import {test} from 'node:test';
import {saveEquipment, recordService} from '../src/app/domain/equipment.mjs';
const asset={id:'a',name:'Heat pump',status:'Active',propertyId:'p'};
const data={properties:[{id:'p'},{id:'q'}],docs:[{id:'d',propertyId:'q'}],maintenance:[],
 tasks:[{id:'t',assetId:'a',propertyId:'p',status:'pending',dueDate:'2026-01-31',repeat:'1m'}]};
const service={assetId:'a',date:'2026-01-31',work:'Changed filter',taskId:'t'};
test('equipment service completes one recurring occurrence and keeps service history on replacement',()=>{
 const registered=saveEquipment(data,asset);
 const done=recordService(registered,service,true,'2026-02-01');
 assert.equal(done.tasks[0].status,'done');
 assert.equal(done.tasks[1].dueDate,'2026-02-28');
 assert.equal(done.tasks[1].assetId,'a');
 assert.equal(registered.tasks[0].status,'pending');
 const replaced=saveEquipment(done,{...asset,id:'b',predecessor:'a'},true);
 assert.equal(replaced.assets[0].status,'Replaced');
 assert.equal(replaced.services[0].assetId,'a');
 assert.throws(()=>recordService(replaced,service,false),/equipment/);
});
test('service rejects invalid dates, unrelated documents and mismatched equipment tasks',()=>{
 const registered=saveEquipment(data,asset);
 for(const date of ['','2026-02-30','2026-04-01'])
   assert.throws(()=>recordService(registered,{...service,date},true,'2026-03-01'),/date/);
 assert.throws(()=>recordService(registered,{...service,documentId:'d'},false),/document/);
 assert.throws(()=>recordService(saveEquipment(registered,{...asset,id:'b'}),{...service,assetId:'b'},true),/task/);
 assert.throws(()=>saveEquipment(registered,{...asset,id:'b',propertyId:'q',predecessor:'a'},true),/original property/);
});
