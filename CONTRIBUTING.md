# Contributing

launchsafe is one file, [`bin/launchsafe.mjs`](bin/launchsafe.mjs), with no dependencies. Keep it that way: a beginner should be able to read any check in a minute.

## Add or fix a check

1. Find the numbered section for the kind of check (keys, public prefixes, browser AI calls, Firebase, debug mode, Supabase, git).
2. Add a finding with `add(level, title, where, why, fix)`.
   - `level` is `red` when a stranger can cost someone money or reach user data today, and `yellow` otherwise.
   - `title` says what is wrong in plain words, starting with "Your".
   - `why` says what a stranger can do with it, in one or two sentences a beginner understands.
   - `fix` is the sentence the user pastes to their AI. It names the file, says exactly what to change, and asks for a new key when a key leaked.
3. Add a case to [`test/run.mjs`](test/run.mjs) that builds a small broken app and checks the finding appears, plus one that checks a safe version stays quiet.
4. Run `npm test`.

## Rules

- Never commit a real key, even an expired one. Tests build fake keys at runtime so secret scanners on GitHub stay quiet.
- A false alarm costs a beginner's trust. When a pattern is unsure, make it yellow or leave it out.
- Keep the wording plain. No jargon in titles; explain a term the first time you need it.
