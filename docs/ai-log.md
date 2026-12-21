# AI log

Moments where the human rejected, corrected, or significantly changed the AI's output.
Feeds the "AI usage notes" section of the README. A "protected" test is one I approved;
the AI was not allowed to change it until I unprotected it.
The spec, the design and the screen mockups named below were planning files kept outside
this repo.

## 2026-12-18 22:43 +07 — Brainstorm pick for "Seats" reviewed and changed

**What the AI proposed**
A pick of ideas 1 + 2 + 3 + 10 + 11, plus #8 "notice on promotion: the promoted
person sees it on their status page or in a log, no real email (~20 min)" as the
one extra feature. #9 "organizer edits capacity" was marked "passes, not picked".
#3 "no login" was framed as a convenience: a secret manage link for organizers and
a personal cancel link for attendees. The questions to Moviq were to be sent
after the requirements interview, by 2026-12-19. The pick listed no Part 1 answers, no explicit
assumptions list, no seed data and no commit-history plan.

**Why it was wrong or not good enough**
1. #8: with per-attendee cancel links, the status page already shows "Confirmed"
   after promotion, so the notice adds almost nothing and reads as a token extra.
2. Extra feature: the brief says "doing none is fine". The default should be none.
   #7 (claim window) outranks #8 because it solves a real waitlist problem:
   promoted people may no longer come.
3. #9: lowering capacity requires a bump rule, which is exactly the kind of risk
   the brief asks us to avoid. It should be dropped, not left "passing".
4. #3: no login is a scope-reduction decision and must stay secure. The proposal
   did not require unguessable tokens or keep emails off the public event page.
5. #10: 2026-12-19 is a Saturday. Waiting cuts into Moviq's time to reply.
6. Missing from the pick: Part 1 (half of the assessment), an explicit assumptions
   list, seed data for a usable app after `docker compose up`, and a readable
   commit history. All are named in the brief's submission list.

**How it was verified**
Reasoning against the brief's text ("doing none is fine", "make reasonable
assumptions and write them down", "include any seed data we need", "readable
commit history if possible", Part 1 + Part 2 "submit them together"). The weekday
was checked with `date`: 2026-12-19 is a Saturday.

**What we did instead**
Final pick: 1 + 2 + 3 + 10 + 11, plus Part 1, an assumptions list (duplicate email
per event, waitlisted person cancelling, signup for past events, time zone
handling) and seed data, with a readable commit history. #3 is kept as a secure
scope cut: cryptographically random tokens, no emails on the public page.
Extra feature: none, or #7 only if more than 1 hour remains after core, tests and
README. #8 and #9 dropped. Questions to Moviq drafted, each with its default
assumption; the next entry is why they were not sent.

## 2026-12-18 — Clarifying email to Moviq rejected

**What the AI proposed**
Send Moviq an email before building with two questions, each with a default:
(1) should automatic promotion become a time-limited offer to accept, and
(2) is Seats modelled on internal team events or public events.

