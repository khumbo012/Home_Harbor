import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {assertScreenReport,assertHostedReport,screenInventory,hostedRequiredLabels} from './verify-qa-report.mjs';
const inventory=screenInventory(await readFile('docs/ui-review/HomeHarbor-QA.md','utf8'));
test('screen acceptance cannot pass with a missing, failing or duplicated screen result',()=>{
  const lines=['Home Harbor QA 49/49',...inventory.map(([n,name])=>n+' '+name+' PASS')];
  assertScreenReport(lines.join('\n'),inventory);
  for(const corrupt of [lines.slice(0,-1),lines.map((line,i)=>i===49?lines[48]:line),
    lines.map((line,i)=>i===12?line.replace('PASS','FAIL'):line)]) assert.throws(()=>assertScreenReport(corrupt.join('\n'),inventory));
});
test('hosted acceptance requires all named workflow assertions and verified deletion after restart or direct deletion',()=>{
  for(const deletion of ['account removal after restart','disposable account removal']){
    const lines=[...hostedRequiredLabels,deletion,'Hosted PASS'];
    assertHostedReport(lines.join('\n'));
    for(const corrupt of [lines.slice(1),lines.filter(line=>line!==deletion),[...lines.slice(0,-1),lines[0],'Hosted PASS']])
      assert.throws(()=>assertHostedReport(corrupt.join('\n')));
  }
  assert.throws(()=>assertHostedReport('Hosted PASS'));
});
