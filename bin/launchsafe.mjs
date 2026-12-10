#!/usr/bin/env node
// launchsafe: is the app your AI built safe to put online? One command, plain English, copy-paste fixes.
import { readFileSync, readdirSync, statSync, existsSync, realpathSync } from 'node:fs';
import { join, relative, extname, basename, resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
if (args.includes('-v') || args.includes('--version')) { console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version); process.exit(0); }
if (args.includes('-h') || args.includes('--help')) {
  console.log(`launchsafe: checks the app your AI built for the mistakes that get beginners robbed.

  npx launchsafe            check the current folder
  npx launchsafe ./my-app   check another folder
  npx launchsafe --json     machine-readable output

Exit code 1 when it finds a red problem, so you can use it before every deploy.`);
  process.exit(0);
}
const JSON_OUT = args.includes('--json');
const ROOT = args.find(a => !a.startsWith('-')) || '.';
if (!existsSync(ROOT) || !statSync(ROOT).isDirectory()) { console.error(`launchsafe: "${ROOT}" is not a folder`); process.exit(2); }

// ---------- files ----------
const SKIP_DIRS = new Set(['node_modules', '.git', '.venv', 'venv', '__pycache__', '.cache', '.turbo', 'coverage', '.vercel', '.netlify', 'vendor', 'Pods']);
const TEXT_EXT = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.vue', '.svelte', '.astro', '.html', '.htm', '.json', '.py', '.rb', '.php', '.go', '.rs', '.java', '.kt', '.swift', '.dart', '.sql', '.rules', '.yaml', '.yml', '.toml', '.env', '.txt', '.md', '.sh', '.ini', '.cfg', '.conf', '.xml', '.plist', '']);
const files = [];
(function walk(dir) {
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP_DIRS.has(e.name) || (e.name === 'cache' && dir.endsWith('.next'))) continue;
      walk(p);
    } else if (e.isFile()) {
      const ext = extname(e.name).toLowerCase();
      if (!TEXT_EXT.has(ext) && !e.name.startsWith('.env')) continue;
      if (e.name === 'package-lock.json' || e.name === 'yarn.lock' || e.name === 'pnpm-lock.yaml') continue;
      try { if (statSync(p).size > 3_000_000) continue; } catch { continue; }
      files.push(p);
    }
  }
})(ROOT);
const rel = p => relative(ROOT, p) || basename(p);
const read = p => { try { return readFileSync(p, 'utf8'); } catch { return ''; } };

// ---------- git ----------
const git = (...a) => { try { return execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; } };
const inGit = git('rev-parse', '--is-inside-work-tree')?.trim() === 'true';
const TOP = inGit ? git('rev-parse', '--show-toplevel').trim() : '';
const tracked = new Set(inGit ? (git('ls-files', '-z', '--full-name') || '').split('\0').filter(Boolean).map(f => resolve(TOP, f)) : []);
const isTracked = p => { try { return tracked.has(realpathSync(p)); } catch { return false; } };
const isIgnored = p => inGit && git('check-ignore', '-q', resolve(p)) !== null; // git -C ROOT would misread a path relative to the shell

