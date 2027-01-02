# Changelog

What changed from one release to the next, for the people who use the app. The
version is under the logo on the sign-in screen and at the foot of your
account menu; the details of any change are in `NEURALBRAIN.md`.

## 1.0 Caesious

The first version of Trainability Coach, live at trainabilitycoach.com.

- 1.0.423: Cable attachments (rope, straight bar, lat bar, V-bar, handles, ankle strap, MAG grip), hip and mini bands, long loop and tube bands, the EZ curl bar and plates, straps and belts, weighted vests, sandbags, ankle weights, slam, Bosu, mini and massage balls, and small kit such as balance pads, yoga blocks, parallettes, maces, clubs, cones and hurdles are known by name.

- 1.0.422: Equipment photos are sent at full detail again (1600 px).

- 1.0.421: Equipment from photos, lift check, a program from a file and a credential's proof work again with the host's Claude model; Claude's failures are said in Coach's words.

- 1.0.420: Equipment from photos sends smaller photos, so the server doesn't stop while Claude reads them.

- 1.0.419: Equipment from photos no longer fails with a 502 on several photos: the page waits for the answer instead of holding the request open.

- 1.0.418: Garmin watches can be connected, beside Oura rings.

- 1.0.417: The old Oura-only address for Studio is retired; Studio asks the one for any device.

- 1.0.416: For Studio: one tracker answer for a session, whatever the device, with the heart rate so far while it is on.

- 1.0.415: Two trackers at once: both stay connected, and the client chooses which their mornings and their workouts come from; every reading says where it came from.

- 1.0.414: System health shows Garmin: whether its keys and push token are set, and when it last sent something.

