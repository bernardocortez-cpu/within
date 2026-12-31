# How Within protects data

What is protected, how, where to check it, and what is left out. To report a problem, see [SECURITY.md](../SECURITY.md).

## Who we protect against

| Someone who… | What stops them |
|---|---|
| has their own account and a modified app | Row level security on every table, also for the server itself. The owner comes from the session, never from the request |
| has the public API key, which is in every copy of the app | It opens nothing without a session: people who are not signed in have no table and no function |
| listens to the network | HTTPS for every request |
| learned the old password | Changing the password ends every other session |
| tries to guess a partner's code | 50 random bits, valid once and for 24 hours, five wrong tries an hour per account, and only a hash is kept |
| floods the server | Limits per person and per address, on size, time and memory. Nothing is read from a request before its session is checked |
| tries to fill the database | Limits per account on records, routes, photos and diagnostics |
| sends a prepared sign-in link | PKCE. The callback only accepts one code for the exact address, and refuses tokens in the link |

## On the phone

- The session is in the Keychain, readable only on that device. If the Keychain fails in a published build, signing in fails: it never falls back to plain storage (`src/features/auth/storage.ts`).
- Records are in a SQLite file that iOS encrypts with the phone's passcode, and that is left out of iCloud backups.
- What the app downloads is never written to the network cache of iOS, only kept in memory.
- After deleting the account, or the cycle data for good, the SQLite file is written again, because SQLite leaves what is deleted readable in it. Exported routes, copies of picked photos and stored maps are deleted with the account.
- Apple Health is only read, never written to.

## On the server

- **The Node server has no power of its own.** Its database role cannot read a single row. For each request it becomes the person who asked, inside one transaction, and row level security decides. The key that can delete accounts is used in one file, `server/src/account/deletion.ts`. A more powerful role by mistake, and the server does not become ready.
- **Its log has no people in it**: the route, the status and the time. Never an id, an address, a session or what was sent.
- **Errors say a code**, not what the database or the request contained. That includes a mistake in the settings: the password of the database is never printed.
- **Each table has row level security**, turned on by a database trigger even if someone forgets it.
- **Everything starts closed.** A new function cannot be called until a migration opens it, and a test lists the only ones that are open.
- **Partner sharing has no direct access.** One function builds what the partner sees, field by field. Notes are never included, and a new field is not shared until it is added there.
- **Old copies cannot win.** A phone that was offline cannot overwrite a newer edit, bring back a deleted workout or restore cycle data that was deleted for good.
- **Photos** are in a private folder per person, opened through links that expire.
- **Deleting the account** checks the session again, deletes the photos, revokes Sign in with Apple when possible, and deletes the account. The database removes every record with it. The log of Supabase Auth, with the email and name of who signed in, is deleted after 7 days.
- **Diagnostics** are event names, numbers and short error codes, deleted after 30 days. When the app itself fails, they also have up to 120 letters of the error message, without emails, links, sessions and long numbers. The app can send them but not read them.

The rules are in `server/database/migrations`. `tests/*-sql.test.mjs` and `server/tests` try to break them in a real Postgres on every change.

## In the repository

Every change runs the type check, lint, tests, a search for secrets in the whole history, and CodeQL. Actions are pinned to a commit. The website sends a strict Content Security Policy, with each inline script allowed by its hash, and uses no cookies.

## What this does not cover

- **Records are not end-to-end encrypted.** They are encrypted in transit and on disk, but whoever runs the database or the server can technically read them.
- **The settings of the server are secret.** `DATABASE_URL` lets whoever has it act as any person, and `SUPABASE_SECRET_KEY` as the administrator. They live only where the server runs.
- A session that was signed out keeps working until it expires, at most one hour later, as in Supabase's own API. Deleting the account is the exception: it asks Auth first.
- An unlocked phone in someone else's hands.
- A jailbroken phone, or malware on it.
- What a partner does with what they were shown, such as taking a screenshot.
- A photo link works for anyone who has it, until it expires after seven days.
