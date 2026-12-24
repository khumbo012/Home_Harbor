import { cp, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const source = path.join(root, 'dist');
const stage = await mkdtemp(path.join(tmpdir(), 'home-harbor-web-'));
const config = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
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
console.log(stage);
