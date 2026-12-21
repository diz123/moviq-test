# Seats

A small event signup app. Organizers create events with a seat limit. Attendees sign up with their name and email; when an event is full they join a waitlist and see their position. When someone cancels, the first person on the waitlist is confirmed automatically.

## Run it

Requirements: Docker with Compose.

```sh
docker compose up --build
```

Then open <http://localhost:3000>. On first start the app applies its database migrations and loads demo data: one full event, "Team lunch at Quán Hiên Nhà", with three confirmed attendees and two on the waitlist.

**Demo cancel link:** <http://localhost:3000/s/demo-only-cancel-link-not-a-secret-00000000>

This link is public on purpose. It belongs to the demo attendee Anna Kim. Open it, choose "Cancel my spot", then "Yes, cancel": the first person on the waitlist (Bích Ngọc Trần) becomes confirmed. The demo data is only written when the `SEED_DEMO` flag is `"1"`, which only the `app` service in `compose.yaml` sets, and only into an empty database. A production deployment never sets it.

To run the demo again from the start, remove the demo database and start over:

```sh
docker compose down -v
docker compose up --build
```

**Tests** (real Postgres, no mocks of the database):

```sh
docker compose run --rm test
```

The suite builds the app once to test the real server over HTTP, so it takes about 2 minutes.

Stack: Next.js (App Router, server actions), PostgreSQL 18, Drizzle ORM, Vitest. One image runs both the app and the tests.

## Assumptions

- Anyone with the link can open an event page, and anyone can create an event. There are no accounts.
- Names are entered as a first and a last name, each 1–80 characters. Lists show the first name and the last initial ("Anna K."). Emails are never shown on any page.
- One person (one email) can hold one active spot per event. After cancelling, the same email can sign up again and goes to the back of the line.
- Waitlist order is a per-event sequence number given at signup, not a timestamp.
- An event counts as started from its exact start time. From then on, nobody can sign up or cancel, and started events leave the home page.
- Times are stored in UTC, entered in the browser's time zone, and shown in the viewer's time zone with its label.
- Character limits count Unicode code points.
- A valid email has one "@", no spaces, text before the "@" and a dot after it, at most 254 characters. It is not checked that the address receives mail: no email is sent.

## Key decisions and trade-offs

- **The cancel link is the attendee's key.** Each signup gets a random link (32 random bytes). Only its SHA-256 hash is stored, the status page sends `Referrer-Policy: no-referrer`, and the app never logs it. Trade-off: **a lost link cannot be recovered**, because there is no email to send it again.
- **Every seat change holds the event's row lock** (`SELECT … FOR UPDATE` on the event). Signup counts seats and takes a waitlist number under the lock; cancel re-reads the spot, frees the seat and confirms the first person waiting in the same transaction. Two people can never take the last seat, and a seat is never given twice.
- **The database enforces "one active spot per email"** with a partial unique index, instead of a check in the code that two requests could both pass.
- **Waitlist positions are computed when read** from the sequence numbers, so a cancel moves everyone up without rewriting rows.
- **Email enumeration:** the "already signed up" message tells someone who knows an email that it signed up for that event. I accepted this: telling a person why their signup failed matters more here.
- **Database errors are stripped** to the Postgres error code before they can reach a log, because the ORM's error message contains the query's values (names, emails).
- **Works without JavaScript** for signup and cancel (plain form posts). The create form needs JavaScript for the start time, so the time zone is read from the browser; it says so when JavaScript is off.
- **A promoted attendee sees "You're confirmed"** on their link, without a line saying they moved off the waitlist: the database does not record a promotion, and adding that was not worth a schema change.

## Tests, and why these

93 tests, chosen where a bug would hurt most:

- **Races on real Postgres**, with both transactions held at a barrier and released together, so they truly overlap: two signups for the last seat, two cancels at once, the same cancel link submitted twice, and a cancel at the same moment as a new signup (50 runs each); two signups with the same email (20 runs). Without the barrier, overlap would be luck and the tests would pass even with the lock removed.
- **Promotion:** the right person is promoted, and a failure in the middle of a cancel changes nothing.
- **Privacy:** no email or full last name on any page; the cancel link is stored only as its hash; the real server, started over HTTP, sends `no-referrer` and its output never contains a token; a forced database error logs neither the name nor the email.
- **Time boundaries:** signup and cancel are refused exactly at the start time and allowed a millisecond before.
- **The demo seed**, so the README's demo link keeps working.

## Not done, and next steps

- **Copy link button** on the status page (the link is shown and can be selected by hand).
- **No extra feature added.** The optional extra was skipped; the copy link button above was cut for time.
- **Rate limiting and spam protection** are the next step: nothing stops one client from creating many events or signups.
- **No paging:** the event page loads every attendee and waitlisted person, and the home page lists every upcoming event; fine at demo size, not for a large waitlist or many events.
- **No email**: no confirmation, no notice on promotion, no link recovery.
- **Organizers cannot edit or delete events.**
- **Known edge case:** without JavaScript, a double-click on "Yes, cancel" cancels once (the data is right) but ends on "This spot was cancelled earlier." instead of "Cancelled just now.".
- **Known edge case:** whether a cancel or signup is too late is decided when the request arrives, so one that arrives a moment before the start but waits for the lock can still go through.
- **Skipped check:** the code-health check (complexity per function with `lizard`) was due during the build but `lizard` was not installed, so it did not run.

## Time spent

- **My hands-on time for Part 2: about 2 hours**: reading the AI's output, deciding, approving and checking the screens.
- The commits run from 2026-12-20 11:33 to 2026-12-21 14:58. That is wall-clock time, not my working time: AI agents ran the implementation, tests and review rounds on their own between my check-ins.
- Planning on 2026-12-18 and 19 is not counted.

## AI usage notes

I built this with Claude Code as the main tool and a second model as an extra reviewer. Every change went through tests written before the code, which I approved and locked so the AI could not edit them, and a review by fresh AI reviewers. The full log is in [`docs/ai-log.md`](docs/ai-log.md). Three moments where I rejected or changed its output:

1. **A test date that only moved the failure.** Three locked tests failed because their event date had passed by the real clock. The AI asked to change the date to a year later. That only postpones the failure, and the same file already faked the clock elsewhere. I allowed one change: run the two form actions on a faked clock, with no assertion changed or loosened, and I read the diff before locking the file again.
2. **One active spot per email, enforced by the database.** The AI's plan checked for a duplicate email in the code, with the database index as a backstop, and tested it one request after another. I required two concurrent signups with the same email to leave exactly one row, enforced by a partial unique index, on real Postgres. The code now inserts and lets the index refuse the second one.
3. **Names and emails in the server log.** A review found that a database error during signup would print the attendee's name and email into the server log, because the ORM puts the query's values in its error message. I required a test that forces that error, captures all output, and asserts neither the name nor the email appears. It failed without the fix and passes with it.

What I did not trust and checked myself:

- A "concurrency" test from a second AI that ran its requests one after another: I replaced it with transactions held at a barrier.
- Every screen, captured in a real browser at desktop and phone widths and compared with the approved mockups.
- The `no-referrer` header and the absence of tokens in logs, checked on the real running server, not only in the config.
- How Next.js answers a form posted without JavaScript (status 303), checked against the running app before a test relied on it.

## Part 1 answers

My answers to the written questions are in [`docs/part1-answers.md`](docs/part1-answers.md).
