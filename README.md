<p align="center"><img src="docs/hero.png" alt="launchsafe: you built an app with AI, find out if a stranger can rob you before you put it online" width="100%"></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-2b1a10"></a>
  <img alt="Node 18 or newer" src="https://img.shields.io/badge/node-%E2%89%A518-2b1a10">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-17804a">
  <img alt="Runs offline" src="https://img.shields.io/badge/uploads-none-17804a">
</p>

<p align="center"><b>You built an app with AI. Before you put it online, find out if a stranger can rob you.</b></p>

```
npx launchsafe
```

<p align="center"><a href="docs/launch.mp4"><b>▶ Watch the 30-second video</b></a></p>

![launchsafe finding a leaked OpenAI key, a committed .env and an open Supabase table](docs/demo.gif)

One command, run in your project folder. It finds the mistakes that get beginners' apps drained, explains each one in plain English, and gives you a sentence to paste back into Claude, Cursor, Lovable, Bolt or ChatGPT so the AI fixes it for you. No account, no upload, no install, nothing leaves your computer.

## How to use it

1. Open a terminal in your project folder (in Cursor or VS Code: Terminal, then New Terminal).
2. Run `npx launchsafe`. It needs Node 18 or newer, which you already have if `npm run dev` works.
3. For each red line, copy the "Paste this to your AI" sentence into Claude, Cursor, Lovable, Bolt or ChatGPT, then run launchsafe again until it says "Nothing that gets you robbed."

## What it catches

| Problem | What a stranger can do with it |
| --- | --- |
| An OpenAI, Claude, Groq, Gemini or other AI key in browser code | Press F12, copy it, and spend your money |
| Your app calling a paid AI service straight from the browser | The same thing, because the browser has to hold the key |
| A secret in a `VITE_`, `NEXT_PUBLIC_`, `EXPO_PUBLIC_` or `REACT_APP_` variable | Read it, because those prefixes copy it into the website |
| A Supabase `service_role` key outside your server | Read, change or delete every user's data |
| A Supabase table without Row Level Security | Read or wipe that table with the public key your site already gives out |
| Firebase rules left in test mode (`if true`) | Read or overwrite your whole database, no login needed |
| Stripe, AWS, GitHub, SendGrid, Resend, Slack keys and database passwords written in your code | Charge, refund, rent servers, send spam or delete your database |
| A `.env` file committed to git, or one that `git add .` is about to upload | Get every key you have from your GitHub repo |
| Debug mode left on (Django, Flask) | See your code and settings when the app crashes, and with Flask, run commands on your server |
| No git, no online copy, or a pile of unsaved changes | Nothing, but one bad AI edit or a dead laptop and your app is gone |

Red problems can cost you money or your users' data today. Yellow ones are worth fixing soon.

## Why this exists

AI tools write working apps for people who have never heard of an API key. They also put that key in the browser, leave the database open and commit the `.env` file, because the app works either way and nobody told them it matters. Bots scan GitHub and live sites for exactly these mistakes around the clock.

When launchsafe was pointed at 20 recently updated beginner AI-chat and Firebase apps on GitHub, it flagged 3 that send their paid AI key to every visitor's browser. All 3 were checked by hand.

## Use it before every deploy

launchsafe exits with code 1 when it finds a red problem, so you can make it block a deploy:

```json
"scripts": { "predeploy": "npx launchsafe" }
```

`npx launchsafe ./some-folder` checks another folder, and `--json` prints machine-readable results.

## Let your AI run it

Copy `skill/SKILL.md` into your agent's skills folder (for Claude Code, `.claude/skills/launchsafe/SKILL.md`). The agent then runs launchsafe before it tells you an app is ready to launch and fixes what it finds.

## What it can't promise

launchsafe reads your project's files. It catches the common beginner mistakes, and a clean result means none of those turned up. It can't see settings that live only in a dashboard (it tells you when it can't see your Supabase tables), it doesn't test your login logic, and it isn't a replacement for a security review of an app that holds money or health data.

If a key ever showed up in a red result, deleting the line isn't enough: make a new key on the provider's site and delete the old one, because the old one may already be copied.

## Contributing

Each check is a few lines in `bin/launchsafe.mjs`, and `npm test` builds throwaway broken apps and checks what gets flagged. A new key pattern or a false alarm you hit is a welcome issue or pull request. Please never paste a real key into an issue.

## License

MIT
