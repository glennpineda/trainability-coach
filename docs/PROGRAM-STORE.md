# The Program Store: what a template needs to be sold

A plan, not built (Glenn, 31 Dec 2026: "can you create a plan on what we need
for these templates to get program store ready? Any products in a market
place, what do they need (price, description, any program variables, but also
visuals such as cover photo, author/designer etc). Let's mock up a plan so we
can start creating it."). The mock-ups are `docs/program-store-mockup.png`.

## What we have already

- **Templates** (build 1.0.299): a program kept with no client, with who made it,
  what it was based on, and the first in its line (`made_by_…`, `based_on_…`,
  `origin_…`), so an author is always credited, even through copies.
- **Publish on the Program Store**: a switch recording who published and when
  (`store_on`, `store_at`, `store_by`, `store_off_at`). Nothing sells yet.
- **The program's own facts**: name, goal (7), level (beginner, intermediate,
  advanced), kind (full body, upper and lower, push pull legs, circuit,
  mobility), days a week, minutes, weeks, focus, the place it was built for and
  so its equipment, every day and exercise, and Coach IQ's check.
- **Keep in step** (build 1.0.299): a copy can be offered the template's later
  changes. That is how a buyer can get the author's updates.
- **Payouts** (Stripe Connect, on Settings): how a trainer is paid in Coach.
  It can pay an author their share.

## Copied from Studio's Store

Studio's Store is the front desk's shelf (drinks, towels), not a marketplace:
one picture, no description, no draft or review. From it we take:

- **Price in cents, USD**, at least 50¢ (Stripe's least), at most $1,000.
- **Each sale is a one-off Stripe payment** (a PaymentIntent), with no Stripe
  products or prices to keep in step. **The order line keeps the name and
  price as sold.** Coach stores only Stripe's ids and statuses.
- **Refunds are of the whole sale and need a reason.**
- **Archive, not delete**: **Take it off sale** / **Put it back on sale**;
  delete only a listing never sold.
- **Categories** a master keeps.
- **The picture pipeline**: cropped in the browser, a JPEG at 0.85, checked by
  type and size on the server, and Billy finding a picture to start from. A
  program needs a wide cover as well as a square, so the sizes differ (below).

## Who buys

**Clients and members, primarily** (Glenn, 31 Dec 2026: "Clowns and members
primarily", then "that was an autocorrect, I meant Clients"). So the store is
built for somebody who trains, not for a trainer:

- **Clients** buy on Coach's /me, where they already follow and log their
  programs, and a program bought lands there with the rest.
- **Studio's members** see a **Program Store** card on Studio's /me that opens
  Coach's store, where they buy (question 10; a Studio prompt, step 6).
- **For a trainer** (a template to use for their clients) is second, later,
  if at all.
- The words are a member's, not a coach's: *Get the program*, *What you'll
  need*, *Before you start*; no jargon on the page (*hypertrophy*, *RPE*) that
  the program's own words don't explain.
- **Safety comes first on the page**, since nobody has checked this buyer:
  *Not for*, *Before you start* and the level are shown above the price, and
  buying asks *Is this for you?* with the program's *Not for* list to tick
  through. A client with a trainer in Coach is told *Your trainer will see
  you've started it*, and the trainer is, so they can step in.

## The listing: what a template needs

Fields marked *from the program* fill themselves in and stay in step with it;
the author writes the rest.

### 1. Name and hook
- **Store name**: the program's name to start with (up to 60).
- **One line**: what it does, for the tile and the top of the page (up to 90),
  for example *Get stronger in the big three, three days a week*.

### 2. Pictures
- **Cover**, required: 16:9, kept at 1600 × 900, with a 600 × 600 square cut
  from it for the tiles. The author drags the frame to choose the square.
- **More pictures**, up to 5: the author's own, or ones Coach makes for them:
  a sample day as a card, the week at a glance, an exercise.
- No stock photos of people who aren't the author or their clients without
  their consent. The author ticks *I have the right to use these pictures.*
- Later: a short video (a link, not an upload).

### 3. The author
A **store profile**, one per trainer, made once and shown on all their
listings:
- Name as shown, photo (square), a short bio (up to 300 characters).
- **Credentials** (NASM CPT, CSCS …) and years coaching. Shown as the author
  wrote them; *Verified* only once a master has seen proof.
- Where they coach (optional) and one link.
- **Credit from the template's line**: *Designed by Casey Lane*, *Based on
  "Strength A" by Blair Ito*, so the first author is never lost.

### 4. Description
- **About the program** (up to 2,000): what it is and how it works.
- **Who it's for** and **Not for**: a few lines each. *Not for* is filled in
  first from Coach IQ's conditions (*Not for somebody with a recent shoulder
  injury without their doctor's go-ahead*).
- **What you'll need**: from the program (below).
- **What to expect**: what the author says it does. Coach IQ checks the
  claims: no promised numbers (*lose 10 lb in 4 weeks*), nothing medical.
- Optional questions and answers, up to 6.

### 5. The program's facts, *from the program*
Shown as a row of chips and a facts table:
- Goal, level, kind of split.
- **Weeks**, **days a week**, **minutes a session**, and **sessions in all**.
- **Where**: gym, home or anywhere, from the place it was built for.
- **Equipment**: every piece its exercises use (*barbell, rack, bench,
  dumbbells*), and **Works with less**, when Coach IQ has a swap for each
  piece.
- **Focus** (muscles or qualities).
- **Before you start**: what Coach IQ's level means (*can squat your own
  weight for 10*), written by the author or left at Coach IQ's line.
- **A look inside**: the first day's exercises, names only, free to see; the
  rest after buying.
- **Weights**: as percentages or by effort, never the author's own weights
  (templates already drop numbers and keep %).

### 6. Price and what the buyer gets
- **Price**, or **Free**.
- **For yourself**: a client or member gets it on their /me to follow and
  log. This is the store's main sale.
- **For a trainer**, not for now (question 2): a trainer gets it as a template of their
  own, to use for their clients, credited *Based on … by …*.
- **Updates**: *Keep getting the author's changes*, on by default (keep in
  step), or a copy as bought.
