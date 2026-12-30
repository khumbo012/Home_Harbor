import { cp, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { validateReleaseEnvironment, checkBuiltSite } from './release-check.mjs';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'dist');
const config = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
const release = validateReleaseEnvironment(process.env);
// Build again with these exact, validated process variables. A previously built
// directory might point to a different backend or enable repair automation.
const build = spawnSync('npm',['run','build'],{cwd:root,env:process.env,stdio:'inherit'});
if (build.status !== 0) throw new Error('Release build failed; no deployment directory created.');
await checkBuiltSite(source, {release, config});
const stage = await mkdtemp(path.join(tmpdir(), 'home-harbor-web-'));
await cp(source, stage, { recursive: true });
await writeFile(path.join(stage, 'vercel.json'), JSON.stringify({
  // This directory contains the compiled site. Override project-level Vite build settings.
  framework: null,
  installCommand: '',
  buildCommand: '',
  outputDirectory: '.',
  rewrites: config.rewrites,
  headers: config.headers,
}, null, 2));
async function checkFiles(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.env') || entry.name === 'node_modules') throw new Error(`Unexpected deployment file: ${entry.name}`);
    if (entry.isDirectory()) await checkFiles(path.join(directory, entry.name));
  }
}
await checkFiles(stage);
await checkBuiltSite(stage, {release, config});
console.log(stage);
