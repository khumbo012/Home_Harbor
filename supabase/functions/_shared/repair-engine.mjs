export const HOUR = 3600000;
const DAY = 24 * HOUR;
const iso = (n) => new Date(n).toISOString();
const time = (s) => Date.parse(s);
const fail = (message) => { throw new Error(message); };
const id = () => crypto.randomUUID();
export function windowsValid(windows, now) {
  if (!Array.isArray(windows) || windows.length < 1 || windows.length > 6) fail('Provide 1–6 availability windows.');
  for (const w of windows) if (!w.id || !Number.isFinite(time(w.start)) || !Number.isFinite(time(w.end)) || time(w.start) < now + DAY || time(w.end) <= time(w.start) || time(w.end) - time(w.start) > 12 * HOUR) fail('Windows must start at least 24 hours ahead and last no more than 12 hours.');
  if (new Set(windows.map(w => w.id)).size !== windows.length) fail('Window identifiers must be unique.');
  return windows;
}
export function createRepair(request, settings, now) {
  if (request.urgency === 'high') fail('Urgent repairs require owner review and manual coordination.');
  if (!request.auto_booking_consent) fail('Tenant automatic booking consent is required.');
  windowsValid(request.availability_windows, now);
  if (!/^\+[1-9]\d{7,14}$/.test(request.tenant_phone)) fail('Tenant phone must include country code.');
  if (!settings.vendors?.length) fail('Add ranked vendors first.');
  if (!/^\+[1-9]\d{7,14}$/.test(settings.owner_phone) || settings.vendors.some(v => !v.id || !v.name || !/^\+[1-9]\d{7,14}$/.test(v.phone))) fail('Owner and vendor phone numbers must include country code.');
  if (new Set(settings.vendors.map(v => v.phone)).size !== settings.vendors.length || new Set(settings.vendors.map(v => v.id)).size !== settings.vendors.length) fail('Each ranked vendor must be unique.');
  if (settings.vendors.some(v => v.phone === request.tenant_phone)) fail('Vendor and tenant phone numbers must be different.');
  new Intl.DateTimeFormat('en', { timeZone: settings.timezone }).format();
  return { status: 'needs_dispatch', requestId: request.id, title: request.title, description: request.description,
    property: request.property_name, unit: request.unit, tenantName: request.tenant_name, tenantPhone: request.tenant_phone,
    tenantToken: id(), ownerPhone: settings.owner_phone, timezone: settings.timezone, accessDetails: settings.access_details || '',
    trade: settings.trade, vendors: settings.vendors, windows: request.availability_windows, consent: true,
    unattendedAuthorized: false, assignment: null, appointment: null, usedVendorIds: [], cancellations: [], history: [] };
}
export function transition(input, action, now = Date.now()) {
  const s = structuredClone(input), effects = [];
  const send = (role, text, extra = {}) => {
    const cancellation = extra.cancellationId && s.cancellations.find(c => c.id === extra.cancellationId);
    effects.push({ id: id(), role, text, phone: role === 'owner' ? s.ownerPhone : role === 'tenant' ? s.tenantPhone : cancellation ? cancellation.vendor.phone : s.assignment?.vendor.phone,
      token: role === 'owner' ? null : role === 'tenant' ? s.tenantToken : cancellation ? cancellation.token : role === 'vendor' ? s.assignment?.token : null,
      assignmentId: s.assignment?.id, timezone: s.timezone, appointment: structuredClone(s.appointment),
      availability: extra.windows ? structuredClone(s.windows) : [], access: extra.includeAccess ? s.accessDetails : null, ...extra });
  };
  const owner = (text) => { s.status = 'owner_review'; send('owner', text); };
  const active = () => s.assignment && !s.assignment.released;
  const requireVendor = () => { if (!active()) fail('This vendor offer has expired.'); };
  const cancel = (appointment) => {
    if (!appointment) return;
    const c = { id: id(), at: iso(now), appointment, vendor: structuredClone(s.assignment.vendor), token: id(), acknowledgedAt: null, callSent: false, ownerAlerted: false };
    s.cancellations.push(c);
    send('cancellation', `URGENT: Your visit at ${s.property}, ${s.unit} on ${appointment.start} is cancelled. Please explicitly acknowledge.`, { cancellationId: c.id });
  };
  const dispatch = () => {
    const vendor = s.vendors.find(v => !s.usedVendorIds.includes(v.id));
    if (!vendor) { owner('All ranked vendors have declined or expired. Please coordinate this repair.'); return; }
    s.usedVendorIds.push(vendor.id);
    s.assignment = { id: id(), token: id(), vendor, offeredAt: iso(now), deadline: iso(now + 48 * HOUR), reminded: false, softHoldUsed: false, released: false };
    s.status = 'dispatching'; s.rebook = null; s.proposal = null; s.unattendedAuthorized = false;
    send('vendor', `Repair offer: ${s.title}. ${s.description}. ${s.property}, ${s.unit}. Review tenant availability and book:`, { windows: true });
  };
  const book = (window, unattended = false) => {
    requireVendor();
    if (!['dispatching', 'rebooking', 'awaiting_tenant_availability'].includes(s.status)) fail('This repair cannot be booked in its current state.');
    if (s.status === 'dispatching' && now >= time(s.assignment.deadline)) fail('This offer has expired.');
    if (!window || time(window.start) < now + DAY || time(window.end) <= time(window.start)) fail('Bookings require at least 24 hours notice.');
    if (unattended && (!s.unattendedAuthorized || !s.accessDetails)) fail('Explicit unattended-entry authorization and access details are required.');
    if (!unattended && !s.consent) fail('Tenant automatic booking consent is required.');
    if (s.appointment && (s.appointment.start !== window.start || s.appointment.end !== window.end)) cancel(s.appointment);
    s.appointment = { start: window.start, end: window.end, unattended, vendorId: s.assignment.vendor.id };
    s.status = 'scheduled'; s.rebook = null; s.proposal = null;
    send('tenant', 'Appointment confirmed. No reconfirmation needed. Use your link to request a change.');
    send('vendor', 'Appointment confirmed.', { includeAccess: unattended });
  };
  switch (action.type) {
    case 'approve':
      if (s.status !== 'needs_dispatch') fail('Dispatch is already approved.');
      dispatch(); break;
    case 'book': {
      const w = s.windows.find(w => w.id === action.windowId);
      if (!w) fail('Choose an offered availability window.');
      book(w); break;
    }
    case 'book_unattended':
      windowsValid([{ id: 'unattended', start: action.start, end: action.end }], now);
      book({ start: action.start, end: action.end }, true); break;
    case 'soft_hold':
      requireVendor();
      if (s.status !== 'dispatching' || now >= time(s.assignment.deadline)) fail('This dispatch offer is no longer active.');
      if (!s.assignment.softHoldUsed) { s.assignment.softHoldUsed = true; s.assignment.softHoldUntil = iso(Math.min(now + 12 * HOUR, time(s.assignment.deadline))); }
      send('vendor', `Please confirm a time by ${s.assignment.softHoldUntil}. The original 48-hour deadline remains in effect.`); break;
    case 'decline':
    case 'release':
      requireVendor();
      if (!['dispatching', 'rebooking', 'awaiting_tenant_availability'].includes(s.status)) fail('Contact the owner to release a confirmed visit.');
      s.assignment.released = true;
      if (s.appointment) { cancel(s.appointment); s.appointment = null; }
      if (s.windows.some(w => time(w.start) >= now + DAY)) dispatch();
      else { s.status = 'awaiting_tenant_availability'; s.waitingSince = iso(now); s.availabilityReminders = []; send('tenant', 'Please provide replacement availability.'); }
      break;
    case 'prefer_change':
    case 'cannot_access':
      if (!['scheduled', 'rebooking'].includes(s.status) || !s.appointment) fail('There is no active visit to change.');
      s.windows = []; s.proposal = null; s.waitingSince = iso(now); s.availabilityReminders = [];
      if (action.type === 'cannot_access') {
        if (action.authorizeUnattended === true && s.accessDetails) { s.unattendedAuthorized = true; s.appointment.unattended = true; s.status = 'scheduled'; s.waitingSince = null; s.rebook = null; send('vendor', 'Tenant explicitly authorized unattended entry for the confirmed visit.', { includeAccess: true }); send('tenant', 'Your original visit is preserved with unattended entry.'); }
        else { cancel(s.appointment); s.appointment = null; s.unattendedAuthorized = false; s.status = 'awaiting_tenant_availability'; s.rebook = null; send('tenant', 'Visit cancelled immediately. Your repair remains open. Please share new availability when ready.'); }
      } else { s.status = 'rebooking'; s.rebook = null; send('tenant', 'Your current visit remains active until a replacement is confirmed. Please share replacement windows.'); }
      break;
    case 'availability':
      if (!['awaiting_tenant_availability', 'rebooking'].includes(s.status)) fail('Replacement availability is not currently requested.');
      windowsValid(action.windows, now);
      if (action.consent !== true) fail('Agree to automatic booking of a supplied window.');
      s.windows = action.windows; s.consent = true; s.waitingSince = null; s.proposal = null;
      if (active()) { s.status = 'rebooking'; s.rebook = { startedAt: iso(now), reminded: false, optionsSent: false, ownerAlerted: false }; send('vendor', 'Tenant supplied replacement availability. You have first chance to rebook.', { windows: true }); }
      else dispatch(); break;
    case 'authorize_unattended':
      requireVendor();
      if (!['awaiting_tenant_availability', 'rebooking', 'dispatching'].includes(s.status) || !s.accessDetails) fail('Unattended entry is not available for this repair.');
      s.unattendedAuthorized = true;
      send('vendor', 'Tenant explicitly authorized unattended entry. You may book a visit with at least 24 hours notice.'); break;
    case 'propose':
      requireVendor();
      if (s.status !== 'rebooking') fail('Alternative times are available during rebooking.');
      if (!Array.isArray(action.windows) || action.windows.length < 2 || action.windows.length > 3) fail('Propose 2–3 alternative windows.');
      windowsValid(action.windows, now);
      s.proposal = { windows: action.windows, expiresAt: iso(now + 12 * HOUR) };
      s.rebook = null; send('tenant', 'Your vendor proposed alternative times. Choose one within 12 hours.'); break;
    case 'accept_proposal': {
      if (!s.proposal || now >= time(s.proposal.expiresAt)) fail('These proposed times expired.');
      const w = s.proposal.windows.find(w => w.id === action.windowId);
      if (!w) fail('Choose one of the proposed times.');
      s.windows = [w]; s.consent = true; book(w); break;
    }
    case 'ack_cancel': {
      const c = s.cancellations.find(c => c.id === action.cancellationId);
      if (!c) fail('Cancellation not found.');
      c.acknowledgedAt ||= iso(now); break;
    }
    case 'complete':
      requireVendor();
      if (s.status !== 'scheduled') fail('Only a scheduled repair can be reported complete.');
      if (typeof action.photoPath !== 'string' || !action.photoPath) fail('One after photo is required.');
      s.completion = { photoPath: action.photoPath, summary: String(action.summary || '').slice(0, 4000), at: iso(now), reminded: false };
      s.status = 'pending_tenant_confirmation'; send('tenant', 'Your vendor reported completion. Please choose Looks Good or Still Not Fixed.'); break;
    case 'looks_good':
      if (s.status !== 'pending_tenant_confirmation') fail('This repair is not awaiting confirmation.');
      s.status = 'closed_confirmed'; s.closedAt = iso(now); send('vendor', 'Tenant confirmed the repair. Thank you.'); break;
    case 'still_not_fixed':
      if (s.status !== 'pending_tenant_confirmation' && !(s.status === 'closed_no_response' && now <= time(s.closedAt) + 7 * DAY)) fail('Callback window is not open. Contact the owner.');
      requireVendor(); s.status = 'callback_review'; send('vendor', 'Tenant reports the repair is still not fixed. Choose Free Callback or New Issue / Fee Applies.'); break;
    case 'free_callback':
      requireVendor(); if (s.status !== 'callback_review') fail('No callback is awaiting review.');
      s.status = 'awaiting_tenant_availability'; s.appointment = null; s.windows = []; s.waitingSince = iso(now); s.availabilityReminders = []; s.completion = null; s.unattendedAuthorized = false;
      send('tenant', 'Vendor agreed to a free callback. Please provide availability.'); break;
    case 'fee_applies':
      requireVendor(); if (s.status !== 'callback_review') fail('No callback is awaiting review.');
      s.status = 'callback_disputed'; send('owner', 'Callback disputed: vendor reports a new issue or fee. Automation paused for owner review.'); break;
    case 'clarify':
      requireVendor(); if (s.rebook) s.rebook.lastReplyAt = iso(now);
      send('vendor', 'Please choose a numbered window, or use your link to decline, propose alternatives, or report completion.', { windows: true }); break;
    case 'tick': {
      if (s.status === 'dispatching') {
        if (now >= time(s.assignment.deadline)) { s.assignment.released = true; send('vendor', 'Offer released. Booking access has been revoked.'); dispatch(); }
        else if (!s.assignment.reminded && now >= time(s.assignment.offeredAt) + DAY) { s.assignment.reminded = true; send('vendor', 'Reminder: please book or decline this repair.', { windows: true }); }
        if (s.status === 'dispatching' && s.assignment.softHoldUntil && !s.assignment.softHoldExpired && now >= time(s.assignment.softHoldUntil)) { s.assignment.softHoldExpired = true; send('vendor', 'Your 12-hour hold has ended. Please book or decline before the original deadline.'); }
      }
      if (s.waitingSince && ['awaiting_tenant_availability', 'rebooking'].includes(s.status)) {
        for (const hours of [4, 24]) if (!(s.availabilityReminders || []).includes(hours) && now >= time(s.waitingSince) + hours * HOUR) { (s.availabilityReminders ||= []).push(hours); send('tenant', 'Please share replacement availability so your repair can be scheduled.'); }
      }
      if (s.status === 'rebooking' && s.rebook) {
        const elapsed = now - time(s.rebook.startedAt);
        if (elapsed >= 12 * HOUR && !s.rebook.reminded) { s.rebook.reminded = true; send('vendor', 'Reminder: please rebook using the tenant windows.'); }
        if (elapsed >= DAY && !s.rebook.optionsSent) { s.rebook.optionsSent = true; send('vendor', 'No matching time? Choose Propose My Own Time or Release Job. You have not been removed.'); }
        if (now >= time(s.rebook.lastReplyAt || s.rebook.startedAt) + 48 * HOUR && !s.rebook.ownerAlerted) { s.rebook.ownerAlerted = true; owner('Vendor has been silent on rebooking for 48 hours. Please review the scheduling conflict.'); }
      }
      if (s.proposal && now >= time(s.proposal.expiresAt)) { s.proposal = null; owner('Tenant did not select a vendor alternative within 12 hours. Please resolve the scheduling conflict.'); }
      for (const c of s.cancellations) if (!c.acknowledgedAt) {
        if (!c.callSent && now >= time(c.at) + 4 * 60000) { c.callSent = true; send('cancellation', 'Urgent visit cancellation. Press 1 to acknowledge.', { channel: 'call', cancellationId: c.id }); }
        if (!c.ownerAlerted && now >= time(c.at) + 10 * 60000) { c.ownerAlerted = true; send('owner', `Vendor has not acknowledged cancellation for ${s.title}. Please contact them immediately.`, { cancellationId: c.id }); }
      }
      if (s.status === 'pending_tenant_confirmation') {
        if (now >= time(s.completion.at) + 48 * HOUR) { s.status = 'closed_no_response'; s.closedAt = iso(now); send('tenant', 'Closed — No Tenant Response. You may reopen this repair for 7 days using your link.'); }
        else if (!s.completion.reminded && now >= time(s.completion.at) + DAY) { s.completion.reminded = true; send('tenant', 'Reminder: please confirm Looks Good or Still Not Fixed.'); }
      }
      break;
    }
    default: fail('Unsupported repair action.');
  }
  if (action.type !== 'tick' || effects.length) s.history.push({ at: iso(now), action: action.type, status: s.status });
  return { state: s, effects, nextTick: nextTick(s, now) };
}
export function nextTick(s, now) {
  const due = [];
  if (s.status === 'dispatching') { due.push(time(s.assignment.deadline)); if (!s.assignment.reminded) due.push(time(s.assignment.offeredAt) + DAY); if (s.assignment.softHoldUntil && !s.assignment.softHoldExpired) due.push(time(s.assignment.softHoldUntil)); }
  if (s.waitingSince && ['awaiting_tenant_availability', 'rebooking'].includes(s.status)) for (const h of [4, 24]) if (!(s.availabilityReminders || []).includes(h)) due.push(time(s.waitingSince) + h * HOUR);
  if (s.status === 'rebooking' && s.rebook) for (const [flag, h] of [['reminded', 12], ['optionsSent', 24], ['ownerAlerted', 48]]) if (!s.rebook[flag]) due.push(time(flag === 'ownerAlerted' ? s.rebook.lastReplyAt || s.rebook.startedAt : s.rebook.startedAt) + h * HOUR);
  if (s.proposal) due.push(time(s.proposal.expiresAt));
  for (const c of s.cancellations || []) if (!c.acknowledgedAt) { if (!c.callSent) due.push(time(c.at) + 4 * 60000); if (!c.ownerAlerted) due.push(time(c.at) + 10 * 60000); }
  if (s.status === 'pending_tenant_confirmation') { due.push(time(s.completion.at) + 48 * HOUR); if (!s.completion.reminded) due.push(time(s.completion.at) + DAY); }
  return due.length ? iso(Math.max(now, Math.min(...due))) : null;
}
