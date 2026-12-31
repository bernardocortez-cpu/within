# Architecture

How Within is built. The [README](../README.md) covers what the app does and how the scores are calculated.

## Layers

```mermaid
flowchart TD
  screens["Screens<br/>src/app"] --> providers["Providers<br/>auth, wellness, activity, health"]
  screens --> rules["Pure rules<br/>body, energy, sleep, cycle, partner"]
  providers --> store[("SQLite<br/>activity/store.ts")]
  providers --> sync["Sync<br/>wellness/sync, activity/sync, sync/pull"]
  providers --> reader["Health reader<br/>health/provider.ts"]
  sync <--> store
  sync <--> backend["Backend layer<br/>features/backend"]
  backend <--> server["Node server<br/>server/"]
  server <--> postgres[("Postgres")]
  reader --> store
  task["Background location task<br/>activity/task.ts"] --> store
  task --> live["Live Activity"]
  store --> providers
```

The calculations (scores, sleep assembly, cycle estimates, GPS filtering) are functions without React, storage or native modules. That is why they can be tested directly with Node.

## Data on the phone

One SQLite database in WAL mode, excluded from iCloud backup by a small native module (`modules/within-backup`). The same module keeps the network cache of iOS in memory, so that no answer of the account is left in a file.

| Table | Holds |
| --- | --- |
| `wellness_documents` | One JSON document per record: meals, foods, water, weight, routines, daily health numbers, cycle entries |
| `activities` | One JSON document per run, walk or ride |
| `activity_points` | The GPS points of each activity |
| `activity_settings`, `activity_goals` | Goals and weight |
| `sync_state` | How far each download got |

The version of the schema is kept in `PRAGMA user_version` (`src/features/activity/schema.ts`). A change to an existing table goes in a new numbered step, and the number is never lowered.

Every record has an owner, so two accounts on one phone never mix. A `dirty` flag marks what still has to be sent. All writes go through one queue, so a GPS batch arriving in the background cannot race a sync.

Some internal names still start with `horus`, the previous name of the project. They were kept so that installed phones do not lose data.

## Data on the server

```mermaid
erDiagram
  AUTH_USERS ||--o{ WITHIN_WELLNESS : owns
  AUTH_USERS ||--o{ WITHIN_ACTIVITIES : owns
  AUTH_USERS ||--o| WITHIN_ACTIVITY_SETTINGS : has
  AUTH_USERS ||--o{ WITHIN_WELLNESS_PURGES : records
  AUTH_USERS ||--o{ CLIENT_DIAGNOSTICS : sends
  AUTH_USERS ||--o| WITHIN_CYCLE_INVITES : creates
  AUTH_USERS ||--o| WITHIN_CYCLE_SHARES : shares
  WITHIN_WELLNESS {
    uuid id
    uuid user_id
    text kind
    jsonb data
    timestamptz updated_at
  }
  WITHIN_ACTIVITIES {
    uuid id
    uuid user_id
    jsonb data
    jsonb track
    timestamptz updated_at
  }
```

Deleting a user removes their rows through the foreign keys. Profile photos are in a private Storage bucket, in a folder named after the user, limited to 5 MB and to JPEG, PNG or WebP, with at most 10 files per account.

The schema is in `server/database/migrations/`: a baseline, followed by the changes made since.

## Sync

```mermaid
sequenceDiagram
  participant App
  participant SQLite
  participant Server
  participant Postgres
  App->>SQLite: save the record, dirty = 1
  App->>Server: up to 25 records, or one workout
  Server->>Postgres: within_put_wellness or within_put_activity
  Postgres-->>Server: one answer per record
  Server-->>App: ok, refused, or the newer version that stays
  App->>SQLite: dirty = 0, or the newer version
  App->>Server: rows changed since the last download
  Server-->>App: pages of 200, oldest change first
  App->>SQLite: apply, keeping local edits still to be sent
```

- **When**: on start and when the app returns to the front. While it stays open, within a minute if something is waiting to be sent, and otherwise every five minutes.
- **Only changes**: the download asks for rows with a newer `updated_at`, with one minute of overlap because a row is dated when its write starts. Everything is read again once a week and after an app update.
- **Conflicts**: each record carries the time of its last edit, and the newest one wins, whatever order the phones connect in. The phone that lost gets the newer version in the same answer. Goals are the exception: the last ones to arrive stay.
- **At the same time**: an account writes one thing at a time. Two phones sending at once take turns, so nothing deleted for good comes back.
- **Routes**: a GPS track is uploaded once. Editing a title does not send it again, and other phones download it only when the activity is opened.
- **Deletion**: records are marked as deleted and leave every screen. Deleting all cycle data also records a purge, so other phones delete their copy and late uploads are ignored.
- **Failures**: a record the server refuses stays on the phone and does not hold back the others.