// ---------- what runs in the browser ----------
const pkg = (() => { try { return JSON.parse(read(join(ROOT, 'package.json'))); } catch { return {}; } })();
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const isVite = !!deps.vite;
const isCRA = !!deps['react-scripts'];
function inBrowser(p, text) {
  const r = '/' + rel(p).replace(/\\/g, '/');
  if (/\/(public|static|dist|build|out|assets)\//.test(r) || r.includes('/.next/static/')) return true;
  if (/\/(api|server|functions|supabase\/functions|backend)\//.test(r) || /\.server\.|route\.(t|j)s$|middleware\.(t|j)s$/.test(r)) return false;
  const ext = extname(p).toLowerCase();
  if (['.html', '.htm', '.vue', '.svelte'].includes(ext)) return true;
  if (/^\s*['"]use client['"]/.test(text)) return true;
  if ((isVite || isCRA) && r.startsWith('/src/') && ['.js', '.jsx', '.ts', '.tsx', '.mjs'].includes(ext)) return true;
  return false;
}

// ---------- findings ----------
const findings = [];
const add = (level, title, where, why, fix) => findings.push({ level, title, where, why, fix });
const redact = s => s.length <= 10 ? s.slice(0, 3) + '•••' : s.slice(0, 8) + '•'.repeat(6) + s.slice(-2);
const lineOf = (text, idx) => text.slice(0, idx).split('\n').length;

const SECRETS = [
  ['OpenAI API key', /\bsk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{32,}\b/g, 'it can run up your OpenAI bill'],
  ['Anthropic (Claude) API key', /\bsk-ant-[A-Za-z0-9_-]{30,}\b/g, 'it can run up your Anthropic bill'],
  ['OpenRouter API key', /\bsk-or-v1-[a-f0-9]{40,}\b/g, 'it can spend your OpenRouter credit'],
  ['Stripe secret key', /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}\b/g, 'it can refund, charge and read every payment in your Stripe account'],
  ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/g, 'it can rent servers on your AWS bill'],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,})\b/g, 'it can read and change your GitHub code'],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g, 'it can read and post in your Slack'],
  ['Groq API key', /\bgsk_[A-Za-z0-9]{40,}\b/g, 'it can spend your Groq credit'],
  ['xAI (Grok) API key', /\bxai-[A-Za-z0-9]{40,}\b/g, 'it can run up your xAI bill'],
  ['Replicate API token', /\br8_[A-Za-z0-9]{30,}\b/g, 'it can run up your Replicate bill'],
  ['Hugging Face token', /\bhf_[A-Za-z0-9]{30,}\b/g, 'it can use your Hugging Face account'],
  ['SendGrid API key', /\bSG\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\b/g, 'it can send email as you (spammers love these)'],
  ['Resend API key', /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}\b/g, 'it can send email as you (spammers love these)'],
  ['Supabase secret key', /\bsb_secret_[A-Za-z0-9_-]{20,}\b/g, 'it skips every database rule and can read, change or delete all of your users\' data'],
  ['Private key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g, 'it unlocks whatever server or account it belongs to'],
  ['Database password in a connection link', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:'"`/@]+:[^\s'"`@]{3,}@(?!localhost|127\.0\.0\.1|0\.0\.0\.0|db:|postgres:|mysql:|mongo:|redis:)[^\s'"`]+/g, 'anyone with it can read, change or delete your whole database'],
];
const PLACEHOLDER = /x{6,}|your[_-]?(api[_-]?)?key|example|placeholder|dummy|<.*>|\.\.\.|changeme|test_?key/i;

for (const p of files) {
  const text = read(p);
  if (!text || text.includes('\u0000')) continue;
  const name = basename(p);
  const isEnvFile = name.startsWith('.env');
  const browser = inBrowser(p, text);
  const trackedHere = inGit && isTracked(p);

  // 1. secret keys
  for (const [label, re, harm] of SECRETS) {
    for (const m of text.matchAll(re)) {
      if (PLACEHOLDER.test(m[0])) continue;
      const where = `${rel(p)}:${lineOf(text, m.index)}  (${redact(m[0])})`;
      if (browser) add('red', `Your ${label} is in code that runs in the visitor's browser`, where,
        `Anyone who opens your site can press F12, copy it, and ${harm}.`,
        `My ${label} is in ${rel(p)}, which runs in the browser. Move every call that uses it to a server route or serverless function, read the key there from an environment variable, and have the browser call my route instead. Then tell me how to make a new key and delete the old one, because the old one is already exposed.`);
      else if (isEnvFile) continue; // a local .env is where keys belong; the git check below covers a committed one
      else if (trackedHere) add('red', `Your ${label} is saved in your code history`, where,
        `Anyone who can see this repo has it, and ${harm}. Deleting the line does not remove it from old commits.`,
        `My ${label} is written directly in ${rel(p)} and committed to git. Move it into a .env file that is listed in .gitignore, read it from process.env (or the equivalent), and tell me how to make a new key and delete the old one, because the old one is in my git history.`);
      else add('yellow', `Your ${label} is written directly in your code`, where,
        `The moment this code goes to GitHub or a friend, ${harm}.`,
        `My ${label} is written directly in ${rel(p)}. Move it into a .env file listed in .gitignore and read it from an environment variable instead.`);
    }
  }

  // 2. Supabase service_role key (a JWT that bypasses all database rules)
  for (const m of text.matchAll(/\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g)) {
    let claims; try { claims = JSON.parse(Buffer.from(m[0].split('.')[1], 'base64url').toString()); } catch { continue; }
    if (claims.role !== 'service_role' || claims.iss === 'supabase-demo') continue; // the demo key ships with every local Supabase
    if (isEnvFile) continue;
    add('red', browser ? 'Your Supabase service_role key is in code that runs in the browser' : 'Your Supabase service_role key is written in your code',
      `${rel(p)}:${lineOf(text, m.index)}  (${redact(m[0])})`,
      'This key skips every database rule. Whoever has it can read, change or delete all of your users\' data.',
      `My Supabase service_role key is in ${rel(p)}. The browser must only ever use the anon key. Move anything that needs service_role into a server route or Supabase Edge Function, read the key from an environment variable there, and tell me how to roll the key in the Supabase dashboard (Settings > API).`);
  }

  // 3. secrets given a "public" prefix, which build tools paste into the browser bundle
  for (const m of text.matchAll(/\b(NEXT_PUBLIC_|VITE_|EXPO_PUBLIC_|REACT_APP_|PUBLIC_|NUXT_PUBLIC_)([A-Z0-9_]*(?:SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|(?:OPENAI|ANTHROPIC|CLAUDE|GEMINI|GROQ|STRIPE|ADMIN|AI)[A-Z0-9_]*(?:KEY|TOKEN))[A-Z0-9_]*)/g)) {
    if (/ANON|PUBLISHABLE|PUBLIC_KEY$|SITE_KEY/.test(m[2])) continue;
    add('red', `${m[1]}${m[2]} gets copied into your website for anyone to read`, `${rel(p)}:${lineOf(text, m.index)}`,
      `Anything that starts with ${m[1]} is pasted into the JavaScript every visitor downloads. A secret there is public.`,
      `In my project, ${m[1]}${m[2]} is exposed to the browser because of the ${m[1]} prefix. Rename it without the prefix, use it only in server-side code (an API route or server function), and make the browser call that route. Then tell me how to replace the old key, since it has already been public.`);
  }

  // 4. AI called straight from the browser
  if (browser && /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.groq\.com|openrouter\.ai\/api/.test(text) || /dangerouslyAllowBrowser\s*:\s*true/.test(text)) {
    const idx = text.search(/dangerouslyAllowBrowser|api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.groq\.com|openrouter\.ai\/api/);
    add('red', 'Your app calls a paid AI service straight from the browser', `${rel(p)}:${lineOf(text, idx)}`,
      'To do that the browser needs your API key, so every visitor can take it and spend your money. People run bots that look for exactly this.',
      `My app calls the AI API directly from browser code in ${rel(p)}. Move the AI call into a server route (for example /api/chat) that keeps the key in an environment variable, add a simple rate limit so one person cannot spend my whole budget, and make the frontend call my route.`);
  }

  // 5. Firebase rules left open
  if (/firestore\.rules|storage\.rules|database\.rules\.json/.test(name)) {
    const m = text.match(/allow\s+(?:read|write|read\s*,\s*write|write\s*,\s*read|create|update|delete)\s*:\s*if\s+true|"\.(?:read|write)"\s*:\s*true|request\.time\s*<\s*timestamp\.date/);
    if (m) add('red', 'Your Firebase database is open to everyone', `${rel(p)}:${lineOf(text, m.index)}`,
      'These rules let anyone on the internet read or overwrite your data, no login needed. "Test mode" rules also switch off on a date and break your app.',
      `My Firebase rules in ${rel(p)} allow anyone to read or write. Rewrite them so each user can only read and write their own documents (request.auth != null and request.auth.uid matches the owner), and list which collections should be public read-only.`);
  }

  // 6. debug mode left on
  const dbg = text.match(/^\s*DEBUG\s*=\s*True\b|app\.run\([^)]*debug\s*=\s*True/m);
  if (dbg && extname(p) === '.py') add('yellow', 'Debug mode is switched on', `${rel(p)}:${lineOf(text, dbg.index)}`,
    'When your app crashes in debug mode it shows visitors your code, settings and sometimes your keys. Flask debug mode can even let a stranger run commands on your server.',
    `Debug mode is on in ${rel(p)}. Make it read from an environment variable that defaults to off, so it is only on when I run the app on my own computer.`);
}

