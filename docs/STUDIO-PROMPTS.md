# Prompts for Studio: add-ons, starting with Programs

Written in Coach (20 Oct 2026) for Glenn to give, one at a time, to a
Trainability Studio session. Each is one piece of work and one pull request
there, in this order: each one leans on the ones before it. The plan they
serve is in Coach's BRAINSTORM.md, Ideas, **Add-ons, starting with
Programs**. Glenn named them **add-ons** (20 Oct 2026): monthly services
bought on top of a membership or training, of which Programs is the first.

Coach's side of each (the queue, the approval, sending) is built in Coach
once Studio's is in. Nothing here changes Coach's repository.

What every prompt assumes, and Studio's own notes already say (its
BRAINSTORM, Ideas, "Coach app"): Coach is a separate app at
trainabilitycoach.com with its own database. Trainability's trainers sign in
to it with their Studio account (it relays /api/auth to Studio). Trainers
outside the team have **Coach accounts**, kept in Coach, and must never reach
Studio's schedule, clients or money. The two apps link "through an API with
scoped keys, not a shared database".

---

## 1. A key for Coach to call Studio with

> Coach (glennpineda/trainability-coach, trainabilitycoach.com) needs to call
> Studio's API from its server, not only with a signed-in trainer's cookie,
> for what follows: a queue of program requests from members, sending an
> approved program to a member, and crediting the trainer. Its trainers
> outside the team (Coach accounts) have no Studio session at all.
>
> Please add a scoped server-to-server key for Coach: a secret Coach sends in
> a header, set in Studio's environment (DEPLOYMENT.md) and in Coach's, that
> opens only the routes made for Coach (a `/api/coach/…` prefix, say) and
> nothing else, never staff or client routes. Each call says which trainer it
> is for: a Studio user id for a team trainer, or a Coach account's id and
> name for an outside one, which Studio keeps as text and never treats as a
> user of its own. Log every call. Refuse everything when the key isn't set.
>
> While you are there, one of Coach's open questions: every sign-in Coach
> relays arrives from Coach's server, so Studio's per-address limit on failed
> sign-ins is shared by everybody signing in to Coach. With the key, Studio
> could trust `X-Forwarded-For` from Coach alone. Say whether that is worth
> doing now.
>
> Check Studio first for anything like this already. Ask me before choosing
> the header's name or anything that needs a new id prefix.

## 2. Add-ons, and Programs as the first

> I want to sell **add-ons**: monthly services anybody with a /me can buy on
> top of what they have, a gym membership or personal training. The first is
> **Programs**: up to 2 workout programs a month, written by a trainer in
> Coach (our coaching app) and delivered to them in Studio. Others may follow
> (nutrition, monthly check-ins), so build add-ons as a kind of thing, with
> Programs as one of them. Studio sells and bills them; Coach never touches
> money. Check that "add-on" clashes with nothing in Studio's words.
>
> **Billed on its own**, not folded into another bill:
>
> - Where the CRM bills somebody's membership, the add-on is never put on the
>   CRM's bill: that would mean writing to the CRM, and Studio would only
>   learn whether it was paid from the sync.
> - Clients who train with a trainer have no monthly bill to add it to; they
>   buy session packages.
> - A failed or cancelled add-on must never touch their membership, their
>   check-in or their session balance, and its money is the business's, kept
>   apart from trainers' session money.
>
> So each add-on is its own monthly charge on the card Studio keeps, copying
> the billing of the business's own memberships (server/own-memberships.js:
> a price and how often it is charged, the card charged on the day, tried
> again 3, 5 and 7 days after a failed charge with them written to each
> time, cancelling at the close of the paid period, nothing refunded). A
> member whose card is with the CRM adds one on /me when they buy, as clients
> already do. **One charge where Studio bills both**: at a place where Studio
> sells the membership itself (no CRM), the add-on is charged on the
> membership's day as one payment, with a receipt that lists each (*Membership
> $X, Programs add-on $Y*).
>
> - A master sets each add-on: its name, price, and for Programs how many a
>   month (2 to start).
> - Bought and cancelled on /me, with their card; the desk can do both for
>   them. Members and personal-training clients alike.
> - **Your plans** on /me shows their membership and their add-ons together,
>   each with its next bill, so it reads as one account.
> - Each billing month of Programs gives them that many requests; unused ones
>   don't carry over. (Tell me if you think they should.)
> - It shows wherever their memberships and payments show, on their profile,
>   and in Payments and Analytics.
>
> Before building, ask me: the price, whether the allowance runs by billing
> month or calendar month, what happens if a program isn't delivered in time
> (a refund, or the request given back), tax, and the id prefix for the new
> records. Test it as master, admin, staff and client, and with the regression
> suite on my Mac before it is merged: it is money.

## 3. Asking for a program on /me, and the queue Coach reads

> With the Programs add-on (the last PR), its holder asks for each program
> on /me:
> a **Request a program** button, which opens a short form, one question at a
> time like the kiosk's sign-up (src/kiosk/Register.jsx). The answers are the
> ones Coach's own steps ask a trainer (Coach's server/programs.js), so Coach
> can build from them; send the keys, show the labels:
>
> - **What should it focus on?** (one) strength "Strength", muscle "Muscle
>   size", power "Power", cardio "Cardio and fat loss", endurance "Strength
>   endurance", balance "Balance and stability", mobility "Mobility", general
>   "General fitness".
> - **Anything else to work on?** (any, optional) legs "Legs and glutes",
>   upper "Upper body", core "Core", balance "Balance and stability", posture
>   "Posture", conditioning "Conditioning".
> - **How many days a week?** 1 to 6.
> - **How long can you train each time?** 30, 45, 60, 75 or 90 minutes.
> - **Where will you train?** One of our places (theirs first), or at home or
>   elsewhere, with what equipment they have there.
> - **Anything your trainer should know?** Injuries, conditions, what they
>   enjoy or don't. Free text, optional.
> - **A trainer you'd like?** Optional, any trainer who does programs;
>   otherwise whoever takes it.
>
> Each request uses one of the month's allowance, and says so; with none left
> it says when the next comes. The member sees their requests and where each
> one is (Asked, Being written, Ready).
>
> For Coach, through the key (prompt 1): list the open requests (oldest
> first, with the member's first name, age, sex as Studio has it, the
> answers, and anything they signed about their health), take one (one
> trainer only; it goes back to the queue if nothing is sent in 5 days, or
> whatever you think right), and give one back. A trainer outside the team
> sees nothing of a member beyond what the request carries.
>
> Which trainers may take requests: a setting per trainer, kept by a master.
> Ask me before anything that needs an id prefix.

