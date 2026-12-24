import test from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { createRepair, transition, HOUR, windowsValid } from '../supabase/functions/_shared/repair-engine.mjs';
globalThis.crypto ||= webcrypto;
const now = Date.parse('2026-12-01T12:00:00Z');
const w = (hours, id = 'w1') => ({ id, start: new Date(now + hours * HOUR).toISOString(), end: new Date(now + (hours + 2) * HOUR).toISOString() });
const request = { id: 'r1', title: 'Leaking sink', description: 'Kitchen sink leaks', urgency: 'low', auto_booking_consent: true, availability_windows: [w(240)], tenant_phone: '+15551230001', property_name: 'Maple', unit: 'A' };
const settings = { owner_phone: '+15551230002', timezone: 'America/New_York', trade: 'Plumbing', access_details: 'Lockbox', vendors: [{ id: 'v1', name: 'First', phone: '+15551230003' }, { id: 'v2', name: 'Second', phone: '+15551230004' }] };
const initial = () => createRepair(request, settings, now);
const step = (s, type, hours = 0, payload = {}) => transition(s, { type, ...payload }, now + hours * HOUR);
const offered = () => step(initial(), 'approve').state;
const booked = () => step(offered(), 'book', 0, { windowId: 'w1' }).state;

test('urgent requests and missing consent cannot enter automated dispatch', () => {
  assert.throws(() => createRepair({ ...request, urgency: 'high' }, settings, now), /Urgent/);
  assert.throws(() => createRepair({ ...request, auto_booking_consent: false }, settings, now), /consent/);
});
test('invalid, too-soon and duplicate availability are rejected', () => {
  assert.throws(() => windowsValid([w(23)], now), /24 hours/);
  assert.throws(() => windowsValid([w(25), w(26)], now), /unique/);
  assert.throws(() => windowsValid([{ id: 'bad', start: 'bad', end: 'bad' }], now));
  assert.doesNotThrow(() => windowsValid([w(24)], now));
});
test('24-hour reminder is sent once; 48-hour release revokes the original offer', () => {
  const first = offered(); const reminder = step(first, 'tick', 24);
  assert.equal(reminder.effects.length, 1);
  assert.equal(step(reminder.state, 'tick', 25).effects.length, 0);
  const next = step(reminder.state, 'tick', 48);
  assert.equal(next.state.assignment.vendor.id, 'v2');
  assert.notEqual(next.state.assignment.token, first.assignment.token);
  assert.equal(next.effects[0].phone, settings.vendors[0].phone);
  assert.equal(next.effects[1].phone, settings.vendors[1].phone);
});
test('only one soft hold is allowed and it cannot extend 48-hour deadline', () => {
  const hold = step(offered(), 'soft_hold', 45).state;
  assert.equal(hold.assignment.softHoldUntil, new Date(now + 48 * HOUR).toISOString());
  const again = step(hold, 'soft_hold', 46).state;
  assert.equal(again.assignment.softHoldUntil, hold.assignment.softHoldUntil);
  assert.equal(step(again, 'tick', 48).state.assignment.vendor.id, 'v2');
});
test('exhausted ranked list alerts owner', () => {
  const next = step(offered(), 'decline').state;
  const last = step(next, 'decline');
  assert.equal(last.state.status, 'owner_review'); assert.equal(last.effects.at(-1).role, 'owner');
});
test('confirmed appointment stops dispatch escalation and enforces live notice', () => {
  assert.throws(() => step(offered(), 'book', 217, { windowId: 'w1' }), /24 hours|expired/);
  const s = booked(); assert.equal(s.status, 'scheduled');
  assert.equal(step(s, 'tick', 60).effects.length, 0);
  assert.throws(() => step(s, 'book', 1, { windowId: 'w1' }), /current state/);
});
test('expired vendor cannot book even before a worker tick', () => {
  assert.throws(() => step(offered(), 'book', 48, { windowId: 'w1' }), /expired/);
});
test('preferring another time preserves original appointment until replacement', () => {
  const original = booked(); const changed = step(original, 'prefer_change').state;
  assert.deepEqual(changed.appointment, original.appointment);
  const supplied = step(changed, 'availability', 1, { windows: [w(300, 'new')], consent: true }).state;
  assert.deepEqual(supplied.appointment, original.appointment);
  const rebooked = step(supplied, 'book', 2, { windowId: 'new' });
  assert.equal(rebooked.state.appointment.start, w(300).start);
  assert.equal(rebooked.state.cancellations.length, 1);
});
test('cannot access cancels immediately without replacement form', () => {
  const result = step(booked(), 'cannot_access');
  assert.equal(result.state.appointment, null);
  assert.equal(result.state.status, 'awaiting_tenant_availability');
  assert.equal(result.effects[0].role, 'cancellation');
  const reminders = step(result.state, 'tick', 4);
  assert.ok(reminders.effects.some(e => e.role === 'tenant'));
  const later = step(reminders.state, 'tick', 24);
  assert.ok(later.effects.some(e => e.role === 'tenant'));
});
test('unattended preservation requires explicit permission AND access details', () => {
  const preserved = step(booked(), 'cannot_access', 0, { authorizeUnattended: true }).state;
  assert.equal(preserved.status, 'scheduled'); assert.equal(preserved.appointment.unattended, true);
  const noAccess = booked(); noAccess.accessDetails = '';
  assert.equal(step(noAccess, 'cannot_access', 0, { authorizeUnattended: true }).state.appointment, null);
  assert.throws(() => step(offered(), 'book_unattended', 0, { start: w(240).start, end: w(240).end }), /authorization/);
});
test('rebooking retains vendor at 24 hours, then escalates 48-hour silence', () => {
  const changed = step(booked(), 'prefer_change').state;
  let s = step(changed, 'availability', 0, { windows: [w(300)], consent: true }).state;
  assert.ok(step(s, 'tick', 12).effects.some(e => /Reminder/.test(e.text)));
  s = step(s, 'tick', 24).state;
  assert.equal(s.assignment.vendor.id, 'v1'); assert.equal(s.status, 'rebooking');
  assert.equal(step(s, 'tick', 48).state.status, 'owner_review');
});
test('vendor alternatives expire in 12 hours; stale tenant acceptance cannot book', () => {
  let s = step(booked(), 'prefer_change').state;
  s = step(s, 'availability', 0, { windows: [w(300)], consent: true }).state;
  s = step(s, 'propose', 0, { windows: [w(310, 'a'), w(320, 'b')] }).state;
  assert.throws(() => step(s, 'accept_proposal', 12, { windowId: 'a' }), /expired/);
  assert.equal(step(s, 'tick', 12).state.status, 'owner_review');
  assert.equal(step(s, 'accept_proposal', 1, { windowId: 'a' }).state.status, 'scheduled');
});
test('cancellation calls at 4 minutes, owner SMS at 10, link view is not an acknowledgment', () => {
  const cancelled = step(booked(), 'cannot_access').state;
  let r = transition(cancelled, { type: 'tick' }, now + 4 * 60000);
  assert.ok(r.effects.some(e => e.channel === 'call'));
  r = transition(r.state, { type: 'tick' }, now + 10 * 60000);
  assert.ok(r.effects.some(e => e.role === 'owner'));
  const ack = step(cancelled, 'ack_cancel', 0, { cancellationId: cancelled.cancellations[0].id }).state;
  assert.equal(transition(ack, { type: 'tick' }, now + 10 * 60000).effects.length, 0);
});
test('completion requires photo, reminds once and closes after 48 hours', () => {
  assert.throws(() => step(booked(), 'complete'), /photo/);
  const complete = step(booked(), 'complete', 0, { photoPath: 'verified-upload.jpg' }).state;
  assert.equal(complete.status, 'pending_tenant_confirmation');
  const reminder = step(complete, 'tick', 24);
  assert.equal(reminder.effects.length, 1);
  assert.equal(step(reminder.state, 'tick', 25).effects.length, 0);
  assert.equal(step(complete, 'tick', 48).state.status, 'closed_no_response');
});
test('seven-day callback window, free callback and fee dispute follow original vendor', () => {
  const complete = step(booked(), 'complete', 0, { photoPath: 'verified-upload.jpg' }).state;
  const closed = step(complete, 'tick', 48).state;
  const callback = step(closed, 'still_not_fixed', 48 + 7 * 24).state;
  assert.equal(callback.assignment.vendor.id, 'v1');
  assert.equal(step(callback, 'free_callback', 48 + 7 * 24).state.status, 'awaiting_tenant_availability');
  assert.equal(step(callback, 'fee_applies', 48 + 7 * 24).state.status, 'callback_disputed');
  assert.throws(() => step(closed, 'still_not_fixed', 49 + 7 * 24), /window/);
});
test('unattended authorization does not follow reassignment to a different vendor', () => {
  const offeredJob = offered(); offeredJob.unattendedAuthorized = true;
  assert.equal(step(offeredJob, 'decline').state.unattendedAuthorized, false);
});
test('rebooking silence is measured from the latest vendor response', () => {
  let s = step(booked(), 'prefer_change').state;
  s = step(s, 'availability', 0, { windows: [w(300)], consent: true }).state;
  s = step(s, 'clarify', 30).state;
  assert.equal(step(s, 'tick', 48).state.status, 'rebooking');
  assert.equal(step(s, 'tick', 78).state.status, 'owner_review');
});