**Why it was wrong or not good enough**
The human judged the questions too easy: both can be settled by a reasonable,
written assumption, which the brief explicitly asks for ("make reasonable
assumptions and write them down").

**How it was verified**
Reasoning against the brief's wording.

**What we did instead**
No email sent. Both points become README assumptions: promotion is automatic as
written; events are public, with no organizer accounts and names only on the
attendee list.

## 2026-12-18 — Public attendee list: full names rejected

**What the AI proposed**
After three independent AI "cold readings" of the direction, the AI recommended
showing attendees' full names on the public event page and flagging it in
the README as personal data shown on purpose.

**Why it was wrong or not good enough**
The human chose the alternative: show first name + last initial only. A public
page that anyone with the link can open should expose as little personal data as
the feature needs; the brief only asks for "the attendee list".

**How it was verified**
Reasoning against the brief's wording and its note that the candidate is
responsible for security.

**What we did instead**
The public attendee list and waitlist show first name + last initial
(e.g. "Anna K."). Emails are never shown.

## 2026-12-18 — Spec rules for re-signup, waitlist order, time zones and tests corrected

**What the AI proposed**
- Re-signup after cancelling: "the same email can sign up again and joins at the back."
- Waitlist order: "the earliest waitlisted person (earliest signup) becomes Confirmed."
- Time rules covered only "signups and cancels close at start; no events in the past".
- Input limits: each limit "turns into a test at and just above the limit."

**Why it was wrong or not good enough**
- "Joins at the back" read as always waitlisted; a re-signup must be Confirmed when
  seats are free and waitlisted only when full. The duplicate-email message also
  reveals who is signed up (email enumeration) and needed noting.
- "Earliest signup" implied ordering by created_at; timestamps can tie, so order must
  come from a sequence column.
- Time zone handling was missing: how times are stored, entered and shown.
- Per-field boundary tests spend the small test budget on low-risk code.

**How it was verified**
Reasoning about the rules and the 3h budget.

**What we did instead**
Re-signup is Confirmed if seats are free, Waitlisted only if full; email enumeration
is noted in the README. Waitlist ordered by a per-event sequence number. Times
stored in UTC, entered in the browser's time zone, displayed with the zone. One
combined validation test instead of per-field boundary tests.

## 2026-12-18 — Name display rule and behaviour priority corrected

**What the AI proposed**
- Name display: a single name field; the public list shows "the first word plus the initial
  of the last word" ("Anna Kim" becomes "Anna K.").
- Priority: create-event as optional, on the grounds that seed data could provide events if
  time ran out.

**Why it was wrong or not good enough**
- Name display: the first-word rule assumes given-name-first order. Vietnamese names put the
  family name first, so "Nguyễn Văn An" would show as "Nguyễn A." — the family name
  in full and the given name reduced to an initial, the opposite of the intent.
- Priority: create-event is one of the brief's four required flows; it cannot be the
  first thing cut.

**How it was verified**
Name display: a worked example with a real Vietnamese name. Priority: the brief's list of flows.

**What we did instead**
Separate first-name and last-name fields; the public list shows first name +
initial of last name. All four required flows come first; only the copy button is optional.

## 2026-12-19 — A second AI's "concurrency" test was not concurrent

**What the AI proposed**
A second reviewer from another model family, asked to write the test for
"two people sign up at the same moment for the last seat", proposed: "two
requests dispatched concurrently via a barrier (`Promise.all`) against the signup
endpoint", expecting exactly one Confirmed and one Waitlisted.

**Why it was wrong or not good enough**
`Promise.all` over HTTP requests does not guarantee the two database transactions
overlap: the server can process them one after the other, so the test passes even
with no locking at all. It would prove nothing about the race it claims to test.

**How it was verified**
Reasoning about where the race actually happens (inside the database
transactions, not at the HTTP layer); two other readers flagged the same
ambiguity in that requirement.

**What we did instead**
The signup race and the two-cancels-at-once tests run truly overlapping
database transactions released together by a barrier. The same-email-twice test is
a database unique-constraint test: a second active insert is rejected, with no
parallel requests.

## 2026-12-19 09:20 — Design system: page colour too dark

**What the AI proposed**
In the design-system bake-off, all four of the near-identical dark specimens,
the picked one included, used Moviq's near-black `#05050a` as the page colour,
with navy `#0b1a2e` cards.

**Why it was wrong or not good enough**
The user: "look good but a bit too dark". Near-black copied the reference site's
darkest colour without asking whether an app screen used for reading lists and
filling forms should be that dark.

**How it was verified**
The user's own judgement of the rendered specimen. Contrast was then recomputed
for the lighter option: text 14.5:1 on cards, muted text 6.7:1, error text
5.5:1, waitlist text 5.1:1. The input border failed at 2.9:1 on the new card
colour and was lightened to 3.6:1. A fresh review agent found the seats meter's
purple end at 2.8:1 on the new page colour; the meter track moved to the darker
well colour (3.2:1).

**What we did instead**
The page moved to Moviq's navy `#0b1a2e`, cards to `#16213e`, hover rows to
`#212d50`; control borders lightened to `#6a77a0`.

## 2026-12-20 13:40 — Signup tests: the planned test cases were too weak in four places

**What the AI proposed**
A list of test cases for signup, the waitlist and the status page. Validation rejected empty
and too-long names, but not names of only spaces, and not capacity -1. Duplicate
emails were tested one after another, enforced by a check in the app with the
database index as a backstop. The two-signup race checked the statuses but not the
row count. The `Referrer-Policy` header was to be checked through the Next.js config
(`headers()`), plus a `curl -I` by hand.

**Why it was wrong or not good enough**
The user: spaces-only names and capacity -1 must be rejected, trimmed before the
empty check. Two signups with the same email at the same time must leave exactly one
row, "enforced by a DB unique index, not an app-level check". A cancelled signup may
sign up again with the same email, so the index covers active spots only. The race
test runs on real Postgres with no mocks and also asserts 2 rows. The header must be
asserted "on a real HTTP response from the running app, not only via the Next
config", and the log check must cover the request log, "since the token is in the
URL path". A config check proves the setting exists, not that a response carries it.

**How it was verified**
New protected tests: the validation test with the extra inputs; two concurrent signups with
the same email held at a barrier, 20 runs, exactly 1 row; signing up again after a
cancel; the last-seat race asserting 2 rows in each of 50 runs; an HTTP test that builds the app, starts
the real server, fetches `/s/<token>` over HTTP, checks the header on a 200 and a
404, and checks that none of the server's output holds the token.

**What we did instead**
Signup inserts and lets the partial unique index refuse a second active spot; the
app-level check was removed (an approved change to the design). The
start script reads `PORT` so the test can run the real server beside the app.

## 2026-12-20 14:30 — Signup tests: a start date that only moved the failure

**What the AI proposed**
Three protected tests failed because their event started on 2026-12-19, already past by
the real clock that the signup form action uses. The AI asked to unprotect the file and
change the start to 2027-12-19.

**Why it was wrong or not good enough**
Two AI reviewers, confirmed by two AI checkers: it only moves the failure to December
2027, and it is a second way of handling time in the same piece of work (`pages.test.ts`
fakes the clock). The user approved the fix with a constraint: "only replace the
hard-coded 2027 date with a faked clock around the form-action calls, matching
pages.test.ts. Do not change, remove or loosen any assertion", and asked to see the
diff before protecting the file again.

**How it was verified**
The diff of `test/signup.test.ts` shows only the import, the start date back to
2026-12-19, an `atNow` helper and the two form-action calls wrapped in it; no
`expect` line changed. All 24 tests in the file pass.

**What we did instead**
The form-action calls run on a faked clock at the tests' fixed `now`.

## 2026-12-20 16:10 — Cancel tests: two races missing from the planned test cases

**What the AI proposed**
A list of test cases for cancel and promotion with one concurrency case: two different
confirmed attendees cancelling at once.

**Why it was wrong or not good enough**
The user asked to confirm the table covered "Same cancel link submitted twice
concurrently: exactly one cancel and one promotion happen" and "A confirmed attendee
cancels while a new person signs up at the same moment, with a waitlist: the freed
seat goes to the waitlist head, and the new signup lands at the back of the
waitlist", to be run "with a barrier, many runs, against real Postgres". It covered
neither: a double-submitted cancel and a cancel racing a signup are the two races a
real user causes most easily, and either could promote two people or give the seat
to the newcomer.

**How it was verified**
Checked the cases against both races: only the two-different-spots case had a barrier.

**What we did instead**
Added a test of the same link twice (50 runs: one cancel, one promotion, the other gets
"already cancelled") and one of cancel and signup together (50 runs: the waitlist head
gets the seat, the newcomer lands last), both with a barrier on real Postgres.

## 2026-12-20 17:05 — Signup tests: the clock fix missed the page render

**What the AI proposed**
The fix for the past-date test fixture (a finding of the signup review) wrapped only
the two form-action calls in a faked clock. The status-page render in the same
test file's `statusText` helper was left on the real clock.

**Why it was wrong or not good enough**
The page also reads the clock. It passed only while the page ignored the start time
for a waitlisted spot; once the cancel work added the "event started" wording, the waitlist-position test
rendered "You’re still on the waitlist" instead of "position 3" and failed. That
fix had looked for form-action calls, not for everything in the file that reads
the clock.

**How it was verified**
The full suite failed on that one test only; the received text was the started wording. The
user unprotected the test file for a one-line change.

**What we did instead**
`statusText` renders inside the same `atNow` helper. No assertion changed; 75 of 75
tests pass. The user protected the file again.

## 2026-12-20 18:20 — Cancel tests: the sign-up-again test too weak, spec wording out of date

**What the AI proposed**
The test for signing up again after cancelling a waitlisted spot asserted only that the new spot
is waitlisted at position 2 with a sequence above B's. Three places in the spec
still said the page shows "Already cancelled".

**Why it was wrong or not good enough**
The first review round: both of its assertions already held for Anna's first, cancelled spot, so
code that reused that row would pass and the test would not prove "at the back of the line". The page shows the approved mockup text, not "Already cancelled". The user:
"The spec and the tests must match", asked to be told first if any protected test
asserted "Already cancelled", and allowed that test only "the two assertions; don't change
existing ones".

**How it was verified**
Two AI checkers confirmed both findings. A search of the tests found no assertion of
"Already cancelled". The diff adds five lines to that test and changes none.

**What we did instead**
The test also checks Anna's two rows (`cancelled`, `waitlisted`) and that her new sequence
is above her first. Those three places in the spec now quote "Your spot is cancelled"
with "This spot was cancelled earlier.". The user protected the test again.

## 2026-12-20 19:00 — Seed data: a real brand name, and no guard against production

**What the AI proposed**
Seed data for the demo: one event "Team lunch at Phở Hòa", and a fixed, public demo
cancel token, seeded whenever the `event` table is empty.

**Why it was wrong or not good enough**
The user: "use a made-up venue name instead of 'Phở Hòa' (it's a real brand)", and
"the seed must only run in dev/demo, never in production. The README states the demo
link is public on purpose." Seeding on any empty database would put a known cancel
link into a fresh production database; a real brand name in demo data suggests a
link to that business.

**How it was verified**
The user's own knowledge of the brand; reading the plan showed nothing stopped the
seed from running outside the demo.

**What we did instead**
The venue is invented ("Quán Hiên Nhà"; names keep their Vietnamese diacritics). The
seed runs only when `SEED_DEMO` is exactly "1", which only the app service in
`compose.yaml` sets; a test checks other values write nothing. The README will
say the demo link is public on purpose.

## 2026-12-20 15:20 — Signup: names and emails written to the server log (added late)

This entry was missed when it happened; it is added at the end of the build, with the
review record it comes from.

**What the AI proposed**
The signup code let any database error other than the duplicate-email one pass up
unchanged ("any other DB error → thrown", in the design's failure path). It
shipped with tests that never looked at what an error carries.

**Why it was wrong or not good enough**
The first review of the signup work: a database error during signup writes the
attendee's name and email into the server log. Drizzle puts the query's parameters in
its error message, and Next.js logs any error a server action throws. The spec says
personal data is never logged. The user approved the fix with one requirement: "the
test must assert that neither the name nor the email appears in the log output".

**How it was verified**
A new test forces a real database clash during signup and captures console output,
stdout, stderr and the printed error. It was run once with the fix removed and showed
the raw "Failed query" message with the parameters; with the fix it shows only
"database query failed (23505)" and none of the name or email.

**What we did instead**
Every seat change runs inside one locked transaction that turns a database error into
an error holding only Postgres's code and constraint name; the duplicate-email check
reads that code. The rule is written on `QueryFailed` in `src/seats/lock.ts` so the next change keeps
it.

## 2026-12-21 — Home page review: demo data not labelled, time spent reported as wall clock

**What the AI proposed**
The demo seed showed its invented event and attendees with no label on screen; only
the README said they were demo data. The README's "Time spent" gave about 12 hours,
computed from the first to the last commit of the build day.

**Why it was wrong or not good enough**
The project's design rules ban unlabelled demo data, and two reviewers flagged it.
The user chose a visible label: 'Add a small muted "Demo data" line on the seeded
event. No locked test changes.' On time, the user: the commit span includes breaks;
the README must give the real active time, and say that any time over 3 hours went to
review and testing beyond the brief, without rounding it down.

**How it was verified**
A new protected test checks the seeded event is labelled on its card and its event page,
and that an organizer's event with the same title is not. Screens were captured at
desktop and phone widths on a fresh database.

**What we did instead**
The seed creates its event with a fixed id, and the pages label that id only, so the
label cannot be copied by giving another event the same title. The time section uses
the user's number.

## 2026-12-21 — Demo event id: a made-up pattern instead of a real UUIDv7

**What the AI proposed**
A fixed id for the seeded demo event, `de300000-0000-4000-8000-000000000001`: a
hand-made value shaped like a version-4 UUID, chosen to be easy to spot.

**Why it was wrong or not good enough**
The user: "de300000-0000-4000-8000-000000000001 id look not good i think should chang
to uuidv7". The id looks fake next to the app's other ids, and claims to be a random
v4 UUID when it is not.

**How it was verified**
Python's `uuid` module reads the new id as version 7, with a timestamp of
2026-12-20 11:28 UTC. The full test suite passed (93 of 93); the tests import the
constant, so no protected test changed. A fresh `docker compose up` seeded the event
under the new id, showed "Demo data" on its card and event page, and the README
demo link still cancelled the demo attendee and promoted the first waitlisted
person.

**What we did instead**
`DEMO_EVENT_ID` is a fixed, valid UUIDv7: `01a29335-6600-7ca8-9d1b-edbd07b8a591`.
