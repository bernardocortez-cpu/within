# Audits and measurements of the server

Before the server in `server/` could replace direct access to Supabase's API, it went through three rounds of audit, in December 2026. They were done with AI agents: one coordinated, and two worked apart from each other. In the second round each one reviewed the other's work. In the third, two new ones started from nothing, without being told what had been found. No outside security company has audited Within.

After the server was made faster, a second series looked at everything again, the app included: first the code, then security, failures and scale, and at the end the whole. Rows marked 4 are what it found. The agents reviewed each other's changes, and two of those reviews found mistakes in changes made shortly before.

The problems below were reproduced and corrected, and what is still open is at the end.

## What was found

| Round | Problem | Was it there before the server? |
| --- | --- | --- |
| 1 | One account could end the server by asking for large pages and not reading them | No |
| 1 | Requests that hung up, or came several on one connection, kept their place and memory for ever | No |
| 1 | Anyone could slow everybody down through the health check | No |
| 1 | One account could take every connection to the database | Yes, and worse |
| 1 | Changing account during a sync could write one person's goals in the other's account | No |
| 1 | A long route on a slow connection was cut at 60 seconds and sent again for ever | No |
| 1 | A write that was delayed could undo a newer one | No |
| 1 | After ten minutes without Supabase Auth, every request failed | No |
| 1 | A photo sent just after deleting the account stayed for ever | Yes |
| 1 | Two phones could stay different after an edit from one with a fast clock | Yes |
| 1 | Cycle data deleted for good stayed on a phone with a fast clock | Yes |
| 2 | One account could end the server by sending and hanging up, again and again | No |
| 2 | A key taken out of Auth still counted for as long as Auth did not answer | No, it came with a fix of round 1 |
| 2 | Cycle records could leave the phone when a download failed half way | No, it came with a fix of round 1 |
| 2 | "Delete for good" could reach another account that signed in at that moment | Yes |
| 2 | Restoring a backup could send the photos to the wrong project | New script |
| 2 | Goals changed on one phone never reached another with a fast clock | Yes |
| 3 | One request of 31 MB, made of empty objects, ended the server | No |
| 3 | The limit per address did nothing before the session was checked | No |
| 3 | A route could be swapped for a larger one between being measured and being read | No |
| 3 | More than ten photos could be stored, and a link made before still worked after the account was deleted | Yes |
| 3 | A sharing choice turned off while the partner was entering the code was lost | Yes |
| 3 | Five wrong partner codes an hour could be passed with the help of a second account | Yes |
| 3 | When the answer to deleting the account got lost, the data stayed on the phone | Yes |
| 3 | The log of Supabase Auth could keep the email and name of deleted accounts | Yes |
| 3 | What was written after deleting the cycle data could be lost when the clock of a phone was wrong | Yes |
| 3 | iOS kept a copy of what the app downloaded, sessions and health records included, also after the account was deleted | Yes |
| 3 | After the account was deleted, its records could still be read in the free space of the phone's database file | Yes |
| 4 | Opened without a connection more than an hour after its session was last renewed, the app showed the sign-in screen instead of the data | Yes |
| 4 | Records full of quotes or emojis, many at once from two accounts, ended the server | No |
| 4 | A request sent again the other way could reach another account that had signed in meanwhile | No |
| 4 | A cycle record that arrived late could come back after "delete for good" | No, it came with the faster way of round 4 |
| 4 | Whoever guessed the id of a cycle record could find out that it existed, or take its place first | Yes |
| 4 | Exported routes, copies of photos and stored maps stayed on the phone after the account was deleted | Yes |
| 4 | Every new record added up the whole account again to check its limit | Yes |
| 4 | A tab left open overnight stayed on the day before | Yes |

The third round also broke the code on purpose in 59 places. No test noticed 38 of them. New tests catch 25 of those. The others look small or have a second check behind them, but that comes from reading the code, not from a test.

## What held

- **No way was found to read or change another account's data**, through the server, around it, or with its database role.
- 24 minutes without a pause on half a processor and 512 MB: 162,644 requests, no errors, stable memory.
- Three phones doing random things with wrong clocks, lost answers, no connection and sudden stops: 95 different stories, more than 6,000 edits. Apart from the deletion problems in the table, no newest edit was found to be lost. Three of the stories gave a warning that was not looked into; five others like them were a mistake of the test itself.
- The server and Postgres killed in the middle of the work: every record that had been confirmed was there.
- Three copies of the server, replaced one by one during the work: 16,860 records confirmed, 16,860 stored.
- A disk with no space left gives an error that the app tries again later. Nothing confirmed was lost.
- A backup restored in an empty project was equal to the original, record by record and photo by photo.

## How fast it is

The same work, the same computer and the same Postgres, with a simulated distance: 40 ms to the phone and back, and 15 ms from the server to the database. `old` is PostgREST, the program behind Supabase's API. Its own distance to the database was not counted, which favours it. It answered here without compressing, which the real one does, so the sizes cannot be compared. Median times.

| | old | server | |
| --- | --- | --- | --- |
| First sync, 700 records | 31.4 s, 706 requests | 2.2 s, 34 requests | 14 times faster |
| 25 records | 1,168 ms | 132 ms | 9 times faster |
| Upload of a 25 MB route | 1,914 ms | 976 ms | 2 times faster |
| Upload of a 1 MB route | 143 ms | 150 ms | the same |
| Sync with nothing new | 133 ms | 182 ms | **slower** |
| 1 record | 89 ms | 122 ms | **slower** |
| Download of a 25 MB route | 325 ms, 29.8 MB | 690 ms, 4.9 MB | **slower** |
| 40 phones at once | 220 syncs a second | 171 syncs a second | **slower** |

The server asks the database once for most requests, and that distance counts each time. Cycle records, goals and sharing take three. The forty phones wait for each answer before asking again, so their number shows that same distance and not the most the server can do. With no distance, one record takes 2.1 ms instead of 1.8, and 40 phones make 1,752 syncs a second instead of 1,642. That is why the server has to be in the same region as the database.

To repeat it: `POSTGREST_BIN=/path/to/postgrest npm run bench` in `server/`.

## On the real server

31 December 2026, on DigitalOcean in Amsterdam, with the free database in Ireland and a laptop in Portugal. All with invented accounts, deleted afterwards.

- `npm run check` lived a whole account through it: data, a shared cycle, photos, one account kept away from the other, and a deletion that left nothing.
- Two proxies stand in front. An address written by whoever sends the request is ignored.
- One record took 115 ms, 25 records 134 ms (middle of 10 tries).
- Routes, one try each, through the server and straight through Supabase's API:

| Route | Server | Supabase's API |
| --- | --- | --- |
| 1 hour, 0.8 MB | 1.2 s | 2.9 s |
| 4 hours, 3.2 MB | 2.4 s | 6.2 s |
| 10 hours, 8 MB | 12.7 s | refused after 8 s in the database |
| 22 hours, 18 MB | refused, same limit | refused |

## What is still open

- **Large uploads can be slowed down on purpose.** Two accounts that announce a large upload and never send it hold the memory kept for those. The others wait, and the app goes through Supabase's API. This has to be solved before that way is removed.
- **Very long routes on the free database.** Through the server, routes of up to about 8 MB were stored, and one of 18 MB passed the 8 seconds that a statement may take. On a laptop the same work takes a third of a second. The time to send the route to the database counts too: with that way slowed to 2 MB a second, 18 MB failed in the same way.
- **A clock that is behind.** A phone that does not know yet that the cycle data was deleted for good can write something dated before it, and lose it.
- **Not tested:** hundreds of real phones, and revoking Sign in with Apple against Apple itself.
