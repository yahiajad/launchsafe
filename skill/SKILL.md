---
name: launchsafe
description: Check a web or mobile app for leaked API keys, open databases, committed .env files and missing backups before it goes online, then fix what turns up. Use before deploying, publishing, launching or pushing an app to a public repo, or when the user asks "is my app safe", "can I launch this", or "did I leak my key".
---

# launchsafe

1. Run `npx launchsafe --json` in the project root. Exit code 1 means at least one red finding.
2. Fix every red finding before you tell the user the app is ready. Each finding's `fix` field says what to change. Keep secrets in server-side code and environment variables, never in browser code or in a variable with a public prefix (`VITE_`, `NEXT_PUBLIC_`, `EXPO_PUBLIC_`, `REACT_APP_`).
3. When a real key was exposed (in browser code, in git, or in a public variable), tell the user in plain words to make a new key on the provider's site and delete the old one. Moving the key in the code does not make the old one safe.
4. Run `npx launchsafe` again and show the user the result. Report yellow findings in one line each.
5. Never print a full key back to the user or into a file.
