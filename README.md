# Trainability Coach

The coaching app in the Trainability family. Built on the same stack and
patterns as Trainability Studio (React 18, Vite, Tailwind, lucide icons, a
small Express server) and hosted on GoDaddy like Studio, as its own app from
its own repository.

## Coach on its own, linked to Studio by a key

Since 25 Dec 2026 everybody signs in to Coach with a **Coach account**, kept
in Coach's own database (`server/accounts.js`): `coach_accounts` (ids `usr…`,
email kept lowercase, the password as Studio keeps it: scrypt, N 16384, r 8,
p 1, compared in constant time) and `coach_sessions` (only the SHA-256 of the
random token in the HttpOnly `cx_session` cookie; a month with Keep me logged
in, otherwise a day and the browser's session). Accessibility's six and wide
screen are kept on `coach_accounts`. `/api/auth/signup` makes one (not for
an email Studio says is a team account). Tries are limited: ten per email and
fifty per address in fifteen minutes. Nothing is relayed to Studio any more.

A Trainability trainer **links** their Coach account to Studio once
(`server/studio-link.js`; Studio's half is its `server/coach-link.js`):

1. `POST /api/link/start` keeps a state and a PKCE verifier
   (`coach_link_starts`, ten minutes) and answers Studio's
   `STUDIO_PUBLIC_URL/link/coach?state=…&challenge=…`, where the trainer signs
   in to Studio and taps Link Coach.
2. Studio sends them back to `/link/done?code=…&state=…`
   (`src/auth/LinkDone.jsx`), which posts both to `POST /api/link/done`; the
   server trades the code at Studio's `/api/coach-link/exchange` with the
   verifier for a key (`cxk_…`), kept sealed (AES-256-GCM, from
   `COACH_LINK_SECRET`) in `coach_accounts.studio_key`. One Studio account,
   one Coach account: a second is refused and the key let go.
3. `studio()` in `server/index.js` calls Studio with
   `Authorization: Bearer <key>`, only on the routes Studio allows it (who they
   are, their clients and their add, match, link, edit and archive, session
   numbers, places, appointments). A 401 means the key was ended at Studio:
   it is forgotten and the trainer is asked to link again (`needsLink`).
4. `DELETE /api/link` unlinks: the key is let go at Studio too.

A linked account is that Studio user to the app (`accounts.asUser`: Studio's
id and role), so everything made in Coach before stays theirs. The first time
a Trainability trainer signs in to Coach on its own, `/api/auth/door` says
"move" and their Studio password, checked by Studio server to server (its
session ended at once), makes their Coach account with Studio's id
(`accounts.moveOver`); Studio's one more step (a code, `/api/auth/login-code`)
is passed through for that first time only. Studio photos aren't among the
routes the key may use, so faces show initials.

A Coach account's clients are kept in Coach too (`server/coach-clients.js`,
`coach_clients`, ids `cli…`), with Studio's rules (the four required fields,
a complete email, a phone that can take texts) and in the same shape as the
Studio clients `myClients` returns, so `/api/clients`, its edit and archive
routes, limitations, programs and Billy work the same for both kinds of
account. One account's clients are never another's.

When a Coach account that wasn't linked before links, `accounts.link` moves
everything the account made (places and equipment, programs, private
exercises, own names and settings, where the Studio user has none of the
same, limitations it wrote, and its clients) to the Studio user's id and marks
the account linked (`studio_user_id`). Its clients stay in Coach, listed with the Studio clients
(`myClients`), until the trainer moves them with `POST /api/clients/move`:
each through Studio's own add steps (`studioAdd`), archived there if archived
here, with programs and limitations re-pointed to Studio's id; one Studio
won't take stays and is named.

Clients work the same way. Coach keeps no copy: `GET /api/clients` on
Coach's server asks Studio's own `/api/clients` and `/api/auth/me` with the
same session, keeps only the clients on the signed-in account's own list (a
master or admin is otherwise sent everybody they manage), and passes on only
what the Clients screen shows — name, pronouns, email, phone, birthday, the
day they joined the list, last and next session dates, archived, and how many
other trainers they share. No card, notes, address or message settings reach
the browser. Studio did not have to change for this either.

