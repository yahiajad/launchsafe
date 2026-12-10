<p align="center"><img src="docs/hero.png" alt="launchsafe: you built an app with AI, find out if a stranger can rob you before you put it online" width="100%"></p>

<p align="center">
  <a href="https://github.com/yahiajad/launchsafe/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/yahiajad/launchsafe/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-2b1a10"></a>
  <img alt="Node 18 or newer" src="https://img.shields.io/badge/node-%E2%89%A518-2b1a10">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-1f9d55">
  <img alt="Nothing is uploaded" src="https://img.shields.io/badge/uploads-none-1f9d55">
</p>

<h3 align="center">You built an app with AI. Before you put it online, find out if a stranger can rob you.</h3>

<p align="center">One command finds the leaked keys and open databases that get beginners' apps drained,<br>explains each one in plain English, and hands you a sentence to paste back to your AI so it fixes the problem.</p>

```
npx launchsafe
```

<p align="center"><a href="docs/launch.mp4"><b>▶ Watch the 33-second video</b></a></p>

![launchsafe finding a leaked OpenAI key, a committed .env and an open Supabase table](docs/demo.gif)

## How to use it

1. Open a terminal in your project folder. In Cursor or VS Code that is Terminal, then New Terminal.
2. Run `npx launchsafe`. It needs Node 18 or newer, which you already have if `npm run dev` works.
3. Copy each "Paste this to your AI" sentence into Claude, Cursor, Lovable, Bolt, Replit or ChatGPT. Run launchsafe again until it says "Nothing that gets you robbed."

It reads the files on your own computer. You need no account and no install, and nothing leaves your machine.

## What you see

This is the real output for a small chat app with three common mistakes, cut to two of its four findings:

```
launchsafe checked 4 files in this folder

✗ Your OpenAI API key is in code that runs in the visitor's browser
  src/chat.js:1  (sk-proj-••••••X6)
  Anyone who opens your site can press F12, copy it, and it can run up your OpenAI bill.
  Paste this to your AI: "My OpenAI API key is in src/chat.js, which runs in the browser. Move every
  call that uses it to a server route or serverless function, read the key there from an environment
  variable, and have the browser call my route instead. Then tell me how to make a new key and delete
  the old one, because the old one is already exposed."

✗ Your "profiles" table has no Row Level Security
  supabase/migrations/001_init.sql:1
  Supabase gives your browser a key that can reach every table. Without Row Level Security, anyone
  can use that key to read or wipe this table.
  Paste this to your AI: "My Supabase table "profiles" (created in supabase/migrations/001_init.sql)
  does not enable Row Level Security. Write a migration that runs ALTER TABLE profiles ENABLE ROW
  LEVEL SECURITY and adds policies so users can only see and change their own rows."

4 things could get you robbed. Fix these before you launch.
```

Keys are printed redacted, so the output is safe to screenshot.

## What it checks

**Red** means a stranger can cost you money or reach your users' data today.

| Mistake | What a stranger can do with it |
| --- | --- |
| A secret key in code that runs in the browser (OpenAI, Claude, OpenRouter, Groq, xAI, Replicate, Hugging Face, Stripe, AWS, GitHub, Slack, SendGrid, Resend, private keys, database passwords) | Press F12, copy it and spend your money or open your accounts |
| Your app calling OpenAI, Claude, Gemini, Groq or OpenRouter straight from the browser | The same, because the browser has to hold the key |
| A secret in a `NEXT_PUBLIC_`, `VITE_`, `EXPO_PUBLIC_`, `REACT_APP_`, `PUBLIC_` or `NUXT_PUBLIC_` variable | Read it, because those prefixes copy the value into your website |
| A Supabase `service_role` or `sb_secret_` key written in your code | Read, change or delete every user's data |
| A Supabase table created without Row Level Security | Read or wipe that table with the public key your site already gives out |
| Firebase rules left open (`if true` or test mode) | Read or overwrite your whole database with no login |
| A key committed to git, or a `.env` file with keys that is committed or that `git add .` is about to upload | Take it from your GitHub repo, even after you delete the line |
| A `.env` file that was committed once and removed later | Read the keys from the old commit, which is still in your history |

**Yellow** is worth fixing before you grow.

| Mistake | Why it matters |
| --- | --- |
| A key written into server code that is not committed yet | The first push to GitHub or shared screenshot leaks it |
| Debug mode left on (Django, Flask) | Crash pages show your code and settings, and Flask's debugger can run commands on your server |
| A Supabase policy that lets anyone insert, update or delete (`USING (true)`) | Row Level Security is on, but the rule lets everyone through |
| No git, no online copy, or dozens of unsaved changes | One bad AI edit or a dead laptop and your app is gone |

## Why this exists

AI tools write working apps for people who have never heard of an API key. The same tools put that key in the browser, leave the database open and commit the `.env` file, because the app works either way and nobody told the builder it matters. Bots scan GitHub and live sites for these mistakes around the clock.

When launchsafe was pointed at 20 recently updated beginner AI-chat and Firebase apps on GitHub, it flagged 3 that send their paid AI key to every visitor's browser. All 3 were checked by hand.

## If it finds a key

Deleting the line is too late, because the key may already be copied. Make a new key on the provider's site, delete the old one, and then let your AI move the new one into a server environment variable. The keys live at [OpenAI](https://platform.openai.com/api-keys), [Anthropic](https://console.anthropic.com/settings/keys), [OpenRouter](https://openrouter.ai/settings/keys), [Groq](https://console.groq.com/keys), [Stripe](https://dashboard.stripe.com/apikeys) and Supabase (Project Settings, then API Keys).

## Use it on every deploy

launchsafe exits with code 1 when it finds a red problem, so it can block a deploy:

```json
"scripts": { "predeploy": "npx launchsafe" }
```

Or run it on every push with GitHub Actions:

```yaml
# .github/workflows/launchsafe.yml
on: push
jobs:
  launchsafe:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npx launchsafe
```

| Command | What it does |
| --- | --- |
| `npx launchsafe ./my-app` | Checks another folder |
| `npx launchsafe --json` | Prints the results as JSON for scripts |
| `npx launchsafe --help` | Shows the options |
| `npx launchsafe --version` | Prints the version |

## Let your AI run it

Copy [`skill/SKILL.md`](skill/SKILL.md) into your agent's skills folder (for Claude Code, `.claude/skills/launchsafe/SKILL.md`). The agent then runs launchsafe before it tells you an app is ready to launch and fixes what it finds.

## Questions

**Does it upload my code?** No. It reads files on your computer and prints to your terminal, and it makes no network requests.

**Does a clean result mean my app is secure?** It means none of the mistakes above turned up. launchsafe can't see settings that live only in a dashboard (it tells you when it can't see your Supabase tables), it doesn't test your login logic, and an app that holds money or health data still needs a real security review.

**It flagged something that is fine.** Placeholders such as `your-api-key` and `sk-xxxxxxxx` are skipped. If it still flags something harmless, open an issue with the line and the key replaced by `xxxxxxxx`.

**Which tools does it work with?** Any project folder. It knows the stacks that Lovable, Bolt, Cursor, v0, Replit and Claude Code tend to produce: Next.js, Vite, React, Expo, Nuxt, Supabase, Firebase, Django and Flask.

## Contributing

Each check is a few lines in [`bin/launchsafe.mjs`](bin/launchsafe.mjs), and `npm test` builds throwaway broken apps and checks what gets flagged. A key pattern it misses or a false alarm you hit makes a good issue or pull request; [CONTRIBUTING.md](CONTRIBUTING.md) has the details. Please never paste a real key into an issue.

## License

[MIT](LICENSE)
