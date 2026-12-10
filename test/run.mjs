// Builds throwaway "vibe-coded" apps at runtime (fake keys are assembled from pieces so no real-looking
// secret ever sits in this repo) and checks launchsafe flags exactly what it should.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'launchsafe.mjs');
const fake = (prefix, n, set = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789') => prefix + Array.from({ length: n }, (_, i) => set[(i * 7 + 3) % set.length]).join('');
const jwt = role => ['eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9', Buffer.from(JSON.stringify({ iss: 'supabase', ref: 'abcdefghijklmnop', role })).toString('base64url'), fake('', 43)].join('.');

function app(files, { gitInit = true, commit = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'launchsafe-'));
  for (const [f, body] of Object.entries(files)) { mkdirSync(dirname(join(dir, f)), { recursive: true }); writeFileSync(join(dir, f), body); }
  if (gitInit) {
    const g = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
    g('init', '-q'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
    if (commit.length) { g('add', ...commit); g('commit', '-qm', 'init'); }
  }
  return dir;
}
const run = dir => { const r = spawnSync('node', [CLI, dir, '--json'], { encoding: 'utf8' }); return { code: r.status, ...JSON.parse(r.stdout) }; };

let failed = 0;
function test(name, fn) { try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); } }
const has = (r, level, frag) => { if (!r.findings.some(f => f.level === level && f.title.includes(frag))) throw new Error(`no ${level} finding containing "${frag}"; got: ${r.findings.map(f => f.level + ': ' + f.title).join(' | ')}`); };
const hasnt = (r, frag) => { const f = r.findings.find(f => f.title.includes(frag)); if (f) throw new Error(`unexpected finding: ${f.title} at ${f.where}`); };

const openai = fake('sk-proj-', 48), stripe = fake('sk_' + 'live_', 30);

test('the classic vibe-coded mess is caught', () => {
  const dir = app({
    'package.json': JSON.stringify({ dependencies: { react: '18', vite: '5', '@supabase/supabase-js': '2' } }),
    'src/App.jsx': `const r = await fetch("https://api.openai.com/v1/chat/completions", { headers: { Authorization: "Bearer ${openai}" } })`,
    'src/lib/supabase.js': `export const admin = createClient(url, "${jwt('service_role')}")`,
    'src/pay.js': `const stripeKey = "${stripe}"`,
    '.env': `VITE_OPENAI_API_KEY=${openai}\n`,
    'supabase/migrations/001.sql': 'create table public.profiles (id uuid primary key, email text);\ncreate table notes (id int);\nalter table notes enable row level security;',
    'firestore.rules': "rules_version = '2';\nservice cloud.firestore { match /databases/{db}/documents { match /{d=**} { allow read, write: if true; } } }",
  }, { commit: ['src', '.env', 'package.json'] });
  const r = run(dir);
  if (r.code !== 1) throw new Error('exit code ' + r.code);
  has(r, 'red', 'OpenAI API key is in code that runs in the visitor');
  has(r, 'red', 'calls a paid AI service straight from the browser');
  has(r, 'red', 'service_role key is in code that runs in the browser');
  has(r, 'red', 'Stripe secret key');
  has(r, 'red', 'VITE_OPENAI_API_KEY');
  has(r, 'red', '.env file is saved in git');
  has(r, 'red', '"profiles" table has no Row Level Security');
  hasnt(r, '"notes" table');
  has(r, 'red', 'Firebase database is open');
  has(r, 'yellow', 'only exists on this computer');
});

test('a careful app comes back clean', () => {
  const dir = app({
    'package.json': JSON.stringify({ dependencies: { next: '15', '@supabase/supabase-js': '2' } }),
    '.gitignore': '.env*\n!.env.example\nnode_modules\n',
    '.env.local': `OPENAI_API_KEY=${openai}\nSUPABASE_SERVICE_ROLE_KEY=${jwt('service_role')}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${jwt('anon')}\n`,
    '.env.example': 'OPENAI_API_KEY=your_api_key_here\n',
    'app/api/chat/route.ts': 'const r = await fetch("https://api.openai.com/v1/chat/completions", { headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` } })',
    'app/page.tsx': `'use client'\nconst supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)`,
    'supabase/migrations/001.sql': 'create table profiles (id uuid);\nalter table profiles enable row level security;',
  }, { commit: ['package.json', '.gitignore', 'app', 'supabase', '.env.example'] });
  execFileSync('git', ['-C', dir, 'remote', 'add', 'origin', 'git@github.com:me/app.git']);
  const r = run(dir);
  if (r.code !== 0 || r.findings.length) throw new Error('expected clean, got: ' + r.findings.map(f => f.title + ' @ ' + f.where).join(' | '));
});

test('.env not ignored and no git at all', () => {
  const a = run(app({ '.env': `OPENAI_API_KEY=${openai}\n`, 'index.js': 'console.log(1)' }));
  has(a, 'red', 'about to be uploaded');
  const b = run(app({ 'main.py': 'app.run(debug=True)' }, { gitInit: false }));
  has(b, 'yellow', 'no backup or undo');
  has(b, 'yellow', 'Debug mode');
  if (b.code !== 0) throw new Error('yellows alone should exit 0');
});

test('placeholders are not flagged', () => {
  const r = run(app({ 'README.md': 'Set OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx in .env', 'src/a.js': 'const k = "sk-your-api-key-here-your-api-key-here-123"' }, { commit: ['README.md', 'src'] }));
  hasnt(r, 'OpenAI');
});

test('a relative folder path reads .gitignore correctly', () => {
  const dir = app({ '.gitignore': '/.env\n', '.env': `OPENAI_API_KEY=${openai}\n` });
  const r = spawnSync('node', [CLI, '.' + '/' + dir.split('/').pop(), '--json'], { encoding: 'utf8', cwd: dirname(dir) });
  hasnt({ findings: JSON.parse(r.stdout).findings }, 'about to be uploaded');
});

test('a .env removed from git is still caught in the history', () => {
  const dir = app({ '.env': `OPENAI_API_KEY=${openai}\n` }, { commit: ['.env'] });
  const g = (...a) => execFileSync('git', ['-C', dir, ...a], { stdio: 'ignore' });
  g('rm', '-q', '--cached', '.env'); writeFileSync(join(dir, '.gitignore'), '.env\n'); g('add', '.gitignore'); g('commit', '-qm', 'remove');
  const r = run(dir);
  has(r, 'red', '.env file is still in your git history');
  hasnt(r, 'is saved in git');
});

test('a Supabase secret key in the browser is caught', () => {
  const r = run(app({ 'package.json': JSON.stringify({ dependencies: { vite: '5' } }), 'src/db.js': `const k = "${fake('sb_secret_', 32)}"` }));
  has(r, 'red', 'Supabase secret key is in code that runs in the visitor');
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
