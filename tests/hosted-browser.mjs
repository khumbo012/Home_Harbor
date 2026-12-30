import { build } from "esbuild";
import { writeFileSync } from "node:fs";
import { launchBrowser } from "./launch-browser.mjs";
import { assertHostedReport } from "./verify-qa-report.mjs";
import { assertFixtureConfig, stagingUrl as url } from "./qa-fixture-identity.mjs";
let fixture;
try { fixture = JSON.parse(process.env.HH_STAGING); }
catch { throw Error("Invalid disposable staging fixture JSON"); }
assertFixtureConfig(fixture);
const { email, password, key, id } = fixture;
const output = await build({
  entryPoints: ["tests/hosted-ui.jsx"],
  bundle: true,
  write: false,
  jsx: "automatic",
  minify: true,
  define: {
    "import.meta.env": JSON.stringify({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_ANON_KEY: key,
      VITE_REPAIR_AUTOMATION_PAUSED: "true",
    }),
    QA_LOGIN: JSON.stringify({ email, password, id }),
    "process.env.NODE_ENV": '"production"',
  },
});
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src ${url}; img-src data: blob:"><div id="app"></div><pre id="results"></pre><script>${output.outputFiles[0].text.replaceAll("</script", "<\\/script")}</script>`;
if (process.env.HH_QA_OUTPUT) {
  writeFileSync(process.env.HH_QA_OUTPUT, html, { mode: 0o600 });
} else {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({
      viewport: { width: 393, height: 852 },
      serviceWorkers: "block",
    });
    const origin = "https://home-harbor-rc1-staging-20261229.vercel.app/";
    await page.route("**/*", (route) => {
      const target = route.request().url();
      if (target === origin)
        return route.fulfill({ contentType: "text/html", body: html });
      return target.startsWith(url + "/") ? route.continue() : route.abort();
    });
    await page.goto(origin);
    await page.waitForFunction(
      () => document.querySelector("#results")?.textContent.includes("Hosted "),
      null,
      { timeout: 350000 },
    );
    const report = await page.locator("#results").textContent();
    console.log(report);
    assertHostedReport(report);
  } finally {
    await browser.close();
  }
}
