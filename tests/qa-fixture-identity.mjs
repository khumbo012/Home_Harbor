// QA-only fail-closed identity binding. No credentials or account IDs are logged.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const stagingUrl = 'https://rimxpwofskvcylgcrrvw.supabase.co';
export function assertFixtureConfig({email,id,password,key}) {
  if (typeof email !== 'string' || !email.startsWith('qa-') ||
      !email.endsWith('@example.invalid') ||
      !uuid.test(email.slice(3,-'@example.invalid'.length)) ||
      !uuid.test(id || '') || typeof password !== 'string' || !password ||
      !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key || ''))
    throw Error('Invalid disposable staging fixture configuration');
}
export function assertFixtureIdentity(user, {email,id}) {
  if (!uuid.test(id || '') || !user || user.id !== id || user.email !== email ||
      !user.email_confirmed_at)
    throw Error('Staging fixture identity mismatch');
}