// 7. Supabase tables without Row Level Security
const sql = files.filter(p => extname(p) === '.sql').map(p => [p, read(p)]);
const usesSupabase = !!(deps['@supabase/supabase-js'] || deps['@supabase/ssr']) || existsSync(join(ROOT, 'supabase'));
if (sql.length) {
  const all = sql.map(([, t]) => t).join('\n').toLowerCase();
  for (const [p, t] of sql) for (const m of t.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:"?public"?\.)?"?([a-z0-9_]+)"?/gi)) {
    const tbl = m[1].toLowerCase();
    const rls = new RegExp(`alter\\s+table\\s+(?:only\\s+)?(?:"?public"?\\.)?"?${tbl}"?\\s+enable\\s+row\\s+level\\s+security`);
    if (usesSupabase && !rls.test(all)) add('red', `Your "${m[1]}" table has no Row Level Security`, `${rel(p)}:${lineOf(t, m.index)}`,
      'Supabase gives your browser a key that can reach every table. Without Row Level Security, anyone can use that key to read or wipe this table.',
      `My Supabase table "${m[1]}" (created in ${rel(p)}) does not enable Row Level Security. Write a migration that runs ALTER TABLE ${m[1]} ENABLE ROW LEVEL SECURITY and adds policies so users can only see and change their own rows. Explain each policy in one line.`);
  }
  const open = all.match(/create\s+policy[^;]*for\s+(?:all|insert|update|delete)[^;]*using\s*\(\s*true\s*\)/);
  if (open) add('yellow', 'A database rule lets anyone change data', 'your .sql files',
    'A policy with USING (true) on insert, update or delete means every visitor passes it.',
    'One of my Supabase policies uses USING (true) for insert, update or delete. Change it so only the row\'s owner (auth.uid() = user_id) can do that.');
} else if (usesSupabase) {
  add('yellow', 'Check your Supabase tables have Row Level Security', 'Supabase dashboard > Table Editor',
    'This app uses Supabase but I can\'t see the table setup from the code. A table with RLS switched off can be read and wiped by anyone.',
    'My app uses Supabase. List every table it uses and give me the SQL to enable Row Level Security on each one, with policies so users can only see and change their own rows.');
}

