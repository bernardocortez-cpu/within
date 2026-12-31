# Within server

The Node.js server of the app: TypeScript, Fastify and Postgres. How it fits with the rest, and why it is like this, is in [docs/architecture.md](../docs/architecture.md#server).

```text
src/main.ts        starts and stops the program
src/config.ts      reads the settings
src/app.ts         puts the server together: limits, log, errors
src/auth.ts        checks the session
src/database.ts    one transaction, as one person
src/room.ts        how many requests one person may have at once, and how much memory they take
src/changes.ts     downloads, page by page
src/routes/        one file per area
src/account/       deleting an account
src/migrate.ts     applies database/migrations
src/role-password.ts  a password for the server's role
api/               what every route takes and answers (OpenAPI)
scripts/           backup and restore
database/          the SQL of the database, the only place with the rules
emails/            the account emails, to paste in Supabase Auth
tests/             see below
```

## Running it

You need Node.js 22.18 or later and a Supabase project, which gives Postgres, sign-in and photo storage.

1. Create the tables. `MIGRATION_DATABASE_URL` is the address of the owner of the database (`postgres`), used only for this. Supabase signs its certificate itself: download it in Database settings and give it as below, or the connection is refused. Add `-- --list` to see what is missing without changing anything.

   ```bash
   npm install
   DATABASE_CA_CERT="$(cat supabase-ca.crt)" MIGRATION_DATABASE_URL=postgres://... npm run migrate
   ```

2. Give the server's role a password. It cannot sign in without one. This prints a statement for the SQL editor of Supabase, which only has the hash, and the password, which only goes in `DATABASE_URL`. Do not write the password in the statement: Supabase keeps those in its log.

   ```bash
   npm run -s role-password
   ```

3. Copy `.env.example` to `.env`, fill it in, and start:

   ```bash
   npm run dev
   ```

## Putting it online

There is a `Dockerfile`: no root user, and it runs with a read-only disk. Give it 512 MB of memory. The host must answer over HTTPS and take bodies of 32 MB (long routes).

**Put it in the same region as the database.** Every request goes to the database and back at least once, and cycle records three times. On a laptop, with 20 connections, one copy stored 4,786 single records a second at 2 ms away, and 1,251 at 15 ms. Of the cycle, 2,166 and 423. This counts more than the size of the machine.

Within's own copy runs on DigitalOcean App Platform, in Amsterdam, as [.do/app.yaml](.do/app.yaml) says. Its database is with Supabase, in Ireland.

**Long routes need a fast way to the database.** A statement may take 8 seconds, and sending it to the database counts. On the free database, routes of up to about 8 MB were stored and one of 18 MB was not.

**It handles health data.** Choose a host in the EU that signs a data processing agreement and allows this kind of data on the plan you use, and name it in the privacy policy. Many free plans say that they are not for production.

- Health check: `/health/ready`, also for monitoring from outside. It refuses a `DATABASE_URL` that skips row level security. `/health/live` only says that the program runs.
- In the log, `failed` and `unexpected error` are the lines to be told about. Keep `LOG_LEVEL` at `info`: `trace` writes requests as they came, with the session.
- Stopping takes as long as the requests that are being answered. Give it 30 seconds after `SIGTERM`.
- Your own address, such as `api.example.com`: a CNAME to the host, and that address in `EXPO_PUBLIC_API_URL` when building the app.
- `TRUST_PROXY`: how many proxies the host has in front. Wrong, and the limits per address count everybody as one.
- Several copies can run at the same time. The limits are counted by each copy.
- Turn off the host's own request log, or leave the address out of it: it has ids that this server's log does not.

Then live a whole account through it. It makes two accounts of its own with invented data, and deletes them:

```bash
SERVER_URL=https://... SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... SUPABASE_SECRET_KEY=... npm run check
```

## Changing a secret

Change them if someone may have seen them, or left the project.

- **`DATABASE_URL`**: `npm run -s role-password` gives a new password. Run its statement, put the password in the host, and restart. In between, new connections fail with 503 and the app goes through Supabase's API. Connections that were already open keep working with the old password, so if it leaked, close them too: `select pg_terminate_backend(pid) from pg_stat_activity where usename = 'within_api';`
- **`SUPABASE_SECRET_KEY`**: Supabase takes several at once. Create a new one, put it in the host, restart, run `npm run check`, and only then delete the old one.
- **`APPLE_PRIVATE_KEY`** and `APPLE_KEY_ID`: the same, with a second key in the Apple developer account.
- The keys that sign the sessions are changed in Supabase and need nothing here: the server reads the new ones by itself.

## Backup and going back

Before a migration, make a copy. The Free plan of Supabase does not make any. These need Docker and lock every file with the password you give. Keep the folder out of the repository: it is everybody's health data.

```bash
npx supabase link
BACKUP_PASSWORD=... server/scripts/backup.sh ~/within-backup-1 --remote
```

Each copy goes in a folder of its own. It has the tables, the records and the photos, and is only finished when it opens again and is whole. Try it before you need it: `restore.sh` puts it in a new, empty project, and refuses one that already has accounts. The records go in all or nothing. Whoever deleted their account after the copy was made comes back with it: delete them again. Link the new project first, because the photos go to the one that is linked.

```bash
npx supabase link --project-ref THE_NEW_PROJECT
BACKUP_PASSWORD=... DATABASE_URL=postgres://postgres... server/scripts/restore.sh ~/within-backup-1 --remote
```

To undo a migration that has a file in `database/rollback`, run that file, the newest first. No record changes.

- `20270101_ids_per_account.sql` makes ids unique among everybody again. The server can keep running. If two accounts have the same id by then, it stops without changing anything, and says how to find them.
- `20261231_server.sql` undoes the first two migrations of the server. Stop the server before, and the app goes on through Supabase's own API.

## Routes

The full description, with every field, is in [api/openapi.json](api/openapi.json). It is written from the routes themselves (`npm run openapi`), and the tests check that every answer is what it says.

All of `/v1` needs `Authorization: Bearer <session of Supabase Auth>`. Errors are `{ "code", "message" }`: a 4xx is about the request and sending it again changes nothing, except 429, which is to come back later. A 5xx can be tried again.

| Route | Does |
| --- | --- |
| `GET /v1/wellness/changes` | Records changed since `since`, or after `afterAt` and `afterId`: `{ rows, more }` |
| `POST /v1/wellness` | Stores `{ documents }`, 1 to 50. One answer each: `ok`, `stale` with the newer version, or `rejected`. After a 413, send them one by one |
| `GET`, `POST /v1/wellness/purges` | Kinds of record deleted for good |
| `GET /v1/activities/changes` | The same as above, for workouts, without their routes |
| `PUT /v1/activities/:id` | Stores `{ data, track }`: `ok`, `need_track` or `stale` |
| `GET /v1/activities/:id/track` | The route of a workout |
| `GET`, `PUT /v1/activity-settings` | Goals and weight |
| `GET /v1/cycle-share`, `GET /v1/cycle-share/view` | The state of the sharing, and what the partner sees |
| `POST /v1/cycle-share/invite`, `POST /v1/cycle-share/accept` | Create and enter a code |
| `PUT /v1/cycle-share/scopes`, `DELETE /v1/cycle-share/:role` | Change what is shown, and stop |
| `POST /v1/diagnostics` | Technical events of the app |
| `POST /v1/account/deletion` | Deletes the account |
| `GET /health/live`, `GET /health/ready` | The program runs, and reaches the database |

## Tests

```bash
npm run typecheck
npm test
```

They start their own Postgres 17. `app.test.ts` runs the app's own sync code, so install the packages of the main folder first. To also compare with Supabase's API, download [PostgREST](https://github.com/PostgREST/postgrest/releases/tag/v18.0) and run `POSTGREST_BIN=/path/to/postgrest npm test`.
