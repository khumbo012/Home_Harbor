export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_INTAKE_BYTES = MAX_FILE_BYTES + 64000;
export const FILE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];

export class IntakeError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function text(input, field, max, required = false) {
  const value = input[field];
  if (value !== undefined && typeof value !== 'string') throw new IntakeError(`Invalid ${field}.`);
  const clean = (value || '').trim();
  if ((required && !clean) || clean.length > max || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(clean)) throw new IntakeError(`Check ${field}.`);
  return clean;
}

export function validateIntake(input, now = Date.now()) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new IntakeError('Invalid request.');
  const allowed = ['title','description','unit','tenantName','tenantEmail','tenantPhone','urgency','permissionToEnter','preferredTimes','availabilityWindows','autoBookingConsent','website'];
  if (Object.keys(input).some(k => !allowed.includes(k))) throw new IntakeError('Unexpected request fields.');
  if (input.website) throw new IntakeError('Request could not be accepted.');
  const data = {
    title: text(input, 'title', 160, true), description: text(input, 'description', 6000, true),
    unit: text(input, 'unit', 100, true), tenantName: text(input, 'tenantName', 120, true),
    tenantEmail: text(input, 'tenantEmail', 254), tenantPhone: text(input, 'tenantPhone', 40, true),
    preferredTimes: text(input, 'preferredTimes', 500),
    urgency: input.urgency, permissionToEnter: input.permissionToEnter === true,
    autoBookingConsent: input.autoBookingConsent === true, availabilityWindows: [],
  };
  if (!['low','medium','high'].includes(data.urgency)) throw new IntakeError('Choose an urgency.');
  if (!/^\+?[\d ()-]{7,40}$/.test(data.tenantPhone) || data.tenantPhone.replace(/\D/g, '').length < 7) throw new IntakeError('Enter a valid phone number.');
  if (data.tenantEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.tenantEmail)) throw new IntakeError('Enter a valid email.');
  if (input.permissionToEnter !== undefined && typeof input.permissionToEnter !== 'boolean') throw new IntakeError('Check permission to enter.');
  if (input.autoBookingConsent !== undefined && typeof input.autoBookingConsent !== 'boolean') throw new IntakeError('Check scheduling consent.');
  if (data.autoBookingConsent) {
    const windows = input.availabilityWindows;
    if (!Array.isArray(windows) || windows.length < 1 || windows.length > 6) throw new IntakeError('Provide 1-6 availability windows.');
    const ids = new Set();
    data.availabilityWindows = windows.map(w => {
      if (!w || typeof w !== 'object' || typeof w.id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(w.id) || ids.has(w.id)) throw new IntakeError('Invalid availability window.');
      ids.add(w.id);
      if (![w.start,w.end].every(t => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{3})?Z$/.test(t))) throw new IntakeError('Invalid availability dates.');
      const start = Date.parse(w.start), end = Date.parse(w.end);
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < now + 86400000 || end <= start || end - start > 43200000 || start > now + 180 * 86400000) throw new IntakeError('Windows must start at least 24 hours ahead and last no more than 12 hours.');
      return { id: w.id, start: new Date(start).toISOString(), end: new Date(end).toISOString() };
    });
  }
  return data;
}

export function validateIntakeFile(bytes, type, name) {
  if (!bytes?.length || bytes.length > MAX_FILE_BYTES) throw new IntakeError('Choose a file no larger than 5 MB.');
  if (!FILE_TYPES.includes(type)) throw new IntakeError('Choose a JPEG, PNG, WebP, HEIC photo or PDF.');
  const ascii = (offset, length) => new TextDecoder().decode(bytes.slice(offset, offset + length));
  const valid = {
    'image/jpeg': bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
    'image/png': [137,80,78,71,13,10,26,10].every((n,i) => bytes[i] === n),
    'image/webp': ascii(0,4) === 'RIFF' && ascii(8,4) === 'WEBP',
    'image/heic': ascii(4,4) === 'ftyp' && ['heic','heix','hevc','hevx','mif1'].includes(ascii(8,4)),
    'application/pdf': ascii(0,5) === '%PDF-',
  };
  if (!valid[type]) throw new IntakeError('The file contents do not match its type.');
  const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf' };
  return { extension: extensions[type], name: String(name || 'attachment').replace(/[\\/\u0000-\u001f\u007f]/g, '_').slice(0, 160) };
}

export async function readIntakeBody(request, limit = MAX_INTAKE_BYTES) {
  if (Number(request.headers.get('content-length')) > limit) throw new IntakeError('Request too large.', 413);
  if (!request.body) throw new IntakeError('Request body is required.');
  const reader = request.body.getReader(), chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new IntakeError('Request too large.', 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return bytes;
}

export async function sha256(value) {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(b => b.toString(16).padStart(2, '0')).join('');
}
