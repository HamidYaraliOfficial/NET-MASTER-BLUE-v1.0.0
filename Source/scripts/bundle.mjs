// Bundles web/ -> android/app/src/main/assets/www (JS: esbuild IIFE, target chrome61; CSS: physical fallbacks for logical props)
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.env.WWW_OUT || path.join(root, 'android/app/src/main/assets/www');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });

await build({
  entryPoints: [path.join(root, 'web/src/main.js')], bundle: true, minify: true, format: 'iife',
  target: 'chrome61', outfile: path.join(out, 'app.js'), legalComments: 'none', logLevel: 'warning'
});

// CSS: add physical equivalents for margin-inline-start/end so WebView < 87 lays out identically
let css = fs.readFileSync(path.join(root, 'web/app.css'), 'utf8');
const extra = [];
css.replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => {
  sel = sel.trim();
  if (sel.startsWith('@')) return m;
  const s = body.match(/margin-inline-start:([^;}]+)/), e = body.match(/margin-inline-end:([^;}]+)/);
  if (s) extra.push(`[dir=ltr] ${sel}{margin-left:${s[1]}}[dir=rtl] ${sel}{margin-right:${s[1]}}`);
  if (e) extra.push(`[dir=ltr] ${sel}{margin-right:${e[1]}}[dir=rtl] ${sel}{margin-left:${e[1]}}`);
  return m;
});
// inline style="margin-inline-start:8px" used by pages -> handled by a utility selector below
extra.push('[dir=ltr] .ms8{margin-left:8px}[dir=rtl] .ms8{margin-right:8px}[dir=ltr] .ms10{margin-left:10px}[dir=rtl] .ms10{margin-right:10px}');
fs.writeFileSync(path.join(out, 'app.css'), css + '\n/* fallbacks for WebView < Chrome 87 */\n' + extra.join('\n') + '\n');

for (const f of ['index.html', 'boot.js']) fs.copyFileSync(path.join(root, 'web', f), path.join(out, f));
for (const f of fs.readdirSync(path.join(root, 'web/fonts'))) fs.copyFileSync(path.join(root, 'web/fonts', f), path.join(out, 'fonts', f));
console.log('bundle ok ->', out, (fs.statSync(path.join(out, 'app.js')).size / 1024).toFixed(0) + ' KB js');