## 4. Programs on /me, sent from Coach

> Trainers write programs in Coach. A program for a client they train in
> Studio, or for a request made with the Programs add-on (the last PR), needs
> to reach the person in Studio. Please add, through the key (prompt 1):
>
> - **Coach sends a program** for a Studio client or member: its name, who
>   wrote it, who reviewed and approved it and when, and its days as Coach
>   keeps a sent copy (server/messages.js `programAttachment` there: each
>   day's name and notes, its warm-up and cool-down by name and dose, and its
>   exercises with sets, reps, load, effort, tempo, rest, technique, note and
>   the muscles they work). Studio keeps it as sent; a later send is a new
>   version, the old kept. Sending one for a request marks it Ready.
> - **A Programs tab on /me**: their programs, newest first, each opening
>   day by day, printable; *Written by Alex, reviewed Oct 20*. Coach has the
>   printed page's look already (Coach's src/programs/PrintProgram.jsx), to
>   copy.
> - **Telling them**: a text or an email, by their communication choices,
>   when a program is ready, with a link to /me.
>
> Only the person it is for, and staff who may see their profile, ever see
> it. MANUAL-CLIENT.md gets the tab; Billy on /me may answer from it.

## 5. Paying the trainer for each program

> When Coach sends a program written for a Programs add-on request (prompt 4), the
> trainer who wrote it earns a fee, set by a master (one fee, or one per
> trainer).
>
> - **A team trainer**: credited on their balance ledger
>   (server/balance-ledger.js), as their other money is, with the request and
>   the member named.
> - **A trainer outside the team** (a Coach account): not yet. Keep what each
>   has earned, and show it to a master to settle by hand, until prompt 6.
>
> Ask me the fee first.

## 7. Numbers: a member's bests, on Coach's exercise library (replaced)

**Replaced; don't run it** (3 Dec 2026; Glenn: "mark prompt 7 replaced").
Studio built numbers on its sessions instead (Studio build 3.1.6909,
`server/session-numbers.js`): the trainer writes down each set on a Studio
session, on Coach's exercise ids from Studio's own copy of the library
(`src/lib/coach-exercises.js`, from `coach-iq/exercises.json` by `npm run
coach-exercises`), and Coach reads them with the trainer's sign-in
(`GET /api/clients/:id/session-numbers`; Coach build 1.0.182). Kept below
as it was written.

> I want **numbers** on a member's profile: their bests, such as *Barbell
> back squat, 230 lb, 1 rep*, or *Plank, 2 min 10 s*. **Their trainer
> enters them** (staff and masters may too); the member sees them on /me.
> Coach (our coaching app, trainabilitycoach.com) reads them later to set
> their programs' weights, so every number is kept on **Coach's exercise
> library**, by its ids, and asks only what that exercise can have.
>
> **Getting the library.** Coach serves it, server to server:
>
>     GET https://trainabilitycoach.com/api/library-link/exercises
>     Authorization: Bearer <the client link's secret>
>
> The secret is Coach's `COACH_LINK_SECRET`, the same long random string
> set in Studio's environment (DEPLOYMENT.md; ask me for the name you give
> it). Never in the browser. Without it Coach answers 401, and 503 when
> Coach hasn't set it. The answer:
>
> - `version`: changes whenever the library does. Keep a copy (a table, or
>   a file), fetch again once a day and on a master's **Refresh**, sending
>   `If-None-Match: "<version>"`; an unchanged library answers 304. When
>   Coach can't be reached, keep using the copy.
> - `exercises`: about 300, each with `id` (`exr` + 9, such as
>   `exr047jkx219`, kept as it is), `name` (show this one), `master` (such
>   as *Squat — Barbell*), `aliases` and `formerNames` (search by these
>   too), `family` `{ id, label }`, `implement`, `loaded`, `primary`
>   muscles, `level`, `measures`, `perSide` (done one side at a time), the
>   `kinds` of number it takes, and `retired: true` on one no longer
>   offered: keep showing its numbers, but don't offer it for a new one.
> - `kinds`: what each kind asks for. Build the form from it, never from
>   your own copy of it. Today they are:
>   - `onerm` **1-rep max**: weight (reps is 1).
>   - `repmax` **Rep max**: weight and reps (2 to 20).
>   - `maxreps` **Most reps**: reps, and any added weight.
>   - `longest` **Longest time**: the time, and any added weight.
>   - `farthest` **Farthest**: the distance, in a time if there was one,
>     carrying any weight.
>   - `fastest` **Fastest**: a distance and its time, carrying any weight.
>   - `calories` **Most calories**: the calories and the time.
>   Each field says whether it's `required`, its `label` where the kind
>   names it differently (*Added weight*, *In a time of*), and any `min`
>   and `max` of its own.
> - `fields`: each field's units and limits: `weight` in lb or kg (the
>   trainer's units first), `reps`, `seconds` (write and show it as minutes
>   and seconds), `distance` in m, km, yd or mi, `calories`, and `side`
>   (left or right) for a `perSide` exercise.
> - `how`: **Tested**, **Estimated** or **From a session**.
>
> **The form**, on the member's profile and in the desk's view of it:
> **Add a number** → find the exercise (by name, alias or former name) →
> if it takes more than one kind, choose the kind → the fields that kind
> asks for → the day (today to start), **how** it was got and a note.
> Each number keeps the exercise's id **and its name as it was**, the
> kind, each value with its unit as typed, the day, how, the note, who
> entered it and when. Show them grouped by exercise, newest first, the
> best marked; a number that beats the last best says so (*New best*).
> Changing or deleting one: whoever entered it, and masters.
>
> **For Coach later** (not in this PR): Coach will read a member's numbers
> through the key from prompt 1, and send back a new best that a logged
> session beats, marked **From a session**. Keep the shape above so that
> needs no change.
>
> Check Studio first for anything like this already (a PR, a best, a
> lift). Ask me before anything that needs an id prefix, and test it as
> trainer, admin, master and client (/me).