A client added in Coach (`POST /api/clients`) is added in Studio the way
Studio's own Add client does it, with the trainer's session: Studio's
`/api/clients/match` first; somebody it already has by the same email is put
on the trainer's list with `/api/clients/:id/link`; a phone-only match is
refused with the name, for the trainer to sort out; anybody else is made with
`POST /api/clients` on the trainer's list. A client's details are changed
with Studio's `PATCH /api/clients/:id`, and archived or put back with its
`POST /api/clients/:id/archive`, both only for a client on the trainer's own
list. Coach still keeps no copy, and its screens never say where clients are
kept (Glenn: "seemless").

Known limit: Studio counts failed sign-ins per IP address as well as per
email. Relayed requests all come from Coach's server, so that per-IP budget is
shared by everybody signing in through Coach. Fine at today's numbers; the fix,
when it matters, is for Studio to trust a forwarded address from Coach alone.

## Billy

Billy, Studio's assistant, is in Coach too: his face is the button beside the
badges in the header, and his panel hangs under it. He knows the signed-in
trainer's own clients (through the same `/api/clients` path the Clients tab
uses, with the same session, so he sees nothing they can't), and he reads a
photo or a PDF given to him. He looks exercises up in Coach IQ's library and
finds alternatives through `server/library.js`, which filters them in code by
the place's equipment, the level and the client's limitations, so he only
ever sees options that pass. He reads Coach IQ's principles before advising
on reps, sets, load, tempo, rest or planning (`server/principles.js`): only
the topics the Primary Master has approved. He changes nothing but the trainer's equipment
answers and names for exercises, from their own words.

`server/billy.js` asks Claude through Anthropic's SDK; the key stays on the
server, and the conversation is kept by the browser tab and sent whole with
each question, so Coach stores none of it. Set up like Studio's, with the same
names:

| Variable | What it does |
|---|---|
| `ANTHROPIC_API_KEY` | Unset, Billy is not offered: no button, and `/api/assistant` answers 503. |
| `ASSISTANT_MODEL` | Which model answers. Unset: `claude-sonnet-5-5`; `claude-opus-5-5` is stronger and twice the price. |
| `ASSISTANT_TRACE` | Logs each turn while debugging. Leave off: the questions are about real clients. |
| `BOOK_MODEL` | Which model reads a book on Review Coach IQ → Books (`server/books.js`), with the same key. Unset: `claude-opus-5-5` (Glenn: a book is read once, and what it becomes is Coach IQ). |
| `ASSISTANT_API_BASE` | Never on a host. Points Billy at a stand-in on this machine for testing; only `http://localhost` or `http://127.0.0.1` with a port is taken. |

A photo is shrunk in the browser to 1600 pixels on its longest side and sent
as a JPEG (a GIF goes as it is); a PDF goes as it is, up to 15 MB. His route
takes up to 32 MB, Claude's own limit for one request; every other route keeps
its 20 kB limit.

### Health trackers: Oura, WHOOP and Fitbit

A client's Oura ring (`server/oura.js`, `src/lib/oura.js`, `src/oura/`): the client agrees on Oura's page (OAuth,
scopes `daily heartrate workout`), from their /me or from a one-time link their trainer sends (`/oura?t=…`, 7 days);
Coach keeps only the keys, sealed with `COACH_LINK_SECRET` (`coach_oura`), and reads Oura when a trainer or the
client looks (ten minutes in memory). The app is registered on Oura's developer portal
(cloud.ouraring.com/oauth/applications) with the redirect URI `https://trainabilitycoach.com/api/oura/callback`; until
Oura approves it, it takes 10 users.

**Not offered for now** (Glenn, 29 Dec 2026: only Oura until Coach is released): `OFFERED` in `src/lib/trackers.js`
lists the trackers Coach offers, `["oura"]`; add `"garmin"`, `"whoop"` or `"fitbit"` there to offer them once their keys are set.
`COACH_TRACKERS=oura,whoop,fitbit` overrides it for the tests; never on a host.

