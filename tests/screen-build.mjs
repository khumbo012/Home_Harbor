import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const names = [...readFileSync('docs/ui-review/HomeHarbor-QA.md','utf8').matchAll(/^\| (\d+) \| (.*?) \|/gm)].map(m=>m[2]);
if(names.length!==49) throw Error('Screen inventory changed');
const result = await build({entryPoints:['tests/screen-browser.tsx'],bundle:true,write:false,jsx:'automatic',minify:true,
 define:{'import.meta.env':'{}','process.env.NODE_ENV':'"production"',SCREEN_NAMES:JSON.stringify(names)},
 plugins:[{name:'isolated-services',setup(b){
 b.onResolve({filter:/\/services$/},()=>({path:process.cwd()+'/tests/screen-services.ts'}));
 }}]});
const css=readFileSync('dist/assets/'+readdirSync('dist/assets').find(x=>x.endsWith('.css')),'utf8');
writeFileSync(process.env.HH_QA_OUTPUT ?? '/tmp/HomeHarborQA.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:"><title>Home Harbor QA</title><style>${css}</style><div id="app"></div><pre id="results"></pre><script>${result.outputFiles[0].text.replaceAll('</script','<\\/script')}</script>`);