## 8. Logging a session on /me, into Coach

> Trainers write programs in Coach, and a client logs how a session went:
> their trainer does it in Coach, and now the client can too, on their own
> page. Coach has it for clients kept in Coach (its own /me, build 1.0.181);
> please add the same on **Studio's /me**, for a member or client whose
> trainer writes their programs in Coach. Everything is kept in Coach, so
> their trainer sees it there and Coach's suggestions for next time use it.
> Studio stores nothing of it.
>
> **The link.** Server to server, with the client link's secret: the
> `COACH_LINK_SECRET` setting, the same value on both apps, sent as
> `Authorization: Bearer <secret>` to Coach's address (`src/chrome/coach-url.js`
> has it for the browser; the server needs its own setting, `COACH_ORIGIN`).
> Add the setting if Studio doesn't have it yet, and say so in DEPLOYMENT.md.
> Never from the browser: the page asks Studio, and Studio asks Coach for
> the signed-in client only.
>
> - `GET /api/client-link/programs?clientId=<Studio client id>` answers
>   `{ programs, sessions }`. Each program: `id`, `name`, `goalLabel`,
>   `kindLabel`, `notes`, `updatedAt`, `trainerId` (a Studio user id: name
>   the trainer from it), `units` (`imperial` or `metric`, the trainer's),
>   and `days`: each `id`, `name`, `notes`, `minutes`, `warmup` and
>   `cooldown` (`name`, `sets`, `reps`, `note`), and `exercises`: `id`,
>   `exerciseId`, `name`, `sets`, `reps`, `load`, `loadKg`, `effort`,
>   `tempo`, `restText`, `technique`, `superset`, `note`, and `lastTime`
>   (`doneOn`, `entry`) when there is one. `sessions`: what was logged,
>   newest first, each `id`, `doneOn`, `programName`, `dayName`, `entries`,
>   `details`, `note`, `loggedBy` (a name), `byClient` (true when the client
>   logged it).
> - `POST /api/client-link/sessions` with `clientId`, `clientName` (as
>   their trainer would write it) and the session: `programId`, `dayId`,
>   `doneOn` (YYYY-MM-DD, not after today), `units`, `note`, `details` and
>   `entries`, the shape below. Answers `{ sessions }`, or 400 with
>   `{ error }` in words to show as they are (*Sleep: choose 1 to 5.*), or
>   404 when the program is gone.
> - `DELETE /api/client-link/sessions/<id>?clientId=…`: only a session the
>   client logged; one their trainer logged answers 403 with words.
>
> **The page.** On /me, their programs from Coach, newest first, each day
> by day (tabs for the days), each exercise with its sets × reps, weight,
> rest and note, and *Last time (Mon, Nov 30): 10, 9, 8 at 30 lb*. Coach's
> own /me is the one to copy (its `src/me/MePage.jsx`): *Hi Avery*, then
> *Your program from Casey Lane. Log a session when you train on your own,
> and Casey sees how it went.*, a **Log this session** button on each day,
> and **Your sessions** at the end with a bin on the ones they logged
> (*Delete this session?*, **Delete** / **Keep it**, *Your trainer will no
> longer see it.*). If prompt 4's Programs tab is there, this is that tab;
> if not, make it.
>
> **The form** is Coach's, said to the client (Coach's
> `src/programs/LogSession.jsx` with `self`, and the lists in its
> `src/lib/workout-log.js`: copy that file rather than retyping them, so
> both apps agree). All of it optional but the day:
>
> - **Day of the session**; **Started** and **Finished** (hours and
>   minutes), beside the plan's length.
> - **How you came in**: Sleep, Energy, Soreness, Stress, each 1 to 5.
> - **The exercises**, each ticked as done as planned. Untick one not done;
>   tap one to write each set: reps and weight, or seconds, or a distance,
>   as the exercise is measured; **A warm-up set**; a set where the form
>   broke down. Per exercise, **Add a note**, **Something was changed**
>   (what: Swapped for another, Made easier, Made harder, Less range,
>   Different tempo, Different equipment; why:
>   Pain, Too hard, Too easy, Equipment busy, Not at this place, Short on
>   time; an easier, harder or other exercise found by name through
>   Coach's library, the copy Studio's session numbers use) and **Pain** (where: Neck, Shoulders,
>   Elbows, Wrists, Upper back, Lower back, Hips, Knees, Ankles, Feet; how
>   bad, 1 to 10).
> - **How it went**: *How hard was the whole session?* 1 to 10, and *For
>   you, the session was* **Too easy**, **About right** or **Too hard**; a
>   **Note on the session**.
> - **Save the session**, then *Upper logged.*
>
> Each entry sent: `{ peId, done, note, sets: [{ reps, weightKg, seconds,
> distance, warmup, form }] | null, change: { kind, reason, exerciseId },
> pain: { joints, level } }`; `details`: `{ readiness: { sleep, energy,
> soreness, stress }, effort, felt, start, end }`. Weights go in kg, from
> the program's `units`.
>
> **Pain** of 4 or more, or twice running, is Coach's to tell the trainer
> (a notification on their phone); Studio says nothing more than the saved
> session.
>
> A member of staff looking at somebody's /me sees the programs and
> sessions but can't log or delete, as every change there is refused for a
> look. Only the client's own programs, from Coach, by their client id.
> MANUAL-CLIENT.md gets the tab and the form; Billy on /me may answer from
> it. Test as a client and a member on /me, and as staff looking, against a
> stand-in Coach (never the live one).

