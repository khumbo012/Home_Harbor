import { pathToFileURL } from 'node:url';
import { publicEntryPaths } from './release-check.mjs';

export async function monitorPublic(value, {fetcher = fetch, timeoutMs = 15000} = {}) {
  const base = new URL(value);
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/') {
    throw new Error('Provide a bare HTTPS origin');
  }
  return Promise.all(['/', ...publicEntryPaths].map(async route => {
    const start = Date.now();
    const issues = [];
    let status = null;
    try {
      const response = await fetcher(base.origin + route, {redirect:'manual', signal:AbortSignal.timeout(timeoutMs)});
      status = response.status;
      if (status !== 200) issues.push('HTTP_STATUS');
      else {
        if (!/text\/html/i.test(response.headers.get('content-type') || '')) issues.push('CONTENT_TYPE');
        const html = await response.text();
        if (!/<div id="root"/.test(html) || !/src="\/assets\/[^"]+\.js"/.test(html)) issues.push('APP_SHELL');
        if (route === '/request/') {
          if (!/no-store/i.test(response.headers.get('cache-control') || '')) issues.push('CACHE_POLICY');
          if (!/^no-referrer$/i.test(response.headers.get('referrer-policy') || '')) issues.push('REFERRER_POLICY');
        }
      }
    } catch { issues.push('NETWORK_OR_TIMEOUT'); }
    return {route, status, elapsedMs:Date.now()-start, issues};
  }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const results = await monitorPublic(process.argv[2] || 'https://home-harbor.vercel.app');
    for (const result of results) console.log(JSON.stringify(result));
    if (results.some(result => result.issues.length)) process.exitCode = 1;
  } catch { console.error('Invalid monitor configuration'); process.exitCode = 1; }
}
