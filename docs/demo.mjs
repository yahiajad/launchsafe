// Renders docs/demo.gif: a terminal typing `npx launchsafe` in a typical AI-built app, then the real output.
// Needs playwright-core and Chrome (set CHROME) plus ffmpeg. Run: node docs/demo.mjs
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const HERE = dirname(fileURLToPath(import.meta.url));
const fake = (p, n) => p + Array.from({ length: n }, (_, i) => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[(i * 7 + 3) % 56]).join('');
const dir = join(mkdtempSync(join(tmpdir(), 'demo-')), 'my-ai-app');
const files = {
  'package.json': JSON.stringify({ dependencies: { react: '18', vite: '5', '@supabase/supabase-js': '2' } }),
  'src/chat.js': `const key = "${fake('sk-proj-', 48)}"\nawait fetch("https://api.openai.com/v1/chat/completions", { headers: { Authorization: "Bearer " + key } })`,
  '.env': `VITE_SUPABASE_URL=https://abc.supabase.co\nSTRIPE_SECRET_KEY=${fake('sk_' + 'live_', 30)}\n`,
  'supabase/migrations/001_init.sql': 'create table profiles (id uuid primary key, email text, phone text);',
};
for (const [f, b] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), b); }
const g = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
g('init', '-q'); g('config', 'user.email', 'd@d'); g('config', 'user.name', 'd'); g('add', '.'); g('commit', '-qm', 'my app'); g('remote', 'add', 'origin', 'git@github.com:me/my-ai-app.git');
const out = spawnSync('node', [join(HERE, '..', 'bin', 'launchsafe.mjs')], { cwd: dir, encoding: 'utf8', env: { ...process.env, FORCE_COLOR: '1' } }).stdout;

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const COL = { '1': 'font-weight:700', '2': 'color:#8a8f98', '1;31': 'color:#ff5f56;font-weight:700', '1;33': 'color:#ffbd2e;font-weight:700', '1;32': 'color:#27c93f;font-weight:700', '36': 'color:#5fd7ff' };
const html = line => esc(line).replace(/\x1b\[([\d;]+)m(.*?)\x1b\[0m/g, (_, c, t) => `<span style="${COL[c] || ''}">${t}</span>`);
const lines = out.replace(/\n+$/, '').split('\n');

const page_html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#e9e7e2;display:flex;align-items:center;justify-content:center;height:100vh;font-family:ui-monospace,Menlo,monospace}
.win{width:1120px;height:820px;background:#16181d;border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.35);overflow:hidden}
.bar{height:38px;background:#23262d;display:flex;align-items:center;gap:8px;padding:0 16px}.bar i{width:12px;height:12px;border-radius:50%}
.t{height:738px;overflow:hidden;padding:22px 28px;color:#e6e6e6;font-size:17px;line-height:1.5;white-space:pre-wrap;word-break:break-word}
.p{color:#27c93f}.cur{display:inline-block;width:9px;height:19px;background:#e6e6e6;vertical-align:-3px}
</style><div class="win"><div class="bar"><i style="background:#ff5f56"></i><i style="background:#ffbd2e"></i><i style="background:#27c93f"></i></div><div class="t" id="t"></div></div>
<script>const L=${JSON.stringify(lines.map(html))};const CMD='npx launchsafe';
window.render=f=>{const typed=Math.max(0,Math.min(CMD.length,Math.floor((f-8)/2)));let s='<span class="p">~/my-ai-app $</span> '+CMD.slice(0,typed);
const start=8+CMD.length*2+10;if(f<start){s+='<span class="cur"></span>';}else{s+='\\n'+L.slice(0,Math.min(L.length,Math.floor((f-start)/2)+1)).join('\\n');}
document.getElementById('t').innerHTML=s;const t=document.getElementById('t');t.scrollTop=t.scrollHeight;};</script>`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
await page.setContent(page_html);
const frames = mkdtempSync(join(tmpdir(), 'frames-'));
const total = 8 + 14 * 2 + 10 + lines.length * 2 + 90;
for (let f = 0; f < total; f++) { await page.evaluate(n => window.render(n), f); await page.screenshot({ path: join(frames, `${String(f).padStart(4, '0')}.png`) }); }
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '15', '-i', join(frames, '%04d.png'), '-vf', 'scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none', join(HERE, 'demo.gif')]);
rmSync(frames, { recursive: true });
console.log('wrote docs/demo.gif,', total, 'frames');
