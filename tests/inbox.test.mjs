import test from 'node:test';
import assert from 'node:assert/strict';
import {repairRows,narrowRepairs} from '../src/app/repairs/inbox.mjs';

const data = {properties:[{id:'p',name:'Garden'}],maintenance:[
  {id:'1',propertyId:'p',title:'Sink',priority:'low',vendor:'Plumbing',status:'in-progress'},
  {id:'2',propertyId:'p',title:'Outlet',priority:'high',status:'resolved'},
]};
const requests=[{id:'1',propertyId:'q',title:'AC',unit:'4B',urgency:'high',status:'open'}];
test('inbox preserves owner and tenant IDs and gives precedence to resolution',()=>{
  const rows=repairRows(data,requests);
  assert.equal(new Set(rows.map(r=>r.key)).size,3);
  assert.equal(rows.find(r=>r.item.title==='Sink').group,'handled');
  assert.equal(rows.find(r=>r.item.title==='Outlet').group,'finished');
  assert.equal(rows.find(r=>r.item.title==='AC').group,'decision');
});
test('property, priority and text filters intersect without changing source records',()=>{
  const rows=repairRows(data,requests);
  assert.equal(narrowRepairs(rows,' PLUMB ','p',false).length,1);
  assert.equal(narrowRepairs(rows,'garden','p',true).length,1);
  assert.equal(narrowRepairs(rows,'4b','p',true).length,0);
  assert.equal(narrowRepairs(rows,'4b','q',true).length,1);
  assert.equal(rows.length,3);
});
