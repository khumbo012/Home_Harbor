export function accountPortfolio(portfolio, defaultProfile) {
  if (portfolio?.data != null) validatePortfolio(portfolio.data);
  // Missing cloud fields must never fall back to another account's cache or demo data.
  const empty = { properties: [], tenants: [], maintenance: [], tasks: [], docs: [], activity: [] };
  return {
    profile: { ...defaultProfile, ...(portfolio?.profile || {}) },
    data: { ...empty, ...(portfolio?.data || {}) },
    onboarded: Boolean(portfolio?.onboarded),
  };
}

// Reject malformed snapshots before they can replace recoverable owner data.
export function validatePortfolio(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid portfolio');
  for (const key of ['properties','tenants','maintenance','tasks','docs','activity','formerTenants','assets','services','contractors','readAlerts']) {
    if (key in data && !Array.isArray(data[key])) throw new Error('Invalid portfolio collection');
  }
}