- 1.0.413: Garmin watches: built and tested (connect with Garmin's sign-in, what the watch sends kept while connected). Not offered yet: Oura only until release.

- 1.0.412: Write it for me: Billy drafts a message to a client in Messages, and from Gone quiet, for the trainer to check and send (paid tier).

- 1.0.411: Bring in a program: a third way to start a new program, from a PDF, photos or a spreadsheet, with each exercise matched to the library and checked before anything is made.

- 1.0.410: A weekly check-in: on a day the trainer picks, the client's page asks how sore each session left them, energy, sleep and the week overall, asking nothing a session already answered; Check-ins this week on At a glance.

- 1.0.409: Studio 2's other trainers' programs: old exercise names with a stray space no longer stop them being brought in.

- 1.0.408: The sign-in screen's drawings: on Safari the Coach IQ card no longer stays in the middle, empty, over the others.

- 1.0.407: A new client's first questions: their goal, week, where they train, injuries and Studio's health questions (PAR-Q), answered on their page, each answer with its own button on the record, and a yes on At a glance until Noted.

- 1.0.406: A session saved with no signal is kept on the phone and sent by itself when the connection is back, once.

- 1.0.405: The 30-second chair stand, in a new Everyday strength group of fitness tests, with CDC's below-average counts for ages 60 to 94.

- The Workout on-going card sits just above the bottom bar and as wide, or beside the bar when it stands up at the right, never over it.

- Studio 2 programs brought in before they were dated are dated once, from their descriptions. The import's summary line counts sessions and measurements too.

- A 1RM now: after time without a lift the 1RM is taken down (90% from 3 weeks, 85% from 3 months, 80% from 6, too old past a year), their last 8 weeks of sets raise it, and percentages, Next time, the level and Billy use it. Fitness tests and the Load box say so.

- Studio 2 import: each client's logged sessions come with their programs (sets, weights, times, notes, who logged them), and every imported program is dated the day it was made in Studio 2. Past dates from another year show the year.

- Installation: a Studio 2 import that stops part way carries on where it stopped when tried again, with nothing brought in twice. Settings are kept in a wider column, so the import's record of who is done fits on MySQL.

- Measurements: Forearm, left and right. Installation: clients' body measurements from Studio 2 come in with their programs, and your own onto your record.

- Installation: client and other trainers' programs from Studio 2 keep each exercise's weight, in pounds.

- Installation: the other trainers' programs from Studio 2 come onto your own record, each saying who made it, and the old Program Store's listings become templates with their listing filled in (about, category, level, price), not on sale.

- Installation: bring in the programs you made for your clients in Studio 2, from a file made on your own computer, each matched to the client it was for (archived clients too), with 5 new exercises and more names in the library.

- Share my workout closes once you choose something on the phone's share sheet; Cancel keeps it open.

- Installation › Your programs from Studio 2 (Primary Master): brings Glenn's 29 programs from the old app onto his own record once, every exercise linked to the library, which gains 30 exercises and alternative names on 71. A program with long day names no longer runs wider than the phone.

- On your own record, every logged session can be deleted, from Coach or from your own page. Renaming a program or a day renames the sessions already logged on it.

- A workout an Oura ring, WHOOP or Fitbit recorded at the same time as a session now shows on that session. Workouts that aren't sessions can be logged with Log it as a session, with the day and times filled in.

- Personal accounts, for someone who trains themselves: chosen at sign-up (I'm a trainer / I train myself) or by an invitation. Their own programs, logging and progress, with no clients, templates, Payouts, Store profile or Trainability link.

- New accounts: the Primary Master can close sign-up on Installation. Invitations by email (Settings › Invitations) still make an account, a trainer's or a personal one; masters send them, and trainers too when Installation allows it.

- Share my workout: the Square picture is square on an iPad, no longer stretched tall.

- How was set 1?: before the next set, Too heavy, Just right or Could do more. Just right fills the set with no number pad; the others fill in Coach IQ's step down or up. The trainer sees each answer, and next time's weight follows them.

- Different equipment is no longer a change to choose: other equipment is logged as a swap to the exercise done.

- A swapped exercise shows its planned name struck through, with the one done after it, on the log and the number pad.

- With the side rail, the on-going workout's card sits at the foot of the screen, level with the rail.

- Share my workout: after a workout on your own page, a selfie with the workout written over it (the numbers, each exercise, a new best, the goal), as a Story or a Square, shared to any app or saved.

- The log is dimmed more behind the number pad, so the pad stands out.

- Opening the number pad scrolls the exercise's card to the top when there is room, or just enough to show the set above the pad.

- Plates remembers how you loaded each weight (such as 45 + 10 + 10 for 175 lb) and shows it the next time.

- When the number pad closes, the set's boxes glow, so it is easy to see where the numbers went.

- A goal with a date for each client: in their own words, measured by you (a lift, a time or distance, body weight or sessions a week), with a bar, On track or Behind, a suggested weight when they log the lift, and Time to look back on the day. Studio's trainer summary reads it.

- Studio's Coach card can show your own training: your program and week, workouts this week, the next one to log (opening it ready on your own page) and a few lines of progress.

- For Trainability Studio: a trainer's summary of what is waiting for them in Coach (messages to answer, programs ending or ended, clients with no program, habits slipping), which Studio shows on its Coach card; its links open Coach's Clients page filtered to that list. And /link/studio, where Studio's Connect Coach button starts linking in one step.
- Checking a lift no longer sticks on "Opening the video…" on an iPhone; if a phone can't open the video it now says so after 20 seconds.
- Every line on a client's Timeline now says what it was about: a fitness test names the exercise and gives its result ("1RM · Barbell back squat", "1RM 185 lb · Lifted once"), a program its aim and days, measurements how many were taken.
- On a client's page, programs start folded, earlier ones showing just their name; Log next on Today opens Start the workout straight away.

- A client's page has a Programs tab (their programs, then their sessions). Today is now a short summary: their next session with you, the day to log next, the last session, food and progress.

- Every tab band is grey now, a client's record, Review and the log box too; the bottom bar is the one coloured row.

- The Programs · Templates tabs and a program's day tabs are grey, Studio's second tab look.

- On a client's page, Progress, Food and Sessions each have a title at the top, as the Programs page does.

- On a client's page, each program folds shut to its name, the log button, the days and the day's minutes and sets; tap that line to see the exercises.

- On a client's page, a program's day tabs are grey (Studio's second tab look), and *Log this session* is at the top right of the program.

- *Back to Studio* on a client page is now the first row of the account menu, like *Back to Coach*, instead of a link in the header.

- Opening Coach from Studio now takes Studio's look every time, from the first moment, and still gets in if Studio is slow. Name, email and phone come from Studio only the first time.

- A trainer who is also a Studio member now sees their own training from Coach (programs, habits, targets) on their Studio member page, and Open your program opens their own page in Coach.

- Fixed: on an iPhone Duo folded shut, in the Home Screen app, pages sometimes stopped scrolling (often after saving an edit).

- A client's page (/me) now looks like the rest of Coach, in the same rounded panel, with a bar at the bottom: Today, Progress, Food and Sessions. Its account menu has Settings, as Studio's does, with their profile, Face ID, Notifications and Accessibility.

- *Back to Coach* is now the first row of the account menu on a client page (/me) whenever you're signed in to Coach in the same browser, as Studio's *Back to Studio*. It replaces the link at the top of your own training page.

- A program's store page no longer gives its first day away. *A look inside* shows each day's name, minutes and how many exercises, one line for a taste (the author's own *A taste of it*, or Coach's from the first exercise), and the rest once you have it.

- The Program Store, step 5: clients get a program on their page, after *Is this for you?*. A free one is theirs at once, in their trainer's list as the current program, exactly as a master approved it; the trainer is told. *Your store programs* keeps what they got, with *Get it again* after a change of trainer. Paid programs are ready behind Coach's Stripe keys (*Buying opens soon* until then), and masters see every sale and refund one with a reason.

- The rest chime plays the way Billy's voice does on an iPhone, with nothing else of the page's sound running at the time. Turning the bell on plays it once, to check you hear it.

- Every change to a program is kept in its **History** (⋯ → History), with who made it, where it came from and an optional **Why?** written in the edit box. From the third timed session of a day, the workout's summary compares its time with the plan and offers **Plan N min** or **Take off N sets**, kept in History with the reason.

- The rest timer's chime plays as a short sound through the phone's media player, as Billy's voice does, so an iPhone on silent plays it too.
- The session log has its own number pad: tapping a set's reps, time or weight opens a panel with the number in large type, what is known about the set (last time, best, Coach IQ, earlier today, the plan) to tap and use, and Next through the set and its superset. The phone's keyboard no longer comes up and nothing jumps.
- A program's page is calmer (1.0.334, 1.0.335): **Edit** and a ⋯ sit at the top right of the program, as on a day; sending, printing, making it current, hiding it and the copies are under the ⋯.

- Program Store to browse (1.0.333): the programs on sale as tiles, by category and searched, each with its page, as a master approved it. In Coach from Templates, Browse the Program Store; on a client's page once the store is open.

- Program Store, getting listed (1.0.332): a master lets a trainer list, the trainer sends a template's listing for review, any master approves it or asks for changes, and the trainer is told; take it off sale and put it back; free listings. The store stays closed, and out of sight to anybody outside Coach, until the Primary Master opens it under Settings, Program Store.

- Store profile credentials need their proof: each is shown on the Program Store only once its certificate is uploaded (a PDF or photo, Billy reads the expiry date), and while in date; trainers are emailed 30 and 7 days before and on the day. **Business alerts** come to Coach: the Primary Master is told once, by email and in their notifications (and push, under Business alerts), when a trainer's credential runs out. New table `coach_store_credentials`; the files are in the files folder under `store-credentials/`, never served publicly. The reminders run on start and every 6 hours.

- Program Store, step 2: the author's **Store profile** (Settings, or Your store profile under a template's Store listing): photo, name on the store, title, a bio up to 300 characters with Billy's Summarize your bio, credentials, years coaching, where they coach and a website, shown on every listing's preview as Designed by. New table `coach_store_profiles`, made on start; photos are files in the files folder under `store/`.

- Program Store, step 1: each template has a **Store listing** (one line, a cover with its square for the tiles, up to five more pictures, about, who it's for and not for, what to expect, questions, price, category and tags), the program's own facts filled in, what is still to do, and **Preview** of the page clients and members will see. Nothing is sold yet. New column `coach_programs.store_listing`, added on start; pictures are files in the files folder under `store/`. The **Publish on the Program Store** switch is gone.

- Coach IQ's Planning over time: a light week is about half for somebody worn down, about 80% for somebody recovering well (the open point settled), read into the app once as a draft to approve.

- Review Coach IQ: **Principles waiting for you** at the top, each topic a tap away with the points to decide counted; a count on the Principles tab, **Next waiting** under a topic, and a Follow up line on Home for the Primary Master.

- Coach IQ's principles: research first, the gym floor second. What coaches do that research hasn't shown is kept in each topic's last section, **From the gym floor**; Books sorts what it reads that way, and Billy goes with the research where they differ.

- Review Coach IQ → Books: **Read web pages**, links to articles (a blog's front page brings its articles, up to 40 pages) read into the principles like a book. Public pages only. New column `coach_iq_books.links`, added on start.
- Coach IQ's principles: what the TrainHeroic blog adds (RPE, effort by kind of set and through a block, the week's work changed by 10% at most, jumps, fastest first, legs over two or three days, swaps, and a new topic, Warming up before a session), read into the app once as drafts to approve, with one open point on how light a light week is.

- Notifications: a device keeps what it was turned off for, so a kind added later (such as Program changes clients ask for) reaches devices already turned on, without ticking it. New column `coach_push_subscriptions.kinds_off`, added on start.

- A client's record: each logged session has **Summary**, the same Workout done screen the client sees, with the comparison with earlier sessions and the tracker's heart rate.

- Coach IQ's Next time, the 1RM, Progress and Lifting no longer read a body-weight set's added weight (a belt or vest) as the weight lifted: at body weight, reps go up, then the harder version.

- Program designer on a wide screen: Coach IQ's Next exercise panel follows the scroll just under the day tabs, not 48px below them.

- Program designer: an open padlock on the line between two exercises makes them a superset in one tap; between two linked ones a closed padlock splits them.

- The load calculator on a lift that isn't a barbell is one number with +1 to +55 (and minus) steps.

- Logging: each set is just its number, bold in the exercise's colour (W for a warm-up), so the boxes are wider.

- Workout done compares with the same workout's last sessions (time, sets, reps, lifted) and each exercise with its last time; the next session's first set starts from how the last ones went (up after every set at the top, the same after a miss).

- On a client's own page, each of Your sessions opens its Workout done summary (with a chevron on the row).

- Workout done: time, exercises and sets against the plan, such as 2 of 6 exercises done and 5 of 15 sets completed.

- Workout done: only the tracker's numbers for the workout itself; that morning's readiness is no longer shown.

- Workout done: its heading is larger and centred.

- Ending a workout shows Workout done: its time, exercises, sets and weight lifted, each exercise, and, with a ring or watch connected, the heart rate over it and that morning's readiness. Done goes back.

- Logging a session: Change something (was Something was changed) opens in a box, with Make this a permanent change. A trainer's own goes on the program when the log is saved; a client's is sent to the trainer, under Needs you now and on the program, to Approve, Change it or Dismiss. A new notification, Program changes clients ask for.

- Logging a session: Warm-up is a button beside Add a set, which is the wider of the two.

- Logging a session: once an exercise or group has its planned sets, a Next link closes it and opens the next one, scrolled to its top.

- Logging a session: opening an exercise or a group no longer brings up the keyboard.

- Start workout reminds you to weigh the client when they have no weight in Measurements or the last is over a week old, and saves the weight typed there.

- A set at body weight keeps the client's latest body weight from Measurements with it, for reference: "10 at body weight (180 lb) + 25 lb".

- Logging a session: the first set starts at the plan's reps when the plan gives one number, and a set can be at body weight (BW), with anything added, from Plates.

- Logging a session: Plates on every exercise's weight box, and the quick reps behind a circled r button beside it.

- Logging a session: tap the word reps in a set for the common numbers, and a new set starts with the last set's reps and weight.

- Program templates: Save as a template on any program, a Templates tab with New template, Use for a client kept in step with the template or as a copy, the template's changes offered with Coach IQ's check, each template's history, and a Publish on the Program Store setting for the store to come.

- A client's current program: Make it current on a program, Hide from the client, and a setting for clients to see only their current program. Their page shows the current one first and the rest under Earlier programs.

- In the log, How you came in is open on the Session tab, no longer folded.

- Start the workout? shows this morning's reading from a connected tracker, and asks How you came in (optional).

- A program's day tabs show only the day's name; its Coach IQ points are inside the day.

- Log this session sits at the top of a program day, beside Edit. Resume workout (was Go back to it) now works for a workout started on your own page, whose card shows in the app too.

- In the log, an exercise's number and name share a line, with its plan under them and the tick as tall as both.

- In the log, a superset or giant set is one card, with a block for each set.

- The plan's reps hint in a set's box (such as 6–12) is no longer cut off on a phone.

- In a superset or giant set, Add a set adds a set to the others in it too.

- In the log, each exercise or superset has its own colour down its side and on its number.

- In the log, an exercise's note, changes, pain and Check with Billy are under its ⋯, and one exercise (or superset) is open at a time; tap anywhere on its row to open it.

- The workout clock and End workout stay at the foot of the screen on every tab of the log.

- On an iPhone, date and time boxes keep to their width (the log's Started no longer runs under Finished).

- The log is in three tabs, Session, Exercises and How it went; a workout opens on Exercises.

- The log's how-to is behind an (i) beside its title.

- Start workout counts down 3, 2, 1 inside growing rings before the log opens.

- A client's page shows a program's days on a band of tabs, as the program page does, each with its length and its sets in all.

- Another name, when adding an exercise, picks one of its other names for the program.

- Exercises are listed by their proper name, with their everyday names under it. A program shows the name you typed for each exercise (type "skull crush" and it says Skull crusher), and Details can change it.

- Swap's choices open over the list, as a dropdown, instead of pushing the day down; tap one to use it.

- A day can be Not specified, so Coach IQ suggests from every kind of movement. Unlink is now an icon button beside the bin, and Swap is the size of the app's other links.

- Unlink takes an exercise out of its superset or giant set in one tap; the rest stay together.

- On At a glance, tapping your program under Your training opens the program itself, not your record.

- Moving an exercise within a superset or a giant set keeps it in the set (moved to the top, it becomes the set's first, not a superset with the exercise above).

- The grip for moving a row is bigger, in a grey square; held, the row lifts with a blue edge and a shadow, and no text is selected while it moves.

- Logging a session as it happens: Start the workout? (with when it should end, Mark it done, and It was on another day); every exercise starts empty, with Add a set; ticks that colour themselves (green all sets, orange some, red done as another); the workout's clock with the rest timer, folding small; End workout; and a Workout on-going card on every page back to the log.

- Make an exercise your own from the program's Add an exercise box when the search finds nothing. Coach IQ asks before saving one the library seems to have (Use the library's, or Mine is different). On Suggestions the Primary Master can also link one to a library exercise or say it isn't for the library, and the trainer is told.

- Editing a day: Add an exercise, Add a warm-up and Add a cool-down on one row where they fit; on a phone, Add an exercise is full width with the other two sharing the row below. Add a warm-up and Add a cool-down are buttons now, not links.
- Editing a day: Coach IQ's Equipment dropdown ticks only what you tap (it ticked them all), Coach IQ's Add opens the exercise's box to set sets, reps and rest before it goes on, Add an exercise is the main button under a line, and Log this session is hidden while you edit.
- Your lifting: what a client lifted in the last 6 months, by month and muscle, their most improved lifts, heaviest lift, most logged exercise and equipment, at the top of their page and on their Programs tab. Your own month is a line in Your training on At a glance. Build 1.0.263.
- From Studio: a member's page now takes how Studio looks for them each time they come over, not only the first time. Open in Coach on Studio's habits card lands on their habits. Checked end to end with Studio's builds of prompts 8, 10, 11, 12 and 14. Build 1.0.262.
- Open your program from Studio: a Studio member taps Open your program on Studio's member page and lands on their page in Coach, signed in, on their program, with Back to Studio. Their page is made the first time, with how Studio looks for them copied once. Every client's page now has Accessibility in its menu. Build 1.0.261.
- Coach's side of Studio prompts 11 and 14: a member of Trainability Studio can connect their Oura ring from Studio's own member page (Coach's page ends with Back to Trainability), and Studio's member page can show their daily targets and tick their habits, read from Coach. Build 1.0.260.
- Nutrition: a Nutrition tab on each client with daily targets (calories, protein, carbs, fat and water, or protein and water only), suggested by Coach IQ from their weight, height, age, goal and training days, and habits for them to keep, each with its last seven days, streak and when it is slipping. Clients see their targets and tick their habits on their own page. Coach IQ has a new draft principle, Nutrition, to review. Build 1.0.258.
- Coach IQ's Next exercise helper beside a day being edited (under it on a phone): choose the muscle, which part (the chest's upper, mid and lower) and the equipment from one line of dropdowns, and it suggests what goes well with what the day has, parts not yet worked first; Add puts one on the day at once, and a switch makes it a superset with the exercise above. The day's gaps are behind "What's this day missing?". Build 1.0.257.
- Build 1.0.255: a program's sets and reps are marked with a small circled s and r, in Coach and on the client's page; tapped, a number says itself in words (\"A range of 8 to 12 repetitions\").
- Build 1.0.253: Sets and Reps in Add an exercise have a button of common choices (times for a timed exercise, such as a plank); a drop set takes up to 5 drops (was 3); and every dropdown in the app is Coach's own list, not the phone's, with a find box on long lists.
- A program's "The client's level" is now "Fitness level".
- New program offers two big buttons, Build it with Coach IQ or Start from blank, and the new program opens on its first day, ready to edit.
- On the iPhone Duo, the black patch behind the clock shows only when the app is drawn under the status bar, so it no longer sits on the header beside the account button.
- On the iPhone Duo, the black patch behind the clock stays on the clock on the client's page (/me) too, and that page shows the silver logo under the Black theme.
- Coach IQ's principles take in the American College of Sports Medicine's 2026 position stand on resistance training: weekly sets for size, loads for strength and power, how often, not training to failure, rest, tempo, planning and the order of the work. The eight topics changed are drafts until the Primary Master approves them again on Review Coach IQ.
- Coach IQ has its own icon: a lightbulb with a dumbbell for its filament, in place of the plain lightbulb.
- A program's day opens as a clean view, with **Log this session** as one wide button at its foot; **Edit** brings back Details, Swap, the + buttons and Coach IQ's suggestions, and the muscle drawing is folded until tapped.
- Programs list: each row has **Log a session**, which opens the log for that program (asking which day when it has more than one), and says when the program was last logged instead of when it was changed; that moved to the program itself.
- **The session log, for the gym floor.** Buttons and boxes at 44 px,
  exercises done together marked 3a and 3b, last time's sets under each
  exercise and greyed in its empty boxes, **Plates** (the plates for a
  weight, or the weight of the plates, in lb and kg) on barbell lifts, and a
  rest bar: 0:30 to 3:00 in one tap, the program's ringed, +15 s, Skip and a
  chime that can be turned off.
- **Gone quiet.** A fourth line in **Your clients** on At a glance: clients
  with a program and no session for 2 weeks, logged in Coach or in Studio,
  red from 4 (Studio's Stopped training rule), each with a button to message
  them and the bell to mute it.
- **How to do it, on the client's page.** Under an exercise, **How to do it**
  opens the trainer's note first, then three or four plain steps, what to
  feel, and when to stop. Coach IQ has drafted the words for every family of
  exercises; each family's are shown only once the Primary Master approves
  them on Review Coach IQ, where they can also be changed.
- **A program used for another client.** **Use for another client**, at the
  top of a program, copies it for someone else: Coach IQ swaps what their
  level, place or limitations rule out, works the weights out again from
  their own 1RMs, and lists every change (and what it couldn't do) before
  **Make it for Jordan** makes it. The first program stays as it is.
- **A session log can't be lost.** What is typed in **Log this session** is
  kept on the phone until it is saved, for a day; if the app closes first,
  opening the day again offers **Carry on with Day A**. Logging out
  forgets it.
- **Billy no longer reads a client's Oura ring.** Oura's terms don't allow
  its data to be sent to an assistant. Trainers still see it on the client's
  Tests tab.
- **Oura is the one tracker, for now.** WHOOP and Fitbit (through Google
  Health) are built beside it but not offered anywhere until Coach is
  released, even with their keys set; one list in the code turns them on.
- **One way back, Studio's.** A client's record, a program and a book go back
  to their list with Studio's square arrow and the list's name beside it,
  with room under the header.
- **The sign-in shows what Coach does.** Four small scenes take turns at the
  top of the sign-in, as on Studio's: a program designed and sent, a client's
  measurements coming down, a squat's form checked, and Coach IQ planning
  next week. They loop; with motion turned down, only the first, still.
- **At a glance opens sooner, and shows it is on its way.** Coach asks
  Trainability Studio for your clients once, not four times, when it opens,
  and the growth rings turn under your greeting until your day is ready.
- **Oura on Studio's sessions.** Studio can now ask Coach about a client's
  ring for one session: how ready they were that morning, and afterwards
  their heart rate in it and how fast it came down. Studio shows it once its
  own part is built. The consent words now say every trainer they train
  with sees it, in Trainability Coach and Trainability Studio.
- **Oura connects.** Coach now reads Oura's answer however it lists what was
  agreed to, and asks for it the way Oura expects.

- **Oura: when a connection stops, it says why.** If Oura refuses Coach's
  key, Coach gets a new one once and tries again; if that is refused too,
  the client's page and their record say what Oura answered, so they can
  connect again.
- **Privacy and terms.** trainabilitycoach.com/privacy and /terms open
  Trainability's own privacy policy and terms of service (set on the server:
  STUDIO_PRIVACY_URL, STUDIO_TERMS_URL).
- **Oura rings.** A client who wears an Oura ring can let Coach read it:
  on their own page (**Connect Oura**), or from a link their trainer sends
  (Tests tab, **Link for … to connect Oura**; once, for 7 days). Their
  trainers then see this morning's readiness (also on the Clients list), the
  heart rate in each session with the minutes spent hard, and the workouts
  they do on their own. Billy can read it too. Disconnect from either side.
  Needs the app's Oura keys on the server (OURA_CLIENT_ID,
  OURA_CLIENT_SECRET).
- **Retest reminders, and muting a reminder.** **Retest every** in Settings,
  Units and measurements (off until you choose it): when a client's last
  fitness test is that old, the Clients list says **Tests due**, At a glance
  lists them under **Fitness tests**, and Coach IQ notes a load worked out
  from an older 1RM. Any of New program, Measurements and Fitness tests can
  be muted for one client with the bell on At a glance, and turned back on
  in their Details, under **Reminders**.
- **Session numbers and new bests from Studio.** A client's Tests tab now
  has **Session numbers · from Studio**: each exercise their trainers wrote
  on their Studio sessions, its best set, how far it has come, and a little
  line. One with a new best in the last 30 days is in Studio's magenta, with
  what it beat.
  Studio decides the bests; Coach only shows them. Read only. Billy can read
  them too.
- **Billy checks a lift.** Film one set and Billy checks the form: the
  phone measures every rep (timing, depth, lean, knees and hips) and makes
  stills with the body's lines drawn on; Billy says what was good and up to
  three fixes, with the rep and a cue. From the film button in Billy, or
  **Check with Billy** on an exercise in a session log, which can mark the
  set's form as broken down and add his point to the note. The video stays
  on the phone; the stills and his notes are kept on the client's Timeline.
  Trainers only. It needs Billy's key (`ANTHROPIC_API_KEY`).
  It opens with **How to film it**: a moving picture of where the phone
  goes (still, at hip height, about 3 m away, head to feet in the frame)
  and tips for a video Billy can read.
- **Your own training.** A trainer can give themselves programs and
  measurements like a client, without being on their own Clients list, and
  log their workouts on **My training page** (the page clients see), from
  the account menu or At a glance's new **Your training** card.
- **No stray scroll bar on the iPhone Duo.** The Home Screen app is pinned to
  the screen's edges, so the page no longer scrolls by a status bar's height.
- **Equipment from photos.** On My equipment, **From photos** finds the
  equipment in up to 6 photos of a place. You check the list (anything it
  wasn't sure of starts unticked) before it's added as Yes. The photos aren't
  kept. It needs Billy's key (`ANTHROPIC_API_KEY`).
- **A length for each program, and measurements for each client.** A program
  has **Runs for** (1 to 16 weeks, or your setting), and its page says when it
  ends; At a glance says *Ends this week* or *Ended 1 week ago*. A client's
  Measurements tab has its own **Measurements every**, or Off for them,
  ahead of yours.
- **At a glance is about your clients, not the schedule.** Your sessions is
  gone from it. A new **Your clients** card says how many clients need a new
  program and how many need measuring; tap either to see who, and a name to
  open them. A client needs a new program with none, or when their newest is
  as old as **New program every**, a new setting beside Measurements every
  (6 weeks to start). These are no longer lines of Needs you now or Follow up.
- **System health, as in Studio.** Installation shows everything Coach depends
  on (hosting, the database, the files folder, email, texts, Stripe, Billy,
  notifications and Studio), each green or red with when it last worked.
  `/api/health/all` gives the same yes or no to a monitor on another server,
  and `/api/health` now asks the database rather than assuming it answers.
- **Settings is a page now, as in Studio.** Your profile is on a card at the
  top, with **Edit** to change your name, email and phone, and **Log out**.
  Under it, everything you set for yourself is in groups: Money (Payouts),
  Sign in (Account, with your password and Face ID; Trainability account),
  Coaching (Units and measurements, My equipment, My exercises), Messages
  (Notifications) and App (Accessibility). You can change your password
  there too.
- **A shorter account menu:** Notifications, Settings and Log out (and
  Review Coach IQ and Installation for the Primary Master).
- **A sixth theme, Black.** Studio's Black in Coach's colours: near-black
  and very dark grey, light grey words, and Coach's blue on the main
  buttons, the lit tab and whatever is picked, with grey hexagons drifting
  behind. Always dark, so Appearance is greyed out while it is on; your
  choice there comes back with another theme. It has its own silver logo
  at the top of the screen. Under Accessibility, Theme.
- **The iPhone Duo, as in Studio.** Shut, the tab bar stands at the bottom
  right under the camera, and dialogs and a client's own page keep clear of
  it; open, the app is the whole screen, edge to edge, with the bar at the
  side either way up. Added to the Home Screen, it draws under the status bar,
  with the clock on a black patch and no empty band or strip (remove the app
  from the Home Screen and add it again to get this). Add `?screen` to any
  address to see what a screen tells the app.
- **Progress towards the goal.** A Progress card on the client's Programs
  tab, and on their own page, by their goal: estimated 1RMs for strength,
  hard sets a week for each muscle for size, session load with weight and
  waist for fat loss. One line of it sits under the program's name. When
  most main lifts stall, Coach IQ offers **Start the next block**, a new
  program at the next rep scheme with weights from the client's 1RMs; when
  a day keeps running long or short, it offers the real length.
- **My equipment, My exercises, Review Coach IQ and Installation, reviewed.**
  Archiving a place or your own exercise asks first, naming the programs that
  use it, and those programs keep it; an exercise of yours added to the
  library moves your programs to the library's. Labels above the boxes, each
  place once (Studio's with a building), and the library search with its ×.
  On a phone, Review Coach IQ's six parts sit in two rows of three and its
  counts in one line. Books says Archive (asked in Coach's own box, even mid
  read, which now stops it), not Put away, and no longer names the model.
  Installation counts the files in the folder before it is changed, and a
  book waiting to be read is no longer lost when it is. A failed library
  search says so instead of "Nothing in the library by that name".

- **Your client's own page, as Studio's /me now.** You can write to every
  client, those kept in Coach included: they read and answer on their own
  page in Coach, under Messages at the top, with an email to say a message
  is there and a notification on their phone if they turned it on.
  Their page has their initials and a menu (Notifications, Face ID or
  fingerprint, Add to Home Screen, Switch to another person on the same
  email, Log out), a welcome the first time, labels above the sign-in
  boxes, a yellow bar when the connection drops, and Face ID offered after
  a code. Notes you write on a session you log stay yours. A program with
  nothing in it isn't shown, Your sessions shows 30 and then Show all, a
  session that has ended goes back to signing in, and Coach being out of
  reach says so rather than signing them out.

- **Messages and Billy, as Studio's Chat now.** On a computer your
  conversations sit beside the one open. The list holds the newest 50, with
  Show older; an unread name is bold and its count stops at 9+; at its foot,
  Messages from clients says how this device tells you, with Change. In a
  conversation, messages from one person within 5 minutes share a "You ·
  2:14 PM" line, the newest one your client has read says when ("Read 2:20
  PM"), and a client who won't be told says so under the box. The box is
  Studio's, with Send under it and the paperclip beside it; Enter sends on a
  phone too. Replies show within seconds, and reading back up isn't pulled
  down. Billy opens with his own bar and face, his box is the same, his face
  wonders when nothing is typed, and "This didn't help" sits under each
  answer.

- **Programs, as Studio's now.** Put away is now Archive, with Pick several to
  archive or put back many at once, a search box with its own ×, two across
  on a computer and the heading staying at the top. The new-program questions
  have Back before Next and Cancel on every one, asking before anything
  answered is lost, and a spinner while it is made. In the designer, the
  details and a day are edited in a box, exercises (and the warm-up and
  cool-down) move by dragging their grip, days by Order of the days, and the
  day tabs stay at the top. The exercise box folds Effort, Tempo and How the
  sets go under More; logging folds How they came in; both ask before
  discarding, and Escape works. Print for the client opens in the app, with
  Save as PDF or print. Dates are written the US way everywhere (Dec 25, 2026).

- **Clients, as Studio's now.** Each client's line says what is next (Next
  Tue 7 AM, or Nothing booked in amber), with a button to message, email, text
  or call them, and the list can be put in Needs doing first order. New tabs:
  Inactive (not trained in 10 weeks) beside Active, Due and Archived, with
  What this list is under them. Pick several archives or puts back many at
  once, and a box offers to review clients not trained in months. Add client
  asks for the email first and offers anyone already here. Clients have an
  emergency contact. A client's page has a card on top (tap it to edit, tap
  the photo to see it big), tabs with pictures, a Timeline tab, and Archive
  at the foot of Details, in one tap. The search box has its own ×.

- **At a glance, and getting around, as Studio's now.** Home is At a glance:
  Needs you now first (a client today with no program, new messages,
  measurements overdue, Payouts needing you), then Your sessions (today, then
  each of the next days to open; a week in seven columns on a computer), then
  Follow up. Billy is the first row in Messages, not a button in the top bar.
  The account menu has one line per item, your first name on the button and
  no email; Notifications opens the list of what Coach sent you, with a count
  on your photo. The bottom bar's circle can be dragged, its icons are bigger,
  and on a phone on its side it stands in the bottom right corner. The
  wide-screen button is easier to see.

- **Face ID or a fingerprint.** Sign in without your password on a phone or
  computer that can. Offered once after you log in with your password (Skip
  the password next time?), then Use Face ID or fingerprint on the sign-in.
  Devices are listed, added and removed under Face ID or fingerprint in the
  account menu. Coach's own: Studio's doesn't work here.

- **Coach on its own.** Everybody signs in with a Coach account now, and a
  trainer at Trainability links theirs once: Link your Trainability account,
  then Link Coach on Trainability Studio's page. Your clients and sessions
  then come from Studio as before. The first time you sign in, your
  Trainability password becomes your Coach password; after that they are
  separate. Accessibility is kept in Coach only. Unlink from the account menu
  or from Studio's Profile.

- **Getting in, reviewed against Studio.** Set a new password (after a
  temporary one) is a card on the app's pale ground with the drifting
  hexagons, as the sign-in is. A Trainability trainer who is also a member
  sees Open my member page instead under Forgot password?. After asking for a
  temporary password, Back to login is the main button.

- **The growth rings after signing in.** Studio's new intro, in Coach's
  colours: the Coach badge, hexagons opening out from pale sky to navy, then
  drifting apart onto your own theme. Three seconds, Skip to end it, not
  played with motion reduced.

- **A place to type the sign-in code.** Studio now sends a code to an admin
  or master with Face ID set up who signs in on a new browser. Coach showed
  only "One more step: type the code we've just sent you." with nowhere to
  type it; now it asks for the code, as Studio does, and remembers the
  browser afterwards.

- **Choosing a client for a program is a searchable list.** A new program's
  Who is this program for?, and the Client of an empty program, open a list
  of your clients with their faces; from 8 clients up it has a box to type
  part of a name in. Saving an empty program with no client says Choose a
  client.

- **The account menu's boxes, and every dropdown.** Settings, Payouts,
  Accessibility, Notifications and Link your Trainability account have a
  thin line under their title, as the other boxes do, and every dropdown
  has rounder corners than the boxes you type in, as in Studio.

- **Messages, in Studio's calmer look.** The conversations and each
  conversation sit on the frosted card, faces look as they do on Clients,
  and **New message** opens a box to pick who to write to.

- **Programs, in Studio's calmer look.** Each program in the list is a
  frosted card with an arrow, and putting one away asks in a box. The
  warm-up, the log's and the exercise box's parts are white boxes with
  sentence-case headings; Coach IQ's lighter-week tip is an amber note.
  Every dialog's buttons now read action first, then the way out in grey
  (*Put away · Keep it*, *Save · Cancel*, *Next · Back*).

- **A client's page, in Studio's calmer look.** The five tabs sit along
  the top of one card. *Logged sessions* and the fitness tests' headings
  are no longer in capitals, each logged session is a white box with a
  faint edge, the photo agreement is a pale blue note, and the buttons
  beside the name are plain icons.

- **Clients, in Studio's calmer look.** Screen titles are no longer in
  capitals. **Add a client** opens a box over the list, in two parts (*Who
  they are*, *About them, if you know*). The search sits above one card
  with the Active · Due · Archived tabs at its top; a tab with nobody in it
  isn't shown. *Measurements due* is never cut short on a phone. Archiving
  or putting someone back says so in a short note, and what a move to
  Trainability did is a box with OK.

- **A new sign-in screen, as Studio's.** One box in the middle of the
  screen (the whole screen on a phone), with the logo in one line, a small
  picture of a client's program drawing itself, and *Your clients. Your
  programs. … All in one place.* typed over it. Under **Continue**, members
  training at Trainability can open their own page. The logo now sits beside
  TRAINABILITY® COACH on the other signed-out pages too.

- **A calmer look, as Studio's.** Buttons are flat with small rounded
  corners. Home has no blue band: the date and greeting stand on the page,
  **Today** and **7 days** say how many sessions each holds, and the
  Clients, Programs and Messages cards have an arrow, with their count on
  the line under the name.

- **Numbers from Studio sessions.** For a client you train in Studio, the
  sets you write down on their Studio sessions now show in Coach, marked
  *from sessions*: in their logged sessions and lift charts, as *Last time*
  in their program, and for Coach IQ's next time and their 1RM. Coach only
  reads them; change them in Studio.

- **Clients log too.** A client kept in Coach has their own page at
  trainabilitycoach.com/me: they sign in with a six-digit code by email or
  text, no password, see the programs you designed for them and log the
  sessions they train on their own, in the same form you use. You see
  them marked *logged by* the client, and Coach IQ's next time uses them.
  If they log pain of 4 or more, or twice running, you get a notification
  (tick *Pain in a client's own log* under Notifications). Clients kept in
  Studio will get the same on Studio's page.

- **Next time, from Coach IQ.** Under each exercise in a program, after a
  logged session, Coach IQ says what it would do next and why: a little
  heavier once every set reaches the top of the reps (for strength, from
  the client's estimated 1RM), more reps or seconds and then the harder
  version without a weight, the same again after missed reps, a change or
  the form breaking down, lighter after three misses or two weeks away,
  and a stall after three sessions the same. **Use it** puts it in the
  program; **Not now** leaves it. Pain holds the exercise; pain of 4 or
  more, or twice running, warns you and offers **Add to limitations**. The
  same swap two or three times running offers to keep it, and three harder
  sessions with a tired client and nothing going up suggest a lighter week.
  The program never changes by itself.

- **A fuller session log.** Logging a session can now keep when it started
  and finished (beside the plan's length), how the client came in (sleep,
  energy, soreness, stress), sets written as a time or a distance, warm-up
  sets, a set where the form broke down, what was changed on an exercise
  and why, pain (where, and how bad), how hard the whole session was, and
  whether it was too easy, about right or too hard. All of it is optional.
  Coach IQ doesn't suggest going heavier after a change, pain or the form
  breaking down, and a swapped exercise counts for the one that was done.
- **Payouts for paid work in Coach.** A Coach account now asks your country
  of residence, and every trainer can connect where they're paid, from the
  account menu's Payouts or right after joining: on Stripe's own form where
  Stripe makes accounts, or as a contractor paid by Trainability elsewhere,
  with an e-signed W-8BEN. Payouts shows Not started, Needs info, Verified or
  Payouts on, kept up to date by Stripe; paid work waits for Verified.
  Studio's payouts are unchanged.
- **Delete a put-away program for good**, from Put away, when no logged
  session uses it. Copies already sent in Messages stay with the client.
- **The app icon on a gradient**, as Studio's is: cerulean at the top left
  deepening to navy, where it was one flat dark blue. Remove Coach from your
  home screen and add it again to see it.
- **Coach IQ learns your way.** Suggestions, and the programs it makes, lean
  to the exercises you use and choose, and away from the ones you take out;
  the programs it makes use your usual rest. For a client, it also keeps
  things fresh: new ways to do what they know, and what they haven't done in
  a while.
- **Programs fit their session.** Every day is timed, sets, reps, tempo,
  rests, warm-up and cool-down, shown under the day (*about 55 min
  planned*), and the programs Coach IQ makes are filled to the session's
  length.
- **Warm-up sets.** A new Coach IQ principle, waiting for review: a light
  set of the same exercise first, above all on loaded compound lifts. The
  programs Coach IQ makes write it in, and the check suggests it.
- **A program's days on tabs.** One day at a time, picked from a band of
  tabs, so the page is shorter.
- **A new program, one question at a time.** New program asks who it's for,
  where they train, the focus, how many days, what each day works and for
  how long, whether to add a warm-up, cool-down and stretching, and the
  level, then Coach IQ makes the whole program from the answers, the
  client's earlier programs and their 1RMs. Change anything after, or skip
  the questions and start with an empty program as before. Each day now has
  its own warm-up and cool-down, apart from its exercises, and its own
  session length.
- **More equipment Coach knows by name.** The pieces in BUGE's guide to gym
  equipment, from an arm curl machine to a punching bag, are suggested as you
  add a piece to a place, and known by their other names too.
- **Advanced sets in programs.** Giant sets (three or more exercises done
  together), drop sets with their drops, and pyramids going up, coming down
  or both, with Coach IQ saying when they don't suit the client yet.
- **Sign in with your Studio account.** The same email and password as
  Trainability Studio; there is no separate Coach account. A forgotten
  password is reset from the sign-in screen, and the temporary one works in
  both apps. Signed in with a temporary password, nothing else opens
  until you choose your own. Each app keeps its own sign-in, so signing in or out of one
  leaves the other as it was.
- **The home screen.** Today's date and a greeting by name on a band shading
  from deep cerulean to sky (a theme's own colors under a theme), your day, and
  cards for Clients, Programs and Messages, with how many clients you have
  and how many messages are waiting.
- **Messages.** Write to a client from the Messages tab and attach pictures,
  videos (up to 100 MB), their programs and their measurements; a program or
  a set of measurements goes as a copy of it as it was, which opens as a page
  ready to print. The client is emailed
  that there is a message (not what it says, and once for a run of them) and
  reads and answers it on their page in Trainability. A red number on the
  Messages button counts the replies you haven't read. Messages from Coach
  are kept in Coach.
  A client's own program, measurements, tests and photos can only be sent
  to that client.
- **Today, on Home.** Your own sessions from Trainability's schedule, today
  and over the next 7 days, laid out as Studio's Today: the time and length,
  the client, where, and First session, New client or Nothing booked after
  this. Each also shows the client's program and how many limitations are
  written for them; tap one to open their program (or their details, when
  they have no program yet). Nothing is booked or changed from Coach.
- **Your clients.** The Clients tab shows everyone on your own list in
  Studio, read from Studio each time so it is never out of date: each one's
  last session, and tapped open, their email, phone, birthday, the day they
  became your client and their next booked session. Search by name, email or
  phone, and archived clients kept under their own tab. Clients are still
  added and changed in Studio.
- **Studio's header and tab bar.** The Coach logo and name across the top,
  and a floating bar at the bottom for Home, Clients, Programs and Messages.
- **Switch between Coach and Studio.** Tap the Coach logo and a panel folds
  down with both apps; Studio is one tap away.
- **Coach IQ's principles in the app.** How Trainability designs a program,
  topic by topic, read, edited, approved and flagged on Review Coach IQ like
  the exercises, with every change kept to undo.
- **Billy works from the principles.** When he talks about reps, sets, load,
  tempo, rest or planning, he reads the approved topics first.
- **Read a book into Coach IQ.** On Review Coach IQ → Books, the Primary
  Master uploads a PDF; Coach reads it in the background and proposes what it
  adds to the principles, topic by topic, asking about anything it shouldn't
  decide alone with a recommended answer. Nothing changes until it is
  accepted.
- **Sign in the way Studio does: your email first.** Type your email and tap
  Continue, then your password. An email that isn't a trainer's is told that
  Coach is for trainers for now, and pointed to its own page in Studio.
- **"You belong here." on the sign-in screen**, in twenty languages under the
  logo, as on Studio's; the Open Studio link is no longer at the foot of it
  (Studio is opened from the apps panel only).
- **Add Coach to your Home Screen.** On a phone, a strip at the bottom of the
  sign-in screen offers it, as in Studio: the steps on an iPhone, the install
  box on Android. From its icon Coach opens full screen.
- **A new app icon, drawn like Studio's.** A white hex on a dark blue tile,
  with the blue C and chevron, for the home screen of your phone and the apps
  panel, named just **Coach** under it. Add Coach to your home screen again to
  pick them up.
- **"What are we working on?"** when adding an exercise: strength, power,
  cardio, balance or mobility and, if you like, muscle groups (chest,
  shoulders, back, arms, core, legs, each opening to its muscles), which narrow Coach IQ's suggestions and go with
  the question when you ask Billy. The next exercise you add to the same
  program opens with the same answers.
- **Coach accounts.** A trainer who isn't on Trainability's team can make a
  Coach account from the sign-in screen (name, email, password) and use
  Coach with it, with clients, programs and everything else, their clients
  their own. A Coach account can be connected to a Trainability account (the
  same email at sign-in, or Link your Trainability account), keeping
  everything; its clients move to Trainability only when you say so. A
  forgotten Coach account password is reset by email with a temporary one,
  as in Studio, and anyone signing in with a temporary password chooses
  their own first.
- **Add, change and archive clients in Coach.** The Clients page has Add a
  client: first and last name, email and phone (birthday, gender and
  pronouns if you like, picked from Studio's lists or typed); someone already a client with that email is put on your list instead
  of being added twice. An open client has Edit details and Archive (or Put
  back on my list). Your clients are the same list as in Studio.
- **Your role badge is in your account menu.** The shield for an Admin,
  Master or Primary Master moved from the top bar to under your name in the
  menu, as in Studio.
- **The new logo.** A bolder chevron and an open C with nothing inside it
  (the dot it had for a while is gone), everywhere: the app icon (flat navy),
  the header, the sign-in screen, the browser tab and the emails; a slightly
  bigger mark in the icon. Remove Coach from your home screen and add it
  again to see the new icon.
- **Measurements.** On a client's details, under Limitations: weight, body
  fat, and neck, shoulders, chest, waist, hips, and arm, thigh and calf left
  and right, with the waist-to-hip ratio worked out, and resting heart rate
  and blood pressure if taken, one set per day, in your own units, with how each changed since the set
  before. Every trainer of the client sees them; only the one who took a set
  can change or delete it. A set can be attached to a message, and opens as a
  page ready to print.
- **Fitness tests.** On a client's details, under Measurements: the
  3-minute step test, rated Excellent to Very poor for their age and for women
  or men; the Rockport 1-mile walk, with their VO2 max worked out; and a VO2
  max from a lab or watch. Age, table and weight are filled in from their
  details and measurements, and each result shows how it changed since the
  same test before. Every trainer of the client sees them; only the one who
  recorded a result can change or delete it. A result can be attached to a
  message, and opens as a page ready to print.
- **Strength tests**, in Fitness tests under their own heading: a 1RM for
  any exercise in the library, lifted or worked out from a lighter set of 10
  reps or fewer, and against body weight; the vertical jump; the drop jump's
  Reactive Strength Index; a wall sit or plank held; and velocity loss from a
  bar-speed sensor. Each shows how it changed since the same test (and
  exercise) before, and can be sent in a message and printed.
- **Progress charts.** Show progress, under a client's measurements, charts
  any measurement taken on two days or more (blood pressure's two numbers
  together); opening a fitness test's earlier results charts that test. Tap a
  point to read its day and number.
- **What a day works.** Each day of a program shows a drawing of a body,
  front and back, its muscles shaded light to dark by how many of the day's
  exercises work them, with the count for each muscle listed beside it. It is on
  the printed program too, and a program sent in a message.
- **Loads from a 1RM.** In a program, write a load as a percentage, such as
  75%, and Coach works it out from the client's latest 1RM for that exercise:
  4 × 5 · 75% (190 lb). Coach IQ's check warns when there is no 1RM to go by,
  when it is over 100%, or when the reps are more than can be done at it.
- **Billy knows the numbers**: a client's measurements, fitness tests and the
  days of their progress photos, with how each changed, and a program's loads
  from a 1RM. He can't see the photos themselves.
- **Wide screen**, Studio's: on a wide computer screen, the button beside the
  panel spreads it across the window. Kept with your account, and shared
  with Studio for a Trainability account.
- **Studio's panel.** On a tablet or a computer, Coach sits in one panel
  with rounded corners on the sign-in screen's blue field, as Studio does,
  the page scrolling inside it. A phone is as before.
- **A client opens on a page of their own**, as large as the screen, headed
  with their name and an arrow back to the list, with four tabs: Details &
  limitations, Measurements, Progress photos and Fitness tests. Each client's
  line on the list says their last session and, when it's time, Measurements
  due.
- **Settings**, in your account menu: your units, and Measurements every,
  how many weeks apart a client's measurements are due (5 to begin with, or
  Off).
- **Progress photos.** On a client's details, under Measurements: the
  front, both sides and the back, once a trainer has recorded that the client
  agrees. Coach guides each photo: a checklist for the setup, then each angle
  in turn with last time's photo faint over the camera to line up with, lines
  for the head and feet, a level on a phone, and a 10-second timer. Compare
  two days side by side or with a slider, and send one day, or two compared,
  in a message. Every trainer of the client sees them; if the client stops
  agreeing, they are all deleted.
- **Photos from Studio.** Your clients' photos, as they are in Studio, on
  the Clients list and in Messages, and your own in the account menu (which
  showed only your initials before). Initials stay for anyone without one.
- **Notifications.** Turn them on for a phone or computer from the account
  menu, as in Studio, and be told when a client writes to you in Messages:
  who, and the start of what they wrote. A tap opens the conversation. Send a
  test shows one arriving. On an iPhone, Coach needs to be on the Home Screen
  first.
- **Accessibility, as in Studio.** In the account menu: light or dark, a
  theme (Default, Purple, Blue, Orange or Green, Coach's own versions),
  contrast, reduced color, motion and text size, with Studio's choices and
  words. A Trainability account's are the same settings as in Studio, so
  changing them in either app changes both; a Coach account keeps its own.
  The look is on before the page draws, and the sign-in screen goes back to
  the device's own when you sign out.
- **Studio's drifting hexagons, in blues.** The logo's hexagon, a dozen
  times over and in four of Coach's blues, drifts slowly behind every page and
  over the sign-in screen, as Studio's purple ones do. Still on a device set to
  reduce motion.
- **Studio's type.** Roboto throughout, headings at medium weight, and
  "Trainability" as a word in Quicksand, as in Studio.
- **Billy's panel joined to his button.** Open, his button and panel are
  one shape, and everything behind them goes grey and blurred; tapping it
  closes him. He and your account menu are never open together.
- **Studio's places are your places.** Every place in Studio shows in My
  equipment under Studio's name, yours (your default place) first, each
  with its own checklist; they follow renames and closures in Studio. A new
  program starts at your place in Studio.
- **A client's gym in Studio is where their program starts.** Their home
  gym, or a membership, is chosen for "Where they train" on a new program,
  read from Studio each time; a program made for another of Studio's places
  says so when opened, and offers the new one.
- **The Primary Master sets the equipment at Studio's places.** Their
  answers show, locked, for every trainer whose place in Studio it is;
  trainers answer only what is left.
- **The client's level comes from their programs.** A new program's level
  is filled in from the ones you made for them before (the next level up
  after 12 weeks at one without stepping back), with the reason shown; with
  none, you're asked. Suggestions put the next step of what they did before
  first, and the check notes a step back.
- **Adding an exercise opens a box of its own.** Pick the exercise (or one
  Coach IQ suggests), see what it works and needs and anything Coach IQ says
  about it for the client, then the sets, reps, load, effort, tempo, rest and
  a note, started from Coach IQ's starting point. Tap an exercise, or
  Details, to change it the same way.
- **A new program starts with what kind it is.** Full body, upper and lower,
  push, pull, legs, a circuit, or mobility; days a week; anything to focus
  on; and how long a session is. The days are made to match, and Coach IQ's
  suggestions keep to what each day trains, with the focus taken in turn.
- **Design programs.** The Programs tab is open: a program for one of your
  clients, day by day, exercise by exercise, with only the exercise needed
  and sets, reps, load, effort, tempo, rest and notes as you like. Coach IQ
  checks it as you go and suggests what could come next, fitted to the
  place's equipment and the client's level and limitations; Swap finds
  stand-ins; Billy can talk it over. Print it for the client.
- **Imperial or metric, your choice.** Under Units in your account menu.
  Imperial to start. Weights and distances in Coach IQ and in Billy's answers
  are shown in your units only, rounded to what a gym has (5 lb or 2.5 kg).
- **Your account menu.** Your photo in the top corner opens a menu with your
  name, email and kind of account, Log out and the version.
- **Billy.** Studio's assistant, beside the badges in the header: ask him
  about the clients on your list, or send him a photo or a PDF — a food log,
  a form, a program — and he reads it. He changes nothing. Shown only where
  the server has a key for him.
- **My equipment.** In your account menu: a short checklist of what you have
  to train with, and the particular pieces a program has asked about. Billy
  checks it before suggesting exercises, asks about a piece once, and notes
  your answer there for you to change.
- **My exercises,** in the account menu: your own names for exercises, tied
  to Coach's library, names still to sort out, and exercises of your own,
  which you can suggest for everybody's library. Billy uses your names, and
  notes one when you tell him.
- **Billy suggests from the library, already checked.** Ask him for
  something instead of an exercise and he offers only what fits the
  equipment at the place, the client's level and their limitations.
- **Review Coach IQ,** for the Primary Master: the library one family at a
  time and the conditions table, each to Approve or Flag with a comment, with
  a count of how far through; trainers' suggestions for the library; and
  Download reviews, to write the marks into the library itself.
- **Installation,** for the Primary Master: **Where files are saved**, as in
  Studio. On the host, files go to its Private Storage (`/private`), which a
  deploy keeps; another folder can be named, and is tried before it is used.
- **Coach IQ's library is edited in the app.** On Review Coach IQ, the
  Primary Master can change, add and retire exercises, add families, change
  and add conditions, and add a trainer's suggestion to the library. A change
  that would break the library is refused with the reason; every change is
  listed under Changes and can be undone; Export the library downloads it
  all.
- **Studio's look throughout.** Roboto, Studio's typeface, with its lighter
  weights and heading sizes, and its kinds of button in Coach's blues: the
  main action a blue pill, other actions outlined, small buttons for one card,
  links with an icon and no underline, Cancel and Keep it in plain grey, and
  deleting a limitation confirmed in a pale red box.
- **Light or dark,** following your phone or computer.
