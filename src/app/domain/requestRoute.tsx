export function getTenantRequestRoute() {
  if (!/^\/request(?:\/|$)/.test(location.pathname)) return null;
  const tracking = location.hash.startsWith("#track/");
  const token = location.hash.slice(tracking ? 7 : 1);
  return { tracking, token: /^\/request\/?$/.test(location.pathname) && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(token) ? token : "" };
}