// 8. .env files and git
const envs = files.filter(p => basename(p).startsWith('.env') && !/\.(example|sample|template)$/.test(p));
for (const p of envs) {
  const secretish = /^\s*(?:export\s+)?[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD|PRIVATE|DATABASE_URL|DSN)[A-Z0-9_]*\s*=\s*['"]?[^\s'"#]{8,}/m.test(read(p));
  if (inGit && isTracked(p) && !secretish) add('yellow', `Your ${basename(p)} file is saved in git`, rel(p),
    'It holds no keys right now, but the day you add one it goes wherever this code goes.',
    `Run git rm --cached on ${rel(p)}, add .env* (but not .env.example) to .gitignore, and commit.`);
  else if (inGit && isTracked(p)) add('red', `Your ${basename(p)} file is saved in git`, rel(p),
    'That file holds your keys. If this code is on GitHub, they are public, and deleting the file now leaves them in the history.',
    `My ${rel(p)} file is committed to git. Run git rm --cached on it, add .env* (but not .env.example) to .gitignore, commit, and then tell me how to replace every key that was inside it.`);
  else if (inGit && !isIgnored(p)) add('red', `Your ${basename(p)} file is about to be uploaded`, rel(p),
    'It is not in .gitignore, so the next "git add ." puts your keys on GitHub.',
    'Add .env* (but not .env.example) to my .gitignore and confirm git no longer lists the .env file.');
}
// a .env committed once and removed later still sits in old commits
if (inGit) {
  const now = new Set(envs.map(p => resolve(p)));
  const past = new Set((git('log', '--all', '--diff-filter=A', '--pretty=format:', '--name-only', '--', '*.env*') || '').split('\n')
    .filter(f => basename(f).startsWith('.env') && !/\.(example|sample|template)$/.test(f) && !(now.has(resolve(TOP, f)) && isTracked(resolve(TOP, f)))));
  for (const f of past) add('red', `Your ${basename(f)} file is still in your git history`, `${f}  (in an old commit)`,
    'It was saved in git once. Removing it later does not delete the old commit, so anyone who can see this repo can still read the keys that were in it.',
    `An old commit in my git history contains ${f}. Tell me how to make a new copy of every key that was in that file and delete the old ones, then check .env* (but not .env.example) is in my .gitignore.`);
}
if (!inGit) add('yellow', 'Your project has no backup or undo', ROOT,
  'There is no git here. One bad AI edit or a dead laptop and the whole app is gone, with no way back to the version that worked.',
  'Set up git in this project with a sensible .gitignore (including .env and node_modules), make a first commit, and show me how to push it to a private GitHub repo.');
else {
  if (!(git('remote') || '').trim()) add('yellow', 'Your code only exists on this computer', ROOT,
    'Git is set up but there is no online copy. If this laptop dies, the app dies with it.',
    'Show me how to push this project to a new private GitHub repo.');
  const dirty = (git('status', '--porcelain') || '').split('\n').filter(Boolean).length;
  if (dirty > 25) add('yellow', `${dirty} changed files have not been saved to git`, ROOT,
    'If the AI breaks something now, you cannot jump back to the last version that worked.',
    'Commit my current changes to git with a clear message, and remind me to commit after every feature that works.');
}

// ---------- report ----------
{ const seen = new Map();
  for (const f of findings.splice(0)) { const k = f.level + f.title; if (seen.has(k)) seen.get(k).more.push(f.where); else { f.more = []; seen.set(k, f); } }
  for (const f of seen.values()) { if (f.more.length) f.where += f.more.length === 1 ? `\n  ${f.more[0]}` : `\n  ${f.more[0]}\n  and ${f.more.length - 1} more place${f.more.length > 2 ? 's' : ''}`; delete f.more; findings.push(f); } }
findings.sort((a, b) => (a.level === 'red' ? 0 : 1) - (b.level === 'red' ? 0 : 1));
const reds = findings.filter(f => f.level === 'red').length, yellows = findings.length - reds;
if (JSON_OUT) { console.log(JSON.stringify({ checked: files.length, red: reds, yellow: yellows, findings }, null, 2)); process.exit(reds ? 1 : 0); }

const tty = (process.stdout.isTTY || !!process.env.FORCE_COLOR) && !process.env.NO_COLOR;
const c = (code, s) => tty ? `\x1b[${code}m${s}\x1b[0m` : s;
const RED = s => c('1;31', s), YEL = s => c('1;33', s), GRN = s => c('1;32', s), DIM = s => c('2', s), B = s => c('1', s);

console.log(`\n${B('launchsafe')} ${DIM(`checked ${files.length} files in ${ROOT === '.' ? 'this folder' : ROOT}`)}\n`);
if (!findings.length) {
  console.log(GRN('  ✓ Nothing dangerous found.') + '\n' + DIM('    This catches the common beginner mistakes, not every possible problem.\n'));
  process.exit(0);
}
findings.forEach((f, i) => {
  console.log(`${f.level === 'red' ? RED('✗') : YEL('!')} ${B(f.title)}`);
  console.log(`  ${DIM(f.where)}`);
  console.log(`  ${f.why}`);
  console.log(`  ${c('36', 'Paste this to your AI:')} ${DIM('"' + f.fix + '"')}`);
  if (i < findings.length - 1) console.log();
});
console.log('\n' + (reds ? RED(`${reds} thing${reds > 1 ? 's' : ''} could get you robbed`) + '. Fix these before you launch.' : GRN('Nothing that gets you robbed.')) + (yellows ? ' ' + YEL(`${yellows} worth fixing soon.`) : '') + '\n');
process.exit(reds ? 1 : 0);
