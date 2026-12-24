import { test } from 'node:test';
import assert from 'node:assert/strict';
import {validateIntake, validateIntakeFile, readIntakeBody, MAX_FILE_BYTES} from '../supabase/functions/_shared/tenant-intake.mjs';
const form = {title:'Tap',description:'Leaking',tenantName:'Test',unit:'A',tenantPhone:'+15551234567',urgency:'high'};
test('intake never accepts owner, status, upload path or implied consent', () => {
  for (const extra of [{ownerId:'x'},{status:'resolved'},{filePath:'x'},{website:'bot'},{autoBookingConsent:'yes'},{title:' '},{description:'x'.repeat(6001)}])
    assert.throws(()=>validateIntake({...form,...extra}));
  assert.equal(validateIntake(form).permissionToEnter,false);
  assert.equal(validateIntake(form).urgency,'high');
});
test('intake validates consent and future windows',()=>{
  const w={id:'1',start:'2030-01-02T01:00:00Z',end:'2030-01-02T02:00:00Z'};
  const submit=windows=>validateIntake({...form,autoBookingConsent:true,availabilityWindows:windows},Date.parse('2030-01-01T00:00:00Z'));
  assert.equal(submit([w]).availabilityWindows.length,1);
  for(const windows of [[],[w,w],[{...w,start:'2030-01-01T03:00:00Z'}]]) assert.throws(()=>submit(windows));
});
test('reject empty, oversize, unsupported and mismatched uploads',async()=>{
  for(const bytes of [new Uint8Array(),new Uint8Array(MAX_FILE_BYTES+1),Buffer.from('text')])
    assert.throws(()=>validateIntakeFile(bytes,'image/png','file.png'));
  assert.throws(()=>validateIntakeFile(Buffer.from('<svg/>'),'image/svg+xml','x.svg'));
  assert.equal(validateIntakeFile(Buffer.from('%PDF-1.7'),'application/pdf','x.pdf').extension,'pdf');
  await assert.rejects(readIntakeBody(new Request('https://example.test',{method:'POST',body:'abcdef'}),5),/too large/);
});
