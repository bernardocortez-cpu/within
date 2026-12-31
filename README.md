<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/hero-dark.webp">
    <img src="docs/images/hero-light.webp" alt="Twelve screens of Within: home, sleep, recovery, strain, stress, energy, cardio, routes, strength, workouts, nutrition and cycle">
  </picture>
</p>

<h1 align="center">A free health &amp; fitness app for iPhone</h1>

<p align="center">
  Sleep, recovery, strain, stress, energy, cardio, strength, nutrition and cycle, all in one place.
</p>

<p align="center">
  <a href="https://bewithin.eu"><b>Website</b></a> ·
  <a href="docs/architecture.md"><b>How it is built</b></a> ·
  <a href="#running-it-from-scratch"><b>Run it yourself</b></a> ·
  <a href="CONTRIBUTING.md"><b>Contribute</b></a>
</p>

Within has no ads and no tracking SDKs, and every score it shows is plain arithmetic that you can read in this repository. It is a personal health app, not a medical device: it does not diagnose anything. It is not yet on the App Store.

## Why

Sleep, recovery, strain, stress, energy, cardio, strength, nutrition, hydration and the menstrual cycle usually live in different apps. Many of them ask for a subscription, and most give you a score that you cannot check.

We think good health and fitness software should be a given for everyone. That matters even more if you already paid for an expensive watch, ring or band: understanding your own data should not cost extra.