- Later: a sale price with a was-price, and bundles.

### 7. Where it shows
- **Category** (by goal to start with: Strength, Muscle size, Fat loss and
  conditioning, Mobility, Sport), and up to 5 tags.
- **Featured**: a master's choice, at the top of the store.

### 8. Getting listed
`Draft` → `Sent for review` → `Listed`, or `Changes asked`; `Taken off sale`
at any time.
- **Ready to send** shows a checklist, ticked as each is done: cover, one line,
  about, who it's for, price, author profile, and Coach IQ's check with nothing
  to stop at.
- **Review**: any master reads it and taps **Approve** or **Ask for
  changes**, with a note. The author is told (built, step 3).
- **A change to a listed template** goes live for new buyers when the author
  taps **Update the listing**, a new version number, with *What's new*. A
  changed price or a new *Not for* goes back for review.

### 9. After a sale
- **Sales** for the author: how many, their share (their own split, 70% by
  default), paid through Payouts.
- **Ratings** (step 7): stars and a line, only from a buyer who has logged at
  least 3 sessions of it, shown once a program has 3.
- **Refunds** by a master, whole sale, with a reason, as Studio's.

## Data (to build)

- `coach_programs.store_listing` (built, step 1): the listing as one JSON
  (title, line, about, forWho, notFor, expect, faq, priceCents, category,
  tags, rights, cover, pictures). Columns of their own (status, category,
  price) come with the store, when it is searched by them. The `store_on`
  switch is gone from the screen; a template marked with it before shows
  **Store listing** like one started.
- `coach_store_profiles`: one per trainer: name, photo, bio, credentials,
  years, place, link, verified by and when.
- `coach_store_sales`: listing, version, buyer, licence, price as sold, the
  Stripe payment's id and status, refund (id, when, who, why), the author's
  share.
- Pictures as files (`COACH_FILES_DIR`), not in the row, as progress photos
  already are, since a cover is larger than Studio's 600-pixel square.
- New id prefixes for sales and profiles: **Glenn's to choose**.

## Building it, in steps

1. **The listing on a template.** Built (build 1.0.329): a **Store listing**
   section in place of the switch: name, one line, cover and its square,
   pictures, about, for and not for, what to expect, questions, price,
   category and tags, the facts from the program, what is still to do, and
   **Preview**. Nothing is sold. Not yet: **Works with less**, *Not for*
   filled in from Coach IQ's conditions, pictures Coach makes (a sample day),
   and the check of the claims, which come with the review (step 3).
