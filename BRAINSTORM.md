# Brainstorm

Glenn's scratch space. Half-formed ideas, things to do later, questions to come
back to. Nothing here is a commitment and nothing here is agreed.

**Next up is a working queue.** Saying **"brainstorm"** means: read Next up and
work through it. Claude also checks at natural points — starting a session,
finishing a task — and says what it found first rather than silently starting.
Anything destructive or ambiguous gets confirmed before it happens.

**Ideas, Questions and Parked are left alone.** Move something into Next up
when it is ready, so a half-written thought at the bottom of the file never
turns into a commit.

Finished items move straight to [NEURALBRAIN.md](NEURALBRAIN.md#completed-brainstorm),
under **Completed brainstorm**, with a note on how they were done. Nothing
finished stays here.

---

## Next up

_Things actually ready to do._

- **Review Coach as it is, phase by phase, then build more.** (25 Dec 2026;
  Glenn: "I was designing Coach during my travels back in October, i want to
  get back into it and design it properly, but we have to go through it one
  by one again since i don't remember exactly everything that we did. Can we
  make phases and start reviewing the app as it is currently then slowly
  continue building more", then "Yes" to the phases below.) For each screen:
  screenshots as it is now (phone, and computer where it matters); what it
  does and how it came to be, from NEURALBRAIN, with Glenn's own words; then
  Glenn's call on each part (keep, change, remove). Changes are built and
  shown before moving on, one phase at a time.
  1. ~~**Getting in**~~: done 25 Dec 2026 (NEURALBRAIN, build 1.0.196).
  2. ~~**Getting around**~~: done 25 Dec 2026 (NEURALBRAIN, build 1.0.201).
  3. ~~**Clients**~~: done 25 Dec 2026 (NEURALBRAIN, build 1.0.203).
  4. ~~**Programs**~~: done 25 Dec 2026 (NEURALBRAIN, build 1.0.204).
  5. ~~**Billy and Messages**~~: done 25 Dec 2026 (NEURALBRAIN, build 1.0.205).
  6. ~~**The client's side**~~: done 26 Dec 2026 (NEURALBRAIN, build 1.0.206).
  7. ~~**Behind the scenes**~~: done 26 Dec 2026 (NEURALBRAIN, build 1.0.207).
  8. **Then build more**, chosen from Ideas (workout logging's progress is
     done: NEURALBRAIN, build 1.0.208; Billy checks a lift is done: build
     1.0.219; retest reminders is done: build 1.0.224; Oura is done: build
     1.0.225; still: Whoop, the Programs add-on) and whatever
     the review adds. (Face ID was asked for early and is done: build 1.0.198.)

- **Google Health, for Fitbit and Pixel Watch** (from the ideas scout of 28 Dec 2026, idea 6): built with WHOOP on 29 Dec 2026 (build 1.0.236) and hidden until Coach is released (build 1.0.237). Glenn's to do: a Google Cloud project. Then 100 users until Google verifies it, and a yearly security assessment of about $500 to $4,500 (https://developers.google.com/health/app-verification). See NEURALBRAIN, "Ideas scout batch".

## Found in testing

_Problems a test run turned up. Recorded, not yet fixed — move one into Next
up to have it done. Each says which run found it. Once fixed, it goes straight
to [NEURALBRAIN.md](NEURALBRAIN.md#test-run-fixes) under **Test Run Fixes**,
in that run's write-up._

## Ideas

_Not thought through yet._

- **Ideas scout, 2 Jan 2027** (weekly scheduled task; research and code reading only, nothing built or decided). Best
  first. Walked with Glenn one by one on 2 Jan 2027: each "Today" line checked against the code, Studio looked at
  first, a mock-up shown, and his ruling written under each as **Ruled**. None is built: each waits for "build it".
  **Coaching**
  1. *Bring in a program from a PDF, a photo or a spreadsheet* (trainers, above all
     ones moving from another app). A third way to start on New program: Billy
     reads the file, Coach IQ matches each exercise to the library, unsure ones
     say "Check this", and nothing is made until the trainer taps Add. Why:
     retyping old programs is the cost of switching (a judgement); Everfit
     already turns text or PDF programs into a plan
     (https://blog.everfit.io/everfit-vs-trainerize-vs-truecoach). Today: Billy
     reads a PDF but changes nothing (server/billy.js); New program has two ways
     to start (src/tabs/ProgramsTab.jsx). Equipment from photos has the same
     steps to copy. Size M. Studio has nothing like it (no programs).
     Mock-up: **Bring in a program** beside Build it with Coach IQ and Start from blank; choose the file (PDF, up to 6
     photos, .xlsx or .csv) and who it is for, **Read the program**; each day's exercises matched with sets, reps and
     weights, **Check this** on an unsure one (with what the file said), **Choose** on one not in the library, then
     **Add the program**. The file is read, never kept.
     **Ruled** (Glenn: "Part of the paid tier"): part of the paid Personal Trainer Assistant, as all AI is.
  2. *Billy drafts the message* (trainers). "Draft with Billy" in a client's
     conversation, and beside a name in Gone quiet on At a glance: a short
     message from their sessions, goal and new bests, in the box to edit; the
     trainer always sends. Why: trainers in Trainerize's 2026 survey name
     admin and communication among their top uses of AI
     (https://resources.trainerize.com/hubfs/2026%20State%20of%20the%20PT%20Industry%20Report%20by%20ABC%20Trainerize.pdf),
     and Everfit offers AI replies. Today: Billy can't message a client
     (server/billy.js, Hard rules), and Messages starts from an empty box
     (src/tabs/MessagesTab.jsx). Tracker readings stay out, as settled. Size M.
     Copy Studio's **Write it for me** (src/components/PhoneMessages.jsx, Billy calls: a pen beside the words, Billy
     drafts them from the person's records, "Check it before he calls"). Mock-up: a pen beside the message button on
     Gone quiet opens their conversation with the draft in the box; **Write it for me** above the box (**Write it
     again** after), a line under it saying what Billy drafted it from and that it goes only when you tap Send.
     **Ruled** (Glenn: "Yes, this is also part of the paid tier"): paid; Billy may read the last few messages of the
     conversation to draft. No label for clients (the trainer edits and sends it as their own, as Studio's Billy calls
     don't tell either), unless Glenn says otherwise.
  3. *A weekly check-in* (clients who train between sessions, and their
     trainer). A few taps on /me's Today on a day the trainer picks
     (energy, sleep, how the week went, a line of their own), and
     Check-ins to read on At a glance. Why: accountability, then check-ins and
     progress tracking, rank third and fourth among the challenges in the same
     Trainerize survey. Today: a client can send only sessions, habit ticks,
     goal words and messages (server/trainer-summary.js says check-ins don't
     exist). Consent: asked once on /me, saying what is kept and that the
     trainer sees it; they can skip or stop. No score and no advice from it.
     Size M. Studio has nothing like it (its "check in" is a visit; its Weekly check is a business report); "monthly
     check-ins" were only named as a possible later add-on in docs/STUDIO-PROMPTS.md.
     Mock-up: **Weekly check-in** on the client's Details (a switch, "Ask Sam how their week went", and the day);
     **Your week** on /me's Today (**Send to Alex**, **Skip this week**, "Only Alex sees your answers"); **Check-ins this
     week** on At a glance, with "Not yet" for those who haven't answered.
     **Ruled** (Glenn: "Should be added for every client now"): for every client, now, not kept for the add-on. Then,
     from his own idea ("if they are following a program, and we know what they did last week … we can focus the
     sample text better like, 'legs felt very sore after legs day on Sunday'"): **Your sessions this week**, one card a
     logged session named as in the program (*Day 1: Legs, Mon*), asking "The days after, were you sore?" (No, A
     little, Very) and, after A little or Very, **Where?** from the muscles that day worked; a planned day not logged is
     a line with **Log it now**; the week's single soreness question goes; the example in Anything else comes from
     their own week (*e.g. Legs were very sore after Legs on Monday*); At a glance shows each session's answer and how
     many planned sessions were logged. Kept in the weekly check-in, not asked the day after (Glenn: "Keep them in
     weekly"). **Never ask twice** (Glenn: "Let's just be smart about it and get the answer when we can and don't ask
     twice"; Coach asks nothing the day after a session, but the log's How they came in asks sleep, energy, soreness
     and stress): soreness after a session is taken from the next session's How they came in when that was within
     three days (that session left off the check-in's list; At a glance says *from how they came in on Thu*); sleep
     and energy aren't asked when a session that week answered them (the trainer sees the sessions' answers instead);
     the week overall and Anything else are always asked; anything skipped or not logged is asked. Check-in answers
     never fill a session log.
  4. *A new client's first questions* (trainers taking on a client). After Add
     a client, a link to a few questions on /me: their goal, days a week, where
     they train and with what, past injuries. The trainer confirms each answer
     before it fills Goal, Limitations or a program's steps. Why: the same facts
     are typed by the trainer today (a judgement on the time saved). Today: the
     trainer writes limitations and sets the goal (src/clients/Limitations.jsx,
     Goal.jsx). Consent: a line before the health question, which can be
     skipped; any "yes" says to ask a doctor, never a verdict. Size M.
     Studio has a PAR-Q, signed with its waiver (server/waiver-document.js PARQ_INTRO, PARQ_QUESTIONS, PARQ_YES_NOTE;
     server/documents.js: an amber "Answered yes to N health questions" on the record and Today until **Noted**, and a
     notice to the trainers). Mock-up: **Send the questions** after Add a client; **Before you start** on /me (goal,
     days a week, where, injuries, then the PAR-Q, skippable, with Studio's note after a yes, **Send to Alex**); on the
     record, each answer with its own button (**Set as goal**, **Add to limitations**, **Use in a program**, which
     opens Build it with Coach IQ with them chosen) and Studio's amber line.
     **Ruled** (Glenn: "Studio's PAR-Q only"): Studio's seven questions and its handling, copied as they are; not the
     PAR-Q+. A Trainability Studio client has already answered Studio's with their waiver: reading that instead of
     asking again would need a Studio route, to be asked about before touching Studio.
  **Devices**
  5. *Garmin* (clients with a Garmin watch and no ring). Workouts, heart rate
     and sleep, shown where Oura's are. Access: a web app can read it, no phone
     app needed. New applications reopened on 21 Oct 2026; a business applies
     and Garmin approves. The Starter level only sends data as it arrives, with
     no history, and is reported, not confirmed by Garmin, as free up to 1,000
     users
     (https://garminrumors.com/garmin-connect-developer-program-personal-starter-enterprise/,
     https://openwearables.io/blog/garmin-connect-developer-program-reopened.md).
     The form asks which AI services touch the data, and training AI on it is
     barred, so it stays out of Billy. Consent: on Garmin's own page, as Oura's.
     Today: three trackers in src/lib/trackers.js, only Oura offered;
     server/tracker-core.js reads on demand, so data that is sent needs a new
     way in and somewhere to keep it. Size L. Studio has no Garmin.
     Mock-up: Garmin beside Oura under Connect a tracker on /me; on the record as Oura's (sleep, resting heart rate,
     Body Battery, their own workouts), never given to Billy.
     **Ruled** (Glenn: "Let's do it"): apply now; build once Garmin approves, and offer it after release (only Oura
     until then). Garmin's own page (developer.garmin.com/gc-developer-program/overview): **Personal** is for one's own
     data only, so Coach needs **Business, Starter** (push only, no history, "Limited" users), asked for on
     garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess; Enterprise (pull, a month or more of history,
     unlimited users) is for later. Every field was answered for Glenn in the session (Coaching & Training Programs;
     Personal Training & Coaching; Activity and Health APIs; 0-100 users; the overview, business model and third
     parties: GoDaddy and Trainability Studio, no AI). The return address will be /api/garmin/callback, as every
     tracker's. **Glenn's to do**: send the form (the company's details are his); tell Claude when Garmin answers.
     The privacy policy (trnblt.com/privacy, where Coach's /privacy goes) was rewritten for it: section 7 now covers
     Oura and Garmin, says Billy is never given tracker data (the old text still said Oura readings went to
     Anthropic), names Studio, and says Garmin's data is stored while connected and deleted on disconnect. Glenn put
     it live (Effective Date 1/2/2027), checked word for word. Optional, his: a line at the end of section 4's "AI and
     voice providers", "Billy is never given health tracker data (see section 7)."
     **Two trackers at once, built with Garmin** (Glenn, 2 Jan 2027: "What if the user decides to connect multiple
     devices (example oura and garmin) … One wins over the other? an average?"; shown the mock-up: "Yes, add it to the
     Garmin idea"). Today a client has one tracker at a time: connecting another forgets the first (server/trackers.js,
     build 1.0.236); that stays until this is built. Never an average: each maker's score is its own sum (Readiness,
     Recovery, Body Battery), and even HRV is taken at different times of the night, so a mean means nothing and moves
     whenever one device misses a night. Instead, several stay connected and each kind of reading comes from one:
     **Mornings from** (readiness, sleep, resting heart rate; by default the first connected, usually the ring worn at
     night) and **Workouts from** (their own workouts and heart rate in a session; by default a watch, since a ring's
     heart rate while lifting is its weakest reading), two of Coach's own pickers under **Which to use** in **Your
     trackers** on /me, each device listed with **Disconnect**. If the chosen one has nothing for a day or a session,
     the other fills in, labelled. Every reading says where it came from (a small **from Oura** / **from Garmin** tag on
     the record, which is headed *Health trackers, Oura and Garmin*). A workout both recorded (the same times) shows
     once, with *Also on Oura*, never counted twice. A trend gets a dashed mark where its source changed (*Garmin from
     Jan 3*), so a jump there isn't read as progress. Studio has no trackers to copy.
  **Staying relevant**
  6. *A workout saved with no signal* (/me and the session log). End workout in a
     basement gym keeps the session on the phone, says "Saved on this phone,
     sends when you're back", and sends it once by itself. Why: in 164 critical
     reviews of ten coaching apps, crashes, freezes and lost work were the top
     complaint, 35% (https://coachway.io/articles/what-clients-say-about-coaching-apps/,
     by a competitor, so a pointer only). Today: the log is kept as typed for a
     day, but saving shows an error until they try again
     (src/programs/LogSession.jsx, src/lib/log-drafts.js), and the bar says it
     "won't go through" (src/me/MeParts.jsx). Each log needs its own mark so it
     is never saved twice. Size M. Copy Studio's offline check-in screen (server/kiosk-offline.js: kept on the kiosk
     with its own time, sent when back online, each checked again as it arrives). Mock-up: **Saved on this phone** on
     the summary; the bar says a logged session is kept on the phone and sent when the connection is back; a grey
     **Waiting to send** card where the Workout on-going card sits, with **Try now**; "Day 1: Legs sent to Alex" when
     it goes.
     **Ruled** (Glenn: "Only the saving"): Coach doesn't open with no signal; public/push-sw.js keeps no pages, so
     updates are never held back.
  7. *Chair stand, for older clients* (the Tests tab, and Coach IQ). A new group,
     Everyday strength, starting with the 30-second chair stand, with retest
     reminders like the others; balance could follow. Why: ACSM authors wrote in
     Oct 2026 that exercise for people on weight-loss medicines should aim at
     function, such as stairs and getting off the floor
     (https://acsm.org/hot-topic-three-years-later-obesity-medications-have-changed-has-the-exercise-profession/);
     CDC's sheet gives below-average counts for ages 60 to 94
     (https://www.nj.gov/humanservices/doas/forms/STEADI-Assessment-30Sec-508.pdf).
     Today: eight tests, all heart and lungs or strength, none for everyday
     movement (src/lib/fitness-tests.js), though Coach IQ already knows falls
     risk. Size S. Studio has nothing like it. Mock-up: **Everyday strength** in Which test?, CDC's steps and the count
     of full stands (needing their arms counts as 0), the result with **Below average for their age** and CDC's
     figure for their age and sex; under 60, the count alone. CDC's figures to be checked against the sheet when built.
     **Ruled** (Glenn: "Only below average for their age"): no word of fall risk, which is left to a doctor.

- **The Program Store, and templates shared across the system.** (31 Dec 2026; Glenn: "In the future, we can submit
  the template as a system-wide template, let's make sure we keep the history of it (who made it)", then "We are not
  going to build this now, but we can have the setting for it, templates are the programs we can publish to the
  program store (program marketplace)".) Templates already keep who made them, what they came from and the first in
  their line. The plan is docs/PROGRAM-STORE.md (31 Dec 2026), with its mock-up: clients and members buy (Glenn:
  "Clowns and members primarily", "that was an autocorrect, I meant Clients"); step 1, each template's **Store
  listing**, is built (build 1.0.329), and step 2, the author's **Store profile** (build 1.0.330); steps 3–7 and
  the plan's questions wait for Glenn.

- **Workout logging, phases 2 to 4.** (3 Dec 2026; Glenn: "Let's plan how
  we can log a workout … The log should help with modifying the next
  workout, use progressive overloading, and think of any methods on how to
  improve the next workout, the safety and whatever needed to reach their
  goals. On Studio, we are going to add a way to add "numbers" (example
  barbel squats pr 230 lbs) and hopefully we can reuse that here", then
  "Start with phase 1"; phase 1, the fuller log, is built: NEURALBRAIN,
  build 1.0.178; phase 2's Next time, build 1.0.180; phase 3, build 1.0.181.) Glenn's answers to the plan's questions: effort is rated
  **for the whole session** (1 to 10), not set by set; **the trainer
  accepts** Coach IQ's next time, the program never changes by itself;
  **any pain stops that exercise progressing, and 4 or more, or pain twice
  in a row, tells the trainer** and offers to add it to Limitations (the
  trainer confirms); Studio's numbers are **entered by the client's
  trainer**.
  - **Phase 2**: built (Next time, NEURALBRAIN, build 1.0.180; progress,
    the next block and session times, build 1.0.208).
  - **Phase 3, clients log too**: built (NEURALBRAIN, build 1.0.181);
    Studio's half waits on prompt 8 in docs/STUDIO-PROMPTS.md.
  - **Phase 4, numbers shared with Studio**: Studio's session numbers
    come into Coach, read-only (NEURALBRAIN, build 1.0.182; prompt 7
    replaced). Not decided: whether sets logged in Coach go back to
    Studio.
  - Heart rate for the session: from Oura, built (NEURALBRAIN, build
    1.0.225); from Whoop, the health trackers idea below.
- **Apple Health, the Apple Watch and the Hume Band.** (29 Dec 2026; Glenn:
  "Another device we can connect with is Hume band, get values like we get
  from th Oura? Is that possible?", then "What about connection to apple
  health or apple watch?", and "Yes, add them to Ideas".) None has a web API
  like Oura's. Hume Health has no public API or SDK (its app's own export is
  "Coming Soon"; the "Hume" API online is Hume AI, another company); the
  Hume app only copies steps, heart rate, sleep and active energy to Apple
  Health or Health Connect, not its own scores. Apple keeps Apple Health on
  the iPhone, readable only by an installed app, never by a web page. The
  ways in:
  1. **A Coach phone app**: the client's page (/me) wrapped in an app shell
     (Capacitor) with a reader for Apple Health on iPhone and Health Connect
     on Android, sending readings to Coach's server as Oura's arrive. One app
     opens every device that writes to them (Apple Watch, Hume, Garmin,
     Withings, Samsung, Pixel Watch). Costs: an Apple developer account
     (about $99 a year), Google Play ($25 once), App Store review (strict on
     health data: a privacy policy, data used only as stated), upkeep as the
     stores' rules change. The shell and reader can be built in this repo;
     publishing needs Glenn's Mac with Xcode and his store accounts.
  2. **An iPhone Shortcut**: no app; a Shortcut from Coach that each morning
     reads last night's sleep, resting heart rate, HRV and workouts from
     Apple Health and sends them to Coach. Works today, but each client sets
     it up, iOS may ask before it runs, and it stops quietly if turned off. A
     trial, with Glenn as the client, to see which numbers earn their place.
  3. **Uploading the Health app's export**: history once, not daily; little
     use for readiness.
  Suggested: try 2 with Glenn, then decide on 1 by how many clients wear a
  watch or band. Hume alone becomes Oura-like only if Hume publishes an API.
  Sources: sahha.ai/integrations/hume-health, humehealth.com (Apple Health
  article), sensorbio.com (Hume comparison), wearableindex.com/devices/hume-band,
  datareportcard.com/companies/hume-health, longspan.health/support/health-data.

- **Add-ons, starting with Programs.** (20 Oct 2026; Glenn: "I want to offer a paid
  subscription service to our members on Studio (members that goes to our
  gym). This monthly subscription allows them to receive up to 2 programs a
  month created on Coach. The trainers that creates these programs are either
  part of the Team on Studio or an online trainer. The trainer can use Coach
  IQ to create a program but needs to be verified by them before they send
  it.", then: "Can we call these subscriptions “add-on” services? Is this
  something we tack on a bill for one amount to Studio clients or
  separate?", and "Yes, update them") The plan talked through with Glenn, in
  two phases:
  - **Add-ons**: monthly services bought on top of a membership or training,
    by gym members and personal-training clients alike; **Programs** (2 a
    month) is the first, others may follow (nutrition, check-ins).
  - **Studio sells and bills them, each on its own**, copying its own
    memberships' billing (a monthly charge on the card it keeps, retries at
    3, 5 and 7 days, cancelling at the end of the paid month). Not folded into
    another bill: the CRM bills most memberships (adding to its bill means
    writing to the CRM), training clients have no monthly bill (they buy
    packages), and a failed add-on must never touch a membership or a session
    balance. **One charge where Studio bills both**: where it sells the
    membership itself, the add-on goes on the membership's day as one
    payment, the receipt listing each. **Your plans** on /me shows the
    membership and the add-ons together, so it reads as one account. Coach
    never touches money.
  - **A member asks; nobody is assigned.** *Request a program* on Studio's /me,
    one question at a time, asking what Coach's steps ask (focus, anything
    else, days a week, minutes, where they train and with what, anything the
    trainer should know, a trainer they'd like). Each request uses one of the
    month's two. Requests wait in a **queue in Coach**; a trainer takes one,
    and Coach IQ builds from the member's answers (`build`, with the steps
    filled in), which the trainer then works on.
  - **The trainer verifies before it can go**: *I've reviewed this program*,
    not offered while Coach IQ has a point to stop at, recording who and when;
    the member sees *Reviewed by Alex*. The Primary Master could check an
    online trainer's first few.
  - **Delivered on Studio's /me**, a new Programs tab, with a text or email
    when it is ready; the same route carries any program a team trainer sends
    to a client they train in Studio.
  - **Two kinds of trainer, one queue**: team trainers by their Studio sign-in;
    online trainers by their Coach accounts, seeing only what a request
    carries. Paid a fee per approved program: team trainers on Studio's
    balance ledger; online trainers settled by hand until phase two pays them
    through Stripe Connect.
  - **Phase one** is team trainers only; **phase two** online trainers and
    their payouts.
  - **Studio's half first**, asked for in six prompts Glenn gives to a Studio
    session, in order: [docs/STUDIO-PROMPTS.md](docs/STUDIO-PROMPTS.md) (a
    key for Coach to call Studio, add-ons with Programs first, requests and the queue,
    programs on /me, paying the trainer, later paying online trainers).
    Coach's half after each: the queue, taking a request into the steps, the
    approval, sending to Studio.


## Questions

_To decide before building._

- **Who joins the pool of trainers who verify Programs add-on requests**
  (20 Oct 2026; Glenn: "I need to decide who can join this pool of trainers
  that can verify programs"). Glenn's to decide before Studio's prompt 3 (a
  per-trainer setting, kept by a master) is given. To settle: who may join
  (any team trainer or only some; for online trainers, a certification,
  insurance, experience?); how they are let in (switched on by a master,
  perhaps after a trial program or two Glenn reviews); how quality is kept
  (the Primary Master checking their first few; taken out of the pool for
  late programs or complaints); and what they may write for (beginners only
  at first? nobody with limitations until proven?). Also on hold until then:
  rewriting prompt 6 around Stripe's Global Payouts, which can pay
  individuals in the Philippines in PHP by wire with an email and a name
  (Connect can't, the Philippines not being a Stripe account country);
  monthly batches, a W-8BEN from each, and which Stripe balance pays.

- **The Programs add-on: Glenn's to decide** (20 Oct 2026, from the
  plan in Ideas). The price, and who sets it (a master, as the business's own
  plans?). The two programs: by billing month or calendar month, and do
  unused ones expire? The turnaround promised (3 working days?). Does a member
  pick their trainer, or the queue decide? The trainer's fee per program, and
  whether it differs for online trainers. A program not delivered in time: a
  refund, or the request given back? Studio's prompts ask most of these again
  where they are built.

- **Studio 2's old measurements (`Measurements_T`): remind Glenn when he is
  on his Mac.** (19 Oct 2026; Glenn: "remind me again later, I'm on cloud
  right now") He wants to see what the old app kept, matched to today's
  clients through Studio's `migrated_ids`, shown only, nothing written. A
  cloud session can't read live (no credentials, and it was refused), and
  Studio's migration never read this table (not in docs/OLD-SCHEMA.md). On
  the Mac, read-only: in Studio 2's data database `SHOW COLUMNS FROM
  Measurements_T;`, `SELECT COUNT(*) FROM Measurements_T;`, `SELECT * FROM
  Measurements_T ORDER BY 1 DESC LIMIT 20;` and the whole table as a CSV; in
  Studio's database `SELECT old_id, new_id, kind FROM migrated_ids;` as a
  CSV. With those files: what it measured and in what units, how many rows,
  clients and days, how many match a client today and which don't, and how
  each would map onto Coach's measurements. Then Glenn decides on an import.

- **Should Studio trust the address Coach forwards?** Studio limits failed
  sign-ins per IP address as well as per email. Every request relayed through
  Coach arrives from Coach's server, so that per-IP budget is shared by
  everybody signing in to Coach. Fine at today's numbers. The fix is for Studio
  to trust `X-Forwarded-For` from Coach alone (a shared secret on the relay),
  which is a Studio change — worth deciding before Coach has many users.

## Parked

_Deliberately not doing, and why — so it doesn't get re-litigated._

- **Your year.** (30 Dec 2026) A whole-year page like other apps' year-in-review (total lifted, best month, muscles, most improved, heaviest, most logged, equipment). Glenn: "wait with the Your year since we haven't released it yet." The same numbers for the last 6 months are already on the client's page and At a glance (Your lifting, build 1.0.263); a year is `liftingOf` with twelve months. No "Top 10%" comparison with other people: privacy, and too few people to mean much.

- **Coach under Studio's domain at `/coach`.** (16 Oct 2026) The first plan,
  which would have shared Studio's session cookie for free. Set aside when
  Glenn chose a separate repository ("can we use a different repo?"), and
  Coach got its own GoDaddy app and domain, trainabilitycoach.com. The relay
  in `server/index.js` replaced it.
