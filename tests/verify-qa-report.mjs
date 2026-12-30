import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export function screenInventory(markdown) {
  const rows = [...markdown.matchAll(/^\| (\d+) \| (.*?) \|/gm)].map(m=>[Number(m[1]),m[2]]);
  assert.equal(rows.length,49,'Screen inventory must contain 49 records');
  assert.deepEqual(rows.map(r=>r[0]),Array.from({length:49},(_,i)=>i+1),'Screen IDs must be sequential and unique');
  return rows;
}
export function assertScreenReport(report,inventory){
  const lines=report.trim().split(/\r?\n/);
  assert.equal(lines[0], 'Home Harbor QA 49/49','Screen suite did not report 49/49');
  assert.equal(lines.length,50,'Screen report must include exactly 49 explicit results');
  for(const [id,name] of inventory) assert.equal(lines[id],id+' '+name+' PASS','Missing screen PASS: '+id);
}
export const hostedRequiredLabels = [
  'UI password login','UI onboarding, duplex, tenant and lease read-back',
  'UI empty property deletion and cloud read-back','UI equipment edit and cloud read-back',
  'UI recurring task reschedule and cloud read-back','UI pending task cancellation and cloud read-back',
  'UI binary upload and exact signed byte read-back','UI signed binary download and exact bytes',
  'UI binary replacement and exact signed byte read-back','UI document removal with intended private file retention',
  'UI equipment archive and retained cloud record',
  'password sign-in','onboarding and two-unit property','tenant and lease','unit grant',
  'intake, attachment, replay and owner inbox','manual repair and tenant tracking in-progress',
  'manual repair and tenant tracking resolved','equipment','recurring task','service, completion and successor',
  'document metadata','signed document read and record removal','renewal decision and activity',
  'revocation','offline queue replay','sign-out and sign-in',
];
export function assertHostedReport(report){
  const lines=report.trim().split(/\r?\n/);
  assert.equal(lines.at(-1),'Hosted PASS','Hosted run did not report PASS');
  const steps = lines.slice(0,-1);
  for(const label of hostedRequiredLabels) assert.equal(steps.filter(s=>s===label).length,1,'Required hosted result missing or duplicated: '+label);
  assert.equal(steps.filter(s=>s==='account removal after restart'||s==='disposable account removal').length,1,'No explicit account-deletion verification');
  assert.equal(steps.length,hostedRequiredLabels.length+1,'Unexpected or duplicate hosted result');
}
if(process.argv[1] && import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const report=await readFile(process.argv[2],'utf8');
  if(process.argv[3]==='Hosted PASS') assertHostedReport(report);
  else assertScreenReport(report,screenInventory(await readFile(process.argv[4],'utf8')));
  console.log('Explicit QA evidence verified.');
}
