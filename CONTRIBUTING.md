# Contributing

Thank you for helping. For anything bigger than a small fix, open an issue first, so that nobody works on something that does not fit.

## Setting up

The [README](README.md) explains how to run the app with your own Supabase project. The published app's database is not open to contributors.

## Before a pull request

```bash
npm run typecheck
npm run lint
npm test

cd server && npm ci && npm run typecheck && npm test
```

`npm test` includes the database rules, which run in a real Postgres on your computer. There is nothing to install or start. The tests of the server start their own Postgres, and [server/README.md](server/README.md) says how to also compare it with Supabase's API.

## House rules

- **Texts** are in six languages, next to the screen that uses them. Portuguese gives the shape, and the type check fails when a language misses a text.
- **Database changes** are new files in `server/database/migrations`, never edits to old ones. A new table needs row level security, a new function needs its permissions, and both need a test that tries to get past them.
- **Rules about data** (who wins a conflict, limits, what a partner sees) belong in the database, not in the server's code, so there is only one place to read and test them.
- **Health data** never goes to logs, diagnostics, issues or test files. Use invented numbers.
- **New food values** come from a source with an open licence, listed in `docs/alimentos/FONTES.md`, or are marked there as Within's own. A value no source has stays missing. It is never written as zero, or credited to a table that does not have it.
- **Dependencies** are added only when they save real work. For Expo and React Native packages use `npx expo install`.
- **`ios/`** is generated. Change `app.json` or a plugin instead.

## Licence

Your contribution is published under the [MIT licence](LICENSE). Only send work that is yours, or that has a compatible licence and says where it comes from.