Within puts it all in one app, for free. It reads what your phone and watch already record in Apple Health, adds what you log yourself, and shows how the parts relate. The formulas are [written down below](#how-the-scores-are-worked-out), with their limits.

### What comes next

Neither of these is built yet:

- **Direct connections to brands**, so that a device works with Within even when it does not share its data with Apple Health.
- **Within Intelligence**, a private AI agent with the face of the Within mascot. It will look at all your data together and help you with nutrition, training and health.

This project stays open. We have not decided yet how Within Intelligence will be offered.

## What it does

All screenshots use sample data.

### Sleep, recovery and strain

<table>
  <tr>
    <th width="33%">Sleep</th>
    <th width="33%">Recovery</th>
    <th width="33%">Strain</th>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/images/sleep.webp" width="240" alt="Sleep score, time in bed and sleep stages"></td>
    <td width="33%" align="center"><img src="docs/images/recovery.webp" width="240" alt="Recovery score with heart rate variability, resting heart rate and breathing"></td>
    <td width="33%" align="center"><img src="docs/images/strain.webp" width="240" alt="Strain score with the ideal range for the day"></td>
  </tr>
  <tr>
    <td width="33%" align="center">Stages, wake-ups and one score per night.</td>
    <td width="33%" align="center">Last night against your own recent average.</td>
    <td width="33%" align="center">The day's effort, next to a range that depends on recovery.</td>
  </tr>
</table>

### Stress, energy and the day at a glance

<table>
  <tr>
    <th width="33%">Home</th>
    <th width="33%">Stress</th>
    <th width="33%">Energy</th>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/images/home.webp" width="240" alt="Home screen with scores, nutrition, water, activity and stress"></td>
    <td width="33%" align="center"><img src="docs/images/stress.webp" width="240" alt="Stress dial and curve through the day"></td>
    <td width="33%" align="center"><img src="docs/images/energy.webp" width="240" alt="Energy battery, points charged and spent"></td>
  </tr>
  <tr>
    <td width="33%" align="center">Everything recorded today.</td>
    <td width="33%" align="center">A value for each half hour with enough signal.</td>
    <td width="33%" align="center">An estimate of what is left to spend.</td>
  </tr>
</table>

### Cardio and strength

<table>
  <tr>
    <th width="33%">Cardio</th>
    <th width="33%">Routes</th>
    <th width="33%">Strength</th>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/images/cardio.webp" width="240" alt="Monthly rings for distance, time and energy, with a calendar"></td>
    <td width="33%" align="center"><img src="docs/images/activity.webp" width="240" alt="A recorded run with its route on a map"></td>
    <td width="33%" align="center"><img src="docs/images/strength.webp" width="240" alt="A strength workout with sets, load and repetitions"></td>
  </tr>
  <tr>
    <td width="33%" align="center">Goals and history by week, month and year.</td>
    <td width="33%" align="center">Runs, walks and rides with GPS, also with the screen locked.</td>
    <td width="33%" align="center">Workouts built from an exercise library, with sets, load and rest.</td>
  </tr>
</table>

### Nutrition and cycle

<table>
  <tr>
    <th width="33%">Nutrition</th>
    <th width="33%">Cycle</th>
    <th width="33%">Partner</th>
  </tr>
  <tr>
    <td width="33%" align="center"><img src="docs/images/nutrition.webp" width="240" alt="Food diary with calories and macronutrients"></td>
    <td width="33%" align="center"><img src="docs/images/cycle.webp" width="240" alt="Cycle wheel with the next period and fertile window estimates"></td>
    <td width="33%" align="center"><img src="docs/images/partner.webp" width="240" alt="The shared cycle as the partner sees it"></td>
  </tr>
  <tr>
    <td width="33%" align="center">Diary, recipes, water, weight and barcode scanning.</td>
    <td width="33%" align="center">Optional. Periods, symptoms and estimates.</td>
    <td width="33%" align="center">Shared through a single-use code. The person with the cycle chooses what is shown.</td>
  </tr>
</table>

For food there are 6,216 entries in 26 country lists of the European Union, a larger catalogue of its own for Portugal, and Open Food Facts for packaged products.

Also in the app:

- **Live Activity** on the lock screen and Dynamic Island while a workout is recording, and a shareable image of the route.
- **Reminders** for water, activity, meals, the next period and the pill, scheduled on the phone.
- **Account**: email, Sign in with Apple or Google, and deletion from inside the app.
- **Languages**: English, Portuguese, Spanish, French, German and Italian.

## How it is put together

```mermaid
flowchart LR
  subgraph phone["iPhone"]
    health["Apple Health<br/>(read only)"]
    gps["GPS"]
    app["Within<br/>Expo / React Native"]
    db[("SQLite<br/>excluded from iCloud backup")]
    live["Live Activity"]
    health --> app
    gps --> app
    app <--> db
    app --> live
  end
  api["Server<br/>Node.js / Fastify"]
  subgraph supabase["Supabase (EU)"]
    auth["Auth"]
    pg[("Postgres<br/>row level security")]
    files["Storage<br/>profile photos"]
  end
  db <-->|"sync"| api
  api <--> pg
  api -->|"account deletion"| auth
  app <-->|"sign-in"| auth
  app <-->|"photos"| files
  app -->|"food search"| off["Open Food Facts"]
  app -->|"map tiles"| ofm["OpenFreeMap"]
  app -.->|"privacy texts"| site["bewithin.eu<br/>static site"]
```

The phone is where the work happens. Records are written to SQLite first and sent to the server afterwards, so logging works without a connection. Scores are calculated on the device when a screen asks for them and are not stored.

More detail, with the sync protocol, the data model and the server rules, is in [docs/architecture.md](docs/architecture.md).

| Area | Used |
| --- | --- |
| App | Expo SDK 57, React Native 0.86, TypeScript, Expo Router, React Compiler |
| Device | HealthKit (`@kingstinct/react-native-healthkit`), `expo-sqlite`, `expo-location`, `expo-widgets`, `expo-secure-store` |
| Maps | MapLibre with OpenFreeMap tiles |
| Server | Node.js, TypeScript and Fastify, in [`server/`](server/README.md) |
| Hosted by Supabase | Postgres, Auth and Storage |

## How the scores are worked out

Every score runs from 0 to 100 and is empty when there is not enough data. "Your average" is the mean of the previous 14 days, and needs at least 3 of them.

### Sleep

From [`src/features/body/scores.ts`](src/features/body/scores.ts).

| Part | Weight | Scores 100 at |
| --- | ---: | --- |
| Time asleep | 45% | 7 h 30 |
| Deep sleep | 20% | 18% of the night |
| REM sleep | 20% | 22% of the night |
| Regularity of bedtime (3 nights or more) | 15% | standard deviation up to 20 minutes; 0 from 2 hours |

A part that cannot be measured is left out and the others share its weight. A short night also caps the total: every minute under 7 h 30 takes 0.3 points off the maximum, so 6 hours can score 73 at most. Time awake in bed is not used, because phones and watches rarely record it.

### Recovery

| Part | Weight | Value |
| --- | ---: | --- |
| Heart rate variability | 40% | `50 + 250 × (today / average − 1)` |
| Resting heart rate | 25% | `50 − 400 × (today / average − 1)` |
| Sleep score | 25% | as above |
| Breathing rate | 10% | `50 − 200 × (today / average − 1)` |

It needs variability or resting heart rate. 67 and above is high, 34 to 66 medium, below that low.

### Strain

```text
load   = Σ (minutes in zone × weight) + steps / 150        weights 0.5, 2, 3, 4, 5
strain = 100 × (1 − e^(−load / 220))
```

The five zones start at 50% of maximum heart rate, in steps of 10%. Without zone data, active minutes count twice. The ideal range for the day follows recovery: 55 to 90 when high, 30 to 60 when medium, 5 to 35 when low.

### Stress

From [`src/features/body/stress.ts`](src/features/body/stress.ts), for each half hour of the day.

| Part | Weight | Value |
| --- | ---: | --- |
| Heart rate variability | 60% | `35 + 162.5 × (1 − now / average)` |
| Heart rate, only while still | 40% | `10 + 2 × (now − resting)` |

"Still" means fewer than 30 steps in that half hour, so that exercise does not read as stress. Below 33 is low and 66 or above is high.

### Energy

From [`src/features/energy/energy.ts`](src/features/energy/energy.ts). The level on waking is 55% recovery and 45% sleep score. It charges through the night from where the previous day ended, and then each half hour:

| Event | Change |
| --- | ---: |
| Being awake | −1.2 |
| Stress above 33 | down to −3 |
| Heart rate well above rest while moving | down to −6 |
| Recorded training | at least −3 |
| Still, with stress under 25 | +0.6 |

### Limits of these numbers

- They are estimates chosen for this app. They have not been validated clinically.
- Maximum heart rate is taken as 190, or the day's highest reading if that is larger. Age is not used, so zones are approximate.
- Heart rate variability from Apple Health is SDNN, sampled by the watch at irregular moments.
- Cycle dates and the fertile window are estimates from what was logged. They must not be used as contraception.

## Decisions and trade-offs

| Decision | What it costs |
| --- | --- |
| Offline first: SQLite is written first, the server follows | Conflicts have to be resolved; the most recent edit of a record wins. |
| Records are JSON documents with a few indexed columns | New fields need no migration, but the server validates less than it would with columns. |
| Scores are calculated on the phone and not stored | Changing a formula changes past days too. |
| Rules are enforced by Postgres: row level security, limits and functions | Logic lives in SQL as well as TypeScript, and has its own tests. |
| iPhone only | No Android or web version. |
| One dependency is patched after install | The patch has to be reviewed on each major upgrade. |

## Privacy and security

- Apple Health is only read. Within writes nothing back.
- **Daily health numbers are synced to your account**, including sleep stages and half-hour heart rate readings. So are workouts with their GPS routes, food, and the cycle log if you turn it on.
- Data is encrypted in transit and protected by row level security. It is **not** end-to-end encrypted: whoever runs the database can technically read it.
- There are no advertising or analytics SDKs. Technical diagnostics are deleted after 30 days, and deleting the account removes its records.

What is protected, how, and what is left out is in [docs/security.md](docs/security.md). What the audits of the server found, and how fast it is, is in [docs/audits.md](docs/audits.md). To report a problem, see [SECURITY.md](SECURITY.md). If you run your own copy, you are responsible for the data in it.

## Tests

```bash
npm run typecheck
npm run lint
npm test
```

The tests cover the scores, sleep assembly, cycle estimates, GPS filtering, sync, authentication, the food lists and the server rules. The ones for SQL run the migrations in a real Postgres, [PGlite](https://pglite.dev), which `npm install` brings in.

On every change, CI runs the type check, lint, tests, a search for secrets in the history and CodeQL. To contribute, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Folders

```text
src/app/          screens (Expo Router)
src/components/   interface pieces
src/features/     logic by area: body, energy, sleep, health, activity, strength,
                  nutrition, cycle, partner, wellness, sync, auth,
                  profile, reminders, diagnostics
src/i18n/         the six languages
modules/          within-backup, a native module that keeps the database out of backups and downloads out of the disk cache
plugins/          Expo config plugins, such as local-only notifications
server/           the Node.js server, the database migrations and the account emails
supabase/         the delete-account function from before the server, until the switch is done
tests/            tests run by Node
scripts/          one dependency patch and the food data build
docs/             architecture, security, images, food list sources, licences
.github/          CI and CodeQL
website/          the bewithin.eu site
```

## Running it from scratch

You need macOS, Xcode, CocoaPods, Node.js 22.18 or later, and an iPhone or simulator on iOS 16.4 or later. The app uses native modules, so Expo Go is not enough: you need a [development build](https://docs.expo.dev/develop/development-builds/introduction/). Some capabilities, such as Sign in with Apple, require a paid Apple Developer membership.

A test applies every migration to an empty Postgres with a minimal stand-in for Supabase. The steps have not been tried against a real new Supabase project.

1. Install the dependencies:

   ```bash
   npm install
   ```

2. Replace the values that belong to the original app:
   - `app.json`: `slug`, `owner`, `extra.eas.projectId`, `ios.bundleIdentifier` and the Google `iosUrlScheme`
   - `eas.json`: Google client IDs and `ascAppId` (only needed for EAS, like `owner` and `projectId` above)
   - `src/constants/legal.ts`: support email and privacy policy address
   - `src/app/privacy.tsx` and `src/app/about.tsx`: who runs the app and is responsible for the data
   - `server/emails/`: the header images in the emails point to `bewithin.eu`

3. Create a Supabase project, then create the tables and start the server. [server/README.md](server/README.md) explains each setting:

   ```bash
   cd server
   npm install
   DATABASE_CA_CERT="$(cat supabase-ca.crt)" MIGRATION_DATABASE_URL=... npm run migrate
   npm run -s role-password   # run its statement in Supabase, and put the password in DATABASE_URL
   cp .env.example .env       # and fill it in
   npm run dev
   ```

4. In the Supabase dashboard, under Auth, add `within://auth/callback` to the allowed redirect URLs and enable the sign-in providers you want. The email templates are in `server/emails/`.

5. Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_URL` (the server), `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The key must start with `sb_publishable_`: the older `anon` key is not accepted. The server is `http://localhost:3000` in the simulator. An iPhone needs an `https://` address: other addresses are ignored, and the app then goes straight to Supabase. The two `EXPO_PUBLIC_GOOGLE_*` client IDs are optional. Never put a Supabase secret or service role key in the app.

6. To revoke Sign in with Apple tokens when an account is deleted, set in the server `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` and `APPLE_CLIENT_ID`. The last one is your bundle identifier: without it, the original app's is used.

7. Build and run:

   ```bash
   npx expo run:ios --device
   ```

The website is static. To rebuild it, run `node build.mjs` inside `website/`; the privacy pages are generated from the texts in the app, and the support texts are in `help-texts.mjs`.

## Sources and licences

The original code is under the [MIT licence](LICENSE). Some material keeps its own terms and is **not** covered by it. The full list is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

| Material | Source and terms |
| --- | --- |
| Exercise data and images | [RepDB](https://repdb.co), downloaded from RepDB during `npm install`. Not in this repository and not covered by the MIT licence |
| Food lists for EU countries | Ciqual, BLS, CoFID, Frida and Livsmedelsverket, plus Within's own catalogue: [sources](docs/alimentos/FONTES.md) |
| Portuguese food entries | Include values from the food composition table of INSA (PortFIR) |
| Packaged food | [Open Food Facts](https://openfoodfacts.org), ODbL, fetched when you search |
| Maps | © OpenStreetMap contributors, served by [OpenFreeMap](https://openfreemap.org) |
| Sleep graph and gauge | Ported from [react-hypnogram](https://github.com/CrazyBucket/react-hypnogram) and [react-gauges](https://github.com/joshtwc/react-gauges), MIT |
| Brand marks and artwork | Brand marks belong to their owners. The mascot, icon and wordmark were made for Within and are not covered by the MIT licence. The background images are free images from other authors and are not covered by it either |
