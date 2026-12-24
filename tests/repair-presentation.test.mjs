import test from 'node:test';
import assert from 'node:assert/strict';
import { repairGroup, repairResponsibility, timelineEvents } from '../src/app/repairs/repairPresentation.mjs';

test('automatically progressing repairs do not appear as owner decisions', () => {
  for (const repairStatus of ['dispatching','scheduled','rebooking','awaiting_tenant_availability','pending_tenant_confirmation','callback_review']) assert.equal(repairGroup({status:'in-progress',repairStatus}), 'handled');
});
test('exceptions, urgency and unknown states remain visible to the owner', () => {
  for (const repairStatus of ['owner_review','callback_disputed','needs_dispatch','unexpected_new_state']) assert.equal(repairGroup({status:'in-progress',repairStatus}), 'decision');
  assert.equal(repairGroup({status:'open',urgency:'high',repairStatus:'scheduled'}), 'decision');
});
test('closed repairs and legacy records are classified accurately', () => {
  assert.equal(repairGroup({status:'resolved'}), 'finished');
  assert.equal(repairGroup({status:'in-progress',repairStatus:'closed_no_response'}), 'finished');
  assert.equal(repairGroup({status:'open'}), 'decision');
  assert.equal(repairGroup({status:'in-progress'}), 'handled');
});
test('timeline is chronological, preserves repeated events and omits invalid timestamps', () => {
  const events = timelineEvents([{at:'2026-12-03T00:00:00Z',action:'book'},{at:'bad',action:'tick'},{at:'2026-12-02T00:00:00Z',action:'approve'}], '2026-12-01T00:00:00Z');
  assert.deepEqual(events.map(e=>e.action), ['submitted','approve','book']);
  assert.equal(repairResponsibility('callback_disputed').responsible, 'Owner');
  assert.equal(repairResponsibility('awaiting_tenant_availability').responsible, 'Tenant');
  assert.equal(repairResponsibility('unknown').responsible, 'Owner');
});