## 6. Later: paying trainers outside the team

> Phase two of the Programs add-on. Trainers outside the team (Coach
> accounts) write programs for our members and are owed a fee for each
> (prompt 5 keeps the tally). Pay them through Stripe Connect: each sets up
> their own payout account (Express?) from Coach, linked through the key, and
> is paid on a schedule from what they are owed. Studio's own Connect is
> per place (server/payments-stripe.js, Standard Connect); say whether this
> belongs on the same platform account or another, and what tax forms it
> brings. Don't build until we have talked it through.

## 9. Your own member page, one tap from the app and back

*Written 28 Dec 2026, after Coach's My training page (build 1.0.218), for Glenn to give Studio. Glenn: "Can you write me a prompt of going back/forth to this /me page so I can make Studio do the same for their own member page."*

> **Studio: a member of staff opens their own member page from the app, and comes back, without a code.**
>
> Many of our staff are also members or clients, on the same email. Today they reach their own page only by signing out, going to /me and asking for a code (or by "Open my member page instead" on the sign-in screen). Make it one tap each way, the way Trainability Coach now does it for a trainer's own training page (Coach's `POST /api/me/as-self`, `src/lib/own-page.js`, its account menu's **My training page** and **Back to Coach** on its /me).
>
> **Who sees it.** Only a signed-in member of staff whose own email has somebody /me lets in (`signInClients(user.email)` not empty, the same check as the door's `also`). Nobody else sees the row or the button; a staff account with no member or client record behind its email sees nothing new.
>
> **Going there.**
> 1. The account menu (`src/chrome/AccountMenu.jsx`) gains **My member page** (a person icon), above **Settings**, shown only as above. Today (`src/tabs/TodayTab.jsx`) may show the same as a small button where it fits; ask Glenn before adding a card.
> 2. Tapping it calls a new `POST /api/me/as-staff` (or a better name in Studio's way). The server: the request's staff session must be valid; it reads `signInClients(user.email)` itself and never takes an email or a client id from the body; with one record, opens a member-portal session for it; with several (a member and a client on one email), opens the session with no client chosen, so /me asks *Which one are you?* as it already does. Set `ts_client` as a code would, then answer `{ url: "/me" }`; the page goes there in the same window.
> 3. Use a session like a code's (90 days, renewed by use), not `startStaffView`: this is the person themselves, so it is not read-only, and buying, booking and cancelling work as on their own phone. But **don't mark it proved** (`proved_at` empty, unlike `openSession`'s), so setting up Face ID on /me still asks for a code, and nothing that needs a fresh code is unlocked by being signed in to the staff app. Note it as `markSignedIn` does.
> 4. Rate-limit it with the code routes' limits, and log it like a sign-in (who, when, which record), so a staff session can't be used to open member sessions without a trace.
>
> **Coming back.** On /me (`src/public/ClientPage.jsx`), when the browser also has a valid staff session (ask a small `GET /api/me/staff-here` or put a flag in the page's answer; never trust a cookie the page reads itself), show **Back to Studio** in the header, beside the account menu, linking to `/`. A member who isn't staff never sees it. Signing out of /me signs out of /me only; the staff session stays, and the other way round.
>
> **What not to change.** The code sign-in, the door, the staff view of a client's page (read-only, half an hour), passkeys and the member's own sessions on other devices all stay as they are. No new password. Billy, the kiosk and the front desk are untouched.
>
> **Words.** Menu row: **My member page**. On /me: **Back to Studio**. If the server refuses (no record behind the email any more): a dialog with OK: *Your email isn't on a member or client record any more, so there's no member page to open.*
>
> **Tests.** As trainer, admin and master (CONTRIBUTING.md): with a member record on their email (the row shows; one tap lands on /me signed in as them; Back to Studio returns; Face ID set-up still asks for a code); with a member and a client on one email (Which one are you?); with none (no row; the route answers 404). A member who isn't staff: no Back to Studio. A signed-out request to the new route: 401. Add a regression/pNN.mjs and put it in run-all.sh.

## 10. Session numbers: send the new bests to Coach too

*Written 28 Dec 2026, after Coach's Session numbers · from Studio (builds 1.0.221 and 1.0.222), for Glenn to give Studio. Coach already reads `bests`; Studio's route doesn't send them yet, so Coach shows no new bests until this is done.*

> **Studio: add the new bests to the session numbers Coach reads.**
>
> Coach (Trainability Coach) now shows a client's session numbers on their Tests tab, and Studio's **new bests** in Studio's magenta, as given: Coach never works a best out itself, so the two apps never disagree. It reads them from `GET /api/clients/:id/session-numbers[?since=YYYY-MM-DD]` (server/index.js, with the Coach link's key; already in coach-link.js ALLOWED). Today that route answers only `{ numbers }`. Add `bests`, worked out by the same `newBests` that Say well done and /me's Progress use (src/lib/session-numbers.js, Run 38, I-7), so all three always agree.
>
> **The answer.**
> ```
> { numbers: [ …as today, oldest first… ],
>   bests:   [ { exerciseId|null, name, day, set: <a number row>, was: { set: <a number row>, day } } ] }  // oldest first
> ```
> - Work the bests out from **all** the client's numbers, not only those since `since`: a best must beat every earlier day, including days before the window. Then send only the bests whose `day` is on or after `since` (all of them without one). Coach asks with `since` two years back.
> - `exerciseId` is the best set's `exerciseId` (null for a typed name); `name` the set's name. `set` and `was.set` are number rows in the shape `numbers` already uses (`shape()` in server/session-numbers.js), `was.day` the day of the old best. `key`, `appointmentId` and `shortKey` may be left out or kept; Coach ignores them.
> - The rule stays exactly `newBests`'s: with a weight, heavier (to the half pound) for at least as many reps as the old best, or the same weight for more reps; without one, more reps, further, longer or more calories; the first day of an exercise is never a best.
>
> **Who gets it.** Unchanged: only the client's trainers, or somebody who manages them (`canActOnClient`); anyone else 403. No new route, so nothing to add to the Coach link's ALLOWED.
>
> **What not to change.** `/api/me/session-numbers`, /me's Progress, Say well done and its once-only tick, the session's Numbers and the email badges stay as they are.
>
> **Tests.** Extend regression/p1327.mjs (or a new pNN.mjs in run-all.sh): a client with a squat on three days going up, and a plank once: `bests` has the two squat bests with their `was`, oldest first, and nothing for the plank; with `since` after the second day, only the third day's best, its `was` still the second day; a set matched but not beaten isn't a best; another trainer's client is still 403. As trainer, admin and master (a manager sees their trainer's client's bests).
>
> **After.** Nothing to change in Coach: its build 1.0.221 already shows `bests` as soon as they come. Tell Glenn the Studio build, so he can check a client with a recent best shows in magenta on Coach's Tests tab.

## 11. Connect Oura from Studio's own member page

*Written 28 Dec 2026, after Coach's Oura ring (build 1.0.225), for Glenn to give Studio when he wants it (Glenn: "Studio prompt too"). Until then a Trainability trainer sends a Studio client a one-time link from Coach (the client's Tests tab, **Link for … to connect Oura**), which works without this. Coach's half of the hand-over below (the `/oura/studio` page and its check) is **built** (Coach build 1.0.260, 30 Dec 2026, when Glenn started the prompts in Studio): Coach checks the ticket's signature (the HMAC may be hex or base64url, `exp` in seconds or milliseconds, at most 15 minutes ahead) and trusts it as the client-link routes trust Studio's `clientId`, so Studio must only give a ticket to a member with a Coach-linked trainer. A bad or late ticket shows *This page has run out. Go back to your member page and tap Connect Oura again.* with **Back to Trainability**.*

> **Studio: a "Your Oura ring" card on /me that hands over to Coach.**
>
> Trainability Coach now reads a client's Oura ring (readiness each morning, heart rate in their sessions, their own workouts) for every trainer who trains them in Coach. A client Coach keeps connects it on Coach's /me; a Studio client signs in only on Studio's /me, so today their trainer sends them a link. Add the way in on Studio's /me, so a member can connect it themselves. Coach keeps the Oura keys and does the whole OAuth; Studio never sees Oura or a health number.
>
> **The card.** On /me, under their sessions, only when the member has at least one trainer linked to Coach (a trainer whose Coach link is live; coach-link.js): **Your Oura ring**, Coach's words: "Coach will read your daily readiness and sleep, your heart rate, and the workouts your ring records, so your trainer can see how ready you are before a session and how hard you worked in it. Every trainer you train with sees it, in Trainability Coach and Trainability Studio. Coach keeps only the key Oura gives it, never your data; disconnect at any time and the key is deleted." Then **Connect Oura** (primary), and the small line "You need an Oura ring and an Oura membership. Oura asks you to sign in and agree."
>
> **The hand-over.** Connect Oura calls a new Studio route, `POST /api/me/oura-ticket` (signed-in member only), which answers `{ url }`: `${COACH_ORIGIN}/oura/studio?ticket=…`, the ticket being `base64url(JSON { clientId, exp })` + `.` + HMAC-SHA256 of it with the secret Studio and Coach already share for the link (COACH_LINK_SECRET), `exp` 10 minutes ahead, `clientId` the member's Studio client id. The page goes there; Coach checks the ticket, shows its consent page and sends them to Oura; back from Oura, Coach's page says **Connected** and offers **Back to Trainability** (`${STUDIO_ORIGIN}/me`).
>
> **Whether it is connected.** Studio doesn't keep it. Leave the card as it is after connecting (Coach's page said so); Disconnect is in Coach (their trainer) or the Oura app, which the card says under the button: "Connected already? To disconnect, ask your trainer, or remove Trainability Coach in the Oura app."
>
> **What not to change.** Nothing on the trainer's side, no new table, no Oura keys in Studio, and nothing to add to the Coach link's ALLOWED (Coach doesn't call this route).
>
> **Tests.** A new regression/pNN.mjs (in run-all.sh): a member with a Coach-linked trainer sees the card and gets a ticket whose HMAC checks with the shared secret and whose `clientId` is theirs, expiring in 10 minutes; a member with no linked trainer sees no card and gets 404; signed out, 401. As client, and check trainer, admin and master see no change.
>
> **After.** Tell Glenn the Studio build. Coach's `/oura/studio` is already there (Coach 1.0.260).

## 12. A client's Oura ring on their Studio sessions

*Its address, `/api/client-link/oura/session`, was retired on 2 Jan 2027: Studio asks `/api/client-link/tracker/session` for any device (README, Studio's own prompt of that day).*

*Written 28 Dec 2026, with Coach's build 1.0.230 (Glenn: "Are we able to sync with Studio about the clients Oura information just before, during, right after their workout?", then "Yes build it, right before and after is probably enough so drop during"). Coach's route is built and tested; this is Studio's half.*

> **Studio: show a client's Oura readiness before a session and their heart rate after it, read from Coach.**
>
> Trainability Coach reads a client's Oura ring once the client agrees (they connect it on Coach's /me, from a link their trainer sends, or through prompt 11). Coach keeps only the Oura key and never the data; it reads Oura when asked. Studio now asks Coach about one session, server to server, and shows the answer on that session. Studio keeps nothing either: no table, no column, no Oura numbers in logs.
>
> **Coach's route.** `GET ${COACH_ORIGIN}/api/client-link/oura/session?clientId=<Studio client id>&date=YYYY-MM-DD&start=<minutes after midnight>&duration=<minutes>&tz=<the place's IANA zone>&dateOfBirth=YYYY-MM-DD` with `Authorization: Bearer <COACH_LINK_SECRET>` (the secret the client link already uses). `dateOfBirth` is optional; with it Coach counts minutes spent hard (80% of 220 minus age). It answers:
> - `{ connected: false }`: no ring connected (show nothing, not even a heading).
> - `{ connected: true, membership: false }`: "Oura won't share the data: their Oura membership has ended." `{ connected: true, ouraDown: true }`: "Oura isn't answering just now."
> - `{ connected: true, before, after }`. `before` is that morning's readiness, or null if Oura has none yet: `{ day, score, label, low, sleepSeconds, sleepScore, hrv, restingHr }` (any number may be null; `label` is Oura's own word: Optimal, Good, Fair or Pay attention; `low` lists what pulled it down, such as "HRV balance", maybe empty). `after` is null until the session's end time has passed; then `{ ended, heart: { samples, avg, peak, hardMinutes } | null, recovery: { minutes: 15, bpm, drop } | null, nextMorning: <readiness, as before> | null, waiting }`. `waiting` is true while the ring hasn't sent the session's heart rate yet (it reaches Oura when the client's phone syncs, often 15 to 60 minutes after).
>
> **Who sees it.** Only the trainer(s) of that session and admins and master; never front desk, other staff, or the client's other pages. Check it on the server, before calling Coach: a request from anyone else is 403 without asking Coach.
>
> **Where.** On the appointment's own detail (where the trainer opens a booked session), a small section **Oura ring**, only when the answer is `connected: true`:
> - **Before** (always, once connected): "Readiness 82 · Good", then a muted line "HRV 45 ms · resting 52 bpm · slept 7h 20m", and "HRV balance low" from `low` (leave out the parts that are null or empty). If `before` is null: "No readiness from Oura yet today."
> - **After** (once `after` is there): "Avg 128 · peak 164 · 18 min hard" (leave out "min hard" when null), then "Came down 38 bpm in 15 minutes" when `recovery` is there. While `waiting`: "Waiting for their ring to sync with the Oura app." Once `nextMorning` is there: "Next morning: Readiness 74 · Good".
> - Readiness in Oura's colour for its label (85 and up green, 70 to 84 blue, 60 to 69 amber, under 60 red), Studio's own tokens for those.
>
> **When to ask.** When the detail opens. *As built in Studio 3.2.2600 (PR 4790), with Glenn's readiness chip:* also on At a glance, once for each of today's sessions still to come (timed, not cancelled, with a client), when it opens and when that list changes, at most 30, in parallel, 5 seconds each; it shows `before.score` and `before.label` as a chip, and `after` is always null there. An admin's or master's covers every trainer's sessions; a trainer's only their own. Coach keeps each Oura read 10 minutes by client and day (not by session) and sends calls arriving together for one client to Oura once (Coach build 1.0.231), and a client with no ring is answered from Coach's own table without asking Oura, so this is cheap. A Coach error or timeout (5 seconds) hides the section; it never stops the session opening.
>
> **What not to change.** Nothing in Coach; nothing on /me; no new table; the client link's other routes as they are. Studio's client never sees this section.
>
> **Tests.** A new regression/pNN.mjs (in run-all.sh) with a stand-in Coach answering the route: the session's own trainer and an admin see the section with the numbers; another trainer and front desk get 403 and Coach is never called; a session not yet ended shows Before only; `waiting` shows the sync line; `connected: false` shows nothing; a Coach that doesn't answer hides it and the session still opens. As trainer, admin and master.
>
> **After.** Tell Glenn the Studio build. On the live sites, he checks it with his own ring on a session of his (with himself as client), not a member's.

## 13. WHOOP and Fitbit on Studio sessions, beside Oura

*Its address, `/api/client-link/oura/session`, was retired on 2 Jan 2027: Studio asks `/api/client-link/tracker/session` for any device (README, Studio's own prompt of that day).*

*Written 29 Dec 2026, with Coach's build 1.0.236 (Glenn: "Can we add Fitbit and Whoop to the functionalities we added for Oura?", then "Build both"). Coach's side is built and tested; this is Studio's small half of it, after prompt 12. **Held:** since build 1.0.237 Coach offers only Oura ("just show Oura.. not Whoop"), so this waits until WHOOP or Fitbit is offered. Not sent: ask Glenn first.*

> **Studio: name the client's tracker on a session, and show a Fitbit's HRV, from the answer Coach already gives.**
>
> Coach now reads a client's WHOOP or Fitbit as well as an Oura ring (one at a time). Studio asks the same route as in prompt 12, `GET ${COACH_ORIGIN}/api/client-link/oura/session`, with the same query and secret; nothing new to call. The answer adds two fields when `connected: true`: `tracker` (`"oura"`, `"whoop"` or `"fitbit"`) and `scoreName` (`"Readiness"`, `"Recovery"` or `null`).
>
> - **The heading.** The section's title is the tracker's: **Oura ring**, **WHOOP** or **Fitbit** (missing `tracker` means Oura, for an older Coach).
> - **Before.** For Oura as now. For WHOOP, `before.score` is the recovery percentage and `before.label` is WHOOP's word (Green, Yellow, Red): "Recovery 31% · Red", in Studio's green, amber and red tokens; the muted line as now. For a Fitbit, `before.score` and `before.label` are null (a Fitbit gives other apps no score): show "HRV 41 ms · resting 57 bpm · slept 7h 05m" as the main line, no colour. On At a glance's chip: WHOOP "Recovery 31%" in its colour; a Fitbit "HRV 41", no colour; no chip when there is neither.
> - **After.** `heart` as now. For WHOOP, `heart` also has `strain` (a number, one decimal) and `zones` (minutes in zones 0 to 5); show "· strain 12.4" after the minutes hard, and nothing for zones unless Studio wants a bar. `recovery` (the 15-minute drop) is always null for WHOOP: WHOOP sends no readings, only its workout. `waiting` for WHOOP means it hasn't recorded a workout covering the session yet (it lasts 24 hours, then the After part says nothing); its line: "Waiting for WHOOP to record the session as a workout." For a Fitbit, as Oura: "Waiting for their Fitbit to sync."
> - **Who sees it, when to ask, what not to change, tests:** as prompt 12. Add a WHOOP and a Fitbit answer to the stand-in Coach in its regression test.
>
> **After.** Tell Glenn the Studio build.


## 14. A client's nutrition on Studio's own member page

*Written 29 Dec 2026, after Coach's build 1.0.258 (Glenn, of a Studio-kept client not seeing their nutrition: "Write the prompt"). Coach's half (the two `/api/client-link` routes below) is **built** (Coach build 1.0.260, 30 Dec 2026, when Glenn started the prompts in Studio), tested with the shapes below. Not sent: Glenn gives it to Studio when he wants it.*

> **Studio: "Today's habits" and "Your daily targets" on /me, read from Coach.**
>
> Trainability Coach now lets a trainer set a client's daily nutrition targets (calories, protein, carbs, fat and water, or protein and water only) and a few habits for them to keep, each ticked by the client on the day. A client Coach keeps sees them on Coach's /me (its `src/me/MeNutrition.jsx`); a Studio member signs in only on Studio's /me, so today they never see them. Add the same two cards to Studio's /me. Everything stays in Coach: Studio keeps no table, no column and no nutrition numbers in its logs.
>
> **The link.** Server to server, as prompt 8: `Authorization: Bearer <COACH_LINK_SECRET>` to `COACH_ORIGIN`, for the signed-in member only, never from the browser.
>
> - `GET /api/client-link/nutrition?clientId=<Studio client id>&today=YYYY-MM-DD` (`today` is the member's own date, which the page sends Studio). Answers `{ today, units, targets, habits, week }`:
>   - `units`: `metric` or `imperial` (the trainer's; water in L, or fl oz for imperial, 29.57 ml each, to the nearest whole).
>   - `targets`: null, or `{ mode: "full" | "protein", kcal, protein, carbs, fat, waterMl, note, setOn, setBy }` (grams; `kcal`, `carbs`, `fat` null when `mode` is `protein`; `waterMl` may be null; `setBy` the trainer's full name).
>   - `habits`: those still on, each `{ key, name, dueToday, streak, week: [{ day, due, kept }] }` (the last 7 days, oldest first, today last).
>   - `week`: `{ due, kept }` for all of them over the last 7 days.
> - `POST /api/client-link/habits/<key>/tick` with `{ clientId, day, on }` (`day` YYYY-MM-DD, from two days ago to tomorrow by Coach's clock, so a member a timezone ahead can tick today). Answers the same as the GET, or 400 with `{ error }` in words to show as they are, or 404 when the habit was taken off.
>
> **The cards.** On /me, under the greeting and above their sessions, only when `targets` is set or `habits` isn't empty; otherwise nothing, not even a heading. Copy Coach's /me cards, in Studio's look:
> - **Today's habits**: each habit with `dueToday`, with a tick box and its name; tapping ticks it at once on screen and puts it back if the call fails (*That didn't save. Try again.*). Top right, the best `streak` when 2 or more, with a flame: *4-day streak*. Under them: *1 of 3 today · tick them any time before midnight*, then *Last 7 days: 12 of 21 kept* with a thin bar. With habits but none due today: *Nothing to tick today.*
> - **Your daily targets**: calories as one wide tile (*2,250 kcal*), then protein, carbs, fat and water two across (*110 g Protein*); for `mode: "protein"` only protein and water. Under them the note in quotes, with *— Glenn* (the trainer's first name), then the muted line *A guide from Glenn, not a diet. Ask them if anything doesn't suit you.*
>
> **What not to change.** Nothing on the trainer's side (the trainer sets these in Coach); no new table; no Coach call from the browser; nothing for front desk, staff or other members. Add the two routes to what the client link may reach if Studio keeps such a list.
>
> **Tests.** A new regression/pNN.mjs (in run-all.sh) with a stand-in Coach answering the two routes: a member with targets and habits sees both cards with the numbers and the trainer's note; ticking sends `{ clientId, day, on }` for that member only and shows the tick; a failed tick is put back with the message; a member with neither sees no card; Coach not answering (5 seconds) hides the cards and /me still opens; signed out, 401. As client, and check trainer, admin and master see no change.
>
> **After.** Tell Glenn the Studio build. Coach's two routes are already there (Coach 1.0.260).

*Built in Studio as B (Glenn, 29 Dec 2026: "Build as B"): a read-only "Today's habits" card with **Open in Coach**, which hands over to Coach's /me with `to=nutrition` (Coach build 1.0.262 lands it on their habits). Ticking is Coach's. Checked end to end with prompts 8, 10, 11 and 12, Coach build 1.0.262 (NEURALBRAIN, # Test Run Fixes, Run 2).*

## 16. A client's current program on Studio's own member page

*Written 30 Dec 2026, with Coach build 1.0.298.*

> **Studio: show a Coach client's current program first, and earlier ones without logging.**
>
> A Coach trainer can now mark one of a client's programs as their **current** program, hide a program from the client, and choose that clients see only the current one. Coach does the choosing: `GET /api/client-link/programs` already leaves out what the client shouldn't see, and lists the current one first. Each program may now carry `current: true`, or `earlier: true` (a client with a current program sees the others as earlier ones). `POST /api/client-link/sessions` on an earlier program answers **409** `{ code: "earlier", error: "That's an earlier program. Log your session on your current one." }`.
>
> **The change**, on the member page where Coach's programs show (prompt 8): a program with `current` gets a small **Current** label beside its name, Studio's own small label style. Programs with `earlier` go under a folded **Earlier programs** (Studio's fold), with *N to look back at* on its line, and have no **Log this session**. Nothing else changes; with no `current` or `earlier` on any program, the page is as it is now. Show the 409's `error` as the page shows other errors, should an old page still send one.
>
> **After.** Tell Glenn the Studio build. Nothing in Coach.

## 15. Fix: a new database stops at start-up

*Written 30 Dec 2026, found while checking prompts 8 to 14 with both apps on throwaway databases (Studio 3.2.2779).*

> **Studio: a brand-new sqlite database can't start.**
>
> Started with `SQLITE_PATH` pointing at a file that doesn't exist yet (and the database variables blank, as the fixture does), the server stops with *Could not initialise the store: no such table: clients*. The stack: `ensureSchema` (server/schema.js, about line 1040) runs `ensureColumn("clients", "store_comp", …)`, from 8b07d91da "Store is complimentary, for a member", among the `users` columns, before `CREATE TABLE IF NOT EXISTS clients` (about line 1352). An existing database already has `clients`, so only a new one fails: a new host, a fresh fixture (`npm run fixture -- --fresh`), a new regression baseline.
>
> **The fix.** Move that `ensureColumn("clients", "store_comp", …)` to after the `clients` table is made (with the other `clients` columns), and nothing else. Check: start on a new file and `/api/health` answers `"database":"sqlite"`; start again on it (the column is there, nothing breaks); an existing fixture still starts.
>
> **After.** Tell Glenn the Studio build. Nothing in Coach.

## 17. From Studio: a team member's own Coach page on their member page (selfOf)

Studio's request (1 Jan 2027), built in Coach at build 1.0.356. When a Studio member is also on Studio's team (their
email is a team account's, not archived or locked, with a live Coach key; Studio's server/coach-handover.js
`selfOf(clientId)`), Studio adds `selfOf=<Studio user id>`, server to server with COACH_LINK_SECRET:

- `GET /api/client-link/programs?clientId&selfOf`: the Studio client's programs, then the trainer's own (their self
  record, `coach_clients.self = 1` under `trainer_id = selfOf`), each list through clientView in its own order, with
  `trainerId: selfOf`. Archived ones left out. `sessions` holds both records' sessions, newest first.
- `GET /api/client-link/nutrition?clientId&today&selfOf`: the self record's habits after the client's, their keys
  marked `self-` (both records number theirs h1, h2…); the self record's targets when the client has none, `setBy` the
  trainer. `POST /api/client-link/habits/self-h1/tick` with `selfOf` ticks it on the trainer's own page.
- `POST /api/client-link/sessions` and `DELETE /api/client-link/sessions/:id` take `selfOf` too: a self program is
  logged on the trainer's own page (nobody told), and the answer holds both records' sessions.
- Open your program's ticket: base64url(JSON `{ clientId, selfOf, exp }`) + `.` + the same HMAC. `/me/studio` opens
  the trainer's own page when that record is behind the same email; their Studio client record stays in Switch while
  another trainer gives them something there. `to=nutrition` works as before.

Without `selfOf` every answer is as before. An unknown `selfOf`, or a team account with no own page yet, adds nothing;
Coach never makes one here (ensureSelf stays Coach's own). `selfOf` is read only on these routes after the secret, or
inside a good ticket; never from a browser. Coach's test: test/studio-selfof.test.mjs. Studio's: regression/p1379.

## 18. From Studio: Studio's look on every open, existing accounts too

Studio's request (1 Jan 2027), built in Coach at build 1.0.357. On every `/me/studio` open with a good ticket, Coach
asks `GET /api/coach-handover/profile` as before and copies `appearance` onto the page they land on (handover.js
`copyLook`, mapped by `lookFrom` exactly as before), and onto their Studio record too when selfOf lands them on their
own page. Only the look: name, email and phone are copied only when the record is made (`memberFrom`). Their own
changes in Coach are replaced at the next open from Studio; Coach's own sign-in and address change nothing. Studio's
`language` has nothing to go onto: Coach's look is six settings (theme, tone, contrast, motion, color, text size).

The redirect carries the look in its fragment (`/me?from=studio#look=…`), which index.html reads and keeps before
anything is drawn, then takes off the address: no moment of the old theme. Studio slow (past 5 seconds) or answering
404: somebody Coach already has is signed in with the look they had; only a first open still needs Studio's answer.
Coach's tests: test/studio-handover.test.mjs (the last three) and test/studio-selfof.test.mjs.