WHOOP (`server/whoop.js`) and Fitbit (`server/fitbit.js`, Google's Health API, which replaced the old Fitbit Web API)
are made the same way by `server/tracker-core.js` (keys sealed in `coach_trackers`, one row a client), and
`server/trackers.js` answers for whichever a client has: one at a time, connecting one stops the other. The trainer's
link (`/oura?t=…`) lets the client pick theirs. WHOOP's app is made in its Developer Dashboard (developer.whoop.com)
with the redirect URL `https://trainabilitycoach.com/api/whoop/callback` and the privacy policy address; 10 WHOOP
members can connect before WHOOP reviews it. Fitbit's is a Google Cloud project with the Google Health API on and an
OAuth client whose redirect URI is `https://trainabilitycoach.com/api/fitbit/callback`; until Google verifies it, each
client is added by hand as a test user (100 at most) and their keys last 7 days, so they reconnect weekly.

| Variable | What it does |
|---|---|
| `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` | The app's keys from Oura. Unset, Oura isn't offered anywhere. |
| `OURA_SANDBOX` | `on`, with no keys: Oura's sandbox (made-up data, no sign-in at Oura). Never on a host. |
| `OURA_AUTH_ORIGIN`, `OURA_API_ORIGIN` | Never on a host. Point Coach at a stand-in Oura (`test/fake-oura.mjs`) for testing. |
| `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` | The app's keys from WHOOP's Developer Dashboard. Unset, WHOOP isn't offered. |
| `WHOOP_AUTH_ORIGIN`, `WHOOP_API_ORIGIN` | Never on a host. Point Coach at a stand-in (`test/fake-trackers.mjs`). |
| `FITBIT_CLIENT_ID`, `FITBIT_CLIENT_SECRET` | A Google Cloud OAuth client (Web application) with the Google Health API on. Unset, Fitbit isn't offered. |
| `GOOGLE_AUTH_ORIGIN`, `GOOGLE_TOKEN_ORIGIN`, `GOOGLE_HEALTH_ORIGIN` | Never on a host. Point Coach at a stand-in (`test/fake-trackers.mjs`). |
| `GARMIN_CLIENT_ID`, `GARMIN_CLIENT_SECRET` | The app's Consumer Key and Consumer Secret from Garmin's Developer Portal (Connect Developer - Starter, Health and Activity APIs; its OAuth redirect URL `https://trainabilitycoach.com/api/garmin/callback`). Unset, Garmin isn't offered. |
| `GARMIN_PUSH_TOKEN` | A random string of 24 characters or more, made up once. Garmin sends what the watches record to `https://trainabilitycoach.com/api/garmin/push/<this token>`: set that address for every endpoint in Garmin's Endpoint Configuration (apis.garmin.com/tools/endpoints), delivery **push**. Garmin doesn't sign what it sends, so the token is what shows it came from Garmin: keep it secret, and change it in both places if it leaks. Unset, pushes are refused. |
| `GARMIN_AUTH_ORIGIN`, `GARMIN_TOKEN_ORIGIN`, `GARMIN_API_ORIGIN` | Never on a host. Point Coach at a stand-in (`test/garmin.test.mjs`). |
| `STUDIO_PRIVACY_URL`, `STUDIO_TERMS_URL` | Where `/privacy` and `/terms` send people: Trainability's own privacy policy and terms, full `https://` addresses (Oura's app form asks for both). Unset, that page answers 404. |

## Programs

The Programs tab (`src/tabs/ProgramsTab.jsx`, `src/programs/`) is the program
designer: a trainer's own programs (`prg…`), each for one client of theirs at
one of their places, made of days (`prd…`) and exercises on them (`pre…`),
where only the exercise is needed. `server/programs.js` keeps them, checks
the whole program against Coach IQ in code on every change (the place's
equipment, the client's limitations, their level, and the principles' ranges
for reps, rest, sets per session and tempo, each point naming its source),
suggests what could come next on a day from the library, and finds swaps.
Nobody but the trainer who wrote a program can read it; Billy reads it through
his `my_programs` tool and changes nothing. `/print/program/<id>` is the page
printed for the client.

