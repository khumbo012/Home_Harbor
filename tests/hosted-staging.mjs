// Opt-in. Only for disposable qa-<uuid>@example.invalid users on Home Harbor Staging.
import assert from "node:assert/strict";
import { build } from "esbuild";
import { createRequire } from "node:module";
import { exercise } from "./hosted-flow.mjs";
const {
  HH_QA_EMAIL: email,
  HH_QA_PASSWORD: password,
  HH_QA_KEY: key,
} = process.env;
const url = "https://rimxpwofskvcylgcrrvw.supabase.co";
assert.ok(
  /^qa-[a-f0-9-]{36}@example\.invalid$/.test(email) &&
    password &&
    key?.startsWith("sb_publishable_"),
);
const out = await build({
  stdin: {
    contents: `export * from './src/app/services';export {saveRecord} from './src/app/domain/saveRecord';`,
    resolveDir: process.cwd(),
  },
  platform: "node",
  packages: "external",
  format: "cjs",
  bundle: true,
  write: false,
  jsx: "automatic",
  define: {
    "import.meta.env": JSON.stringify({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_ANON_KEY: key,
    }),
  },
});
globalThis.window = Object.assign(new EventTarget(), {
  setTimeout,
  clearTimeout,
});
const cache = new Map();
globalThis.localStorage = {
  getItem: (k) => cache.get(k) ?? null,
  setItem: (k, v) => cache.set(k, v),
  removeItem: (k) => cache.delete(k),
};
Object.defineProperty(navigator, "onLine", {
  value: true,
  writable: true,
  configurable: true,
});
globalThis.document = { visibilityState: "visible" };
globalThis.BroadcastChannel = undefined;
window.location = { href: "http://localhost:5180/", replace: () => {} };
const mod = { exports: {} };
new Function("require", "module", "exports", out.outputFiles[0].text)(
  createRequire(import.meta.url),
  mod,
  mod.exports,
);
const api = mod.exports;
try {
  await exercise(
    api,
    assert,
    email,
    password,
    (label) => console.log("PASS", label),
    process.argv.includes("--delete-fixture"),
  );
} catch (error) {
  console.error(
    "Staging failure",
    error.name,
    error.stack.split("\n").find((line) => line.includes("hosted-flow.mjs:")),
  );
  process.exitCode = 1;
}
