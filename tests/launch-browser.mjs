export async function launchBrowser() {
  const { chromium, webkit } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
  if (process.env.HH_BROWSER === 'webkit') return webkit.launch({ headless: true });
  return chromium.launch({ headless: true, channel: process.env.BROWSER_CHANNEL || 'chrome' });
}