## Server

A Node.js program in `server/`, written in TypeScript with Fastify. It is deliberately thin: it checks the session and the shape of the request (the database checks workouts, which are not read on the way), runs one database function as that person, and answers. How to run it and its full list of routes are in [server/README.md](../server/README.md).

```mermaid
flowchart LR
  request["Request"] --> token["Session<br/>auth.ts"] --> limit["Limits<br/>per person and address"] --> shape["Shape of the request<br/>routes/"] --> tx["One transaction as that person<br/>database.ts"] --> rules["Rules<br/>SQL functions and row level security"]
```

| Decision | Why |
| --- | --- |
| The rules stay in the database | Conflicts, limits and sharing are decided in one place. The way with the server and the way without it cannot disagree, and a mistake in the server cannot reach another account |
| The server checks sessions by itself | It verifies the signature with the public keys of Supabase Auth, so no request waits for another service. Only deleting an account asks Auth whether the session is still open |
| Its database role can do nothing alone | `within_api` owns nothing and has no access. In each transaction it becomes `authenticated` with the id of the person, and row level security applies |
| Documents pass through untouched | Postgres writes the JSON of a download and the server sends it on. Dates keep their microseconds, which the download position depends on |
| Up to 50 records in a request | One call to the database for all of them. Each is stored on its own and has its own answer, so one that is refused does not hold back the others. The whole transaction ends within 30 seconds, well inside the minute of overlap of the downloads |
| Large requests take turns | A long route takes several times its size in memory. At most 64 MB of them are read at once, half of it for any one person, and the rest wait before their body is read. The same goes for large answers, until the phone has read them. Without this, eight long routes at the same time ended the server |
| It refuses a powerful database role | With the owner of the database everything would seem to work, without row level security. The server is then never ready |
| Sign-in and photos go straight to Supabase | Passwords, sign-in providers and files are its job. Passing them through here would add risk and nothing else |
| No cache, queue or second store | All it keeps in memory is counting. It can be stopped at any moment, and several copies can run side by side: order is kept by a lock per account in the database, not by the server |

### Going back

The app reaches the server through `src/features/backend`. While the switch is recent, the way before it, Supabase's own API, is still there:

- `EXPO_PUBLIC_API_URL` empty: the app does not use the server at all.
- The server does not answer, or fails: that request goes the old way at once, and the app leaves the server alone for ten minutes. Switching the server off is therefore enough to go back, without a new version of the app.
- Both ways call the same functions on the same tables, so there is no data to move in either direction.

A refusal is an answer: after a 400, 401, 403, 409, 413 or 429 the app never tries the other way. And the other way is not a weaker one. Supabase's API is public to anyone with an account, with or without this server, so the limits that matter are the ones in the database.

Repeating is safe because a record has its own id and date: the same one twice is one record, and an older one loses. Two requests are different. Entering a partner's code is not repeated, because a code works once. A batch of diagnostics whose answer got lost may be stored twice, which does no harm. What reaches the database after the server gave up on it is undone for goals, sharing, cycle records and deletions for good. Any other record or workout can arrive late, and then its date decides.

When the server has proved itself, `direct.ts`, `fallback.ts` and `supabase/` are deleted together.

### How it is known to be equal

`server/tests/app.test.ts` runs the real sync code of the app on three simulated phones with their own SQLite, against a real Postgres 17 with every migration. They live one long story: a first upload, edits to the same records without a connection, refused records, routes, a deleted and restored workout, sharing the cycle, deleting it for good. The story runs through PostgREST, the program behind Supabase's API, and through the server. The phones, the database and every message shown to the person must come out the same. It also runs with phones on both ways at once, with the server disappearing half way, and with answers that get lost.

`server/tests/live.ts` does the rest against a real Supabase, local or online: two accounts that sign in, store every kind of data, share a cycle and send photos. One is deleted, nothing of it is left in the tables of the app or in the photos, and the other keeps its own.

### How it runs

```mermaid
flowchart LR
  phone["iPhone"] -->|"HTTPS"| copies["Server<br/>one or more copies, 512 MB each"]
  copies -->|"as within_api"| pooler["Connection pooler<br/>Supabase"] --> db[("Postgres")]
  copies -->|"public keys, and deleting accounts"| auth["Auth and photos"]
  phone -->|"sign-in, photos, and everything if the server is away"| auth
  phone -.->|"if the server is away"| rest["Supabase's API"] -.-> db
```