## Coach's database

Coach keeps its own data (each trainer's equipment, names for exercises and
own exercises, clients' limitations, Coach IQ's library and principles with
their history, and the books read into it; `coach-iq/README.md`) in a database of
its own, never Studio's (`server/db.js`). On the host, GoDaddy gives the app a
new, empty MariaDB and names it with `DB_HOST`, `DB_PORT`, `DB_NAME`,
`DB_USER` and `DB_PASSWORD`; `DB_SSL=true` if the server asks for TLS.
Anywhere those are not set (a Mac, a cloud session) Coach uses a SQLite file,
`server/coach.sqlite` or `COACH_SQLITE_PATH`, never committed. The tables are
made on start and every one is named `coach_…`. `/api/health` says which
(`"database": "mysql"` or `"sqlite"`).

## Running it locally

Three terminals. Studio's API on its throwaway fixture database, so nothing
touches the live one:

```bash
cd ../TrainabilityWeb3 && npm run fixture
```

```bash
npm run server
```

```bash
npm run dev
```

Then open http://localhost:5174. Local settings and the test account are in `server/.env`, as in Studio (copy `.env.example` there on a new machine; it is never committed).

## Manual and notes

As in Studio:

- **`MANUAL.md`** — the user manual, step by step. After editing it, run
  `npm run manual` to refresh its copy at the bottom of `NEURALBRAIN.md`;
  `npm run check-docs` fails if the copy is behind or a picture is missing.
  `npm run screenshots` retakes its pictures from the running app. Where
  Studio's fixture can't run (a cloud session), `node scripts/standin-studio.mjs`
  stands in for it with one fixture trainer; its comment says how.
- **`CHANGELOG.md`** — what changed in each release, under its version and
  name (1.0 is Caesious).
- **`BRAINSTORM.md`** — the working queue. Saying "brainstorm" means work
  through **Next up**.
- **`CLAUDE.md`** — the working rules Claude follows here, in this repo so a
  cloud session follows them too.
- **`NEURALBRAIN.md`** — every finished item and test run, with how it was
  done, newest first.

## Email

Coach sends three emails: a Coach account's temporary password, when Forgot
password? is used (`server/accounts.js`, `resetPassword`), a client's
notice that their trainer sent them a message (`server/messages.js`,
`noticeEmail`; see Messages), and a client's sign-in code for /me (see The
client's page). All are sent
by `server/email.js`, Studio's own mailer cut down, with Studio's settings:

| Setting | |
|---|---|
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` (`SMTP_PORT`, 465 by default) | A mail server, where the host lets a process reach one. |
| `EMAIL_GATEWAY=on` (and `EMAIL_GATEWAY_FROM`) | GoDaddy Node.js Hosting's own gateway, for a host that routes no SMTP; as Studio's. |
| `EMAIL_ALLOWLIST` | While set, only these addresses are emailed (testing). |
| `MESSAGES_OFF=on` | Nothing is sent. |
| `APP_ORIGIN` | The address put in the email, e.g. `https://trainabilitycoach.com`; the request's own if unset. |

With none set, as with Studio, the temporary password is written to the
server's log instead, since only its hash is kept.

The email is drawn in Studio's own template (`server/email-template.js`, a
copy of Studio's `emailShell` and its pieces): the same band, card, panel,
pill and Trainability signature, with Coach's logo (`public/coach-mark.png`)
in the band, Coach where Studio names itself, and Coach's colours (Cerulean,
Sky, Navy and its pale blues) where Studio has its magenta and lilac. Its pictures, the logo and
the signature's hexagon and wordmark (`public/trainability-logo.png`,
`public/trainability-wordmark.png`, Studio's own files), are fetched from
`APP_ORIGIN`, so they show only once that is a real address.

## The client's page (/me)

