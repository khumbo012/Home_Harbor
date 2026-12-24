// Only inspect claims after Auth has verified this exact access token.
export function recentPassword(token, id, now = Date.now() / 1000) {
  try {
    const body = token.split('.')[1].replaceAll('-', '+').replaceAll('_', '/');
    const claims = JSON.parse(atob(body));
    return claims.sub === id && Array.isArray(claims.amr) &&
      claims.amr.some(a => a.method === 'password' && Number.isFinite(a.timestamp) &&
        a.timestamp <= now + 30 && a.timestamp >= now - 300);
  } catch {
    return false;
  }
}

export async function eraseAccount(client, id) {
  const buckets = new Set(['documents', 'tenant-request-files', 'repair-photos']);
  let last;
  for (let i = 0; i < 50; i++) {
    const {data, error} = await client.rpc('account_file_batch', {p_owner:id});
    if (error || !Array.isArray(data)) throw Error('File inventory failed');
    if (!data.length) {
      const result = await client.auth.admin.deleteUser(id, false);
      if (result.error) throw Error('Account removal failed');
      return;
    }
    const first = JSON.stringify(data[0]);
    if (last === first) throw Error('No progress');
    last = first;
    for (const row of data) {
      if (!buckets.has(row.bucket_id) || !row.name.startsWith(id + '/')) throw Error('Invalid scope');
    }
    for (const bucket of buckets) {
      const paths = data.filter(row => row.bucket_id === bucket).map(row => row.name);
      if (paths.length && (await client.storage.from(bucket).remove(paths)).error) throw Error('File removal failed');
    }
  }
  throw Error('Retry remaining files');
}