The limit is not the server but the connections to the database: 15 on the smallest plan, which the pooler lends for one transaction at a time. Each copy of the server keeps up to 20 open to the pooler, and one person uses at most two of them. A download, a record or a workout goes to the database in one trip. What must not be stored late (goals, sharing, diagnostics, cycle records and deleting for good) takes three. So both must be in the same region. How to put it online, make a copy of the data and undo the migrations is in [server/README.md](../server/README.md#putting-it-online). What the audits found, and how fast it is next to Supabase's own API, is in [audits.md](audits.md).

## Rules in the database

The app holds only the publishable key, so the database is what enforces access. The threats these rules answer, and what they do not cover, are in [security.md](security.md).

- Row level security on every table. An account reaches only its own rows, diagnostics can only be added, and the share tables cannot be reached directly.
- Signed-out visitors cannot read or write any data.
- Limits per account: 100 MB of activities and 50 MB of other records. A change that does not make the stored row bigger always passes, and small edits have a tenth more to spend, so a full account can still correct and delete.
- Limits per row: 1 MB per record and per activity document, 30 MB per route.
- Diagnostics: at most 100 batches a day and 3 MB per account, deleted after 30 days by a daily `pg_cron` job.
- Deleting an account asks Auth whether the session is still open, removes the profile photo, revokes the Sign in with Apple authorization when the server has the keys for it, and deletes the user.

## Sharing the cycle

```mermaid
sequenceDiagram
  participant Owner
  participant Database
  participant Partner
  Owner->>Database: create a code and choose what it shows
  Database-->>Owner: code, valid for 24 hours, stored only as a hash
  Owner->>Partner: gives the code outside the app
  Partner->>Database: enter the code
  Partner->>Database: within_share_view()
  Database-->>Partner: only the fields that were turned on
  Owner->>Database: change or end at any time
```

The share tables cannot be read or written directly. Everything goes through `security definer` functions, and the partner never gets access to the owner's records: the view is built field by field, so a new field is not shared until someone adds it there.

- Period days go back 400 days, without their intensity, so that phases can be estimated.
- Ovulation tests, symptoms and mood, pill and sex go back 35 days, each only if turned on.
- Notes are never read.
- The partner sees the owner's name, or their email if there is no name, and the other way round.
- One partner at a time. Five wrong codes in an hour block further attempts. Turning the cycle off ends the sharing.

## Notifications

Reminders are scheduled on the phone. A config plugin (`plugins/with-local-notifications.js`) removes the push entitlement, since the app sends no remote notifications. Another (`plugins/with-location-background-mode.js`) leaves location as the only background mode.

## Reading Apple Health

The app asks for read access only, and reads a day only after the account has connected Apple Health on that phone, since the system permission belongs to the phone and not to the account.

- The first read covers 15 days. Later reads cover the last 3, plus any gap up to 30 days.
- When several apps record the same night, the source with the most sleep stages is used. Overlaps are cut and gaps of up to an hour count as time awake.
- A value outside a plausible range becomes "no value".
- A query that fails keeps what was stored before, and a day with data is never replaced by an empty one.

## Recording a workout

Location updates run in a background task registered outside React, so iOS can deliver them with the screen locked.

- Points with an accuracy worse than 35 m are discarded, as are speeds that are impossible for the sport.
- A gap of more than 45 seconds starts a new segment: it is never drawn or counted as a straight line.
- Elevation is only counted from readings with good vertical accuracy, in steps of at least 3 m.
- After three hours in the same place the recording pauses, on the assumption that it was forgotten.
- If the app was closed and location updates stopped with it, the activity is paused at its last saved point and has to be resumed by hand.

## Sign-in

Supabase Auth with PKCE. The WebCrypto calls it needs are provided by `expo-crypto`, and the session is stored with `expo-secure-store`. If secure storage fails in a release build, nothing is written in plain text. Changing the password signs out the other sessions.

## Website

A static site in `website/`, without a framework. `build.mjs` writes the pages in six languages and takes the privacy texts from the app's own screen, so the two cannot drift apart. The support texts are its own (`help-texts.mjs`).

## Known limits

- The newest edit is chosen by the clocks of the phones. A phone whose clock is behind, and that does not know yet that the cycle data was deleted for good, can write something dated before it and lose it.
- Two accounts together can take all the memory for large requests. Everybody else's then go through Supabase's API.
- On the free database, a route of 18 MB takes longer than the 8 seconds of a statement and is not stored through the server. Up to about 8 MB they were.
- The server counts requests in its own memory. With several copies running, each one counts by itself.
- There is no end-to-end encryption.
- Conflicts are resolved per record, using the clock of the phone that made the edit: two edits of the same record are not merged.
- `@expo/ui` is patched after install (`scripts/patch-expo-ui-stopwatch.mjs`), so the lock screen can show a time that keeps counting. The patch is tied to version 57.