A client kept in Coach (`coach_clients`) signs in at `/me`, copied from
Studio's client page (its `server/client-portal.js` and CodeSignIn): an
email or a text with a six-digit code, no password (`server/client-portal.js`).
The code is kept as a hash for ten minutes and five tries; three codes an
address in 15 minutes and twenty a network in an hour; a code row is made
for any address, so nothing says which are known. The session (cookie
`cx_client`, `coach_client_sessions`, the token's sha256) lasts 90 days from
the last visit, apart from trainers' (`cx_session`), and ends when the client
is archived. Two clients at one address choose which they are.

On the page (`src/me/MePage.jsx`): their trainer's current programs (Coach
IQ's workings left out) with each exercise's last time, and logging a session
in the trainer's own form (`src/programs/LogSession.jsx`), kept in
`coach_workout_logs` with `logged_by = 'client'`. Only the client may change
or delete those. Pain of 4 or more, or pain on one exercise twice running,
pushes `client_pain` to the trainer (see Notifications).

| Route | |
|---|---|
| `POST /api/me/code` | `{ email, channel: "email" \| "text" }`. Always 200 unless too many (429). |
| `POST /api/me/verify` | `{ email, code }`: sets the cookie, answers the page or `{ choose }`. |
| `GET /api/me`, `POST /api/me/choose`, `POST /api/me/logout` | The page; who they are, of two at one address; signing out. |
| `GET /api/me/exercises/:id/steps`, `GET /api/me/programs-find` | For the log's exercise picker. |
| `POST /api/me/sessions`, `DELETE /api/me/sessions/:id` | Logging and deleting their own sessions. |

Codes by text go through Twilio (`server/sms.js`, Studio's own settings);
with it unset, or the client has no phone, the code goes by email. With
neither set, it is written to the server's log.

| Setting | |
|---|---|
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` | The Twilio account. |
| `TWILIO_FROM` or `TWILIO_MESSAGING_SERVICE_SID` | The number, or the messaging service, texts come from. |
| `SMS_COUNTRY_CODE` | For numbers written without one; 1 if unset. |
| `TWILIO_ALLOWLIST` | While set, only these numbers are texted (testing). |
| `MESSAGES_OFF=on` | Nothing is texted. |

## Messages

A trainer writes to a client on the Messages tab, with pictures, videos (up
to 100 MB, sent in 8 MB pieces) and copies of programs attached
(`server/messages.js`). Messages sent from Coach are kept in Coach
(`coach_conversations`, `coach_messages`, `coach_attachments`; ids `cnv`,
`msg`, `att`), and pictures and videos are files in the files folder, under
`messages/` (see Where files are saved). Only clients kept in Studio can be
written to.

The client reads and answers on Studio's client page (`/me`), which shows
Coach's messages and, one day, Studio's own in one inbox. Studio's server asks
Coach's, as the client it has signed in, through the **client link**:

| Route | |
|---|---|
| `GET /api/client-link/conversations?clientId=…` | The client's conversations, the latest first, each with its last message and how many are unread. |
| `GET /api/client-link/conversations/:id?clientId=…` | One conversation's messages, oldest first, marked read. A program comes in full (`program.days`, as printed); a picture or video has a `url` signed for an hour (`/api/files/:id?exp=…&sig=…`), for the client's browser to load straight from Coach. |
| `POST /api/client-link/conversations/:id/messages` | The client's answer: `{ clientId, clientName, text }`. Words only, for now. |
| `GET /api/client-link/programs?clientId=…` | The client's programs, as /me shows them, each with its `trainerId` and `units`, and their `sessions`. |
| `POST /api/client-link/sessions` | A session the client logged on Studio's /me: `{ clientId, clientName, programId, dayId, doneOn, units, entries, details }`. Answers `{ sessions }`. Studio's prompt is 8 in `docs/STUDIO-PROMPTS.md`. |
| `DELETE /api/client-link/sessions/:id?clientId=…` | Deleting one of the client's own. |
| `GET /api/client-link/nutrition?clientId=…&today=YYYY-MM-DD` | The client's daily targets and habits, for Studio's /me (prompt 14): `{ today, units, targets, habits, week }`, each habit with its last 7 days. |
| `POST /api/client-link/habits/:key/tick` | A habit ticked or unticked: `{ clientId, day, on }`, from two days ago to tomorrow. Answers as the GET. |

`GET /api/client-link/tracker/session` (same query and secret) answers the
same for any device in one shape (Studio, 2 Jan 2027): `device` (`kind`,
and `name` as a person would say it), `notSharing`, `providerDown`,
`before` (`ready`: the device's own morning score and its name, `source`;
`hrv`, `restingHr`, `sleepSeconds`, `low`), `during` only while the session
is on (every reading since its start: `latest` with the time it was taken,
`avg`, `peak`, and `points`, one a minute or wider, at most 120; read afresh
each minute), and `after` once it has ended. A field the device doesn't
give is null. Past 4.5 seconds it answers `providerDown` (Studio waits 5)
and lets the read finish for the next ask. The Oura address below keeps
answering until Studio has moved over.

`GET /api/client-link/oura/session?clientId&date&start&duration&tz&dateOfBirth`
answers a client's Oura ring around one Studio session: readiness that
morning (`before`), and once it has ended, heart rate and how far it came
down in the 15 minutes after, and the next morning's readiness (`after`,
`waiting` until the ring syncs). Coach keeps none of it. Studio decides who
sees it (prompt 12 in `docs/STUDIO-PROMPTS.md`). Studio (3.2.2600) asks it
when a session is opened, and on At a glance for each of today's sessions
still to come (up to 30 at once). A session still to come reads no heart
rate; readiness is kept 10 minutes by client and day; calls arriving
together for one client go to Oura once, and the key is renewed once; a
client with no ring is answered without asking Oura.

`/me/studio?ticket=…` is the other page Studio sends a member to: its
**Open your program** (Studio's Coach prompt 8). The same ticket as
`/oura/studio`, used once (`coach_used_tickets`); Coach then asks Studio
`GET ${STUDIO_ORIGIN}/api/coach-handover/profile?clientId=…` with the
secret, makes their page the first time (`coach_studio_members`, keyed by
the Studio client id their programs carry, their look copied into
`coach_client_looks` on every hand-over), and signs them in to /me on their
program (or, with `&to=nutrition`, from Studio's habits card, on their
habits) with
**Back to Studio** (`${STUDIO_PUBLIC_URL}/me`). What went wrong is said on
`/me/studio?gone=1` (run out or used), `?unknown=1` (Studio answered 404),
`?noemail=1` or `?down=1`.

`/oura/studio?ticket=…` is a page, not a call: Studio's /me sends a member
there to connect their tracker (prompt 11), with a ticket Studio signed with
the same secret (`base64url(JSON { clientId, exp })` + `.` + its
HMAC-SHA256, hex or base64url; `exp` in seconds or milliseconds, at most 15
minutes ahead). Coach turns it into a one-time link (`/oura?t=…&from=studio`)
whose page ends with **Back to Trainability**; a bad or late ticket lands on
`/oura?bad=studio`.

Every call carries `Authorization: Bearer <COACH_LINK_SECRET>`, the same
secret set on both apps; without it set on Coach the link is off (503).
Studio is trusted to say which client is asking, so the secret must stay on
the servers. The notice email's button opens `STUDIO_PUBLIC_URL/me#messages`
(`STUDIO_ORIGIN` if unset).

**The exercise library for Studio's numbers** uses the same secret:
`GET /api/library-link/exercises` answers every version of the library
(retired ones marked) with its id, names, family, load, measures, whether
it's done one side at a time and the kinds of number it takes, with what
each kind asks for (`src/lib/numbers.js`). Its `version` (also the ETag)
changes with the library; `If-None-Match` with it answers 304. It was
written for prompt 7 in `docs/STUDIO-PROMPTS.md`, which is replaced: Studio
keeps its own copy of the library instead (below). It is still served.

**Studio's session numbers** (Studio build 3.1.6909; `server/studio-numbers.js`):
Studio's trainers write down each set on a Studio session, and Coach reads a
Studio client's with the trainer's own sign-in, `GET /api/clients/:id/session-numbers?since=`
on Studio (two years back), once a request. Each row is one set, metric, on
Coach's `exr…` id, or a typed name matched with `library.matchName` (an exact
name, alias or the trainer's own word, through `findExercise`). Each Studio
session becomes a log in Coach's shape, `fromSessions: true`, read-only:
in the client's sessions, the lift charts, Last time and Next time (read
against the program's plan at the weight it was done at), and a better
estimated 1RM, used and never written to Fitness tests. A Studio session the
trainer also logged in Coach (the same appointment) is left to Coach's for
Last time, Next time and the 1RM. A Coach account and a client kept in Coach
have none. Studio's picker is its copy of `coach-iq/exercises.json`: an
exercise added in Coach shows there once Studio refreshes it (`npm run
coach-exercises` in Studio); until then its trainers type the name.

| Setting | |
|---|---|
| `COACH_LINK_SECRET` | The client link's secret, a long random string, the same in Studio. |
| `STUDIO_PUBLIC_URL` | Studio's address for people, if it differs from `STUDIO_ORIGIN`. |

## Notifications

Web push, as Studio's (`server/push.js`, `public/push-sw.js`, the account
menu's Notifications): a trainer turns it on per device, and is told when a
client writes in Messages (`client_message`, sent from the client link's
reply route) or logs pain in their own session (`client_pain`, from /me or
the client link). A Coach account is offered only `client_pain`. Rows are `coach_push_subscriptions`, one per trainer and
browser. Off until the keys are set:

| Setting | |
|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Coach's own pair: `npx web-push generate-vapid-keys`. Not Studio's; each app is its own site to a browser. |
| `VAPID_SUBJECT` | A `mailto:` or `https:` address the push services can reach; `APP_ORIGIN` if unset and https. |
| `MESSAGES_OFF=on` | Nothing is pushed, as nothing is emailed. |

`PUSH_FAKE_ORIGIN` lets a fake push service on the same machine be used in
tests. Never set it on a host.

## Payouts

A trainer's Coach payouts (`server/payouts.js`, `server/w8ben.js`, the
account menu's Payouts): Coach's own Stripe accounts, apart from Studio's
(Studio's trainers have v1 Express accounts paid by destination charges;
Coach takes direct charges with an application fee, which Stripe advises
against on those). By the trainer's country of residence, asked at sign-up:

- where Stripe makes connected accounts (Stripe's own list,
  `/v1/country_specs`, read daily): a **v2 Account** with the merchant
  configuration, the Express dashboard, Stripe collecting its fees from the
  account and liable for negative balances, onboarded on Stripe's hosted form;
- anywhere else: a **Global Payouts recipient** (a v2 Account with the
  recipient configuration), a contractor paid by Trainability, who e-signs a
  W-8BEN (kept encrypted) before the first payout.

Status (Not started, Needs info, Verified, Payouts on) follows Stripe's
webhooks; paid work waits for Verified (`requirePayoutsReady`). Only Stripe's
ids and statuses are kept, never a bank detail. Off until the key is set:

| Setting | |
|---|---|
| `STRIPE_SECRET_KEY` | A **test** key (`sk_test_…`). A live key is refused unless `NODE_ENV=production`. Connect must be on for the Stripe account; Global Payouts also needs Treasury. |
| `STRIPE_PUBLISHABLE_KEY` | The `pk_test_…` key of the same account and mode, for the Program Store's card form (step 5). A paid program says *Buying opens soon* until this and the secret key are set; a key of the other mode is ignored. |
| `STRIPE_WEBHOOK_SECRET` | The signing secret of the webhook endpoint `/api/stripe/webhook` (snapshot events: `account.updated`; for the Program Store, `payment_intent.succeeded`, `payment_intent.payment_failed` and `charge.refunded`). |
| `STRIPE_THIN_WEBHOOK_SECRET` | The signing secret of the event destination `/api/stripe/events` (thin events: `v2.core.account…`). Falls back to `STRIPE_WEBHOOK_SECRET`. |
| `PAYOUTS_TAX_KEY` | 32 characters or more (`openssl rand -base64 32`), to seal W-8BEN forms. Lose it and signed forms can't be read. |

**Trying it locally**, with Studio's test keys: put the four settings in
`server/.env`, then in two terminals run Stripe's command line tool, logged in
to the same Stripe account, to bring its webhooks to your machine, and copy
the `whsec_…` each prints into the matching setting:

```
stripe listen --forward-to localhost:4800/api/stripe/webhook --events account.updated
stripe listen --forward-thin-to localhost:4800/api/stripe/events --thin-events 'v2.core.account[requirements].updated,v2.core.account[configuration.merchant].capability_status_updated,v2.core.account[configuration.recipient].capability_status_updated'
```

Then `npm run server` and `npm run dev`, make a Coach account (a US address
for a merchant, the Philippines for a recipient), and follow **Set up
payouts**. In Stripe's test onboarding, its test values pass verification.
On the host, set the two endpoints up in Stripe's dashboard instead.

`npm test` runs the payouts tests against a stand-in Stripe
(`test/fake-stripe.mjs`, `STRIPE_API_BASE`, never set on a host).

## Deploying (GoDaddy Airo)

Like Studio: push the repository to GitHub, point an Airo app at it, set the
start command to `npm start` (it builds, then serves), and set
`STUDIO_ORIGIN=https://www.trainabilitystudio.com` and `TRUST_PROXY=1` in
its environment variables. Live at https://trainabilitycoach.com;
https://trainabilitycoach.com/api/health reports which Studio it relays to.

### Health checks

Studio's three, for Coach (`server/health.js`):

- `/api/health` — the build, the database (asked, not assumed: 503 when it
  doesn't answer), `"messages":"off"` and `"payouts":"off"` when so. Read it
  after a deploy to see the build landed.
- `/api/health/all` — yes, no or `"not used"` for each thing Coach depends on:
  `hosting`, `database`, `files`, `email`, `texts`, `payouts` (Stripe),
  `billy`, `notifications`, `studio`, `watcher`. 503 when any is no, so a
  monitor reading only the status code works. No sign-in, no reasons, kept
  for 30 seconds. Point an outside monitor at it, e.g. a cron line on another
  host: `*/15 * * * * curl -fsS -o /dev/null "https://trainabilitycoach.com/api/health/all?key=KEY" || echo "Coach needs a look"`.
- `/api/system-health` — the same with times and reasons, for the Primary
  Master: Installation › System health.

**Recorded, never probed:** email, texts, Stripe, Billy, notifications and
Studio are judged by the last time Coach used them (each send notes how it
went in `coach_settings`, `heard:*`), never by calling them; only the database
and the files folder are asked directly. Email not set up is red, as in
Studio, since a forgotten password needs it. The watcher key (made on System
health, shown once, only its hash kept) makes only the monitor's own calls
count for *Watched from outside*.

Airo unpacks each deploy over the last one without emptying `/app` first
(its log says `cleanAppDirBeforeExtract: false`), so a file deleted from the
repository can stay on the host. `vite.config.js` sets PostCSS itself, empty,
for that reason: 0.1.0's `postcss.config.js`, still on the host, broke the
first deploy of 1.0.12.

### Where files are saved

As in Studio (`server/durable-home.js`): the host rebuilds the app's folder,
`/app`, on every deploy, and keeps only its Private Storage, `/private`. Where
the app runs from `/app` and `/private` can be written to, Coach saves its
files in `/private/trainability-coach`; anywhere else, in
`~/trainability-coach`. The Primary Master can name another folder under
Installation → **Where files are saved** (`GET`/`PUT /api/storage`, kept in
`coach_settings` as `storage_folder`, read at most once a minute). A folder is
tried before it is accepted and refused if it is inside the app's folder.
`COACH_FILES_DIR` on the host wins over both, and the screen says so. Files
are not moved on a change.

## Brand

`brand/` is the logo kit. The wordmark reads TRAINABILITY® (changed from ™ on
16 Oct 2026; SVGs and PNGs regenerated). Colors: Cerulean `#007BA7` (main),
Sky `#4FA8DC`, Navy `#172A3A`, defined once as CSS tokens in `src/index.css`
with a dark version for devices set to dark mode. The wordmark is set in
Poppins Bold as a stand-in until Studio's wordmark font is swapped in (see
`brand/README.txt`).
