import { mkdir, copyFile, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

// Fragment-based intake and tracking links must share the same entry document.
const html = await readFile('dist/index.html', 'utf8');
assert.match(html, /src="\/assets\/[^"]+\.js"/);
for (const path of ['request', 'privacy', 'support']) {
  const dir = 'dist/' + path;
  await mkdir(dir, {recursive:true});
  await copyFile('dist/index.html', dir + '/index.html');
  assert.equal(await readFile(dir + '/index.html','utf8'), html);
}