2. **The author's store profile**, on Settings. Built (build 1.0.330): photo,
   name on the store, title, bio up to 300 with Billy's **Summarize your bio**
   (Studio's), credentials, years, where they coach, website; shown on the
   preview as *Designed by*. Credentials (build 1.0.331; Glenn, question 8
   decided: "to have a credential listed, they have to upload their
   documents (just like our trainers do today) to verify that, and remind
   them to keep updating it when its about to expire"): each listed only with
   its certificate on file and in date, Studio's trainer documents, reminders
   at 30, 7 and 0 days, and the Primary Master alerted once when one runs
   out. A master's look at the file comes with the review (step 3).
3. **Getting listed.** Built (build 1.0.332; Glenn, 31 Dec 2026: "Build it",
   with masters letting trainers in, any master reviewing, free allowed, the
   six categories): **Ask to list**, a master's **Trainers who may list**,
   **Send for review** once everything is ticked, **Take it back**, every
   master alerted, and the review on Settings › Business › **Program Store**
   (not Review Coach IQ, which is the Primary Master's alone) with the
   trainer's certificates, **Approve** or **Ask for changes** with a note,
   the trainer told by notification and email; **Take it off sale** and
   **Put it back on sale**. Approving keeps the reviewed copy (the words,
   pictures, price and the program's fingerprint): a change after that
   waits for **Send the changes for review**, so the store only ever shows
   what a master saw. A price of 0 is **Free**. And the store's switch
   (Glenn: "let's put the program store behind a master switch, allow
   trainers to add their programs to it for when it is enabled (when I open
   it), but program store is not visible anywhere publicly"): closed until
   the Primary Master opens it, and while closed its pictures go only to
   somebody signed in. Not yet: version numbers and *What's new* for buyers
   (with step 5), a changed price going back for review on its own.
4. **The store** to browse. Built (build 1.0.333; Glenn, 31 Dec 2026: "Start
   step 4"): Studio's kiosk shop as the template, a row of categories (All
   first, only those with programs) over a grid of tiles (square picture,
   name, author, level, weeks and days, price or Free), a search box, and
   the program's page, the same as the trainer's Preview. Only the copy a
   master approved: approval now keeps the program's facts (weeks, days,
   equipment, the first day) with the words, and a picture on sale stays
   until a newer one is approved. In Coach for anybody signed in, open or
   not (Templates › **Browse the Program Store**); on the client's /me a
   **Program Store** card only while the store is open. Not yet: Studio's
   members (step 6), buying (step 5).
5. **Buying and getting it**. Built (build 1.0.351; Glenn, 1 Jan 2027:
   "Start step 5"; the sale's tag "ord"; whose list: "Their own trainer, but
   what if we lose or change trainer? We need to be prepared for that";
   "Free now, paid ready"). On a client's /me: *Is this for you?* with each
   *Not for* line ticked, then a free program is theirs at once; a paid one
   is Studio's pay page (Stripe's card form, one PaymentIntent a sale, the
   receipt emailed by Stripe), finished from the page or Stripe's notice,
   and says **Buying opens soon** until Coach's keys are set. The sale
   (`coach_store_sales`, server/store-sales.js) is the buyer's, under their
   sign-in email; the copy goes in their trainer's list as the current
   program, as a master approved it (approval keeps every day and exercise,
   `coach_store_copies`), and the trainer is told. **Your store programs**
   on /me has **Get it again**: a fresh copy under whoever trains them now,
   free, once the copy is gone. A master refunds the whole sale with a
   reason (Settings › Program Store › **Sales**); the copy is hidden from the
   buyer. Not yet: Studio's members (step 6: someone with no trainer in
   Coach can't get one yet), disputes (`charge.dispute.*`), Apple Pay's
   domain registration, *What's new* for buyers when an author's update is
   approved, and the author's share (step 7).
6. **Studio's members**: the Studio prompt, so Studio's /me shows the store.
7. **Paying authors and ratings.**

Step 1 can start now: it needs nothing decided below but the fields.

## Coach's own Stripe account (Glenn's to set up)

Coach takes its own payments in a Stripe account of its own, not Studio's (Glenn, 31 Dec 2026: "Actually, lets just
set it up for coach itself. We would just have to transfer the same settings to Coach from Studio."). Coach's code
already expects that: its own `STRIPE_SECRET_KEY` and webhooks (README, Payouts). Stripe has no copy button between
accounts, so the settings are copied by hand, from Studio's account to Coach's, **in a sandbox (test mode) first**:

**Copied from Studio's account**
1. **Business details** (Settings → Business): the legal business, address, tax id, support email and phone.
2. **Public details and statement descriptor**: what a buyer sees on their card statement and receipt. For Coach,
   a short descriptor such as *TRAINABILITY COACH* rather than Studio's.
3. **Branding** (Settings → Branding): the icon, logo and the colours (Cerulean `#007BA7`), for receipts and
   Stripe's hosted pages.
4. **Bank account** for the business's payouts, and the payout schedule.
5. **Customer emails** (Settings → Customer emails): receipts for successful payments and refunds on, as Studio has.
6. **Payment methods**: cards, Apple Pay and Google Pay, as on Studio's. Coach's address, `trainabilitycoach.com`,
   is registered for Apple Pay and Google Pay by the app itself once step 5 is built (as Studio's does).
7. **Radar** rules and **tax** settings, if Studio's have any beyond the defaults.

**Coach's own, not Studio's**
8. **Connect** on, with **Global Payouts** (needs Treasury) for trainers outside Stripe's countries: authors' payout
   accounts are made here (Settings → Payouts in Coach). Connect's branding is the same as step 3.
9. **API keys**, set on Coach's host (never in chat): `STRIPE_SECRET_KEY` (`sk_test_…` in the sandbox) and, for step
   5, `STRIPE_PUBLISHABLE_KEY` (`pk_test_…`).
10. **Webhooks**, two endpoints, each with its own signing secret on the host:
    - `https://trainabilitycoach.com/api/stripe/webhook` → `STRIPE_WEBHOOK_SECRET`. Events: `account.updated` now;
      step 5 adds `payment_intent.succeeded`, `payment_intent.payment_failed`, `charge.refunded`,
      `charge.dispute.created` and `charge.dispute.closed` (Studio's list, less what Coach doesn't sell).
    - `https://trainabilitycoach.com/api/stripe/events` (an event destination, thin events) →
      `STRIPE_THIN_WEBHOOK_SECRET`: `v2.core.account[requirements].updated`,
      `v2.core.account[configuration.merchant].capability_status_updated`,
      `v2.core.account[configuration.recipient].capability_status_updated`.

Once the sandbox works end to end, the same is done in live mode, with live keys and live endpoints.

## Glenn's to decide

1. ~~Who buys~~: clients and members, primarily (decided, above).
2. ~~Selling to trainers~~: not for now (decided 31 Dec 2026). Step 5 sells to
   clients for themselves only; trainers are decided later, once clients buy.
3. ~~The author's share~~: each trainer has their own split with the business,
   **70% to the author by default** unless changed (decided 31 Dec 2026: "I
   think every trainer can have a set % split with the business, but let's set
   70% as the default for now, unless changed"). Set by a master on **Trainers
   who may list** (proposed). The Primary Master's own business's templates pay
   nobody: it keeps the whole sale.
4. ~~Who may list~~: trainers a master lets in (decided 31 Dec 2026).
5. ~~Who reviews~~: any master (decided 31 Dec 2026).
6. ~~Free listings~~: allowed (decided 31 Dec 2026): a price of $0 is free.
7. ~~Ratings~~: yes (decided 31 Dec 2026): stars and a line, only from a buyer
   who has logged at least 3 sessions of it, shown once a program has 3.
8. ~~Credentials~~: only with the certificate uploaded and in date
   (decided and built, build 1.0.331).
9. ~~The categories~~: the six, Strength, Muscle size, Fat loss and
   conditioning, Mobility, Sport, General fitness (decided 31 Dec 2026).
10. ~~Studio~~: Studio shows, Coach sells (decided 31 Dec 2026). Studio's /me
    gets a **Program Store** card (a Studio prompt, step 6) that opens Coach's
    store, where the member buys.
