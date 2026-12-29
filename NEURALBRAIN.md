# TRAINABILITY COACH - NEURAL BRAIN

Where finished work from [BRAINSTORM.md](BRAINSTORM.md) is kept, in three parts:

- [Completed brainstorm](#completed-brainstorm): every item that left Next up, with the note on
  how it was done. An item moves here as soon as it is finished.
- [Test Run Fixes](#test-run-fixes): every test run, with what it found and
  how each problem was fixed. Each fix is written up here as soon as it is
  made, under its run.
- [User Manual](#user-manual): a copy of the whole manual, MANUAL.md,
  as it stands now. `npm run manual` refreshes it, and `npm run check-docs`
  fails when it falls behind. Edit MANUAL.md, never the copy.

Nothing is summarised on the way in. The notes arrive exactly as they were
written, because the reason for keeping them is the detail, not the fact that
something happened.

**Newest first**, in the first two parts. New arrivals go on top, so reading
downwards means going backwards in time.

---

# Completed brainstorm

**Coach IQ's own icon: a lightbulb with a dumbbell filament** (29 Dec 2026; Glenn: "Let's create our own icon for coach iq rather than just a light bulb, I'm thinking a combination of a bicep flex and light bulb somehow, give me a few ideas to choose from", then "Go with the dumbbell filament")

Build 1.0.247. Studio has no icon of its own for an assistant to copy, so it was drawn fresh.

- Four ideas were drawn on lucide's grid and shown at 72, 32, 24, 20 and 14 px beside a *Coach IQ:* line, light and dark: A Lit bicep (a flexed arm giving off light), B Bright fist (a flexed arm whose fist is a bulb), C Dumbbell filament, D Strong bulb (a bulb flexing both arms). Two earlier drafts were dropped before showing: a flexed arm drawn inside the bulb read as a question mark, and a bicep-shaped glass read as a heart. The arm took three tries to stop reading as a box or a paw. C was recommended for being the clearest at 14 px, the size of the *Coach IQ:* lines, and chosen.
- `src/chrome/CoachIQIcon.jsx` (new): lucide's Lightbulb (glass, two base lines) plus a dumbbell (a bar at y 9 from x 9.5 to 14.5, plates at each end from y 7.5 to 10.5), round 2 px strokes, the same props as a lucide icon (size, strokeWidth, className, style, aria-*), classes `lucide lucide-coach-iq`.
- Every Lightbulb in the app was Coach IQ's, and each is now `CoachIQIcon`: `src/programs/Designer.jsx` (Could come next, the next-block and other amber Coach IQ notes), `src/programs/NextTime.jsx` (the *Coach IQ:* next-time line), `src/programs/ExerciseDialog.jsx` (the Coach IQ card, Coach IQ suggests, Coach IQ's starting point), `src/programs/CopyProgram.jsx`. No Lightbulb is left.
- Checked in the browser (375 wide, light and dark): the icon on the program's *Coach IQ:* lines, Could come next and the Add an exercise box, no lightbulb left and no page errors. The manual never named the bulb, so it is unchanged.

**A program's day as a clean view, with Edit** (29 Dec 2026; Glenn, with a screenshot of the day's foot: "I feel like we need to clean this page up. Maybe click an 'edit' button before showing all the + buttons and recommendations at the bottom. So the log button comes out clear", then "Build it" on the mock-up, which also offered folding the muscle drawing)

Build 1.0.246. Studio has no program designer, so nothing was copied from it.

- `src/programs/Designer.jsx`: new state `editMode` (one for the program, kept across its day tabs) and `mapOpen`. Per day, `editing = !p.frozen && (editMode || no exercises)`: a day with no exercises always opens ready to edit, so a new program or day is never an empty view. `fixed = !editing` stands where `p.frozen` stood for the day's parts.
- Out of the clean view, back with **Edit**: the day's reorder, pencil and bin icons; each exercise's Details / Swap / bin row; the drag handles (`DragList disabled`); the warm-up and cool-down's Add, Swap and bin (`PartList frozen`); the add row (Add an exercise, Add a warm-up, Add a cool-down, Ask Billy about the day); Coach IQ's **Could come next** (`Next`); and **Add a day** under the card (it stays when no day has exercises).
- Kept in the clean view: each exercise's sets, note, *Last time* and Coach IQ's next step (NextTime, with its Use), Coach IQ's points, and tapping an exercise's name still opens its box.
- **Edit** / **Done** (`data-day-edit`, `cx-btn-row`, Pencil / Check, `aria-pressed`) at the day's top right, shown when the day has exercises and the program isn't read only.
- The muscle drawing: shown while editing (a muscle tapped adds an exercise); in the clean view folded under **What Day A works** (`data-day-map`, a chevron that turns), opening the drawing without the tap hint.
- **Log this session** moved out of the add row to the day's foot, after the suggestions when editing: a full-width `cx-btn-primary`, 48 px, ClipboardCheck (`data-log-day`). `check-ui` passes (it is the only primary in the card).
- Checked in the browser on a scratch server (375 wide, light and dark): the clean view has no Details, Add an exercise, Could come next, bins or Add a day, one Log, no drawing; the fold opens the drawing; Edit brings them all back and reads Done, Done hides them again; an empty Day B opens editing with no Edit or Log; Log opens *Log Day A*.
- Docs: MANUAL 5.2 (**Edit and Done**), the drawing paragraph, 5.7 step 2; CHANGELOG.

**Log a session from the Programs list, and when each was last logged** (29 Dec 2026; Glenn: "Maybe we should have a log button here somewhere on the program row for quick logging", "And when it was last logged as well", "The 'changed' date can be dropped there and just moved to the dialog when you click it", "Yes keep the chevron, build it", "Have the log button on its own row at the bottom")

Build 1.0.245. Studio has no programs list, so nothing was copied from it; the log itself is Coach's own (5.7).

- The row (`src/tabs/ProgramsTab.jsx`, `ProgramRow`): the open button keeps its chevron and the archive icon stays at the top right (it still asks first: *Archive "…"? It goes under Archived, where you can put it back.*, Archive / Keep it). Under the words, on its own row, a **Log a session** button (`cx-btn-row`, 44 px, ClipboardCheck, `data-quick-log`), shown unless the program is read only (its client gone) or has no exercises. The mock-up first had a small **Log** under the archive icon, with the chevron dropped; Glenn asked for the chevron back and the button on its own row.
- The row's last line (`data-last-logged`) is now *Last logged Dec 22 · Day A* or *Not logged yet* (`loggedWords`), instead of *Changed …*.
- Tapping it reads the whole program (`GET /programs/:id`) and opens `LogSession` over the list: with one day with exercises, that day's box straight away; with more, the log's own **Which day was it?** picker. On save the list reloads (so the row's last-logged line moves on) and says *Lower logged.*; `LogSession` now passes the day it logged as `onSaved`'s second argument, since a day chosen in its picker isn't known to the caller.
- Server (`server/programs.js`): `lastLogged(ids)` reads each program's latest `coach_workout_logs` row (by `done_on`, then `created_at`), from anyone who logged it: the trainer, another trainer or the client on /me. `list()` adds `lastLogged: { doneOn, dayName }` where there is one; `full()` adds `lastLogged` (or null).
- The program page (`src/programs/Designer.jsx`): a new line under its details, *Changed Dec 28, 2026 · last logged Dec 22* (or *· not logged yet*), `data-program-changed`.
- Checked in the browser on a scratch server (375 wide, light): both rows' lines, two Log buttons, the chevrons kept, a two-day program asks which day (Upper / Lower), Lower saved with *Lower logged.* and its row moved to *Last logged Dec 28 · Lower* (the browser was on Los Angeles time), a one-day program opens *Log Day A* straight away, and the program page's line. Not checked: a Studio-linked client's program.
- Docs: MANUAL 5.7 step 2, CHANGELOG.

**The session log, made for the gym floor, with Plates and the rest bar (Ideas scout, 28 Dec 2026, idea 8)** (29 Dec 2026; Glenn, shown the mock-up: "Can we add a weight calculator with this dialog as well standard weight for a barbell (with no plates), +1/2.5/5/10/15/25/35/45/55 lb plates (and kg equivalent)", then "With the rest timer, can we have multiple buttons to click 30s, 1min, 1.5min, 2min, 3min to start the rest quickly", then "Can we have an option for a chime when the timer ends?", then "Build it"; build 1.0.244).

Today, before: Log this session (src/programs/LogSession.jsx) had 1 to 10 buttons of 28 px 3 px apart, chips about 26 px, 32 px icon buttons and boxes; exercises done together unmarked (/me marks them 3a, 3b); last time shown only in the designer; no timer. From Studio: nothing to copy (no set log, no timer, no calculator in Studio's main); its kiosk rule (few steps, big buttons) is the spirit. The scout's ruling question (start the countdown by itself or on a tap) answered itself with Glenn's five buttons: one tap starts it, so nothing starts on a mistyped number.

How it works:
- 44 px (WCAG's enhanced target): Scale (1 to 10 in two rows of five, grid of 44 px; the 1 to 5 readiness in a row), Chips (min-height 44, text-sm), each set's reps and weight boxes (min-height 44, 15 px text), its form and take-off buttons (44), the done tick (a 28 px box in a 44 px button).
- Pairs: labelsFor (Designer.jsx, /me's numbering) before each name; a group (superset) has a 3 px accent line down its side and a line before its first: "2a and 2b: done together, one after the other, then 90 s rest" (the last exercise's restText).
- Last time: the program already carries `lastTime` per exercise (programs.js, workoutLogs.lastByExercise; /me's copy without the note). Under the name "Last time, Dec 22: 5, 5, 4 at 175 lb" (entryText); its working sets as placeholders in empty boxes, by working-set number, so a grey number is only a reminder and is never saved.
- Plates (src/lib/plates.js, src/programs/Plates.jsx, a DialogShell over the log): Glenn's lb plates 55, 45, 35, 25, 15, 10, 5, 2.5, 1, each with the kg plate gyms have (25, 20, 15, 10, 7.5, 5, 2.5, 1.25, 0.5), not a conversion (a 45 lb plate is 20.4 kg), so a kg total is real. Bars 45, 35, 15 lb or none (20, 15, 7 kg), kept per unit on the phone (coach-plates-bar-lb/kg). Typed weight → plates by a small dynamic programme in half-pound (quarter-kilo) steps: fewest plates, the usual ones on a tie (cost 100 a usual plate, 101 an odd one: 185 is 45 + 25 a side, not 55 + 15; 155 is one 55), the nearest under when it can't be made ("46 lb can't be made with these plates: 45 lb is the nearest under it."). Tapping plates adds a pair; holding (500 ms) or Backspace takes one off; Clear. lb/kg switches, converting the total and re-picking. "Use 185 lb for set 3" puts it in the set's box (converted to the log's units through shownWeight when the sheet is in the other unit). Opened by the unit in the weight box, a button with a lucide Disc, only on lifts whose plates go on a bar: server/library.js `isBarbell`, the implement Barbell, Trap Bar, Smith Machine or Landmine and not an inverted row (the library calls Inverted row's implement Barbell: found in the browser run, where it came up as a barbell lift), or a trainer's own exercise needing barbells; programs.js marks `barbell` on the exercise, /me's copy passes it on.
- The rest bar (src/programs/RestBar.jsx), between the exercises and the footer, on a new log only (not changing a saved one): a bell, then 0:30, 1:00, 1:30, 2:00, 3:00; the program's rest for the group of the set last written in (or the first exercise) ringed, or the nearest of the five. A tap starts it: blue bar, a conic ring, the clock (from an end time, so a phone asleep comes back right), "Rest · next: 3a, set 3" (another round of the group, or the next done exercise), +15 s, Skip. At 0:00 a chime if the bell is on (two sine notes, 880 and 1318.5 Hz, from one AudioContext made on the tap, as phones allow sound only after one; none if the page comes back more than 5 s after the end), navigator.vibrate where it exists (not iPhones: why the mock-up's "buzz" became the chime), then back to the five. The screen is kept on with the Wake Lock while it runs (a locked phone can't play a sound), taken again when the page is seen. The bell's choice kept on the phone (coach-rest-chime), on to start. On an iPhone with the ring switch on silent the chime may not sound (the manual says so); navigator.audioSession was left alone, as "playback" would stop the gym's music.
- Escape while Plates is open closes Plates only, not the log.

Tested: test/plates.test.mjs (new, 5): Glenn's plates and their kg matches; 185 is 45 + 25; the fewest plates (225, 155, 47, 100 kg, 62.5 kg); the bar alone, the nearest under, nothing under the bar; totals. A browser run against the real server at 375 wide, light and dark (a strength program, Smith machine squat as the plate lift, a pair made with superset, a session logged on Dec 22): the pair marked, last time under each, the rest bar with 2:00 ringed (the program's), 175 greyed in the squat's empty weight box, boxes 44 px; Plates: 185 typed → 45 + 25 a side, a tap of 10 → 205, kg → 92.5 kg, 46 → the nearest-under words, Use → 185 in the set; 1:30 started → 1:29 counting, "next: Smith machine squat, set 2", Skip; the bell off kept as "off"; with the browser's clock moved on 31 s, the chime's two notes at 0:00 and none with the bell off; the 1 to 10 buttons 44 px. The whole test folder: 145 pass, the 2 known studio-numbers failures (Found in testing). Found in the run and fixed: an empty kept bar read as 0, "No bar" (now the 45 lb bar until one is picked). Not tested: a real phone's sound, silent switch, wake lock and holding a plate by touch (Chromium on a desktop); /me's copy of the form for a client (the same component, its data passes `barbell` and lastTime).

Files: src/programs/LogSession.jsx, src/programs/Plates.jsx (new), src/programs/RestBar.jsx (new), src/lib/plates.js (new), server/library.js (isBarbell), server/programs.js (barbell), server/index.js (/me's copy), test/plates.test.mjs (new), MANUAL.md (5.x Logging a session: numbers and last time, grey boxes, Plates, Resting between sets), CHANGELOG.md, BRAINSTORM.md (idea 8 out).

**The At a glance spinner centred in the panel** (29 Dec 2026; Glenn, an iPad screenshot of "Getting your day ready" sitting just under the greeting: "Can you center our loading spinner vertically on that panel?"; build 1.0.243).

LoadingRings (src/chrome/LoadingRings.jsx) takes `fill`; with it, `.cx-loading-fill` (src/index.css) gives it the rest of the screen, `min-height: calc(100dvh - 15rem)` (the top bar, the page heading and the greeting), and centres the rings and words in it. Only At a glance uses it (src/tabs/HomeTab.jsx); the other spinners stay as they were, inside cards. Checked in Chromium with the programs answer held so the spinner stays up: phone 375×812 and iPad 704×1000, dark, the rings and words midway between the greeting and the bottom bar.

**Gone quiet on At a glance (Ideas scout, 28 Dec 2026, idea 4)** (29 Dec 2026; Glenn, shown the mock-up on the real At a glance (a fourth line of Your clients, closed and open) with the rulings asked: 2 weeks, red at 4, a Studio session counting, only clients with a program: "Build it"; build 1.0.242).

Today, before: At a glance's Your clients had New program, Measurements and Fitness tests; the Clients list's "Nothing booked" is the schedule, not training. Checked first.

From Studio: its masters' Follow up › **Stopped training** (server/stopped-training.js, 8 Dec 2026): no session with a trainer for `DAYS` 14, red at `RED_DAYS` 28, counted from the latest of the last session, the day put on the trainer's list and the day the membership began, so a new link gets its two weeks. Copied: the 14 and 28, and the "latest of" start. Its **At risk** Away is the same 14 days. Not copied: Studio stretches the days by a trainer's time off (`offDays`); Coach has no time off to read.

How it works:
- src/lib/gone-quiet.js `goneQuiet(client, newestProgram, today)`: none for no program, archived, the trainer's own record or muted "quiet". Trained = the later of `lastLoggedOn` (Coach) and `lastSessionOn` (Studio's client list, any session, numbers written or not: so a Studio session counts at no extra call). Since = the latest of trained, the program's createdAt and the client's `since`. Listed at 14 days; red at 28; note "N weeks · last Mon D" or "N weeks · nothing logged yet".
- server/index.js `withLastMeasured` also reads each client's last `done_on` in coach_workout_logs (one grouped query) as `lastLoggedOn`. trainer-settings `MUTE_KINDS` adds "quiet"; Reminders (src/clients/Reminders.jsx) has a fourth tick box, **Gone quiet**, "No session logged for 2 weeks".
- At a glance (src/tabs/HomeTab.jsx): `ClientsFold` kind "quiet", Moon icon, title **Gone quiet**, longest first; its rows add a message button (MessageCircle, Shell's `messageClient`, which opens their conversation) before the mute bell, and a footnote "A current program and no session logged, by you or them, for 2 weeks. A Studio session counts."
- Different from the mock-up: with two buttons and the chevron the name was cut short on a phone ("Le…"), so this list puts the note under the name.

Tested: test/gone-quiet.test.mjs (new, 5): Studio's numbers; never for no program, archived, self or muted; 13 days not, 14 listed, 28 red with the words; a Studio session counts; a new program or client gets its two weeks, and never logged says so. A browser run against the real server at 375 wide, light and dark, with dates moved back in the scratch database: lastLoggedOn on /api/clients; three listed in order (5 weeks red, 3 weeks, never logged) and one who trained 3 days ago not; the message button opens Jordan's conversation; the bell mutes Lee (count 3 to 2, muted ["quiet"]). Not tested: a Studio-linked trainer's clients (needs Studio's fixture), whose Studio sessions come from Studio's lastSessionOn.

Files: src/lib/gone-quiet.js (new), src/tabs/HomeTab.jsx, src/Shell.jsx, src/clients/Reminders.jsx, server/index.js, server/trainer-settings.js, test/gone-quiet.test.mjs (new), MANUAL.md (3.4 Your clients; 4.3 Reminders), CHANGELOG.md, BRAINSTORM.md (idea 4 out).

**How to do it, on /me (Ideas scout, 28 Dec 2026, idea 3)** (29 Dec 2026; Glenn, shown the mock-up on the client's real page (the link under each exercise and the sheet it opens) and asked words only or pictures or his clips too, whether to hide a family until he has reviewed it, and the line "checked by Trainability": "Build it", taken as the recommendations, words only and hidden until reviewed; build 1.0.241).

Today, before: /me showed each exercise's name, dose, the trainer's note and last time (`Exercise` in src/me/MePage.jsx); the library held no instructions. Checked first.

From Studio: nothing. Studio's exercise list (`src/lib/coach-exercises.js`, written from Coach's library) is names, families and measures only. The review is Coach's own: the same Approve / Flag / Take back card (`Marker`) every exercise, condition and principle has on Review Coach IQ.

How it works:
- Words: coach-iq/how-to.json, one set a family (139), keyed by the exf… id: 3 or 4 steps and what to feel, written to suit every version in the family. Drafted by a helper agent from the family list with rules (plain words, second person, no reps or percentages, no medical claims, no stop lines since the app adds those). Families it was unsure of, for Glenn's review: Squat (jump squat not covered), Split Squat (jumping lunge, the hold), Lunge (forward, back or side in one), Carry (overhead and front-rack hold the weight differently), Pigeon Stretch and Leg Curl (two set-ups, either/or wording), Calf Raise (general), Turkish Get-Up, Clean, Snatch (too technical to learn from four lines), Nordic Curl (needs someone or something to hold the heels), Pelvic Floor Contraction (the "stop passing urine" cue), Foam Rolling (its feel line says "never sharp pain"), Handstand Push-Up (assumes they can kick up to a wall).
- Stored: `library.howToOf(familyId)` gives the family's own `howTo` (kept on the family doc in coach_iq_docs, as edits and approvals are) or else the file's draft. `library.clientHowTo(exerciseId)` gives `{steps, feel, joints}` only when the family's is `status: "reviewed"`; joints are the version's `cautions.joints`. `iq-check.js` checks a family's howTo (2 to 5 steps, a feel, each at most HOW_TO_MAX 160, status draft or reviewed).
- Review: `reviewFamily` adds `howTo` (with its mark). Marks have a new kind "howto" (reviews.KINDS), target the family id. PUT /api/coach-iq/review/howto/:family writes the status into the family's howTo (the draft written in) as an exercise's approval is written into the exercise. PUT /api/coach-iq/library/families/:id/how-to (`iq-edit.howToFrom`) saves changed words as a draft and takes back an approval ("The words changed."), so changed words are hidden until approved again.
- Review Coach IQ (src/tabs/ReviewTab.jsx): a **How to do it** card above a family's exercises: "Clients see this on their page once it is approved, under every exercise in {family}.", the steps, *What they should feel*, **Edit** (`HowToForm` in src/review/LibraryEditor.jsx: a step a line, then what they should feel, **Save**), and Approve / Flag.
- /me: `programForClient` adds `howTo` to an exercise when there is one. `Exercise` shows **How to do it** (CircleHelp icon, cx-link) under the note; it opens `HowToSheet` (src/me/HowTo.jsx, DialogShell): the name, "Today: {dose}", the trainer's note first in a cx-note ("From Ria: …"), How to do it (numbered), What you should feel, "Stop and tell Ria if" with `stopWords(joints)` (src/lib/how-to.js: "Your knees hurt (a sharp pain, not just effort).", "Your lower back hurts …", "Anything hurts …" with none), then "Coach IQ's words, checked by Trainability. Not sure? Ask Ria before you try it." and **Got it**. On a trainer's own page: "Stop if", and no "Ask …".
- Different from the mock-up: the steps in the mock-up were mine; the built ones are the drafts.

Tested: test/how-to.test.mjs (new): every family has a draft within the limits; the stop words; through the real server, nothing on /me before approval, a trainer can't approve (404), a flag needs words, an unknown family is 404, approved shows under that family's exercises only with the steps, feel and joints, too few steps is refused with the library's reason, changed words hide it until approved again, Take back hides it. check-iq passes; me-flow and program-copy still pass. A browser run at 375 wide, light and dark: the card on Review Coach IQ, Approve, then the link on the client's page (only under the approved family) and the sheet. Not tested: a client of a Studio-linked trainer (needs Studio's fixture).

Files: coach-iq/how-to.json (new), coach-iq/README.md, server/library.js, server/iq-check.js, server/iq-edit.js, server/reviews.js, server/index.js, src/me/HowTo.jsx (new), src/lib/how-to.js (new), src/me/MePage.jsx, src/tabs/ReviewTab.jsx, src/review/LibraryEditor.jsx, test/how-to.test.mjs (new), MANUAL.md (3.9 How to do it; 5.8 How to do it), CHANGELOG.md, BRAINSTORM.md (idea 3 out).

**A program used for another client (Ideas scout, 28 Dec 2026, idea 1)** (29 Dec 2026; Glenn, shown the mock-up of the link beside Print, the first step and the list of changes: "Yes, mock up idea 1", then "Yeah" to building it as mocked up; build 1.0.240).

Today, before: the only copy of a program was **Start the next block** (`nextBlock` in server/programs.js), for the same client and only after a stall. A program that worked for one client was rebuilt question by question for the next. Checked first.

From Studio: Studio has no programs. Its nearest is a campaign's **Copy to a new draft** (a quiet button with a copy icon), so the link here is a `cx-link` with lucide's Copy icon beside **Print for the client**. The client picker is Studio's searchable PersonPicker, as in New program; the client's level and place start as DetailsForm starts them (`/clients/:id/level`, `/clients/:id/place`), with Coach IQ's reason under them.

How it works:
- `copyFor(trainerId, program, client, placeId, {name, level}, {studio, make})` in server/programs.js. It builds the program as the new client would have it (their id, name, place and level) and asks `context()` for their place, limitation rules and 1RMs, exactly as the program check would. For each row with a library exercise it gathers reasons: `library.placeCheck` says "no" (needs equipment the place doesn't have), `library.limitsCheck` says "no" (their limitations say to avoid it), or its level is above the chosen level (LEVELS order). With a reason, it takes `library.alternativesFor(id, {place, level, rules})`, as Swap offers them, preferring one with no "ask first", and never one the day already has (first try picked Box squat twice on one day: the test caught it). With none, an amber note says so and the exercise stays.
- Weights: a row (not a warm-up or cool-down part) with a written weight, not a percentage, is the first client's. With the new client's 1RM for the (possibly swapped) exercise it is worked out again, `percentForReps(topReps(reps))` of the 1RM, rounded to the trainer's step (`toStep`) and written in their units (`weightText`), and the change is listed with why ("80% of Jordan's 1RM (80 kg) for 5 reps"). Without one, the weight is left out and a note says so ("Jordan has no 1RM for it, so Avery's 135 lb is left out. Test it, or set it after their first session."). A percentage stays a percentage.
- Nothing is made until `make`: the copy is inserted as nextBlock does (new program, days and rows, `insertWithNewId`), with the new client, place, level and name. The first program is not touched.
- Route `POST /api/programs/:id/copy` (server/index.js), body `{clientId, placeId, name, level, make}`: the program must be the trainer's; a name and one of LEVELS are needed (400 otherwise); `programWorld` checks the client and place are theirs (400 otherwise); Studio sessions for the new client are read as a program's check reads them. On make it tells the client of a new program (`tellNewProgram`) and returns the id and the list. LEVELS is now imported from coach-iq.js in index.js.
- Screen: src/programs/CopyProgram.jsx. Step one, *Use {program} for another client*: the words from the mock-up, **Client** (choosing one turns "Avery's strength" into "Jordan's strength"), **Name**, **The client's level**, **Where they train**, then **Next** / **Cancel**. Step two, *What changes for Jordan*: "{name}, N days, M exercises. Coach IQ's changes (the other K stay as they are):", each "From → To" with "Day A · why", then the amber Coach IQ notes, then **Make it for Jordan** / **Back**. Making it opens the new program with "Jordan's strength made for Jordan." Designer takes `clients` (ProgramsTab passes the active ones) and shows the link only when it has them.
- Different from the mock-up: the level is on step one (the mock-up had only client, place and name), since level is one of the three things Coach IQ swaps for and the trainer may know better than Coach. The count line said "0 stay as they are" when everything changed; it now leaves that out.

Tested: test/program-copy.test.mjs (new) through the real server: an advanced two-day program of Avery's with 100 kg on two lifts and a 1RM for Jordan on only one. As advanced, the only change is that lift's weight from Jordan's 80 kg, and one note for the other; as a beginner, every swap says "above Jordan's level (beginner)"; a wrong level or someone else's client is 400; looking makes nothing; making it gives Jordan's program with the same days and exercise count, no exercise twice in a day, and Avery's untouched. A browser run at 375 wide, light and dark: the link, choosing Jordan renames it, the list of changes, Make it opens Jordan's program with the note. check-ui, check-docs and the build pass. Not tested: a client from Studio (needs Studio's fixture), and limitations and a place with too little equipment by hand (they go through the same checks the program check uses).

Files: server/programs.js, server/index.js, src/programs/CopyProgram.jsx (new), src/programs/Designer.jsx, src/tabs/ProgramsTab.jsx, test/program-copy.test.mjs (new), MANUAL.md (5.1, Using a program for another client), CHANGELOG.md, BRAINSTORM.md (idea 1 out).

**A session log that can't be lost (Ideas scout, 28 Dec 2026, idea 2)** (29 Dec 2026; Glenn, shown the mock-up on the real log screen and asked how long to keep it, a day or until midnight, and whether to show a line by Save: "Yes" to a day and the line, then "Build it"; build 1.0.239).

Today, before: Log this session (src/programs/LogSession.jsx) held everything in memory until **Save the session**; a reload, a call or a closed app lost it. Checked first.

From Studio: Studio's desk chat keeps a half-typed message for the one signed in (`desk/DeskChat.jsx`, `KEPT_KEY` in sessionStorage, keyed by who). Copied: one kept draft a log, never shown to another. Different: localStorage, not sessionStorage, because a phone closing the app (or iOS killing a home-screen app) ends sessionStorage, which is the very case.

How. `src/lib/log-drafts.js` (new): `draftKey` (the program, the day, the saved log being changed or a new one, and whether the client is logging their own on /me or a trainer theirs, so the two never meet), `readDraft` (a day old: forgotten on reading), `writeDraft` (keeps `since`, when the log was first kept), `dropDraft`, `dropDrafts` (all, at logging out; or only the old ones, swept on each opening), `draftSummary` ("3 of 6 exercises written, a note on the session, and a note about pain"; an exercise counts when it differs from how the form opened; none touched isn't said) and `sinceWords` ("at 9:42 AM", "yesterday at 9:42 AM"). In the form: every change is written as it is typed; going back to how it opened forgets it; while the offer is up nothing is written over the kept one. Opening a log with one kept shows a note (cx-note) at the top: **You were logging Day A** (a trainer: **You were logging Avery's Day A**), *Started at 9:42 AM on this phone and not saved: …*, with **Carry on with Day A** (primary; puts back the day, times, how they came in, every exercise by its id, and the note) and **Start again** (quiet; forgets it). A line by Save, always: *Kept on this phone as you type, until you save it. Not saved within a day, it's forgotten.* Forgotten on saving, on **Discard** in the close-without-saving dialog, and on logging out (useAuth's `logout` for trainers, /me's **Log out** for clients; not on a session simply running out, so signing in again keeps it).

What turned out differently. The first try said "0 of 8 exercises written" when only the note was typed; now only what was written is said, and "the day or a time changed" when that is all.

Tested: test/log-drafts.test.mjs (new, 3 tests): the keys kept apart (client and trainer, new and changing), kept since the first keep, forgotten after a day, dropped one by one, all at logging out without touching anything else, only the old ones, and the summary and times in words. In the browser, as a client on /me at phone width: typing a note, reloading, the offer, **Carry on** putting the note back, saving leaving nothing kept and nothing offered; and **Start again** forgetting it. Not tested: a real phone closing the app (the browser reload is the same storage).

Files: src/lib/log-drafts.js (new), src/programs/LogSession.jsx, src/hooks/useAuth.js, src/me/MePage.jsx, test/log-drafts.test.mjs (new), MANUAL.md 5.7 and 5.8, CHANGELOG.md, BRAINSTORM.md.

The idea as the scout wrote it, with the ruling:

  2. *A session log that can't be lost* (trainers and clients). What is typed
     is kept on the phone as it is typed; reopening the day offers **Carry on
     with Day A**. Why: crashes and lost work were the top complaint, 35% of
     164 critical reviews of ten coaching apps (a rival app's own count, not
     a fair sample: https://coachway.io/articles/what-clients-say-about-coaching-apps/).
     Today: src/programs/LogSession.jsx holds everything in memory until
     **Save the session**; a reload or closed app loses it. Size S. Ruling
     needed: how long an unfinished log is kept (a day?), since it can hold
     pain and notes on a shared phone.
     **Ruled 29 Dec 2026** (Glenn, shown the mock-up: "Yes"): kept a day (24
     hours), for each person signed in (Studio's desk-chat drafts, kept per
     person, are the model), deleted on save, on Discard and on logging out;
     reopening offers **You were logging Day A** with **Carry on with Day A**
     and **Start again**; the line by Save is shown ("Kept on this phone as
     you type, until you save it. Not saved within a day, it's forgotten.").
     Waiting for "build it".

**Oura out of Billy (Ideas scout, 28 Dec 2026, idea 5)** (29 Dec 2026; Glenn, shown Oura's agreement and what Billy sent: "Yes take Oura out of Billy"; build 1.0.238).

How it was checked. Studio's Billy reads no tracker, so nothing to copy. Oura's "API and MCP Agreement" (cloud.ouraring.com/legal/api-agreement, effective 8 June 2026) was re-read: 4(d) says Oura data may be used with a large language model only through Oura's own MCP server, and the Oura API may not be used to "develop, train, fine-tune, evaluate, prompt, or otherwise provide input" to any AI model; 4(c) makes the prohibited uses apply even with the user's consent; 2(a)(i), the looser line, allows AI use with consent but through the MCP server; 2(b) wants any third-party AI bound by terms no less protective; 5(f) wants a user's data deleted within 72 hours of asking. Coach reads Oura through the API and was putting the ring's mornings, session heart rate and workouts into Billy's client_progress answer to Claude: the "prompt" case. WHOOP's API terms (developer.whoop.com/api-terms-of-use, 6 Oct 2026) were read too, for later: 4.2 wants explicit opt-in before WHOOP data is exposed to a third party, bars training any AI model on it, and 3.1 bars giving medical or professional advice; opt-in is needed but not said to be enough, so WHOOP's written OK (apisupport@whoop.com) is the safe path. Shown to Glenn: the exact lines Billy received (for example "Readiness 58 · Pay attention · HRV balance, last night's sleep low · slept 6h 40m", "Avg 128 · peak 164 · 18 min hard"), and the wording for either ruling.

What changed. Billy's `client_progress` (server/index.js) no longer has a tracker part for any kind, and no longer asks Oura; a comment says why. Billy's description of the tool (server/billy.js) now says "never their health tracker (an Oura ring's readiness, heart rate or workouts are not shared with you: if asked, say the trainer can see them on the client's Tests tab in Coach)". Manual 4.11: "Billy can read the same when you ask how a client is doing (chapter 6)." became "Billy doesn't read it: Oura's terms don't allow its data to be sent to an assistant." The client's consent words are unchanged: they never named Billy, and now that is true. The unused `trackerWords` import went.

Tested: a new test in test/oura.test.mjs with a stand-in Claude: with Avery's ring connected, the trainer asks Billy how Avery is doing; client_progress answers about Avery with nothing of the tracker, readiness, heart rate or Oura in it, Oura is not asked, and the tool's description says "never their health tracker". The Oura, tracker and session-numbers tests pass (28).

Glenn's to do: write to Oura asking whether Coach may give a client's ring data to Billy (Anthropic's Claude), through the API or their MCP server; and, before WHOOP is offered, to WHOOP. Until an answer, Billy stays without it.

Files: server/index.js, server/billy.js, MANUAL.md, test/oura.test.mjs, CHANGELOG.md, BRAINSTORM.md.

The idea as the scout wrote it:

  5. *Oura and Billy: check the rules* (everyone with a ring). Oura's API
     agreement, in force since 8 June 2026, bars using its API to prompt any
     AI model; AI use goes through Oura's own MCP server only (section 4(d),
     https://cloud.ouraring.com/legal/api-agreement). Section 2(a)(i) reads
     more loosely, so ask Oura; this is a reading, not legal advice. Today:
     Billy's `client_progress` sends readiness, heart rate and workouts to
     Claude (server/index.js), and the consent words (`OuraConsent` in
     src/oura/OuraParts.jsx) don't mention Billy. The screens are not the
     issue. Whoop's terms of 6 Oct 2026 also want opt-in before its data goes
     to a third party, and ban training AI on it
     (https://developer.whoop.com/api-terms-of-use/). Size S. Ruling needed:
     take Oura out of Billy until Oura answers? Glenn's to do: write to Oura.
     (29 Dec 2026, build 1.0.236: WHOOP and Fitbit, added that day, are kept
     out of Billy until this is ruled on; Oura's part is unchanged.)

**Only Oura offered for now; WHOOP and Fitbit hidden** (29 Dec 2026; Glenn, after build 1.0.236: "can we hide these connections for now, and just show Whoop. Until we are ready to relase Coach I want to start with only one device that we support", then "just show Oura.. not Whoop"; build 1.0.237).

`OFFERED` in `src/lib/trackers.js` lists the trackers Coach offers: `["oura"]`. `server/trackers.js`'s new `offered(kind)` is that list and the kind's keys being set, and everything that decides what is offered asks it: the kinds sent to /me, the link page and the record, connecting from /me or a link (503 for any other), reading a connection and the Clients list. So with WHOOP's and Google's keys set on the host, nothing of theirs shows or can be started. WHOOP and Fitbit stay built and tested: to offer one, add it to the list. `COACH_TRACKERS=oura,whoop,fitbit` overrides the list for `test/trackers.test.mjs` only (never on a host). With one tracker offered the screens use its own words, as before 1.0.236: **Your Oura ring**, **Connect your Oura ring**, **Link for Sam to connect Oura**, and the record's section is **Oura ring** before connecting too (it said **Health tracker**, fixed here). The manual went back to its Oura-only 4.11 and 5.8 (from build 1.0.235's), since that is what people see; README says how to offer the others; CHANGELOG's line says Oura is the one for now. Studio prompt 13 is held until WHOOP or Fitbit is offered.

Tested: a new test starts a second Coach with WHOOP's and Google's keys set and no override: the record and the link page offer `["oura"]` alone, and starting WHOOP or Fitbit from a link answers 503. All 21 tracker and Oura tests pass. Screenshots of the record, /me and the link page at phone width, light and dark.

Files: src/lib/trackers.js, server/trackers.js, server/index.js, src/oura/OuraSection.jsx, test/trackers.test.mjs, MANUAL.md, README.md, CHANGELOG.md, docs/STUDIO-PROMPTS.md, BRAINSTORM.md.

**Health trackers: WHOOP and Fitbit beside Oura, one at a time** (29 Dec 2026; Glenn: "Can we add Fitbit and Whoop to the functionalities we added for Oura?", and, told what each gives, "Build both"; build 1.0.236).

What was built. Everything Oura does now works for a WHOOP and a Fitbit (or Pixel Watch) too: the client connects theirs on /me or from the trainer's one-time link, and the trainer sees the morning, heart rate in their sessions and their own workouts on the record's Tests tab, the morning on the Clients list, and Studio gets it on the same route. A client has one tracker at a time; connecting another revokes and forgets the first.

- **Shared core.** `server/tracker-core.js` makes a provider from a small config (authorize URL, token URL, scopes and the ones required, revoke, renewal extras, whether the renewal key is re-sent, a key check after connecting, and how to read a refusal). It keeps Oura's rules: keys sealed with `COACH_LINK_SECRET` in one row a client (`coach_trackers`, with `coach_tracker_starts` for the OAuth state), one renewal at a time per client, one read per URL in flight, ten minutes in memory, a read refused once renewed once and then dropped with the reason kept. Oura stays on its own tables and code (`server/oura.js`), untouched but for `spendLink`, so the link is spent only after whichever tracker is kept. When one kind is kept, the other kind's row is disconnected through a module registry so its key is revoked at the maker, not just deleted (a test caught WHOOP's key left unrevoked when the row was deleted first).
- **WHOOP** (`server/whoop.js`, API v2): scopes `read:recovery read:sleep read:workout read:body_measurement offline`; its renewal key is single use, so each renewal keeps the new one; revoke is `DELETE /developer/v2/user/access`. Collections follow `nextToken` (25 a page, 10 pages at most). WHOOP sends no heart-rate readings to apps, so a session's heart rate is the WHOOP workout that overlaps it: average, peak, strain and minutes in its zones, hard being zones 4 and 5, against WHOOP's own maximum heart rate (`/user/measurement/body`), else 220 less age. The morning is Recovery in WHOOP's colours (Green 67+, Yellow 34+, Red under 34) with HRV, resting heart rate and sleep.
- **Fitbit** (`server/fitbit.js`), on Google's Health API, since the old Fitbit Web API was retired (30 Sep 2026): Google sign-in with `access_type=offline` and `prompt=consent`, scopes `googlehealth.health_metrics_and_measurements.readonly`, `.activity_and_fitness.readonly` and `.sleep.readonly`; Google doesn't re-send the renewal key, so the old one is kept. After connecting, Coach asks `/v4/users/me/identity`; a 400 with ACCOUNT_NOT_LINKED means the client hasn't set up Google Health in the Fitbit app, and it says so (*Fitbit wasn't connected: Google Health isn't set up yet.*). Data types read: heart-rate (every few seconds, so a session gets a little line like Oura's), exercise, sleep, daily-resting-heart-rate and daily-heart-rate-variability. A Fitbit gives no readiness score to other apps, so Coach shows the night instead: HRV big, sleep and resting heart rate, with a line saying what a low HRV or high resting rate can mean.
- **One answer for every kind.** `server/trackers.js` dispatches to oura, whoop or fitbit and gives the screens and Studio one shape (morning, sessions, workouts, maxHr), with `tracker` naming the kind. The pure helpers and the words (names, devices, "by the ring/WHOOP/the Fitbit", Readiness/Recovery/none, what each needs) are in `src/lib/trackers.js`.
- **Routes.** New `/tracker` paths beside every `/oura` one (`/api/me/tracker`, `/api/tracker/link`, `/api/clients/:id/tracker`, `/api/trackers/today`); the `/oura` ones still answer, for pages already open. `/api/whoop/callback` and `/api/fitbit/callback` come back to `/me` or the link page with `?oura=<result>&kind=<kind>`.
- **Screens.** /me shows **Your health tracker** with **Connect Oura**, **Connect WHOOP** and **Connect Fitbit** (each with what it needs) where more than one is set up, and only Oura's words where Oura alone is; the trainer's link page lets the client pick in the same way; the record's section is **Health tracker** until one is connected, then named for it, with **Link for Sam to connect a tracker** and **Stop reading WHOOP**. The full-width choices use `cx-btn-quiet` (I first wrote a `cx-btn-secondary` that doesn't exist; check-ui caught the level). The consent words name no maker until one is picked ("the key your tracker's maker gives it").
- **Studio.** `/api/client-link/oura/session` answers for any kind, adding `tracker` and `scoreName` (Readiness, Recovery or null); WHOOP's `after` carries strain and zones and no recovery curve. Studio's chips read `before.score` and `before.label`, so a WHOOP shows there already; a Fitbit has no score. Prompt 13 in docs/STUDIO-PROMPTS.md asks Studio to show the name and a Fitbit's HRV, waiting for Glenn.
- **Billy.** Only an Oura ring's is given to Billy, as before. Glenn pasted the Ideas scout batch the same day, whose idea 5 says WHOOP's terms (6 Oct 2026) want the client's opt-in before its data goes to a third party and Oura's agreement 4(d) may bar AI use altogether; so WHOOP and Fitbit stay out of Billy until he rules (`server/index.js`, the client_progress tracker part; `server/billy.js`'s description says so).

What turned out differently. Moving the Oura tests onto the shared answer showed their stand-in Oura used UTC for "today", so run after 4 pm Pacific the morning was a day off (readiness 74 for 58); `test/fake-oura.mjs` and `test/oura.test.mjs` now use Los Angeles. The two studio-numbers failures in Found in testing may have the same cause (not checked).

Tested: `test/trackers.test.mjs` (new, 8 tests, with `test/fake-trackers.mjs`, a stand-in WHOOP and Google): connecting WHOOP from /me and what the record, Clients list and Studio route then show; one shared renewal for calls arriving together; a Fitbit replacing a WHOOP and WHOOP's key revoked; Google's renewal key kept; refused scopes, Google Health not set up, a membership ended, disconnect; the trainer's link with a choice; a WHOOP drop. `test/oura.test.mjs` passes with the new redirects. Screenshots at phone width, light and dark, from a local copy pointed at the stand-ins. **Not tested:** real sign-ins at WHOOP and Google, which need Glenn's own developer apps.

Glenn's to do: make the WHOOP app (developer.whoop.com, redirect `https://trainabilitycoach.com/api/whoop/callback`, the privacy policy address; 10 members before WHOOP reviews it) and the Google Cloud project (Google Health API on, an OAuth client with redirect `https://trainabilitycoach.com/api/fitbit/callback`, each client added as a test user, 100 at most, keys lasting 7 days until Google verifies it, which needs a yearly security assessment); then set `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET`, `FITBIT_CLIENT_ID` and `FITBIT_CLIENT_SECRET` on the host. Until then only Oura is offered.

Files: server/tracker-core.js, server/whoop.js, server/fitbit.js, server/trackers.js (new); server/oura.js, server/index.js, server/db.js, server/billy.js; src/lib/trackers.js (new); src/oura/OuraParts.jsx, OuraSection.jsx, MeOura.jsx, OuraLinkPage.jsx; src/me/MePage.jsx; src/tabs/ClientsTab.jsx; test/trackers.test.mjs, test/fake-trackers.mjs (new); test/oura.test.mjs, test/fake-oura.mjs; MANUAL.md 4.11 and 5.8; README; CHANGELOG; docs/STUDIO-PROMPTS.md (13); BRAINSTORM.md (the Whoop idea moved here; the Ideas scout batch added to Next up).

The idea it came from, as it stood in BRAINSTORM's Ideas:

- **Health trackers: Whoop next.** (21 Oct 2026; Glenn: "With the
  measurements, let's integrate with health tracker devices such as Oura,
  Whoop, and Fitbit. Let's go with them one by one and see what's possible."
  Oura is built: NEURALBRAIN, build 1.0.225. Fitbit not yet looked at.)
  **Whoop**, read from its API specification
  (api.prod.whoop.com/developer/doc/openapi.json) and developer pages
  (developer.whoop.com: webhooks, rate limiting, OAuth, app approval,
  workout), 22 Oct 2026; Glenn: "Now let's see what whoop offers", then "Yes,
  add it under ideas":
  - **Access**: OAuth2, the member consenting per scope (`read:recovery`,
    `read:cycles`, `read:workout`, `read:sleep`, `read:profile`,
    `read:body_measurement`; `offline` for a refresh token). **Tiers**: every
    app starts at 10 members (Sandbox, no request), then 100, 1,000, 5,000
    and unlimited, each asked for in the Developer Dashboard and reviewed by
    hand; from 100 up, half the current tier must be connected first. A Whoop
    strap needs a membership to work at all.
  - **Workouts** (`/v2/activity/workout`), detected or started by the member,
    with a sport (*Weightlifting*, *Strength Trainer*, *Functional Fitness*,
    *HIIT* …) and, once scored: **strain**, **average and maximum heart
    rate**, **minutes in each of six heart-rate zones** (`zone_durations`),
    kilojoules and the share of heart rate recorded. **No heart rate over
    time** at all, unlike Oura: summaries only. Strength Trainer's sets and
    reps aren't in the API.
  - **Recovery** each day: a 0–100% score, resting heart rate, HRV (RMSSD);
    SpO2 and skin temperature on 4.0 and up. Also sleep (performance,
    stages), the day's cycle (strain, average and maximum heart rate, steps)
    and body measurements (height, weight, Whoop's maximum heart rate).
  - **Webhooks** (v2) for workout, sleep and recovery, updated or deleted,
    signed (HMAC SHA256 of the timestamp and body with the app's secret),
    retried five times over about an hour. Rate limits 100 a minute and
    10,000 a day by default.
  - **No sample data**: unlike Oura's sandbox, testing needs a real Whoop
    member, which the first tier allows.
  - **What it gives Coach**: (1) a personal-training session's **strain,
    average and maximum heart rate and minutes in each zone**, better than
    Oura's, when Whoop recorded it as a workout (the strap detected it, or the
    client started Strength Trainer or Weightlifting), matched by time to the
    Studio session; not recorded, only the day's totals; (2) **recovery
    before the session** on Today ("Recovery 34% · HRV 41 ms · RHR 58"), as
    Oura's readiness; (3) the client's own workouts with strain and zones.
    Connected the same way, a **Connect Whoop** link from the client's page.
  - **Glenn's to do before real clients**: create the app in Whoop's Developer
    Dashboard (with a privacy policy URL), test with one Whoop member, and
    ask for the next tier before the eleventh.

**Back to a list: Studio's square arrow, on every page** (28 Dec 2026; Glenn, with a screenshot of a program's "‹ All programs" link sitting against the header's border: "The back link on the top left is too close to th header border, we need more margin there, how does Studio deal with back buttons? Maybe we should copy what it does and do a sweep on Coach"). Build 1.0.235. Studio's way (origin/main, e.g. src/components/AdsSettings.jsx and InquiriesView.jsx): no text link; a round icon button (`iw-icon-btn`) with ChevronLeft, labelled for where it goes, beside the page's name, inside the page's own padding. Coach already did that on a client's record (ClientsTab, since review phase 3), Messages and /me; two pages still had the older text link, flush under the header: a program (Designer, "All programs") and a book in Review (Books, "All books"). New src/chrome/BackRow.jsx: Studio's square (Coach's cx-icon-btn, which is Studio's iw-icon-btn: 32px, 8px corners, a 1px --iron-line edge; ChevronLeft 20; gap-2; its aria-label where it goes, title Back), then the list's name in grey, 16px above (pt-4) under the header. First built as the record's round bare button (cx-icon-bare, 22px); Glenn asked "is that what it looks like on Studio as well?", was shown both side by side, saw that Studio's own way (the page's title beside the arrow) put the title twice on a Coach page whose card already has it ("But now the title and back kind of duplicates now"), and chose "Use Studio's square arrow with the list name". Used now by the record (Clients), a program (Programs) and a book (Books). The in-form "Back" buttons (the program questions' "Back to the kind of program", the exercise dialog, a book's pages, the photo steps) step back within a form, as Studio's do, and stay. MANUAL 6 (programs) now says the arrow ‹ beside Programs. Checked at 375 wide in the running app (a local Coach account and program), dark and light; screenshot sent to Glenn. Also from his screenshot: the program said "Glenn Pineda is no longer on your list"; checked that his own record (self) is in myClients (coach-clients.js clientsOf has no self filter), so that program, which ended Dec 6, before the self record, was most likely made for a Studio client named Glenn Pineda not on his own trainer list, and frozen as it should be; not changed. Files: src/chrome/BackRow.jsx, src/tabs/ClientsTab.jsx, src/programs/Designer.jsx, src/review/Books.jsx, MANUAL.md.

**Sign-in: four views that loop, as Studio's** (28 Dec 2026; Glenn, through the stageshow skill: "can we create animations for the login screen like we did for studio, for these: 1. Program designed 2. Measurements 3. Form check 4. coach IQ"). Build 1.0.234. Copied from Studio's src/auth/LoginStage.jsx (origin/main): four views in the one card at the top of the sign-in, each sliding in from the right (ls-in, 130%) and out to the left (ls-out, "forwards", never "both", for Studio's reason: a backwards-filled slide-out held the card over its own entrance), its rows dropping in (ls-drop) and a dashed row turning booked (ls-book), ticks popping (ls-pop), each view's Cerulean pill under the card coming and going with it; the loop remounts the views by a `round` key every LOOP_MS, and from the second round the first slides in like the rest. Coach's before: Studio's first view only, Oliver's strength block, drawn once and still. Now, 6.6 s each, 26.4 s for the four: (1) Program designed: "Oliver · New program", "4 weeks"; Mon Back squat 5 × 5, Mon Romanian deadlift 3 × 8, Wed Bench press 4 × 6 booked and ticked; "Sent to Oliver". (2) Measurements: "Gustav · Measurements", "Since Oct"; Weight 181.6 lb −3.5, Waist 33.0 in −1.2, Body fat 18.2% −2.1, the falls in Coach's green; "Gustav is down 3.5 lb". (3) Form check: "Rafael · Form check", "Back squat"; side on, a line from the head through shoulder, hip, knee and ankle with the joints as rings (as Billy's lift check tracks them) and the barbell's plate at the shoulder, two reps by SMIL (begun from a timer each round, `beginElement`, since an inline SVG's clock starts with the page), while Depth, Knees and Back wait dashed beside it, then booked and ticked one by one; "Billy checked 2 reps". (4) Coach IQ (the program designer's own name for its checks and plans): "Coach IQ · Oliver", "Next week"; Back squat 235 lb +10, Bench press 165 lb Same, Week 4 A lighter week booked and ticked; "Next week planned". Studio's three names. Pounds and inches: Coach's default units are US. With motion reduced (data-still), only the first view, drawn, with its pill; no timer. What the rehearsal found and changed: the card sat empty for 0.9 s before its first row (rows now from 0.45 s); the form check's right half was empty through both reps (the checks now wait dashed); the plate overlapped the head standing, reading as a second head (the head moved forward, the plate smaller and in --iron); the head floated (a neck added). Filmed in the running app at 375 wide, light and dark: contact sheets across the loop and the seam, close-ups of the figure, and the whole loop recorded and sent to Glenn. Not checked: a real phone, Safari's SMIL timing, a wide screen. Files: src/auth/LoginStage.jsx, src/index.css ("the sign-in").

**Sign-in: "Training with Trainability?" on one line** (28 Dec 2026; Glenn, with a screenshot of the button wrapping onto two lines at phone width: "Can we just keep this as "Training with Trainability?" to keep the button text on one row"). Build 1.0.233. src/auth/LoginScreen.jsx: the link to Studio's /me under *or* now reads "Training with Trainability?" only; its aria-label keeps the whole "Training with Trainability? Open my member page", so a screen reader still says where it goes. The other "Open my member page instead" (on the client step) is unchanged. MANUAL 1 (sign in) says **Training with Trainability?**. Checked at 375 wide in the running app (local, no session needed): one line, 48 px tall, light and dark; screenshot sent to Glenn. Files: src/auth/LoginScreen.jsx, MANUAL.md.

**At a glance: Studio's client list asked once, and the growth rings while it loads** (28 Dec 2026; Glenn sent a six-second screen recording of At a glance on the live site, blank under "Good afternoon, Glenn" for about five seconds before its cards: "This takes a while to load, can we optimize this or at least show and animation while it's loading? Maybe something that build upon the growing rings animation?"). Build 1.0.232. Why it waits: At a glance shows nothing until both the client list and the programs are in (HomeTab `ready`), and both wait on the live Studio. Opening Coach asked Studio for the trainer's whole client list four times at once (GET /clients, /programs, /self and /messages each go through `myClients`; its memory, `req._clients`, lasted one request), with the schedule (/appointments) and the places (/locations, every 10 minutes) besides. server/index.js `studioListShared` now keeps Studio's list per account for 30 seconds and asks once when several ask together; `studio()` forgets it on any change Coach sends Studio (any method but GET), so Coach's own edits show at once; a change made in Studio itself shows within 30 seconds; a refused key (409) or an error is not kept. `studio()` also logs any answer slower than 1.5 seconds, by route only ("Studio took 2.4 s for GET /clients"), so the host log shows what is still slow: not measured here (a cloud session can't sign in to the live site), so how much of the five seconds this saves is for Glenn's next try and the log. The animation: src/chrome/LoadingRings.jsx, the intro's growth rings (CoachIntro.jsx) in small: Studio's hexagon opening out from a solid one in the accent colour, four rings in the drifting hexagons' tones (--hex-1…4), 2.4 s and again, with "Getting your day ready" under it; shown after a quarter of a second so a quick answer never flashes it; with motion reduced (data-still) the rings stand still. On At a glance only for now; it takes `words`, for other screens. Studio has no loading animation of its own to copy (its growth rings are only its intro, src/components/StudioIntro.jsx). Shown to Glenn as recordings in light and dark at phone width, from a page with the app's own CSS, not the running app. All tests run: 118 of 120; the two that fail (studio-numbers.test.mjs, "a Studio trainer sees a client's Studio sessions, read-only" and "Last time, Next time and the 1RM read them") fail the same without this change, so left for Found in testing. Files: server/index.js, src/chrome/LoadingRings.jsx, src/tabs/HomeTab.jsx, src/index.css.

**Oura for Studio's At a glance: one renewal and one read at a time per client** (28 Dec 2026; Studio's session, after building prompt 12 as Studio 3.2.2600 (PR 4790) with a readiness chip on At a glance that Glenn asked for, sent "12, as built in Studio (3.2.2600): one change to how Studio asks": At a glance now asks the route for each of today's sessions still to come, up to 30 at once, and asked Coach to check that a session to come reads no heart rate, that readiness is cached by client and day, that a client with no ring is answered fast, the load against Oura's limits, and to note it in README and NEURALBRAIN). Build 1.0.231. What was already so: a session to come reads no heart rate (`after` only once its end has passed); the cache key is client, kind and dates, not session, so several sessions and trainers share it; a client with no ring is one row lookup (`statusOf`), no Oura call. What wasn't, and was worse than the ask: calls arriving together each went to Oura (the cache fills only when a read finishes), and, when the key had run out, each renewed it. Oura replaces the renewal key on use, so the second renewal is refused, and Coach then dropped the connection: every morning's first At a glance would have disconnected a ring (the route itself already read three kinds at once, so a session opened with an old key could too). server/oura.js: `accessFor` shares one renewal per client (`renewing`; `renewNow`, `accessNow`, which also checks for a renewal started while it read the row), and `collection` shares one read per cache key (`reading`; the fetching moved to `readNow`). test/fake-oura.mjs now refuses a renewal key used twice, as Oura does. test/oura.test.mjs: a connection whose key has run out, six of today's sessions asked at once: still connected, the key renewed once, readiness read once, no heart rate; asked again, nothing to Oura; 20 clients with no ring, no call to Oura. Run against the previous oura.js, that test fails; 12 of 12 with the fix. Load: with this, a client's readiness costs three Oura calls per ten minutes however many sessions and trainers ask; a few dozen sessions a day is a few hundred calls a day at most. Oura's spec (1.44, the file Glenn sent) gives no numbers: a limit per key and one per app, a 429 with Retry-After when either is hit, and webhooks recommended for apps that come near. Coach treats a 429 as Oura not answering (ouraDown), so Studio hides the chip; no retry. Prompt 12's "When to ask" now says what Studio built. README's client-link section too. Files: server/oura.js, test/fake-oura.mjs, test/oura.test.mjs, docs/STUDIO-PROMPTS.md, README.md.

**Oura on Studio's sessions: readiness before, heart rate and recovery after** (28 Dec 2026; Glenn: "Are we able to sync with Studio about th clients Oura information just before, during, right after their workout?"; told that during can't be live (the ring syncs through the phone, often 15 to 60 minutes later), that Studio would ask Coach, and that the consent words would widen, he answered "Yes build it, right before and after is probably enough so drop during"; also earlier: "It's connected now", Oura working live with build 1.0.229). Build 1.0.230. Studio asks Coach, server to server, as the other client-link routes: `GET /api/client-link/oura/session?clientId&date&start&duration&tz&dateOfBirth`, behind `linked()` (COACH_LINK_SECRET, 401 without it). Coach reads Oura as for its own screens (the 10-minute cache, the retry on 401, the drop with a reason) and keeps nothing. It answers `{ connected:false }`, `{ connected:true, membership:false }`, `{ connected:true, ouraDown:true }`, or `{ connected:true, before, after }`: `before` is that morning's readiness (`readinessDays`' shape: day, score, label, low, sleepSeconds, sleepScore, hrv, restingHr) or null; `after` is null until the session's end has passed, then `{ ended, heart: { samples, avg, peak, hardMinutes }, recovery: { minutes:15, bpm, drop }, nextMorning, waiting }`, `waiting` while the ring hasn't synced. Heart rate is read from 5 minutes before to 20 after; the line of readings (`points`) is left out, only the summary goes to Studio. `recoveryOf` (src/lib/oura.js) is new: the lowest reading in the 15 minutes after the session and how far under the peak. During was dropped as Glenn said. Who sees it is Studio's to enforce (the session's trainer(s), admins, master; never front desk), written into prompt 12 (docs/STUDIO-PROMPTS.md), Studio's half, not given to Studio yet. The consent words (OuraParts.jsx, and prompt 11's copy) now say "Every trainer you train with sees it, in Trainability Coach and Trainability Studio."; those who connected before were told "in Coach" (Glenn among them). MANUAL 4.11 says the same, README's client-link section lists the route, CHANGELOG. test/oura.test.mjs: no secret or a wrong one 401; a bad date or start 400; not connected; a session five days ago (before with prompt 12's fields, heart avg, peak and hard minutes, no points, recovery, next morning, the heart-rate window); tomorrow's (before null, after null); a membership that ended. 11 of 11. Not tested: Studio's half, and live. Files: server/index.js, src/lib/oura.js, src/oura/OuraParts.jsx, test/oura.test.mjs, docs/STUDIO-PROMPTS.md, README.md, MANUAL.md, CHANGELOG.md.

**Oura: its list of scopes read leniently, and what it said shown** (28 Dec 2026; with build 1.0.228 live, Glenn connected again and sent three screenshots: Oura's consent page now listing exactly "Sleep, readiness, and activity", "Measured heart rate" and "Recorded workouts", each switch off until he turned it on; then Coach's page saying "Oura wasn't connected: … one was unticked", with the last attempt's dropped note still under it. Glenn: "So when i tick the items on the Oura connection page, it shows this"). Build 1.0.229. What it showed: the %20 fix (1.0.228) made Oura ask for the three scopes; Oura's switches start off, so the first two tries likely gave a key with none (the "daily scope" 401), not only the "+". This time all three were on, so Coach must have misread the scope list Oura sent with the key. server/oura.js `scopesOf` reads it as plain names from a space-, comma- or "+"-separated string or a list, any prefix before ":" or "/" dropped, any case; null when Oura says nothing (then the first read decides, as before). A refusal now carries what Oura said (`said`), passed back as /me?oura=scopes&said=… (and /oura?…), and MeOura.jsx and OuraLinkPage.jsx add "(Oura said it gave: …)". A new try clears the last drop's note (`finish`). The log line shows the scope as JSON. test/oura.test.mjs: scopesOf's forms; connecting with the list as a list, with commas and with prefixes; the unticked case says "daily workout". 10 of 10. Files: server/oura.js, server/index.js, src/me/MePage.jsx, src/oura/MeOura.jsx, src/oura/OuraLinkPage.jsx, test/oura.test.mjs.

**Oura: the scopes asked for with %20, not "+"** (28 Dec 2026; with build 1.0.227 live, Glenn connected again and sent the page's words: "Oura refused the key reading daily_readiness (401: {"detail":"Token is not authorized access daily scope."})"). Build 1.0.228. The key Oura gave had none of the scopes Coach needs. Coach's authorize address was built with URLSearchParams, which writes the spaces between scopes as "+" (`scope=daily+heartrate+workout`); Oura evidently read that as one unknown scope. And `finish` couldn't catch it: Oura's token answer didn't list the scopes, and Coach then assumed all three. server/oura.js `startUrl` now writes `%20`, and `finish` logs the scopes Oura says it gave ("Oura: a key for <id>, scopes …", or "not said"; never a key). test/oura.test.mjs checks the address carries `scope=daily%20heartrate%20workout`. 9 of 9. Not known until Glenn tries on the live site: whether Oura now gives the scopes; if not, the log line and the page's words say what came back. Files: server/oura.js, test/oura.test.mjs.

**Oura: why a connection was dropped, said and logged; a refused key renewed once first** (28 Dec 2026; Glenn connected his own Oura ring on the live site, build 1.0.226, and sent a screenshot: "After connecting Oura, the button still says connect". His page said "Your Oura ring is connected." over the Connect Oura card). Build 1.0.227. Reading the code: the callback says connected only after the keys are kept (finish → keep), so the keys were kept; the page's own read then found none. Either Coach couldn't open its own key, or Oura answered 401 on the first read, and Coach deleted the connection silently. Nothing was logged, and the cloud session can't read the live log, so the cause isn't known yet. Changes, server/oura.js: `drop(clientId, reason)` deletes the connection, logs "Oura: the connection for <id> was dropped: <reason>" (never a key) and keeps the reason in memory (`droppedOf`), cleared by the next keep. A key that can't be opened is dropped as such. A refused renewal keeps Oura's answer. A 401 reading a collection first renews the key once (accessFor `force`) and asks again; only a second 401 drops it, with Oura's words ("Oura refused the key reading daily_readiness (401: …)"). tokenFor keeps Oura's error text (`detail`). server/index.js ouraAnswer returns `dropped` when not connected. Screens: /me (MeOura.jsx) no longer says "connected" when it isn't, and says "Oura was connected, but stopped Coach reading it: <reason>. Connect it again; if it happens again, tell <trainer>"; the client's record (OuraSection.jsx) says the same to the trainer. test/fake-oura.mjs learned `refuse` ("old": the first key only; "all"); test/oura.test.mjs: renewed once and still connected; refused again, dropped with the reason, for the client and the trainer; connected again, no reason. 9 of 9. Screenshots of /me at 375, light and dark, sent to Glenn. Next: Glenn connects again on the live site and sends the words, which name the cause. Files: server/oura.js, server/index.js, src/oura/MeOura.jsx, src/oura/OuraSection.jsx, test/fake-oura.mjs, test/oura.test.mjs, CHANGELOG.md.

**/privacy and /terms, sending people on to Studio's** (28 Dec 2026; filling in Oura's New Application form, which asks for a Privacy Policy and a Terms of Service address, Glenn: "Add privacy and terms that just takes them to Studios privacy and terms"). Build 1.0.226. Neither app has such a page in its code: Studio's terms address is a setting in its live database (`business_terms_url`), never read from here. So server/index.js answers GET /privacy and /terms (before the built page's fallback) with a 302 to STUDIO_PRIVACY_URL and STUDIO_TERMS_URL, set on the host, taken only as a full https:// address; unset, a plain 404 "Trainability's privacy policy isn't set up on this copy of Coach yet." No page of Coach's own and no change to Studio. Tested in test/oura.test.mjs (one set, one not): 8 of 8. Files: server/index.js, test/oura.test.mjs, README.md, CHANGELOG.md. Glenn's to do: set the two addresses on the host; on Oura's form, Privacy Policy https://trainabilitycoach.com/privacy and Terms of Service https://trainabilitycoach.com/terms.

**Oura rings: readiness before a session, heart rate in it, and the client's own workouts** (28 Dec 2026; from the idea of 21 Oct 2026, Glenn: "With the measurements, let's integrate with health tracker devices such as Oura, Whoop, and Fitbit. Let's go with them one by one and see what's possible … Let's start with Oura first."; asked what to build, Glenn: "All three"; how a client connects, "From their /me page (Recommended)"; who sees it, "All their trainers (Recommended)"; and for a client of a Trainability trainer, who can't sign in to Coach's /me, "Studio prompt too"). Build 1.0.225.

Studio has no health trackers, so this is designed fresh, from Oura's API specification (cloud.ouraring.com/v2/static/json/openapi-1.44.json; 1.42, read in October, is gone) and the plan written into BRAINSTORM in October. The look and the words follow Coach's own record sections (Session numbers) and /me cards.

Server, server/oura.js: OAuth with Oura (authorize at cloud.ouraring.com/oauth/authorize, token and revoke at api.ouraring.com), scopes `daily heartrate workout`. A start keeps a hash of a random state for 15 minutes (`coach_oura_starts`, with the client and whether it came from /me or a link); `finish` checks the state, trades the code, and refuses (revoking the key) when a kind was unticked; the keys are kept sealed with COACH_LINK_SECRET (studio-link.js seal/open, as Studio keys are) in `coach_oura`, one row a client, so every trainer of theirs reads the same ring. `collection` reads one of Oura's collections, following next_token pages (10 at most), ten minutes in memory per client and question; an expired key is refreshed first (refresh keys are used once), and a refreshed key empties that client's cache, so a new key always reads afresh (found by the test: the key used to be checked after the cache). Oura's 401 or a refused refresh deletes the connection; its 403 (a lapsed membership) is said as such. Disconnect revokes the key at Oura, then deletes it. The trainer's link: a random token, its hash kept in `coach_oura_links` for 7 days, spent once it has worked. OURA_SANDBOX=on (with no keys) uses Oura's sandbox, which answers any key with made-up data; OURA_AUTH_ORIGIN/OURA_API_ORIGIN point at a stand-in.

The words, src/lib/oura.js (shared with Billy): Oura's own labels (85 Optimal, 70 Good, 60 Fair, under that Pay attention), the readiness contributors under 70 as words, the night's main sleep (long_sleep), HRV and lowest heart rate; a session's heart rate from the samples inside it: average, peak, and minutes at 80% of 220 less their age and up (so it needs a birthday); `utcOf` turns a Studio session's day and start (minutes, local) into UTC in the trainer's time zone (checked in winter, summer and Manila). Which sessions: for a client of a Trainability trainer, their past sessions on Studio's schedule (`/appointments`, 30 days, not cancelled); for a client kept in Coach, who has no schedule, a session logged on a day the ring recorded a workout, timed by that workout. Up to 10 sessions are asked about, from five minutes before to five after.

Routes (server/index.js): GET /api/clients/:client/oura (their trainers only; readiness for 14 days, sessions' heart rate, workouts for 30 days), POST …/oura/link (503 oura_off without keys), DELETE …/oura; GET /api/oura/readiness?clients= (this morning's, for the Clients list); /me: GET /api/me/oura, POST /api/me/oura/connect, DELETE /api/me/oura; public: GET /api/oura/link?t (who it is from, or 404 "This link has been used or has run out. Ask your trainer for a new one."), POST /api/oura/link/start, GET /api/oura/callback (back to /me?oura=… or /oura?oura=…). Billy's client_progress carries an `oura` part (readiness lines, sessions' heart rate, own workouts), described in server/billy.js.

Screens: src/oura/OuraParts.jsx (consent words, readiness with the days before, sessions with a little heart-rate line and the hard zone shaded, workouts), OuraSection.jsx at the bottom of the client's Tests tab (connected: the ring, **Stop reading Oura**; not: how they connect and **Link for Kate to connect Oura**, a dialog with the link, **Copy the link**, **Share**), MeOura.jsx (**Your Oura ring** on /me, **Connect Oura**, **Disconnect Oura**, what happened back from Oura; on a trainer's own page "Only you see it"), OuraLinkPage.jsx (/oura?t=…, src/main.jsx), and *Readiness 58* on the Clients list (a ReadinessChip). Home has no Your sessions card any more (27 Dec 2026), so the Clients list carries this morning's readiness instead. ClientsTab.jsx had never imported apiRequest; the screenshots found it (a blank page).

Studio: docs/STUDIO-PROMPTS.md section 11, a "Your Oura ring" card on Studio's /me handing over to Coach with a signed ticket. Coach's half of that (/oura/studio) is to be built with Studio's; until then the trainer's link covers Studio clients.

Tested: test/oura.test.mjs (port 5900+) with test/fake-oura.mjs (a stand-in Oura: OAuth, refresh, revoke, readiness, sleep, workouts, heart rate climbing in a session-length window; also runnable on its own for screenshots): the words and time zones; connecting from /me (the authorize address, the secret only server to server, the keys sealed), what a trainer and the client see, the Clients list's readiness; a logged session matched to the ring's workout and its heart rate; another trainer 404; a refresh and a lapsed membership; disconnecting (revoked at Oura); refused at Oura, a kind unticked, a made-up state; the link (who from, once, spent, then 404) and the trainer stopping it. 7 of 7. Also run against Oura's real sandbox on the scratch server (OURA_SANDBOX=on): the link, the callback and the readings. Screenshots at 375, light and dark, sent to Glenn. Not tested here: the real Oura sign-in and consent page, which needs the app registered.

Glenn's to do: register the app on Oura's developer portal (redirect URI https://trainabilitycoach.com/api/oura/callback), set OURA_CLIENT_ID and OURA_CLIENT_SECRET on the host, and ask Oura for approval before the eleventh user.

Files: server/oura.js, src/lib/oura.js, server/db.js, server/index.js, server/billy.js, src/oura/OuraParts.jsx, src/oura/OuraSection.jsx, src/oura/MeOura.jsx, src/oura/OuraLinkPage.jsx, src/main.jsx, src/me/MePage.jsx, src/tabs/ClientsTab.jsx, test/oura.test.mjs, test/fake-oura.mjs, docs/STUDIO-PROMPTS.md, docs/images/07-oura.png, MANUAL.md (4.11, 5.8), README.md, CHANGELOG.md, BRAINSTORM.md.

**Retest reminders for fitness tests, and muting a reminder for one client** (28 Dec 2026; Glenn chose "Retest reminders (Recommended)" as the next build, from the idea of 19 Oct 2026, Run 1, I-7: "Keep it in Ideas"; then, while it was being built: "We should be able to mute any of these programs, measurements and tests due, and enable it back on the client settings again"). Build 1.0.224. Studio has nothing like either (its main has no retest or test-due rule), so both copy Coach's own Measurements every.

Retest every: a trainer setting `retest_every` (server/trainer-settings.js, `retestEveryOf`/`setRetestEvery`, 0 to 26 weeks, **off by default**, unlike Measurements every's 5), in `settingsOf` and PUT /api/my-settings ("Choose how many weeks, from 1 to 26, or Off."). In Settings → Units and measurements, a **Retest every** box (src/chrome/SettingsDialog.jsx) with Off, 4, 6, 8, 10, 12, 16 or 26 weeks, the gaps a retest usually has (a block, a season, half a year), and the line on Settings says "retest every N wk"/"off". The clients list gains `lastTestedOn` (server/index.js withLastMeasured: MAX(taken_on) from coach_fitness_tests, one question for the list). `testsDue(c, weeks)` (src/lib/measures.js) is measurementsDue's rule: never tested, or tested that many weeks ago. Where it shows: the Clients list row's **Tests due** after Measurements due, the Due tab (now measurements or tests, its "What this list is" line changed), needs-first order; At a glance's Your clients gets a third line, **Fitness tests** (HeartPulse, only when Retest every is on), *Never tested* / *Last tested N weeks ago*, longest first; the client's Tests tab says at the top "Tests due. Last tested Oct 15, 10 weeks ago; you retest every 8 weeks." Coach IQ (server/programs.js): `retestEvery` in the program's context, and in the check, for a load written as a share of a 1RM from their Fitness tests (not one worked out from Studio's sessions, which is as new as their last session) tested at least that long ago, a note: "Barbell back squat: 75% of a 1RM tested 10 weeks ago, longer than your 8-week retest. Retest it so the load is still right." Found while shooting it: the Designer puts that note behind "1 more" under the exercise, with the warm-up note first.

Muting: per client and per kind, kept as the trainer's setting `muted:<client id>` with the kinds `program`, `measure`, `retest` joined by commas (trainer-settings.js `clientMutedOf`, `clientMuted`, `setClientMuted`), so it is the trainer's for that client, as their own Measurements every is. The list carries `muted` on each client (withOwnEvery). `PUT /api/clients/:client/reminders { kind, muted }` (only the trainer's own clients; 400 "Choose New program, Measurements or Fitness tests, and on or off."). `isMuted` makes measurementsDue and testsDue false, and At a glance leaves a muted client out of New program and "Due this week". At a glance: a bell with a line through it at the end of each client's line in all three folds (`data-mute`), and under them "mutes it for that client. Turn it back on in their Details, under Reminders." On the client's Details tab, after Limitations, **Reminders** (src/clients/Reminders.jsx): three tick boxes, Notifications' look, ticked = on, "· muted" when not, saved at once and the list asked again. The client's own Measurements every with Off stays as it was beside it.

Tested: test/retest.test.mjs (port 5800+): testsDue's rule; through the real server, the setting's range, lastTestedOn, Coach IQ's note off / at 8 weeks / not at 12 / gone with a new 1RM; muting and unmuting, wrong kinds, another trainer's client 404, `muted` on the list; the screens' hooks. npm test: 106 pass, the 2 known Studio-numbers failures. Screenshots at 375, light and dark, on a scratch Coach with the stand-in Studio: At a glance with the bells, Kate muted and gone, her Reminders, ticked back on, the Clients list, the Tests tab, Settings and Coach IQ's note. (A scratch server from before the route still held the port at first, so the first mute shots said "Not found"; restarted, they work.)

Files: server/trainer-settings.js, server/index.js, server/programs.js, src/lib/measures.js, src/hooks/useUnits.js, src/chrome/SettingsDialog.jsx, src/tabs/SettingsTab.jsx, src/tabs/ClientsTab.jsx, src/tabs/HomeTab.jsx, src/clients/FitnessTests.jsx, src/clients/Reminders.jsx (new), test/retest.test.mjs (new), MANUAL.md (3.4, 3.5, 4.2, 4.3), CHANGELOG.md, BRAINSTORM.md.

**A Studio prompt: send the new bests to Coach** (28 Dec 2026; asked "Write a Studio prompt so its session-numbers route also sends bests?", Glenn: "Yes"). Build 1.0.223. docs/STUDIO-PROMPTS.md, section 10. Studio's main (after its PR 4778) works new bests out for Say well done and /me's Progress, but `GET /api/clients/:id/session-numbers` still answers only `{ numbers }`, so Coach's Session numbers (builds 1.0.221, 1.0.222) shows no new bests yet. The prompt asks Studio to add `bests` from the same `newBests`, in the shape Coach reads (`exerciseId|null, name, day, set, was { set, day }`, oldest first), worked out from all the client's numbers and then cut to `since` (so a best still beats days before the window), with the rule, who may read it (unchanged), what not to change, and tests (p1327 or a new pNN). Nothing to change in Coach afterwards. Sent to Glenn as a file.

Files: docs/STUDIO-PROMPTS.md.

**New bests in Studio's magenta, not yellow** (28 Dec 2026; Glenn: "Instead of the yellow color card that is transferred from Studio, can we use Studios colors?"; asked which, "Studio's magenta"). Build 1.0.222. The session numbers' new-best rows (build 1.0.221) were amber, the colour Studio's /me Progress uses for its gold; they now use Studio's own magenta, from Studio's src/theme.jsx: light `--magenta` #86005C on `--magenta-soft` #FBE0F1, dark #E26DBE on #3A2033.

How: two new Coach tokens, `--studio` and `--studio-soft` (src/index.css, light and dark; src/look.css for the Black tone #E26DBE on #2A1424, reduced colour as greys #333333/#E0E0E0 and #D6D6D6/#2B2B2B, high contrast #6B0049 on white and #FF9AD9 on near-black, and black or white when both are on), so every theme still follows. src/clients/SessionNumbers.jsx uses them for the row's fill and edge, the New best tag, "was …" and the ring on the line; the line itself stays the accent. Every pair clears 4.5:1 (7.9:1 light, 5.0:1 dark, 5.9:1 Black). Screenshots at 375, light and dark. The manual (4.10) and CHANGELOG say magenta instead of gold.

Files: src/index.css, src/look.css, src/clients/SessionNumbers.jsx, MANUAL.md, CHANGELOG.md.

**Session numbers and new bests from Studio, read only** (28 Dec 2026; Glenn's brief: "Coach: show a client's session numbers and new bests from Studio, read only. … Studio now also works out a client's new bests: a set that beats every earlier day of that exercise. Studio shows them to the trainer (Say well done) and to the member (/me Progress). They're really for Coach, so Coach should show them too", with the route, the shape, the rule ("The rule is Studio's, so the two apps never disagree. Coach shows `bests` as given and never works them out itself"), what to build, and "Not this time": Say well done stays in Studio, the Home card (option B) waits for him). Build 1.0.221. Copied from Studio: its /me Progress (src/public/MyProgress.jsx, read on origin/main after its PR 4778, "New bests from session numbers (Run 38, I-7)") for each exercise's row (the figure, "▲ 25 lb since …", the little line of each day's best, the gold ring and the New best tag, 30 days), and its src/lib/session-numbers.js for the words (setWords, clockOf, yards under a mile, lb to the half pound, gainWords, bestOf's order).

How it was done:
- **Server (server/index.js).** Studio's answer is now read once a request by `studioNumbersRaw` (`{ numbers, bests }`, or null when Studio couldn't be asked; a 403 or 404 there is none); the older `studioSessions` (Last time, Next time, the 1RM) reads its rows from it, so the two never ask twice. New `GET /api/clients/:client/session-numbers` (asSignedIn): a client (`isClient`) is refused; the client must be on this account's own list (`ownClient`, else 404); a Coach account, or a client kept in Coach (not in `studioClientsOf`), gets `{ numbers: [], bests: [] }`; Studio not answering gives `{ numbers: [], bests: [], studioDown: true }` with 200, so the section says so and nothing else on the client fails. The answer is cut by `cutAnswer` to the day, the exercise and the figures (no row, appointment, client or trainer ids) and carries the trainer's `units`. Studio's bests are passed on as given; a Studio that doesn't send `bests` gives none, never ones Coach worked out.
- **Pure (src/lib/session-numbers.js, new).** `cutAnswer`; words in the trainer's units (imperial as Studio shows them; metric in kg to the half and m, then km); `exercisesOf` groups by exercise (Studio's key: the library id, or the typed name), the one done most recently first, each with its days, the line of its best figure, its latest strongest set, how far that figure has come since its first day, and Studio's newest best within 30 days; `forBilly`.
- **The section (src/clients/SessionNumbers.jsx, new; in src/tabs/ClientsTab.jsx).** On the Tests tab under Fitness tests: **Session numbers · from Studio**, left out when there are none. Four rows, then **All N exercises ›**, which opens the whole list in a dialog ("Kate's session numbers"). Each row: the name, the set ("145 lb × 8"), the day and "▲ 25 lb since Oct 1" (or "the first time"), and the little line on the right. A new best in the last 30 days: the row on `--amber-soft` with an `--amber` edge, the **New best** tag, "was 135 lb × 8 on Nov 26", and an amber ring on that point. The line is `--accent` (cerulean, sky in dark). Only look tokens, so every theme, dark, reduced colour and high contrast follow. Dates are Coach's US way ("Nov 26"), not the brief's "10 Dec", to match the rest of the app. Read only: no edit or delete, and "Written on their Studio sessions. Read only here."
- **Billy (server/index.js client_progress, server/billy.js).** For a Studio client, `sessionNumbers`: each exercise as the section shows it (latest, on, since, newBest with what it beat), in the trainer's units, and nothing else (no ids); "Studio couldn't be asked just now" when it couldn't.
- **Not done, as asked:** Say well done (Studio's), and the Home card "New bests · last 7 days" (option B), waiting for Glenn.

Things to know: Studio's main today (after PR 4778) works the bests out for its own screens, but its `GET /api/clients/:id/session-numbers` still sends only `numbers`; until it sends `bests` too, Coach shows the numbers with no gold. The mock named in the brief, docs/coach-new-bests-mock.html, isn't in Studio's repo (main or any branch); its docs/new-bests-mock.html is, and was followed. Never tested against the live Studio: a stand-in Studio in the test and for the pictures.

Tests: test/session-numbers.test.mjs (words in both units; exercises, latest first, with the gain and only Studio's bests within 30 days, none worked out without Studio's; through the server with a stand-in Studio: a Coach-only account empty, a linked trainer's own client with the bests as given and cut, a client not theirs 404, Billy reading exactly the section's rows, Studio down giving `studioDown` while the client's tests still answer). Screenshots at 375 in light and dark, the section and All 6 exercises.

Files: server/index.js, server/billy.js, src/lib/session-numbers.js (new), src/clients/SessionNumbers.jsx (new), src/tabs/ClientsTab.jsx, test/session-numbers.test.mjs (new), MANUAL.md (4.10), CHANGELOG.md.

**How to film it: a guide before every lift check** (28 Dec 2026; Glenn: "When clicking the form check button, let's show a dialog some best practices and how to shoot a video so that it's easier for Billy to read and see. Maybe have an animation, how far the camera should be, how long the video should be etc.. just anything that will help produce the best result as possible."). Build 1.0.220. Studio has no filming guide or how-to animation (its main searched for "how to film", "best practice", "tips for"), so designed for Coach, in its dialog, chips and colours.

How it was done: a new `src/billy/FilmingGuide.jsx`. `LiftCheckDialog` (src/billy/LiftCheck.jsx) now opens on **How to film it** whichever way in (Billy's film button, or Check with Billy in Log a session), until **Don't show this again** is ticked; that is kept on the device (localStorage `cx-lift-guide-hide`), as it is about the trainer's phone. A **How to film it** link beside the filming tip in the form opens it again; from there the × goes back to the form, while on the first opening × and Cancel close the whole check. **Got it** goes on.
- **The moving picture** is drawn in SVG with the app's colour tokens (so it works in the black theme), animated with requestAnimationFrame: a squat every 3.2 s, eased, with a short pause standing. On the left, the room from the side: the phone on a stand at **Hip height**, its view as a dashed cone opening to the person's head and feet, and **About 3 m (10 ft)** with arrows; on the right, the phone's screen with the body as the tracker sees it (the cerulean lines and joints, as on Billy's stills) and **Head to feet** under it. **Side on** / **Front on** swap both: side on, the person stands across the phone's view, so from the room's side they face us and the screen shows them in profile; front on, they face the phone. The poses are worked out from joint angles (shin, thigh, trunk), so the squat moves like one. People who ask their phone for less motion get a still picture part way down.
- **The tips** follow what the tracker needs (src/lib/lift-measure.js, lift-video.js): phone still at hip height, no zoom or following; about 3 m (10 ft), head to feet in every rep (the whole stride for a lunge); one set from before the first rep to after the last, 3 to 8 reps, up to a minute and a half (the 90 s limit); normal speed, not slow motion or time-lapse (each rep is timed, and a slow-motion clip would make every rep look slow); light on them, not a window behind; fitted clothes; only them in the frame; ask them first. A line under the picture says what each view shows (side on: depth, lean, the bar's path, and needed for a hinge, row or push-up; front on: knees caving, hips shifting, filmed straight on).
- Checked in Chromium at 375 and 1440: the guide first, both views moving, the tips, Got it to the form. Visual only, so no new test (CLAUDE.md in Studio: wording and visual changes are judged by Glenn's look); check-ui and the build pass.

Files: src/billy/FilmingGuide.jsx (new), src/billy/LiftCheck.jsx, MANUAL.md (6.4), CHANGELOG.md.

**Billy checks a lift: film a set, the phone measures it, Billy coaches it** (28 Dec 2026; Glenn, on 10 Dec, after an Instagram post: "It's about using Claude in particular to analyze an exercise movement that the person uploaded", then "This should be trainer only at first yes, I like the order you suggested"; on 28 Dec, "Next", which idea: "Billy checks a lift (Recommended)"; what is kept: "Only stills and numbers (Recommended)"; where: "Billy, and the session log (Recommended)"; the id tag: "frm (form check)"). Build 1.0.219. Studio has nothing like it (its main searched for form checks, pose and movement analysis, as in the 10 Dec research, build 1.0.193), so designed for Coach in Studio's look: its dialogs, chips, confirm and Timeline lines.

How it works, end to end:
- **On the phone (src/lib/lift-video.js).** The trainer picks or films a video (`accept="video/*"`). It opens as a blob URL, muted and inline; clips under 1 s or over 90 s are refused in words ("That video is longer than a minute and a half. Film one set, or trim it on the phone first."). Google's MediaPipe Pose Landmarker (`@mediapipe/tasks-vision` 1.5.0, the "full" model, 33 body points) runs in the browser, GPU first and CPU if that fails: the video is stepped through at 15 frames a second (10 for clips over 30 s), each frame drawn to a canvas no wider than 640 px and handed to `detectForVideo` with rising timestamps. The wasm is served by Express from node_modules at `/mediapipe/wasm` (so it isn't fetched from a CDN, and its type is `application/wasm`); the 9.4 MB model is committed at `public/models/pose_landmarker_full.task` (from Google's storage, float16/latest) and loads once per page. The video never leaves the phone.
- **Measuring (src/lib/lift-measure.js, pure, tested in node).** Seven kinds of lift: squat, lunge (both by the hip's drop), hinge (the hip's bend, side on only), push-up/bench (elbow bend), overhead press (elbow straightening, turn = lockout), row and pull-up (elbow bend, turn = top, phases Pull/Lower). The kind starts from the exercise's family pattern (`LIFT_OF_PATTERN`; `server/library.js` now sends `pattern` with an exercise's brief) and the trainer can change it. Reps are found on the smoothed signal by hysteresis between 60% and 30% of its 5th–95th percentile range, with a minimum swing (0.08 for the hip's drop, 20–25° for angles). Each rep gets its timing (down/up or pull/lower) and, side on, the knee, hip and elbow angles at the turning point, trunk lean, depth against the knee in thigh lengths, heel lift, the hands ahead of midfoot and their drift, the push-up's body line; front on, knees caving (how much narrower than at the rep's start, and when: only said at 5% or more), hip shift and uneven hands, and each knee's and elbow's angle. A worst rep is picked, and up to 12 stills chosen: the start, each turning point (up to 8) and the worst moment (for example "knees"). Fewer than 40% of frames with a body is refused: "Billy couldn't find a body in most of that clip…".
- **The stills** are drawn on a canvas no wider than 1000 px with the skeleton (white under Cerulean) and a label in the corner ("Rep 3: bottom"), as JPEG.
- **The server (server/lift-checks.js; routes in server/index.js).** `POST /api/clients/:client/lift-checks` (body up to 10 MB): trainers only (a client is refused), only their own clients (404 otherwise), 503 `billy_off` without Billy's key. `check()` wants a known lift and a view allowed for it, the exercise, `agreed: true` ("Tick the box to say they agreed to be filmed."), 1–12 JPEG stills of at most 450 KB and at least one rep; the numbers are kept to a whitelist of keys and ranges (`tidyNumbers`). Claude is asked with Billy's key and model, the stills interleaved with "Still i: label", the exercise as Coach IQ knows it (library brief with its joints and flags, or the trainer's own exercise), the client's limitations and what they mean, the trainer's question, the numbers with a legend of what each means, and the rules: coach, never diagnose, never name a condition; if pain is mentioned or a movement looks wrong for a reason it can't see, say to have it looked at; keep fixes within the limitations; don't invent problems; never mention anyone else in the frame or the client's looks. It must answer with the forced tool `report_lift_check` (canTell, summary, up to 3 good, up to 3 fixes each with reps and a cue, easier, formBroke, filming); `tidyAnswer` keeps it to that shape (empty lines out, reps only those of the set, each once). The stills are written as files (`files/lift-checks/<id>-<n>.jpg`) and served only by signed links (`/api/lift-still/<id>.<n>`, as progress photos); the row goes in the new table `coach_lift_checks` with ids `frm…` (Glenn's tag, `server/ids.js`). `GET` lists the trainer's own checks for the client; `DELETE /api/lift-checks/:id` is for its maker only and removes the files. The Timeline gains a `liftCheck` item, only for the trainer who made it.
- **The screens (src/billy/LiftCheck.jsx).** The **Check a lift** dialog: Who (the client picker, with You), the exercise (Coach's search), **Checked as** chips, **Filmed** Side on / Front on with the filming tip, **Which set (optional)** from a log, **Anything to look for? (optional)**, and a consent tick, "Jordan agreed to this set being filmed, and to its stills being kept with their record." (not for yourself), which I added: a client's body on film is sensitive and Studio asks for agreement before anything similar. **Film or choose the set** then shows "Watching the set… N%", "Making the stills…", "Billy is looking…". Billy's check shows the summary, **Good**, **To fix, most important first** with the reps and **Cue:**, **Easier for now**, "The form broke down on rep N.", the stills (tap for big), and **The numbers** folded (hip shift said as "56% to their right", "Centred"). It says "Kept on Jordan's Timeline with the stills. The video stayed on this phone."
- **In Billy (src/billy/Billy.jsx, src/hooks/useBilly.js, src/Shell.jsx).** A film button beside the paperclip; the check is added to his conversation as your question and his answer (as text in the thread too), so a follow-up question knows it. His intro now says he can "check a lift from a video".
- **In a session log (src/programs/LogSession.jsx).** **Check with Billy** on each exercise ticked done (trainers, when Billy is on, not on your own page). It knows the client and exercise and offers the working sets. With a set chosen, **Mark: the form broke down on set 2** turns on that set's warning sign, and **Add Billy's main point to the note** adds "Billy: <fix>. Cue: "<cue>"" to the exercise's note (300 characters at most).
- **On the Timeline (src/clients/Timeline.jsx).** "Lift checked by Billy: Goblet squat", with "2 things to fix" or "Nothing to fix"; the line opens the check, with **Delete this check** ("Billy's notes and the stills go for good.").

What turned out differently: the first tracker test found no reps on CPU; the cause was the test's own file server (python's http.server can't serve byte ranges, so the video couldn't seek), not Coach, which plays a picked file as a blob. With the clip as a blob it found 5 of 5 reps. Wikimedia's API refused (too many requests), so there was no real squat video: the tracker was tested on MediaPipe's own sample photo of a person, moved down and up 5 times with ffmpeg (16 s, 720×960), and the measuring on made-up bodies. Claude was tested only with a stand-in that answers the tool; the real model's answers are untested.

Tests: `test/lift-checks.test.mjs` (a squat side on: 5 reps, timing, depth, lean and stills; front on with the knees caving on reps 4 and 5: the worst rep and a knees still; nothing to measure; and the server with a stand-in Claude: every refusal before Claude is asked, what Claude is sent, the answer tidied, the files, the signed still, the Timeline, another trainer seeing nothing and unable to delete, deleting). npm test 96 pass, 2 failing as before (studio-numbers). Checked in Chromium at 375 and 1440: Billy's film button through to the Timeline, and Log a session's Check with Billy with Mark and the note.

Files: package.json and package-lock.json (@mediapipe/tasks-vision), public/models/pose_landmarker_full.task, vite.config.js (dev proxy for /mediapipe), server/index.js, server/lift-checks.js, server/db.js, server/ids.js, server/library.js, src/lib/lift-measure.js, src/lib/lift-video.js, src/billy/LiftCheck.jsx, src/billy/Billy.jsx, src/hooks/useBilly.js, src/Shell.jsx, src/programs/LogSession.jsx, src/clients/Timeline.jsx, test/lift-checks.test.mjs, MANUAL.md (6.4, and lines in 4.3 and 5.7), CHANGELOG.md, BRAINSTORM.md (out of Ideas; Next up 8).

**My training page: a trainer's own training, one tap away** (28 Dec 2026; Glenn: "See we able to see the /me page so we can check it out from time to time. Maybe create a /me for a trainer as well (let them be able to track their own workouts etc), through an easy button on the app?"; asked where it lives, "I don't want to have a client as myself, so if we can somewhat hide that (but still be able to assign and give programs/measurements like a client), and if the trainers wants to log their own workouts etc they've have to access their own /me page. It was to be easy for the trainers to access."; the button "Account menu and card at a glance would be good"; counting "Yes, like any client (Recommended)"; then, while it was built, "Let's call it "My training page" instead of "my own page""). Build 1.0.218. Studio has no in-app way to a person's own page (only "Open my member page instead" on its sign-in screen), so designed for Coach; a prompt for Studio to do the same followed (docs/STUDIO-PROMPTS.md, 9).

- **One hidden record** (`server/coach-clients.js` `ensureSelf`, `isSelf`; db.js `coach_clients.self`): the trainer as a client of their own, made the first time it is asked for (GET /api/self, which At a glance calls), its name and email kept to the account's, welcomed at once (no client welcome). It is in myClients, so programs, measurements, photos, tests, logs, progress and Coach IQ work as for anybody, marked `self`. Left out: the Clients list (ClientsTab filters it from every tab and count; its record still opens by id), Messages (`messageClientsOf`, `studioClientsOf`; a message to it 404s), adding a client with the trainer's email (`addClient` and `editClient` skip it), archiving (`archiveClient` refuses it), moving into Studio (`rowsOf`), pain notices (`tellPain`: nobody else to tell).
- **/me without a code**: POST /api/me/as-self starts a /me session for that record (`portal.startSession`, not proved, so Face ID set-up on /me still asks for a code) and sets the cookie; `src/lib/own-page.js` `openOwnPage` posts it and goes to /me in the same window. On /me (`meAnswer` `self`, `signInClients` now reads `self`): no trainer named, *Your own training: the page your clients see. Log a session when you train, and it's kept with your record in Coach.* (or *You haven't given yourself a program yet. In Coach, tap New program and choose You.*), **Back to Coach** in the header instead of Messages; in *Which one are you?* it says *Your training page*.
- **The buttons**: the account menu's **My training page** (above Settings); At a glance's **Your training** card above Your clients: the newest program with how long it runs (`runsWords`), or *No program yet: give yourself one, as for a client*; *Measured N weeks ago* (red with *: due*) or *Never measured*; **My training page**; **Programs and measurements** (their record). Your clients counts them as **You**.
- **Programs for yourself**: the pickers (ProgramSteps, DetailsForm) list **You (name)** first (`format.js` `personOptions`); the Programs list says *For you*. Their record says *Your own training. Only you see it; your details come from Settings.*, with no Edit, Archive, Message, emergency contact, client since, last session or next booked.

Tested: settings.test.mjs (made once and the same after; on the list once, marked; a message to it 404; a client added with the trainer's email is a new record; archiving refused; a program for it; as-self's cookie opening /me as it with self, no trainer and welcomed; 401 signed out); the menu test now expects My training page. `npm test` 92 pass with the 2 Studio-numbers failures, check-ui, the build. Screenshots at 375 and 1440 on the scratch server (Ria with My winter block, 8 weeks, six exercises copied in): At a glance, the menu, My training page, the record, the picker with You first; sent to Glenn. Not tested: a Studio-linked trainer (their record is kept in Coach beside Studio's clients, as a not-yet-moved client is).

Files: server/db.js, server/coach-clients.js, server/client-portal.js, server/index.js, src/lib/own-page.js (new), src/chrome/AccountMenu.jsx, src/tabs/HomeTab.jsx, src/Shell.jsx, src/tabs/ClientsTab.jsx, src/tabs/ProgramsTab.jsx, src/clients/format.js, src/programs/Designer.jsx, src/programs/ProgramSteps.jsx, src/me/MePage.jsx, test/settings.test.mjs, docs/STUDIO-PROMPTS.md (9); MANUAL 3.4 and 3.5; CHANGELOG.

**No stray scroll bar on the Duo** (27 Dec 2026; Glenn, with a screenshot of At a glance on his Duo upright, Black theme, Home Screen app: "Why is there a scroll bar here?"). Build 1.0.217.

- **What the screenshot showed**: a scroll bar down the right with a short page, the header's top cut off (COACH high under the clock), the black patch behind the clock (`.cx-duo-clock`, fixed at top 21px) about 80px below the clock, and At a glance in its stuck look. So the whole page was scrolled by about a status bar: the Duo rules from 1.0.209 (Studio's 18 Dec fix for the empty strip at the foot) set html, body and .cx-root to `min-height: 100vh` and the shell to `height: 100vh`, and here iOS gave 100vh a status bar taller than the screen.
- **The fix** (index.css, in the standalone block, Duo only): neither unit is trusted. `.cx-root:has(> .cx-app-shell)` is `position: fixed; inset: 0`, so it is exactly the screen, and the shell `height: 100%`; html and body `overflow: hidden` while the app's shell is there (`:has(.cx-app-shell)`), so the page can't scroll and only the app's own column (.cx-app-scroll) does. The sign-in screen and a client's /me still scroll as pages (/me keeps its `min-height: 100vh`).
- Checked in Chromium at 669 x 951 with the standalone rules forced on: the root and shell 951 high from the top, nothing for the page to scroll, the rail's foot at 939. Not checked on the Duo itself (no Safari here); Glenn to look after deploying. Studio has the same 100vh rules (its index.css, html.iw-duo-sb), so it may do the same; not changed (Studio needs asking first).

Files: src/index.css; CHANGELOG.

**Equipment from photos** (27 Dec 2026; Glenn: "Is it possible to take a picture of a room (gym floor) and automatically detect equipment?", then "Yes, build it"). Build 1.0.216. Studio has nothing like it (searched origin/main for photo and equipment), so designed fresh for My equipment.

- **Server** (`server/equipment-photos.js`, new): `checkPhotos` (1 to 6, JPEG/PNG/WebP, base64, each under 2.5 MB), `recognise` asks Claude with Billy's key and model (billy.anthropic(), billy.model(); the stand-in ASSISTANT_API_BASE works too) with the photos and a prompt listing CATEGORIES and PIECES by key and label. It must answer with one tool, `report_equipment` (`tool_choice` forced), whose keys are enums of those lists, each with `sure`. The rules in the prompt: only what is visible; a piece means its kind; barbells means a bar with a rack; space means room for lunges and sprints; sure false for lookalikes (Smith machine or squat rack, leg press or hack squat), partly hidden or far; ignore people. `tidy` keeps only known keys, each once (sure if any said so), adds each piece's kind, and sorts them in the checklist's order. Route `POST /api/equipment/from-photos` (its own 20 MB JSON limit, as for progress photos; signed-in trainers, not clients; 503 `photos_off` without ANTHROPIC_API_KEY; 400 on bad photos; 502 `photos_failed` if Claude fails, logged without the photos). Nothing is saved and the photos are never written or logged: a gym floor has people on it.
- **Screen** (`src/tabs/EquipmentFromPhotos.jsx`, new; **From photos** with a camera beside The basics in EquipmentTab): one dialog (DialogShell). First the photos: *Take or choose a photo* (file input, image/*, several), made smaller on the phone with Billy's own `shrinkPhoto` (now exported from useBilly.js, 1,600 px, JPEG), shown three across with an × each, *Add a photo*, up to 6. **Find the equipment** (*Looking at the photos…*). Then a list with ticks under The basics and Particular pieces: those it wasn't sure of say **Check this** in red and start unticked (I first had them ticked; on the screenshots that read as Coach deciding for the trainer, so they start unticked); *Already yes* and *Set for everyone* can't be ticked. **Add N to <place>** answers Yes through the page's own calls (PUT categories, POST items by the piece's label), one at a time, then closes; Back to the photos; Cancel. Only Yes is ever added, as something not in a photo may be out of shot. It works for the Primary Master's places for everyone too (their `base`).

Tested: `test/equipment-photos.test.mjs` (tidy: unknown keys dropped, duplicates merged, a piece's kind added, order; checkPhotos: none, 7, a GIF, not base64, too big; through the real server with a stand-in Claude: 401 signed out, 503 without a key, 400 with no photos, the answer kept to known keys, both photos and the lists sent with the forced tool, nothing saved, and the photo not in the database, the files or the log). `npm test`, check-ui, the build. Not tested against the real Claude: the cloud session has no key, so what it actually recognises on a real gym floor is for Glenn to try. Screenshots at 375 and 1440 with drawn stand-in photos and a stand-in Claude (a second run on the same place shows *Already yes*); sent to Glenn.

Files: server/equipment-photos.js (new), server/index.js, src/tabs/EquipmentFromPhotos.jsx (new), src/tabs/EquipmentTab.jsx, src/hooks/useBilly.js, test/equipment-photos.test.mjs (new); MANUAL 3.7; CHANGELOG.

**A length on each program, Measurements every on each client** (27 Dec 2026; Glenn: "Should we keep the new program and new measurement every setting but also have a per client setting that overrides this?"; I recommended measurements on the client and a length on the program, since a 4-week and an 8-week block for the same client end at different times; Glenn: "Program length, as you recommended"). Build 1.0.215.

- **Measurements every, per client** (`trainer-settings.js` `clientMeasureEveryOf`, `clientMeasureEvery`, `setClientMeasureEvery`): kept in coach_trainer_settings as `measure_every:<client id>` for the trainer, so no new table, and one trainer's choice isn't another's (as the trainer's own setting is theirs). Null (an empty value) is the trainer's own; 0 is off for this client; 1 to 12 weeks. `PUT /api/clients/:client/measure-every {weeks}` (ownClient; 400 otherwise); the measurements answer carries `measureEvery` and `trainerEvery`; the client list carries `measureEvery` where one is set (index.js `withOwnEvery` after withLastMeasured); Billy's client_progress uses it. On the client's Measurements tab, at the top: **Measurements every**, *Your setting (5 weeks)*, 1 to 12 weeks, *Off for this client*, with *Yours is 5 weeks.* or *Never shown as due.* beside a choice of their own. `src/lib/measures.js` `everyFor`/`measurementsDue` put the client's first, so the Clients list (its Due tab now shows whenever anybody is due, as a client can be due with the trainer's own off) and At a glance follow.
- **Runs for, per program**: `coach_programs.weeks` (null: the trainer's New program every), 1 to 16 (`programs.WEEKS_MAX`), checked in checkDetails, saved by create and update, sent by list and the program. In DetailsForm (making one and Edit the details) under Where they train: *Your setting (6 weeks)* (or *(no end)* with the setting off), 1 week to 16 weeks. The program's second line says *runs 6 weeks (your setting), to Feb 7* or *ran 8 weeks, ended Dec 20* (`src/lib/program-end.js` `runsWords`). Programs made by the questions (Coach IQ's build) start on the trainer's setting; changed in Edit the details.
- **At a glance**: New program now goes by the newest program's end (`endNote`): *Ended this week* / *Ended N weeks ago* (red, longest first) or *Ends this week* from the week before, replacing *Made N weeks ago*.

Tested: settings.test.mjs (a client's own every: null to start with the trainer's 5, 3 saved and on the client list, 13 refused, 0 off, null back; a program made with 4 weeks, on the list, 17 refused, null back; endNote and runsWords against a fixed day, the client's own first in measurementsDue, off for them). `npm test`, check-ui, the build. Screenshots at 375 (scratch: Jordan 8 weeks made 9 weeks ago, Maya 4 made 4.2 ago, Sam on the setting made 5.5 ago, Sam's own measurements 8 weeks): At a glance, Sam's Measurements tab, Jordan's program and its Edit the details; sent to Glenn.

Files: server/trainer-settings.js, server/index.js, server/programs.js, server/db.js, src/lib/program-end.js (new), src/lib/measures.js, src/tabs/HomeTab.jsx, src/tabs/ClientsTab.jsx, src/clients/Measurements.jsx, src/programs/Designer.jsx, test/settings.test.mjs; MANUAL 3.4, 3.5, 4.8, 5.1; CHANGELOG.

**At a glance: the schedule off, Your clients on** (27 Dec 2026; Glenn: "I think the glance screen should be changed a bit. Coach is not about schedule. So let's remove the schedule from there. A card that shows how many clients needs new programs and measurements, in an accordion, when opened shows who needs it. Let's start with that"; asked two things: what counts as needing a new program, "None, or 6+ weeks old (Recommended)", and whether those lines leave Needs you now and Follow up, "Yes, only in the card (Recommended)"). Build 1.0.214.

**Not from Studio:** Studio's At a glance is a schedule (Today), which is what Glenn took off; nothing there counts clients by program age. The accordion follows Coach's Fold (Studio's FoldGroup) inside the card's rows, and the card's head Follow up's.

- **Gone from Home:** Your sessions (`src/tabs/TodayCard.jsx`, deleted; nothing else used it), and with it the Needs you now line "a client you see today has no program yet". `/api/today` and `server/today.js` stay on the server, unused by the page for now. The manual's Your sessions section, its error message, "Log this session" from At a glance, and the wide-screen week went with it.
- **Your clients** (HomeTab `ClientsFold`), between Needs you now and Follow up: **New program** and **Measurements**, each with its count in a blue circle or **None** (then not tappable). A tap opens who (one open at a time), each a line that opens the client: *No program yet* (red) or *Made 7 weeks ago*, the longest without first; *Never measured*, *Last measured 6 weeks ago* (red, overdue, the oldest first) then *Due this week*.
- **Needing a new program:** no program (not archived), or the newest made `programEvery` weeks ago or more (by created_at, now sent as `createdAt` by programs.js `list`). **New program every** (trainer-settings.js `program_every`, `programEveryOf`/`setProgramEvery`, 1 to 12 or 0 for Off, 6 to start; PUT /api/my-settings `programEvery`, 400 otherwise) in Settings › Units and measurements under Measurements every, with its own sentence; Off counts only clients with no program. The Settings line now says *Imperial · measurements every 5 wk · new program every 6 wk*.
- **Measurements:** overdue by Measurements every (or never), and due within the week (the old Follow up line), so nothing was lost.
- **Needs you now** keeps new messages and Stripe; **Follow up** keeps Payouts not started and linking.

Tested: settings.test.mjs (New program every 6 to start, 8 saved beside measurements, 13 refused, Off; Home has no TodayCard and has both lines; programs carry createdAt). `npm test`, check-ui, the build. Screenshots at 375 and 1440 on the scratch server with seeded clients (two with no program, programs made 9 and 7 weeks ago, measurements never, 8, 6 and 4.4 weeks ago): closed, each open, the setting; sent to Glenn. The manual's 02-home.png retaken (440×940 @1.5, New program open). Not tested: a Studio-linked trainer's page (no fixture here); it reads the same client list.

Files: src/tabs/HomeTab.jsx, src/tabs/TodayCard.jsx (deleted), src/tabs/sections.js, src/chrome/SettingsDialog.jsx, src/tabs/SettingsTab.jsx, src/hooks/useUnits.js, server/trainer-settings.js, server/programs.js, server/index.js, test/settings.test.mjs, docs/images/02-home.png; MANUAL 2.1, 3.3, 3.4, 3.5, 5.7, the words and messages; CHANGELOG.

**System health, Studio's, for Coach** (27 Dec 2026; Glenn: "Do we have a health api link for coach?", then "Something that checked everything like Studio does? api/health.. Etc", asked how much: "All of it (Recommended)", then "Finish it and commit"). Build 1.0.213.

**What was there.** Only `/api/health`, which answered ok without asking the database (live said 1.0.211, mysql, at the time). Studio's main (8716f19) has three: `/api/health` (asks the database, 503 if it doesn't answer; says messages and payments off), `/api/health/all` (server/health.js `systemHealth` + `publicHealth`: a yes, no or "not used" for 31 areas, 503 when any is no, no sign-in, kept 30 s, a watcher key) and `/api/system-health` (masters, with times and reasons, src/components/SystemHealth.jsx under Business › Diagnostics). Live Studio's /api/health/all was all green when read.

**Copied, for what Coach has.**
- `server/health.js` (new): Studio's rule, **recorded, never probed** — the outside services are judged by the last time Coach used them, never called to check (a public address that called them would cost money and could be made to); only the database (asked, timed) and the files folder (its nearest existing folder must take a write; a folder named on Installation that can't be written to is red) are asked. Areas: hosting (uptime, memory, disk free where the files are; red under 500 MB, Studio's number), database, files, email (red if not set up, as Studio's: a forgotten password needs it), texts, payouts (Stripe), billy, notifications, studio, watcher (amber after 3 h with nothing asking, never red). `noteHeard`/`heard` keep the latest word in coach_settings (`heard:email` etc.); a success is written at most once a minute per thing, a failure always, with its reason; never awaited by the send. Studio's watcher key: `watcherCall`, `makeWatcherKey`, `removeWatcherKey` (SHA-256 only, shown once).
- Where each is noted: email.js `sendEmail`; sms.js `sendSms`; push.js `deliver` (ok; a 5xx, 401 or 403 from the push service is a failure; a gone device is not); payouts.js, Stripe's client `on("response")` (a 5xx or 401 is Stripe's failure; a 4xx about one account is not); billy.js, the Anthropic client's `fetch` wrapped, so Billy, books and the library's calls all count (5xx, 401, 403 or a network error; not an abort); index.js `studio()` (Studio's 5xx or no answer in 15 s).
- index.js: `/api/health` now asks the database (503 `databaseReachable:false`) and adds `messages:"off"` and `payouts:"off"`; `/api/health/all` (no sign-in, no-store, 30 s memo, 503 when not ok, counts the watcher); `/api/system-health` and `POST`/`DELETE /api/system-health/watcher-key` for the Primary Master only (asPrimary: 404 to anybody else), the key answered with `allUrl` from coachOrigin. What is set up is passed in (`healthUses`), so health.js reads no secrets.
- `src/chrome/SystemHealth.jsx` (new), at the top of Installation, on the page rather than Studio's line-and-dialog, since Installation is the Primary Master's page already: Studio's sentence ("Everything Coach depends on, from the last time each was used — nothing here is sent or charged to check it. Version …"), its summary line (*Everything is working* / *Needs a look: …* / *Worth a look: …*), one box an area with Studio's Dot and detail words (Last sent / Last answered / last failed …: reason; Not set up on this server; Switched off on this server; Not used here, no dot; never heard from, no dot), two across from 640px, a Check again button. Studio's watcher key words: *Make a watcher key?* (Make the key / Dismiss), *Make a new key?* (Make a new key / Keep this one), *Take the key away?* (Take it away / Keep it), **The watcher key** with Copy for the key and *Your monitor's address* (Studio's cron and flight-deck lines became one address: Coach has no jobs).

**Tested.** `test/health.test.mjs`: /api/health on sqlite with payouts off; /api/health/all 503 with email not set up, verdicts only and no reasons; /api/system-health 404 to a trainer, 200 to the Primary Master, the earlier call counted as the watcher, a key made (its address), keyed, still answered with it, taken away, 401 signed out; health.js alone: a failure is the latest word with its reason until the next success, and a service never used is not broken. `npm test`, check-ui, the build. Screenshots at 375 and 1440 (the scratch server as Primary Master): the section, Make a watcher key?, the key shown once; sent to Glenn. **Not tested:** a real email, text, push, Stripe or Claude failure being noted (only through health.js directly), and live's answers (it isn't deployed).

Files: server/health.js, server/index.js, server/email.js, server/sms.js, server/push.js, server/payouts.js, server/billy.js, src/chrome/SystemHealth.jsx, src/tabs/InstallationTab.jsx, test/health.test.mjs; README (Health checks), MANUAL 3.10, CHANGELOG.

**Settings, Studio's page, and a short account menu** (27 Dec 2026; Glenn: "Let's design the profile settings like Studio and clean up the account menu", then, asked three things: "A page, Studio's (Recommended)", "Studio's short menu (Recommended)" and, for editing your details, "Name, email, phone (Recommended)"). Build 1.0.212.

**Studio first.** Studio's main (8716f19): src/tabs/ProfileTab.jsx (the profile card of 25 Oct 2026, the Log out? dialog, the groups Money, Sign in, Schedule, Messages, App of 10 Oct 2026, the Account dialog with Password and PasskeyGroup under it, 15 Dec 2026), src/components/primitives.jsx (SettingsLine, LineBody, IconTile, ConfSection, SettingsGroups, SubjectRule), theme.jsx (.iw-conf-rows, .iw-icon-tile), src/chrome/AccountMenu.jsx (name and role badge, Notifications, Settings, Log out, version) and server/account-emails.js (emailChangedEmail). **What I said that wasn't so:** the question said a new email would be checked "with Studio's check by code"; Studio has none for your own email (it tells the old address only when somebody else changed it). Coach copies that note and sends it on every change, since only the person can change theirs here; no code. Told Glenn.

**The page** (`src/tabs/SettingsTab.jsx`, a page like My equipment, `settings` in Shell's PAGES):
- The profile card, Studio's: the face 80px in a ring, the name, the role (Trainer, Admin, Master, Primary Master, Front desk), email · phone (or "No contact details yet"), a soft hexagon in Coach's blues in the corner, **Edit** and **Log out** (cx-btn-quiet, thirds on a phone, under the words from 640px). Log out asks *Log out?* — *You'll need to sign in again to use the app on this device.* — **Log out** / **Dismiss** (Studio's words). No photo change: Coach accounts have no photo, and Glenn didn't ask for one.
- Studio's SubjectRule in Coach's accent, then the groups, each a heading over one box of lines (Studio's ConfSection, two across from 640px, an odd last one across): **Money** — Payouts (Not started, Needs info in red, Verified, Payouts on with a green dot); **Sign in** — Account ("Password, Face ID or fingerprint"), Trainability account (Linked to Trainability Studio / Not linked); **Coaching** (Coach's own, where Studio has Schedule) — Units and measurements ("Imperial · measurements every 5 weeks"), My equipment, My exercises (they open their pages); **Messages** — Notifications (On / Off on this device; only where the server has push); **App** — Accessibility (lookSummary). A group with nothing in it isn't drawn.
- Parts in `src/chrome/SettingsParts.jsx` (SettingsLine, IconTile, SettingsGroup, SubjectRule), styles in index.css (.cx-conf-rows, .cx-cell, .cx-icon-tile, which takes Black's grey icon gradient).
- **Profile** (Edit): Name, Email, Phone, **Save changes** / **Cancel**, toast *Profile saved.*; a changed email shows *You'll sign in with the new one. Your old address is told it changed.* `POST /api/auth/profile` (server/index.js) with `accounts.checkProfile` / `saveProfile` (Studio's people.js rules: a name under 120, a complete email, a phone it could text, Studio's phoneProblem now exported from coach-clients.js; the phone may be empty, as accounts made before have none); a new email must not be another Coach account's (409 *Another Coach account has that email.*) nor a Trainability login's (409, as sign-up checks Studio's door); the old address gets *Your email address was changed* (`accounts.emailChangedEmail`, Studio's words for Coach). New column `coach_accounts.phone`; `asUser` carries `phone`. useAuth `profileSaved` puts the answer on the page.
- **Account**: Studio's dialog, your own half: **Password** (Current password, New password "At least 8 characters", Confirm new password, **Update password**, Studio's three messages; `/api/auth/password`, which already ended other sessions and kept this one), toast *Password updated.*; then **Face ID or fingerprint** under it (`FaceIdGroup`, Passkeys.jsx's FaceIdDialog without its box, as Studio's PasskeyGroup is under its password). The offer's words now point to Settings › Account.
- **Units and measurements**: the old Settings dialog, renamed (Glenn's of 19 Oct 2026, its two settings unchanged).
- Payouts' opening after sign-up and on coming back from Stripe's form moved from the menu to Shell: Settings opens with the Payouts box. PayoutsDialog's welcome says "or later from Settings"; LinkDone's 401 says "from Settings".
- Notifications for this device read once in Shell (`hooks/usePush.js`, from the menu's code) for the menu's list and the Settings line, so the two agree.

**The menu** (`src/chrome/AccountMenu.jsx`): name and role badge, **Notifications** (the list, its number), **Settings**, then for the Primary Master **Review Coach IQ** and **Installation** (its icon a server now, the gear being Settings'), Log out, the version. Gone from it: My equipment, My exercises, Link your Trainability account, Settings' dialog, Face ID or fingerprint, Payouts, Accessibility.

**Tested.** `test/settings.test.mjs`: the menu's rows exactly; every line and group on the page; through the real server a Coach account with no phone at sign-up, name and phone saved, a phone that can't take texts 400 (field phone), an empty name 400, an incomplete email 400, another account's email (any case) 409, a new email saved in lower case, signed out 401, the old email no longer signing in and the new one doing so. `npm test`, check-ui, the build. Screenshots at 375 and 1440 on the scratch server (Ria): the menu, the page, Profile, Account, Log out?; sent to Glenn. The manual's 04-account.png retaken (the short menu). **Not tested:** Notifications' line (the scratch server has no push keys), a Trainability-linked account's page (the stand-in Studio wasn't running), the email-changed note's delivery (no mail set up here; it is logged as not sent).

Files: server/accounts.js, server/coach-clients.js, server/db.js, server/index.js, src/tabs/SettingsTab.jsx, src/chrome/SettingsParts.jsx, src/chrome/AccountMenu.jsx, src/chrome/Header.jsx, src/chrome/Passkeys.jsx, src/chrome/SettingsDialog.jsx, src/chrome/PayoutsDialog.jsx, src/auth/LinkDone.jsx, src/hooks/usePush.js, src/hooks/useAuth.js, src/App.jsx, src/Shell.jsx, src/index.css, test/settings.test.mjs, coach-iq/README.md, docs/images/04-account.png; MANUAL 2.1, 2.5, 3.5 (now *Your account menu and Settings*), 3.6, 3.7, 3.8, 4.2, 7.1 and the words; CHANGELOG.

**Black's silver badge, put in** (26 Dec 2026; Glenn: "Put the badge in", after seeing it on its own beside Studio's Black logo and Coach's usual dark badge, at header size and large). Build 1.0.211. `src/assets/coach-badge-black.svg` as drawn for build 1.0.210 (Coach's badge in Studio's studio-logo-black.svg way: hexagon #0D0D0F with a #C9C9CE line, the C in Studio's silver #E4E4E8 → #9A9AA2 → #5C5C64, the chevron in graphite #6A6A72 → #34343A, a shade lighter than Studio's so it reads at 36px). The header (`src/chrome/Header.jsx`) shows it whenever data-tone is black: `useScheme({ black: true })` (`src/hooks/useScheme.js`) answers "black" under Black and now also watches data-tone; every other caller is unchanged. COACH beside it in Studio's silver, `--wordmark: #C9C9CE` in look.css's Black block. Under reduced colour and high contrast over Black the silver badge stays, as Studio's does (useBlackTheme looks at the tone only). The sign-in screen's lockup, the forced-password screen and the client's /me keep theirs: none of them has a tone. Coach has no seasonal logos, so there is nothing to leave out. `test/black-theme.test.mjs` adds a check: the badge's colours, the header's pick, and COACH at 4.5:1 or more on the ground. MANUAL 3.6: the Black row ends "It has its own silver logo at the top of the screen.", and "The Coach logo keeps its own blue in every theme but Black."; CHANGELOG the same. Checked at 375 and 1440.

Files: src/assets/coach-badge-black.svg, src/hooks/useScheme.js, src/chrome/Header.jsx, src/look.css, test/black-theme.test.mjs; MANUAL 3.6; CHANGELOG.

**A sixth theme, Black, Coach's version of Studio's** (26 Dec 2026; Glenn: "Studio has a sixth theme, Black (Glenn, 17 and 19 Dec 2026). Coach needs it too, as a Coach version, the same way Coach's Purple, Blue, Orange and Green are Coach versions of Studio's", with what it is: always dark, Appearance greyed with Studio's sentence and the earlier choice kept; "Coach's accent in place of Studio's magenta … Cerulean over grey" for the main button, the lit tab, a picked chip, the icons and a picked card's edge; grey hexagons; a silver and graphite logo, "Draw it, then show Glenn before putting it in"; high contrast and reduced colour over it, Black keeping Cerulean under reduced colour; the sign-in screen and the printed sheets unchanged; "black" in accounts.LOOK; the chip after Green with "Black and very dark grey, with Coach's blue. Always dark."; the summary without light or dark; a Themes row and a CHANGELOG line). Build 1.0.210.

**Studio first.** Read on Studio's main (9f1c9a4), not the Mac path given: src/theme.jsx `BLACK`, its note, its `TONES` line and `REDUCED_TONES` (Black keeps its pink); src/components/Appearance.jsx (TONE_CHIP, Appearance greyed, its sentences, `appearanceSummary`); src/hooks/useBlackTheme.js and public/studio-logo-black.svg; src/chrome/DriftingHexes.jsx (`--drift-a` to `--drift-d`, at src/chrome, not src/components); src/chrome/icon-gradient.jsx; regression/p1172.mjs; MANUAL's Themes row; docs/black-theme-reference.png.

**What Glenn's brief took for granted, and isn't so.** "A trainer who picks Black in Studio already arrives in Coach with tone: black": not since Coach on its own (25 Dec 2026, "Everybody signs in to Coach"). Accessibility is kept with the Coach account and isn't read from Studio (asUser reads coach_accounts; moveOver copies no look; nothing is relayed). So a Black picked in Studio never reaches Coach, and the stand-in test through `/auth/me` has nothing to carry. An unknown tone was already Default, in three places: look.js `lookOf` (a value not in CHOICES is the default), `applyLook` (data-tone only for a known tone) and index.html's early script (the same list); light or dark is kept. Tested (`lookOf({ tone: "charcoal" })`). And the account menu's Accessibility summary: Coach's menu hasn't shown it since "One line per row" (review phase 2, 25 Dec 2026, Studio's); `lookSummary` leaves light or dark out under Black all the same, as Studio's does, and is tested.

**Built.**
- `server/accounts.js` LOOK: "black" (the column is VARCHAR(8)); `/api/auth/tone` takes it for any Coach account, linked or not.
- `src/lib/look.js`: "black" in CHOICES.tone and TONE_CHIP (after Green); `resolveLook` writes data-scheme="dark" whenever data-tone is black, leaving data-theme as they chose, so it is back with another theme; `lookSummary` without the light or dark part. index.html's early script the same.
- `src/look.css` `:root[data-tone="black"]`, over index.css's dark (Studio's BLACK with Coach's tokens): ink #ECECEE, ink-soft #C9C9CE, iron #9C9CA4, lines #2B2B2F, paper #000000, cards #0B0B0C, ghost fill and opened badge #19191C; the accent Sky #4FA8DC on a cerulean-dark soft #10222E (Studio's magenta-soft, in Coach's blue); fills Cerulean #007BA7 and deep #0B5C8A; ember, moss and amber Coach's dark ones on Studio's Black softs; a darker Coach IQ card (#241D0B); Studio's shadow; the hexagons Studio's four drift greys (#8A8A94, #74747C, #7F7F88, #66666E); the field round the app card on a computer grey (`--field-glow`, `--field-deep`, auth/HexBackdrop.jsx, which drew its glows in sky and cerulean; the sign-in screen has no tone, so it is unchanged).
- The pieces read new variables, unset everywhere else so nothing else changes: the main button `--go-fill` (Cerulean → #0B4560 → #1E2124, 115°, Studio's angle and stops) and `--go-edge`; the lit tab `--nav-from` Cerulean to `--nav-to` #26282C; the tab bar's own ground `--nav-ground` (Studio's rgba(24, 24, 27, .86)); a picked chip, switch thumb or `.cx-chip-on` `--chip-on` (Studio's #3A3A40 → #1C1C1F) with `--chip-ring`, a 1px Sky outline; the account menu's icons `--icon-stroke`, light to dark grey through `chrome/IconGradient.jsx` (Studio's icon-gradient.jsx, `cx-icon-gradient`, in Shell). Coach has no settings lines with icons, no header icons besides the account button, and no picked card with an edge (Studio's `--pick-edge`), so those weren't needed.
- Reduced colour and high contrast set those variables back (`initial`), so both win as over every theme: reduced colour's greys with a flat Cerulean button (Black keeps Cerulean, as Studio's keeps its pink), high contrast its own.
- `src/chrome/AccessibilityDialog.jsx`: the Black chip; Appearance shows Dark, greyed (disabled), with "Black is always dark. Pick another theme to change this."; the Theme line "Black and very dark grey, with Coach's blue. Always dark, on every device you sign in on." (the brief's sentence, ended as the others are).
- `test/black-theme.test.mjs` (Studio's p1172, in Coach's tokens): every text colour (ink, ink-soft, iron, accent, ember, moss, amber) at 4.5:1 or more on the ground, the cards, the ghost fill and the opened badge, and on their soft fills; ink on both ends of the picked chip; white on every stop of the main button, the lit tab and the fills; near-black, color-scheme dark, the hexagons greys; the reduced and high-contrast reset, and Black before them in the file; the tone, the chip after Green, an unknown tone Default, the summary; index.html; and through the real server a Coach account saving Black with Light kept, after a reload, "charcoal" refused 400, Purple bringing Light back, and signed out 401.

**The logo: drawn, then put in.** `src/assets/coach-badge-black.svg`, Coach's badge drawn as studio-logo-black.svg: the hexagon #0D0D0F with a #C9C9CE line (Studio's 2.5% of the width), the C in Studio's silver (#E4E4E8 → #9A9AA2 → #5C5C64), the chevron in graphite a shade lighter than Studio's (#6A6A72 → #34343A) so it reads at the header's 36px, and COACH in silver #C9C9CE. Shown to Glenn on its own, beside Studio's and Coach's usual dark badge, at header size and large; put in at build 1.0.211 when he said so. Coach has no seasonal logos, so there is nothing for Black to leave out.

**Tested** on a scratch server with Ria (a Coach account) at 375 and 1440, Appearance Light on a light-mode device: Home, Clients, Avery's record with Progress, the designer, the account menu, Accessibility; Black under reduced colour and under high contrast (the Add client button flat Cerulean, then high contrast's own; the lit tab the same); the sign-in screen unchanged; the printed program the same as under Dark (it sets its own paper colours). **Not done:** Studio's Black beside it on screen: Studio was installed and built from main in a scratch worktree, but it won't start on an empty database (its fixture data is only on Glenn's Mac), so the comparison is with docs/black-theme-reference.png and Studio's exact values. A Trainability-linked account wasn't tried separately; it saves through the same route and column.

Files: server/accounts.js, src/lib/look.js, index.html, src/look.css, src/index.css, src/auth/HexBackdrop.jsx, src/chrome/AccessibilityDialog.jsx, src/chrome/IconGradient.jsx, src/Shell.jsx, test/black-theme.test.mjs; MANUAL 3.6; CHANGELOG.

**The iPhone Duo, Studio's way** (26 Dec 2026; Glenn: "We might have to do all the updates we did for the iPhone duo screen like we did for Studio here too"). Build 1.0.209.

**Studio first.** Copied from Studio's main (9f1c9a4): lib/desk-fits.js (`isDuo`, `duoOpen`, `duoOuter`), constants.js (`DUO_OUTER`, `DUO_INNER_SIDE`, `DUO_INNER_UPRIGHT`, `SIDE_RAIL`), lib/duo-status.js, lib/screen-readout.js, theme.jsx's side-rail and `.iw-duo-sb` blocks, and docs/DUO.md for the facts (Studio's entries of 3 Nov, 17, 18, 20 and 21 Dec 2026). What Safari says on the Duo: only "iPhone"; `screen` is the outer screen's 466 × 678 open or shut and on its side (iOS doesn't swap it), no other iPhone is that size; the window is the screen in use, 382–466 wide shut, 669 × 951 open, about 951 × 543 on its side; the fold is hidden (a feature flag in Safari 27.1). Not copied: Desk mode on the Duo (Coach has no Desk mode), the iPad mini and tablets edge to edge and wide by default (not the Duo; not asked).

**Built.**
- `src/lib/duo.js`: the queries, Studio's word for word, and `isDuo` (touch, screen 466 × 678 ±2), `duoOpen` (the window's shorter side 520 or more), `duoOuter`.
- **The rail** (index.css, BottomNav now imports `SIDE_RAIL` from lib/duo.js): Coach's was a phone on its side only; now Studio's four: a phone on its side, a touch screen upright 560–700 wide (the open Duo), the Duo shut, a touch screen on its side up to 1000 × 700 (the open Duo). `--rail-right` is the gap right of the rail, the phone's inset and at least 12px; on the Duo shut and open on its side 18px, so Coach's 60px rail is centred 48 points in, under the camera bump (Studio's 20 + its 56px rail's 28, measured on Glenn's Duo). The page's right padding follows it (72px + the gap; it was 72px + the inset, so 12px more where there is no inset). The toast sits left of the rail, along the bottom, not under it (Studio's `.iw-toast-slot`), only where there is a tab bar.
- **Edge to edge:** wherever the rail is on and the app would be a card (the open Duo either way up), no margin, border, corners, shadow or ground; the app the whole screen (Studio: "when we are on a duo, let's default to wide-view", "Edge to edge").
- **Dialogs** on the Duo shut and open on its side keep left of the rail's column, so the ✕ isn't under the camera (Studio, 21 Dec 2026); the dim still covers the screen. A client's **/me** has no rail, so there its page keeps out of that column itself (the header's contents and everything under it; the header bar's colour runs across), else the account menu sat under the camera (new; Studio's /me is its staff app's page).
- **Status bar** (`src/lib/duo-status.js`, imported first in main.jsx): on the Duo only, `black-translucent` and `cx-duo-sb` on html, and a `.cx-duo-clock` patch; in the Home Screen app the patch is black, traced from iOS's pill (Studio's sizes: upright open 109 × 53 at 21 down, 20 in; on its side 56 × 170 at 21; shut 56 × 166 at 64), the header pads by the inset plus 1rem (Studio's; Coach's is 0.75rem elsewhere), and the frame is 100vh, not 100dvh (iOS's strip at the foot). Glenn has to remove Coach from the Duo's Home Screen and add it again for the status-bar change.
- **`?screen`** (`src/lib/screen-readout.js`, in main.jsx): Studio's box, in Navy with a Cerulean Close, the lines that mean something in Coach (window, screen, ratio, insets, turn, touch, segments, which Duo screen, Home Screen app, side tab bar). Nothing is sent.
- `test/duo.test.mjs`: the Duo known on both screens and not on an iPhone or a computer window that size; index.css carries lib/duo.js's queries word for word, the old phone-only one gone.

**Tested** in Chromium dressed as the Duo (screen 466 × 678, touch; the Home Screen rules copied out of their wrapper, as Chromium can't be one): shut (382 × 640) rail 304–364 (centre 48 in), patch 306–362 from 64 to 230 above it, the frame 640 tall, Settings' ✕ at 239–271, /me's header contents end at 298; open upright (669 × 951) edge to edge with the rail; on its side (951 × 543) edge to edge, rail centred 48 in, patch above it, Settings' ✕ at 642–674. An ordinary iPhone upright and on its side unchanged (no rail upright, `default` status bar). The open upright screen in Chromium has no status bar, so its patch lay over the account menu; on the phone the header starts below the inset, as Studio's. **Not seen on a real Duo.** Screenshots sent to Glenn.

Files: src/lib/duo.js, src/lib/duo-status.js, src/lib/screen-readout.js, src/main.jsx, src/chrome/BottomNav.jsx, src/chrome/Toast.jsx, src/me/MePage.jsx, src/index.css, test/duo.test.mjs; CHANGELOG.

**Workout logging's progress: progress towards the goal, the next block and real session times** (26 Dec 2026; Glenn: "Start phase 8", then, offered the Ideas to build first, "Logging: progress"; where it shows, all three: "Progress card on client", "Line in the designer", "On the client's /me"; what it measures "As recommended" (strength and power the estimated 1RM per main lift; muscle size hard sets per muscle a week against 10–20; fat loss and conditioning the weekly session load, effort × minutes, with weight and waist; general fitness and endurance sessions a week and the lifts' 1RMs); a stall "Note + Next block (Recommended)"; session times "Note + use real time (Recommended)"; and the out-of-date Ideas "Yes, take them off (Recommended)"). Build 1.0.208. This finishes workout logging's phase 2 (BRAINSTORM, Ideas: "real session times tuning that client's timings; progress towards the goal …; a stall suggesting the next block (periodization.md)").

**Studio first.** Studio's main (8c353b0) has charts (Momentum's, figure cards) but no workout log, no progress towards a goal and nothing like a next block, so the rules are Coach's own; the look copies Coach's own parts, which copied Studio's: Trend (Studio's Events chart) for every chart, the lift chips of the heaviest-set chart, Studio's GroupHead heading, the amber Coach IQ note and NextTime's **Use it** / **Not now** pair, ConfirmDialog, and the toast kept short (Studio's rule: toasts only for a short "X added").

**The rules** (new `src/lib/progress.js`, shared by the server and the pages; `test/progress.test.mjs`, 9 tests):
- `liftTrends`: each lift's estimated 1RM by day, Brzycki's from its best set of 10 reps or fewer (as Fitness tests and Next time), under the exercise the sets were done on (a swap counts for the one done), lifts with two days or more, the most logged first, then the heaviest.
- Strength and power: **Estimated 1RM**, up to six lifts, each *219 lb → 253 lb: up 15% in 5 weeks*; the line *Smith machine squat 219 lb → 253 lb in 5 weeks · …* (two lifts).
- Muscle size: **Hard sets a week** (`setsPerMuscle`): every set done (a ticked exercise with no sets to count counts its planned sets) for the muscles the exercise mainly works (the library's `primary`, or the trainer's own exercise's), over the last 4 weeks, or since the first session in them if sooner; *6 sets a week, under 10*. 10 to 20 is Glenn's pick from the question: **no Coach IQ principle says it yet** (sets.md speaks of sets per exercise and per session), so it is in the code and the card's words, not a principle. Then the lifts (three). Line: *Hard sets a week: Glutes 18, Quads 12, Chest 6, Triceps 6 (6 muscles under 10)*.
- Fat loss and conditioning: **Session load** (`weeklyLoad`, Foster's session RPE: effort 1–10 × minutes, from the log's start and end, else the minutes the plan said when it was logged), by week for 8 weeks; *About 570 a week over the last 4 weeks, up 129% on the 4 weeks before.*; then **Weight** and **Waist** from Measurements over the last 12 weeks, *198 lb → 189.5 lb: down 8.5 lb over 8 weeks.* ("over", as "down 2 in in 8 weeks" read badly).
- General fitness, strength endurance and mobility: **Sessions**, *1 session a week over the last 4 weeks (4 logged).*, then the lifts.
- Nothing to show: no card.
- The goal is the program's in the designer; on the client's page and /me, that of their newest program still on the list (this trainer's; the client's trainer's on /me). `server/progress.js` gathers the muscles and Measurements and adds the goal's name.

**Where it shows.** The client's **Programs** tab: a **Progress** card at the top (`src/clients/Progress.jsx`), *Towards strength, from their logged sessions.*; the sessions are now read once by `ClientPrograms` for the card and Logged sessions (it was read inside Sessions). The old **Show progress** (each lift's heaviest set, Glenn 19 Oct 2026: "A chart for each lift") stays, renamed **Show each lift's heaviest set** / **Hide the heaviest sets**, so the two aren't both "progress". The designer: one line with a chart icon under the program's details (`progressLine`). /me: **Your progress**, *from your logged sessions*, after the greeting (`meAnswer.progress`). `GET /clients/:client/sessions` (and every answer built by `sessionsAnswer`, so a change or delete refreshes it) carries `progress`.

**The next block** (Glenn: "Note + Next block"; Planning over time, periodization.md: waves "avoid the stall that comes from doing one thing too long", and "volume falls and intensity rises"). In `programs.full`, `stalledBlock`: the program's main lifts are its session exercises the client has lifted a weight on; when two or more, and more than half, have Next time's **stall** (the same weight three sessions, no more reps), `nextBlock` carries *Smith machine squat, Dumbbell bench press and Chest-supported dumbbell row have stalled: the same for three sessions. Time for the next block.* The designer shows it as an amber note with **Start the next block** and **Not now** (kept for the session under the stalled lifts' names). The button asks (ConfirmDialog *Start the next block?*, **Make it** / **Cancel**): *A new program, Avery's strength, block 2, made from this one: the main lifts (…) at 3–5 reps, heavier, their weights worked out from Avery's estimated 1RMs. Everything else stays as it is. This program stays on the list until you archive it.* `POST /api/programs/:id/next-block` (`programs.nextBlock`) copies the program, every day and every exercise row as they are (named by `nextBlockName`: ", block 2", then 3 …), and for the main lifts only changes the reps (`nextScheme`: strength 3–5 after more than 5, else 6–8; muscle and general 6–8 after more than 8, else 10–12; conditioning 8–10 after more than 10, else 12–15) and the load: a percentage stays a percentage (`percentForReps`, the top of the reps with two to spare), a weight is that share of the better of their 1RM in Fitness tests (or Studio's numbers) and the newest estimate from the logs, rounded to the gym's step in the trainer's units. 409 *Its lifts haven't stalled, so there is no next block to make yet.* when there is no stall. The new program opens (`Designer`'s new `onOpen`, `ProgramsTab` keys the Designer by id) and the toast *Avery's strength, block 2 made.* The old one is left on the list. **Turned out differently:** the first version also raised the sets (4–5 for a heavier strength block), and on the seeded program block 2 tripped Coach IQ's sets check (*about 35 sets. Well beyond 30*); read against periodization.md again, a heavier block is less volume, so the sets now stay as they are and only reps and weights change.

**Real session times** (Glenn: "Note + use real time"). In `programs.full`, `realTime` for each day: the last 3 logs of that day (Coach's own, not Studio's) with a start and an end; when every one ran 10 minutes or more over (or under) the plan (the day's minutes, else Coach IQ's estimate): *Coach IQ: Day A has taken Avery about 80 minutes the last 3 times, not the 60 planned. Or make it fit: take an exercise out, or shorten the rests.* (shorter: *Or add an exercise to fill the time.*), with **Use 75 min** (the nearest session length Coach offers, 30–90, `PATCH /program-days/:id { minutes }`, toast *Day A: 75-minute session.*) when it differs, and **Not now** (until a newer log).

**Also:** the Ideas *What goes on the home screen* (16 Oct 2026; the home screen was built in review phases 2–3), *One sign-in across both apps* (16 Oct 2026; overtaken by Coach's own accounts and Link Coach, 25 Dec 2026), *Studio's wordmark font* (16 Oct 2026; Quicksand stands in for Katahdin Round, as CLAUDE.md says) and *Bring more of Studio's look across* (16 Oct 2026; done through the review) taken off BRAINSTORM, Glenn: "Yes, take them off". Two old tests brought up to date: `test/me-flow.test.mjs` expected a Coach account's device to carry only pain alerts (it carries `client_message` too since review phase 6) and `others: true` on /me (it is the list of the others since phase 6). Found and left in BRAINSTORM, Found in testing: `test/studio-numbers.test.mjs`'s two server tests sign in without linking the account to Studio (since Coach on its own), so they 404.

**Tested.** `test/progress.test.mjs` (9) and the new `test/progress-flow.test.mjs` (5) through the real server: a Coach account, a client kept in Coach, a strength program with two lifts at 100 kg for 5–8, three sessions at 100 kg × 5, each 80 minutes: the client's progress is Strength with both lifts at *112.5 kg → 112.5 kg: about the same*; the designer's line, the next block naming both lifts at 3–5 and the day's *about 80 minutes … not the 60 planned* with **Use 75 min**, gone once 75 is used; the next block made: *Avery's strength, block 2*, every exercise, the day at 75, the lifts at 3 × 3–5 and *90 kg* (80% of 112.5), the old program unchanged and still listed, and a second next block on it refused 409. `npm test`: 73 pass, the 2 Studio-numbers ones fail as above. check-ui, the build. Screenshots at 375 and 1440 on a scratch server with three clients seeded through the API (strength rising then stuck and running long; muscle size over three weeks; fat loss with ten sessions and five measurements): the three Progress cards, the designer's line, the next-block note, the day's timing line, the question, block 2 made, and Avery's /me signed in by code. **Not tested:** a Studio trainer's client (Studio's numbers in progress), a trainer's own exercise in the muscle counts, metric on screen (the tests use metric).

Files: src/lib/progress.js, server/progress.js, server/programs.js, server/index.js, src/clients/Progress.jsx, src/clients/ClientPrograms.jsx, src/programs/Designer.jsx, src/tabs/ProgramsTab.jsx, src/me/MePage.jsx, test/progress.test.mjs, test/progress-flow.test.mjs, test/me-flow.test.mjs; MANUAL 5.7 and 5.8; CHANGELOG; BRAINSTORM.

**Review phase 7, behind the scenes: My equipment, My exercises, Review Coach IQ, Installation and Books** (26 Dec 2026; Glenn: "Start phase 7", then, asked about each screen, every option offered: My equipment and My exercises "Ask before removing, Labels above boxes, Each place once, Search box with ×"; Review Coach IQ on a phone "Tabs that fit, Counts in one line, No model name, Archive, not Put away"; Installation "Keep its own page (Recommended)"; and on the bugs found, "Yes, all of them (Recommended)"). Build 1.0.207.

**How it was reviewed.** Screenshots of the four pages and their insides (a family under review, Conditions, Principles, Books, Changes, Add a place, an exercise of my own), phone and computer, as the Primary Master: the stand-in Studio answers only "trainer", so a scratch copy of it saying master and isPrimary ran for the shots (the Coach account's studio_role is refreshed from Studio on each sign-in, so setting it in the test database alone didn't hold). A subagent compared them with Studio (main; Studio has no other branch) and read the code for bugs; I checked each one it called sure before asking Glenn. Seen on the screens: Review's six sections ran off a phone's edge (Changes and Books out of sight), its three bars took half a phone screen on every section; a place in Studio showed twice for the Primary Master (theirs, then "Places in Studio, set for every trainer"); the new-place box had no label; Books said "Read with claude-opus-5-5"; Installation has one setting the host normally fixes.

**Fixes** (Studio's CONTRIBUTING.md, "Archive is the offer": "Archived rows never disappear from lookups"):
- A place archived: programs made there lost its equipment checks, the place looked up among unarchived places only (programs.js `context`). Now `equipment.placeWithAnswers` finds it, archived too, the trainer's only.
- One of their own exercises archived: every program with it said "An exercise no longer in the library". `library.privateBrief(..., { removed: true })` for the program, its preview and a logged change; a new program still can't take it (`canUse` unchanged).
- A suggestion accepted into the library: the same, as `acceptSuggestion` re-tied only the names. It now moves `coach_program_exercises` to the library's id too.
- A suggestion's note typed, then cancelled, turned up on the next exercise: cleared on opening and on Cancel.
- A failed library search (a sign-out or no connection) said "Nothing in the library by that name": now 401 goes to sign-in and anything else says so (*Couldn't search the library. Check your connection and try again.*); Ask Billy to fill it in's 401 likewise. A null `familyId` in the form (a React warning) is "".
- Books: a book archived while being read came back "ready" or "failed" when the read finished. `update` now refuses to change a discarded book (an `Archived` error the queue skips), so the read stops at its next step. A book's PDF is remembered where it was put (`coach_iq_books.pdf_path`), so changing the files folder on Installation no longer strands a book waiting to be read. The upload's temporary name has random bytes in it.
- The Primary Master's every equipment tap waited on Studio's /locations (up to its 15 s timeout): read at most once a minute for each (`studioPlacesFor`).
- Export the library used a bare /api address: it has the API's origin now, as Books' upload.
- "Couldn't reach Trainability" on these pages, now Coach's own: "Couldn't reach Coach" unless Studio was the one not answering. durable-home.js's comment ("Nothing is saved there yet") says what is.

**Glenn's picks:**
- *Ask before removing* (Studio's archive icon and question): My exercises' own exercise has Studio's 14px archive icon at the top right, which asks *Archive Landmine rotation?* with *It goes from your list and can't be put in a new program.* and the programs using it (GET /api/my-exercises/own/:id/programs, `library.programsWith`): *1 program uses it: Sam's rotation work (Sam Park). It stays in it as it is.* A name's bin asks *Remove Bulgarians?* (*Billy stops knowing it by this name. The exercise itself stays, and your programs are not changed.*). A place: **Archive this place** asks *Archive Maria's home?* with *It goes from your places, and a new program can't be made there.* and its programs (GET /api/places/:place/programs, `equipment.programsAt`), *It keeps the place's equipment.* `programsLine` in ExercisesTab.jsx writes the line for both. A piece's bin stays one tap (an answer, as its Yes or No).
- *Labels above boxes*: `Labelled` (ExercisesTab.jsx), Studio's Field, on Its name, The movement it is closest to (optional), What it needs, What it mainly works, How it's done (optional), What you call it, Why it belongs in the library (optional), and on equipment's Name of the place, Name, What kind is it?, Note (optional).
- *Each place once*: one row; a place in Studio has a building, the trainer's own a pin. The Primary Master's copy of a Studio place opens the everyone version (their answers set for every trainer), with *A place in Studio. What you answer here is set for every trainer whose place this is: they see it, and can't change it. Its name comes from Studio, so it's changed there.*
- *Search box with ×*: LibraryPicker uses SearchBox (chrome/ListParts.jsx, Studio's clear ×), starting with the name being sorted out.
- *Tabs that fit*: two SegRows of three on a phone, one row from a tablet up (ReviewTab.jsx).
- *Counts in one line*: on a phone *0/301 exercises · 0/14 conditions · 11/13 principles* (flagged in red) with **Export**; the bars from a tablet up.
- *No model name*: *Up to 100 MB. A long book costs a few dollars of Billy's time.*
- *Archive, not Put away*: Books' **Archive** asks in ConfirmDialog (not window.confirm): *Archive {title}?*, *Reading stops.* when it is being read (allowed now), *Its PDF is thrown away, and nothing more is read or accepted from it. What you accepted from it stays.* The status says **Archived**.
- Installation kept as its own page; from Studio's StorageDialog it now counts the files in the folder (*2 files are in it.*, `storageState().kept`) and says to copy the `trainability-coach` folder across before changing it, or pictures and videos in Messages and progress photos won't be found.

**Also:** "Messages for Coach's own clients" taken out of BRAINSTORM's Ideas and Next up's item 8: done in review phase 6 (build 1.0.206).

**Tested** against the stand-in Studio as a Primary Master: a place, a program there and an own exercise in it, both archived: the program still names the place and the exercise; an own exercise in a program, suggested and accepted: the program now has the library's (`Sled Push P7`, its new id); the "used by" lists; a 3-page PDF read through a fake Claude slowed to 5 s, archived while "reading": still **Archived** after the read's call ended; the files count; the library search. On screen at 375 and 1440: the places row, Add a place with its label, the archive question with the program, the Studio place's note, the piece form, an own exercise's form, the search with ×, the own-exercise archive question, Review's two rows and one-line counts, Books, Installation. check-ui, check-docs, the build. Not tested: a real book read by Claude, a real change of the files folder on the host. Files: server/equipment.js, server/library.js, server/programs.js, server/books.js, server/durable-home.js, server/db.js, server/index.js, src/tabs/EquipmentTab.jsx, src/tabs/ExercisesTab.jsx, src/tabs/ReviewTab.jsx, src/tabs/InstallationTab.jsx, src/review/Books.jsx; MANUAL 3.7–3.11; CHANGELOG.

**Review phase 6, the client's own page (/me), aligned with Studio's** (26 Dec 2026; Glenn: "Start phase 6", then, asked which of Studio's /me ways to bring over, every one offered: small "Account menu, Labels above boxes, Welcome note once, Offline bar"; big "Messages with trainer, Notifications, Face ID after a code, Install as an app"; on the trainer's notes sent to the client's browser, "Keep it private (Recommended)"; and on the six fixes, "Yes, all of them"). Build 1.0.206.

**How it was reviewed.** Screenshots of /me as it was (sign-in, the code, the page, Log this session; phone and computer), with a test client of Pat's (Kim Lee, kim@example.test) given a program, sent to Glenn. A subagent compared Coach's src/me/MePage.jsx, server/client-portal.js and the /api/me routes with Studio's src/public/ClientPage.jsx, src/auth/CodeSignIn.jsx and its /api/me routes (Studio main, 25 Dec 2026; no other branch). What it found and I checked in the code: a 401 while logging or deleting showed "Not signed in" with no way back (MePage gave LogSession no onSignedOut); the delete's error went to the top of the page; the greeting counted programs the page then didn't show (no exercises); two records with one name looked the same in Which one are you; `others` was sent and never used; Your sessions cut at 30 while the manual said every; the trainer's own session note and details went to the client's browser (workout-logs.js `shape`, via meAnswer), unseen but there; any failure of GET /me looked like being signed out; Choose had no busy guard; the email box had only a placeholder; Send another code said nothing. And a client kept in Coach could not be written to at all: POST /api/messages/:client answered 409 "Move this client into Trainability first", and Messages was hidden for a Coach account.

**Fixes** (server/index.js, src/me/MePage.jsx):
- `sessionForClient`: a session the trainer logged comes without its note, the entries' notes and its details but the effort; Last time on a program comes without the entry's note (it may be the trainer's). Glenn: "Keep it private".
- `meAnswer` shows only programs with exercises; `meChoices` names each record's trainer (Which one are you: *With Pat Plain*; Studio's words "More than one of our clients uses this email."); `others` lists them for **Switch to …** in the menu.
- 401 or 409 anywhere (log, delete, messages, switch) goes back to signing in; GET /me failing otherwise shows *Can't reach Coach* with **Try again** (`down`), not the sign-in.
- The delete's error under Your sessions; Your sessions the newest 30, then **Show all N**; Choose busy (*Opening…*); **Your email** and **Code** labels above the boxes (Studio's Field); *Another code is on its way. Only the newest one works.* after Send another code; the two code buttons one above the other under 360px.

**Messages with their trainer** (server/index.js, server/messages.js, src/me/MeParts.jsx, src/tabs/MessagesTab.jsx; Studio's /me chat):
- Trainer side: `messageClientsOf` = Trainability's clients plus those kept in Coach (not archived), marked `kept`; GET/POST /api/messages use it, a Coach account included (`available` always true now). The notice email for a kept client says "on Trainability Coach" and links `${APP_ORIGIN}/me#messages` (`inboxOf`); a push `trainer_message` to the client's devices, url `/me?open=messages`. The attachment upload is no longer refused for a Coach account. Front end: Messages on the bar for everybody (Shell `tabsFor`), the client card's Message and the program's Send to for kept clients (Reach.jsx, Designer.jsx).
- Client side: GET /api/me/messages (`?after=`, merged, as the trainer's), POST /api/me/messages (words only, as Studio's /me; `conversationStarted` lets the client write first), pushing `client_message` to the trainer. `clientThread` now takes `after`, marks read only when the trainer has written since, and returns `seen` for the client's own messages (`seenOf(c, "client")`). Files by /api/me/files/:id, /still and /photo/:n/:angle, which ask the client's session (`attachmentFor(id, { clientId })`), not signed links.
- On the page: **Messages** at the top with the unread number (`unread` in meAnswer); the conversation in a card the height of the page, grouped as the trainer's (Bubble and Attachment exported from MessagesTab, `forClient`: files by their /me addresses, cards with no link to the trainer's printed pages), *Read 2:14 PM* under the newest of theirs read, Studio's box with **Send**, polled every 4 seconds, scrolled only at the foot; the ‹ back to their program. `#messages` or `?open=messages` opens it.

**Notifications** (server/push.js, server/index.js): kinds `trainer_message` (*Messages from your trainer*) and `new_program` (*A new program*, pushed by `tellNewProgram` when a trainer makes or builds a program for a kept client), for `{ id: client id, isClient: true }`; /api/me/push, /lookup, /off, /test as the trainer's. `kindsFor` for a trainer is now both kinds always (a Coach account's clients can write). NotificationsDialog takes `base` and `app`.

**Face ID after a code** (server/passkeys.js, server/client-portal.js, src/lib/passkeys.js; Studio's member passkeys): `coach_passkeys.whose` (`team` or `member`, account_id the client's cli… id), the challenge purpose `in-me`, so a trainer's never opens /me nor a client's the app. `coach_client_sessions.proved_at` set by a code sign-in (`startSession(..., { proved: true })`); /api/me/passkeys (list, `proved`), /code (a code to their own address), /options (the code checked with `verifyCode(..., { session: false })`), POST and DELETE; /api/me/passkey/options and /api/me/passkey to sign in, checking the client can still sign in. Front end: `offerAfterCode` at verify; *Skip the code next time?* once per client per device after the welcome (MePasskeyAsk); **Use Face ID or fingerprint** above the email once set up here; **Face ID or fingerprint** in the menu (devices, remove, Set up this device, or *This device is set up.*).

**Install as an app**: public/me.webmanifest (start_url and scope /me, "My Coach"), swapped in by MePage; **Add to Home Screen** in the menu where the browser offers it, or the iPhone steps (HomeScreenSteps, exported, `app`).

**Small ones** (src/me/MeParts.jsx): the account menu (initials, name and email, the rows above, **Log out**, as Studio's client AccountMenu); *Welcome to your page* once, **Got it** (`coach_clients.welcomed_at`, POST /api/me/welcomed; Studio's Welcome, without Billy, who is the trainer's); the yellow offline bar (Studio's OfflineBar words for Coach: *No connection. A session logged or a message sent won't go through until it's back.*), looking at /api/health.

**Tested** in Chromium with test push keys and a virtual authenticator (CDP WebAuthn): Which one are you with two trainers; the welcome once; Face ID offered, set up, then signing in with it after Log out; the trainer's private session note not in GET /me; Pat's message read on /me, Kim's answer on Pat's Messages, *Read* both ways; the menu (Notifications, Face ID, Switch to Kim Lee (Alex Morgan), Log out), the notifications box with /me/push; Switch; the offline bar; Send another code's line; the buttons stacked at 320px; a deleted session sending Save the session back to sign-in. API: list, send, verify, thread with ?after, reply, seen, push kinds, passkeys, welcomed, 401 with no session, 404 for another's file. check-ui, check-docs, the build. Not tested: a real push arriving on a phone, a real Face ID, the email itself (no mail server), Add to Home Screen on a real phone. Manual 2.1 (Coach account), 3.5, 4.3 Reaching a client, 5.5, 5.8 and 7.4; CHANGELOG.

**Review phase 5, Billy and Messages, aligned with Studio** (25 Dec 2026; Glenn: "Start phase 5", then, asked which of Studio's Chat ways to bring over, every one offered: list "Side by side on a computer, Newest 50, Show older, Unread as 9+, name bold, Notifications under the list"; conversation "Read with its time, Group by sender, Studio's message box, Say who won't be told"; Billy "Studio's intro bar, His box like Studio's, Serious face when idle, Didn't help button"; behind the scenes "Check faster, read less, Skip bad email addresses, Studio's wording and limits"; and the new record's tag "qst, as Studio"). Build 1.0.205.

**How it was reviewed.** Screenshots of the list, New message, a conversation, the paperclip menu, attaching a program and Billy (phone and computer), sent to Glenn. A subagent compared Coach's MessagesTab, Billy.jsx and server/messages.js with Studio's nearest, its Chat panel (src/components/ChatPanel.jsx, server/chat.js) and Billy (src/components/Assistant.jsx, server/assistant/answers.js), Studio main at build 3.2.2439 (it has no other branch). Studio's MessagesView is its contact-form inbox, not this. Bugs it found, fixed whatever Glenn chose: a failed email to a client still held the next one back 15 minutes (`notified_at` was written before sending); the attach menu had no Escape or outside tap; a new message pulled a trainer reading older ones back down (`scrollIntoView` every time); Billy's thread scrolled the whole page; an upload's pieces and finish were taken from anybody, the finisher becoming its owner; a stored "billy" conversation stayed after Billy went away; the list asked two queries per conversation every load.

**Server** (server/messages.js, server/index.js, server/db.js, server/email.js):
- **Read times** (Studio's chat.js `markSeen` / `seenOf`; Glenn, 10 Nov 2026: "have a read timestamp on messages, if the message is read then the question may be answered"): `coach_messages.read_at`, set once, the first time the other side reads it (`markRead` in `clientThread` for the trainer's, in `trainerThread` for the client's). `trainerThread` gives `seen: { messageId, at }`, the trainer's newest message read. Messages from before have no `read_at`: the newest at or before `client_read_at` counts as read then (the best there is).
- **Only what's new** (Studio's Run 31, O-3): `GET /api/messages/:client?after=<message id>` gives only the messages since, `since: true`; an id not in the conversation gives the whole, `since: false`. `messagesOf(id, { after })`.
- **Newest 50** (Studio's `LIST_FIRST`, Run 31, O-2, Glenn: "newest 50 and Show older"): `GET /api/messages?older=1` for all; `more` says there are more; `unread` counts all of them. `withLast` now three queries for the whole list (the last message of each, its attachment count, the unread counts), not two per conversation. Tested on a scratch database with 55 conversations: 50 and `more`, then 55.
- **Who won't be told** (Studio's `untoldOf`; Glenn, 17 Nov 2026: "Build all three"): `untoldOf(client, conversation)`, true where messages are off, the server sends no email, the client's address isn't one, or it bounced. On `GET` and `POST /api/messages/:client` as `untold`. Only whether, not why.
- **Email**: `notifyClient` skips an address that bounced (`coach_conversations.email_bounced`, the address and not a flag, as Studio's `clients.email_bounced`), notes `notified_at` only once the email went, and keeps the address when the mail server refused it (email.js: a 550–559 about the recipient returns `bounced: true`). Glenn's rule stays: one email, no message in it, at most every 15 minutes.
- **Wording and limits**: "A message is at most 4,000 characters." (Studio's chat.js); Billy's conversation at most 40 messages (Studio's), from 60.
- **Uploads**: `beginUpload` writes `<upload>.who` with the owner beside the piece; `appendUpload` and `finishUpload` refuse anybody else as "That upload has expired. Try again.".
- **Billy's questions** (server/billy-questions.js new; Studio's assistant/answers.js `recordQuestion`, `markUnhelpful`): `coach_billy_questions` (id `qst…`, Glenn's tag, Studio's own for the same thing; at, user_id, question words only, with_file, unhelpful), kept 183 days unless marked, as Studio's. `POST /api/assistant` hands back `questionId`; `POST /api/assistant/questions/:id/unhelpful` marks the asker's own only (404 otherwise).

**Messages** (tabs/MessagesTab.jsx; index.css):
- One card holding the list and the conversation (Studio's Chat panel), `.cx-messages-panel` the height between the heading and the bottom bar (212px off on a phone, 226px plus the frame on a computer; measured 12px clear of the bar at 375×812, 375×667, 1024×768 and 1440×900). **Side by side** from 720px of panel (ResizeObserver, Studio's; Glenn, 3 Nov 2026), the open row shaded, no back arrow; under it, the list, then the conversation with ‹.
- The list read every 10 seconds (Studio's; was 30) and left alone when nothing changed (its JSON compared); **Show older** under the 50; unread **bold** and **9+**; Billy's row with his live face (`billyMood`).
- **Messages from clients** at the list's foot (Studio's `ChatAlerts`, Glenn, 3 Nov 2026: "have the communication setting for it at the bottom (sticky)"): *Notification*, *Off: the count in Messages alone* or *Count only: off on this device*, and **Change** opening the account menu's Notifications box. Not where the server has no push keys or the account has no client messages to be told of (a Coach account).
- A conversation read every 4 seconds (Studio's; was 15) with `?after=`, merged; scrolled down only when already at the foot (Studio's).
- **Grouped** (Studio's): *You · 2:14 PM* or the client's name and time above the first of a run, a run being the same side within 5 minutes on one day; the day lines stay. **Read 2:20 PM** under the message `seen` names (Studio's `timeOf`).
- **Studio's box** (ChatPanel `Box`): the words in a bordered box (`.cx-msg-box`, `.cx-msg-field`), growing to 160px; under them the paperclip and **Send** (↵ beside it on a keyboard, a plane on a phone; *Sending…*). Enter sends everywhere, Shift Enter is a new line (Coach sent on Enter only with a mouse). The attach menu opens above, right-aligned, and closes on Escape or a tap outside.
- **Untold line** under the box: *Avery won't be told. It waits on Avery's page.* (Studio's words for a member).

**Billy** (billy/Billy.jsx, hooks/useBilly.js, billy/AssistantMark.jsx):
- In Messages, his intro bar in his own fill (`--billy-fill`, `--billy-line`, Studio's theme.jsx values) with his moving face (Studio's, Glenn, 9 Nov 2026: "have his animated icon to the left of the text inside this bar"): *Billy is an automated assistant. He can tell you about your clients and read a photo or a PDF you send him, 24 hours a day, 7 days a week.* (Studio's words, with what Coach's Billy does), New conversation at its right. The panel from the designer keeps its header.
- His box is the Messages box: **Send** (*Asking…*), the paperclip beside it, *Ask Billy…* then *Ask something else…* after an answer.
- **Serious face** after 15 seconds of an empty box (Studio's `wondering`), gone with a key; `billyMood` shared with his row. The mark now carries `data-mood`.
- **This didn't help** under each answer with a `questionId` (Studio's `NoHelp`), then *Noted — thank you*.
- Scrolls inside his thread, not the page.

**Tested** in Chromium against the stand-in Studio, with test push keys: the alerts row, grouping (two sent together share one line), *Read* after marking the client's reading in the database (Studio's client page reads through the client link, not run here), the untold line (no email set up here), the attach menu's Escape and outside tap, reading back up held through a poll, Billy's This didn't help and Noted, his face serious after 16 seconds, side by side at 1440 with no back arrow; the API: `?after` with a known and an unknown id, 4,001 characters refused in Studio's words, 41 turns refused, the question id and its 404 for another's id, an upload begun. check-ui, check-docs, the build. Not tested: an email actually bouncing (no mail server here). Manual 6.1–6.4, 7.1–7.3 and two lines of chapter 9; CHANGELOG.

**Review phase 4, Programs, aligned with Studio** (25 Dec 2026; Glenn: "Start phase 4", then, asked which of Studio's ways to bring over, every one offered: list "Archive, not Put away, Search with clear X, Two across, sticky head, Pick several"; questions "Back before Next, Ask before discarding, Cancel on every step, Spinner while making"; designer "Edit in a dialog, Drag to reorder, Sticky day tabs, Fold rare fields"; log and print "Discard question in Log, Fold How they came in, Print in the app, Dates the US way"). Build 1.0.204.

**How it was reviewed.** Screenshots of the Programs list, the six questions, the designer (phone and computer), the exercise box, Log and the printed page, sent to Glenn as sheets. A subagent compared Coach's ProgramsTab, ProgramSteps, Designer, ExerciseDialog, LogSession and PrintProgram with Studio's patterns since October and listed what differed; Glenn chose from that list. Four bugs it found were fixed whatever he chose: with no clients, "A new program" had no way out (now **Cancel**); Escape did nothing on Log; Escape in the exercise box lost what was typed; Log didn't sign out on a 401 (it now calls `onSignedOut`, passed by the designer).

**Shared list parts** (chrome/ListParts.jsx, new): `SearchBox` (Studio's search with its own ×, `data-search-clear`), `useStuck` (the frosted sticky heading), `PickBar` (Studio's Pick several bar: "N of M picked · All", the action, Cancel) and `BulkConfirm` (Studio's bulk confirm, with the names and "Archive 2"). Clients (tabs/ClientsTab.jsx) was moved onto them with no change to how it looks, so both lists are one code.

**List** (tabs/ProgramsTab.jsx rewritten; server/index.js; clients/Timeline.jsx):
- **Archive, not Put away** (Studio: "Archive is the offer"): the lidded box at a row's top right, *Archive “X”? It goes under Archived, where you can put it back.*, Archive / Archiving… / Keep it, note *X archived.*; tabs **Active** and **Archived**; the server's message "so it stays archived."; Timeline's program line says *Archived*. The code keeps `putAway`.
- **Search** with ×: *Search by program or client*; nothing found says *No program matches “q”.*
- **Two across** (`cx-client-box-two`, as Clients) with a clipboard icon, the line, *Changed Dec 25, 2026* and a chevron; **sticky heading** (`data-programs-head`) with Programs, New program and *N programs · M archived*. Not sticky while the questions are open, as it covered their step dots (found in the test).
- **Pick several**: bulk Archive on Active, Put back on Archived, each a loop over DELETE /programs/:id or POST /programs/:id/back, confirmed by *Archive these programs?* / *Put these back?* with "Name, for Client" listed; failures in a NoticeDialog.
- With no clients, the "add a client first" state now has **Cancel** (quiet, check-ui).

**Questions** (programs/ProgramSteps.jsx): Studio's rule (CONTRIBUTING: "Back in a step-by-step flow is a step, not a way out, and stays first (Back · Next)", Glenn 15 Nov 2026; SessionsSetup.jsx's footer): **Back** (quiet, not on the first) then **Next** / **Make the program**. Under them **Cancel** and *Skip the questions and start with an empty program* on every step, both through `leave()`, which asks Studio's DiscardDialog once anything was answered (past the first step, or the client changed). Making shows BusyWords *Making it…* (Studio's Loader2 spinner; chrome/BusyWords.jsx new).

**Designer** (programs/Designer.jsx; chrome/DragList.jsx new; server/programs.js; index.css):
- **Edit in a dialog**: Edit the details and a day's pencil (*Edit Day A*) open `EditDialog`, a DialogShell whose footer submits the form (`form=` id): **Save changes** / *Saving…* and **Cancel**; closing with changes asks DiscardDialog (`useDirty`). DayForm's name and note got visible labels (*Name*, *A note for the day (optional)*).
- **Drag to reorder**: a port of Studio's DragList (primitives.jsx ~847: pointer events, a grip, the moving row tinted), with `onMove(id, to)`. The grip also moves a row with ↑/↓ on a keyboard. Exercises and the warm-up/cool-down lists drag; the up/down arrows are gone. Days move in an **Order of the days** box (the ↕ button, *Change the order of the days*, with more than one day): drag, then **Done**. Server: PATCH /program-days/:id and /program-exercises/:id take `to`; `programs.placeDay` / `placeExercise` (helper `placed`) move within the program or the exercise's own part, the others' slots kept. Tested: a drag survives a reload, and a key moves it back.
- **Sticky day tabs** (`.cx-day-tabs`, under the 61px header), frosted once stuck, with the program's name above them (IntersectionObserver, rootMargin -62px).
- When the designer is open the page keeps a hidden *Programs* h1.

**Exercise box** (programs/ExerciseDialog.jsx; chrome/Fold.jsx new): Effort, Tempo, How the sets go and Drops are folded under **More** (Studio's "More about them" fold), its line saying what is set or *Effort, tempo, how the sets go: not given*. Choosing an exercise uses the shared SearchBox (*Which exercise?*). The ×, Cancel and Escape ask DiscardDialog when anything changed. Escape is listened for on the window, not the document: on the document, the question opened by Escape heard the same key and closed at once (found in the test).

**Log** (programs/LogSession.jsx): **How Avery came in** folded, its line the scores or *Sleep, energy, soreness, stress: not given*; ×, Cancel and Escape ask DiscardDialog when changed (a JSON snapshot); Escape also closes *Which day was it?*; Save shows *Saving…*; a 401 signs out when `onSignedOut` is given (the designer gives it; ClientPrograms, TodayCard and /me don't yet).

**Print in the app** (programs/PrintProgram.jsx; chrome/DialogShell.jsx; index.css): Studio's printable DialogShell (primitives.jsx ~2401–2450, `printable`, iw-print-host / iw-printable / iw-noprint) and HsaStatement's footer (lines 59–70). **Print for the client** now opens a box, *Print for the client*, showing the sheet as it prints, with **Save as PDF or print** and **Send to Avery** (or Close). DialogShell's `printable` marks the body `cx-printing`, and `@media print` hides everything but the dialog's body (`cx-print-host`, `cx-print-body`, head and footer `cx-noprint`). The sheet itself is `ProgramSheet`, shared with the /print/program and /print/sent pages, which stay for sent copies. Checked with print media emulated: only the program.

**Dates the US way** (Studio NEURALBRAIN, 23 Oct 2026): every `toLocaleDateString(undefined` / `toLocaleTimeString(undefined` in src became "en-US" (lib/date.js fmtDay, Designer, NextTime, ExerciseDialog, PrintProgram, MePage, HomeTab, MessagesTab, TodayCard, PayoutsDialog and the rest; LibraryEditor's toLocaleString too), so the whole app, not only Programs, reads *Dec 25, 2026* whatever the device's language.

**Tested** in Chromium against the stand-in Studio (puppeteer, phone 375 and computer 1440): search and its ×, Pick several and the bulk confirm, archive and put back, the questions' Back · Next and Cancel's discard question, drag (and after a reload) and the keyboard move, Order of the days, Edit the details (Escape asks; Save changes renames), Edit Day A, the exercise box's More and Escape discard, Log's fold and Escape (closes clean, asks changed), print in the box and as printed. check-ui (Cancel on the no-clients state was made quiet), check-docs, the build. Manual chapter 5 (5.1 list, archive, several at once, the questions, 5.2 day pencil, 5.3 More and discard, 5.5 drag and Order of the days, 5.6 print, 5.7 the fold and Saving…) and 4.x's Timeline line; CHANGELOG.

**Review phase 3, Clients, aligned with Studio** (25 Dec 2026; Glenn: "Start with phase 3", then, asked which of Studio's changes since October to bring over, every one offered: list "Next session on each row, Needs doing first order, Message button on rows, Two across, sticky heading"; search "Clear X in search, Inactive tab, Studio's pill tabs, Pick several"; adding "Email first, Emergency contact, Ask before discarding, Studio's words, folded extras"; record "Icons on the tabs, Tap card to edit, big face, Archive at the foot, Timeline tab"). Build 1.0.203. From Next up, phase 3 of the review.

**How it was reviewed.** Screenshots of the list, Due, Add a client, a client's five tabs, Edit, a limitation, Archive? and the computer list, sent to Glenn. A subagent compared Coach's ClientsTab and src/clients with Studio's main (8c353b0, 3.2.2439) and its NEURALBRAIN from mid-October; its differences became four multi-select questions. Left out as Studio's alone: labels, sessions left and money on the row, Delete this person, the key tag and home gym, Money, Docs, Notes and Incidents tabs, the "Usually Mon 6 PM" line.

**List** (tabs/ClientsTab.jsx rewritten; lib/client-next.js new; clients/Reach.jsx new; server/today.js, server/index.js; hooks/useClients.js; index.css):
- **Next session on each row**, Studio's client-next.js words (24 Dec 2026, AI-2: "Go with A"): *Next today 7 AM*, *Next tomorrow 12 PM*, *Next Tue 6 PM*, *Next Jan 8 10 AM*; else *Nothing booked · last trained Dec 2* in amber. Studio's `/api/client-next` isn't among the routes Coach's key may use (coach-link.js ALLOWED), so rather than ask for a Studio change, Coach's server works it out from `/appointments`, which it already reads for At a glance (`today.nextOf`: the earliest session of this trainer's not cancelled, not completed, today or later). GET /api/clients sends it as each client's `next` with `schedule: true`, taking the browser's `date`; if the schedule can't be read the list still comes, without it. A list sent back after an add, edit or archive keeps the `next` it had (useClients `keepNext`). A client kept in Coach (cli…) or a Coach account's keeps the old *Last session …* line. Studio's *Away until* and *2 left / owes 2* aren't Coach's.
- **Needs doing first**, Studio's A to Z · Needs doing first pair on Active, remembered on the device (localStorage `coach-clients-order`): nothing booked first, then Coach's own Measurements due, then the rest, each group kept A to Z.
- **Message button on rows**, Studio's ReachCard (2 Dec 2026: "Yes, with your picks"): a paper plane at each row's end and on a client's card, opening Message (their conversation in Messages; not for a cli… client or a Coach account), Email, Text message and Phone call through the phone's own apps (`mailto:`, `sms:`, `tel:`). Studio's Billy calls and its in-app email and text sheets left out. The row lost its chevron for it, as Studio's.
- **Two across**, Studio's ClientBox (15 Nov 2026): one column on a phone, two from 640px with a rule between (`.cx-client-box-two`); one column beside an open client.
- **Sticky heading**, Studio's StickyTabHead: Clients, Add client and the count line stay under the header (`.cx-sticky-head`), frosted once the page moves (window or app panel, as At a glance's). The count line now says *4 active clients · 6 inactive*.

**Search and tabs**:
- **Clear X**, Studio's SearchBox (18 Nov 2026: "add an x icon at the right side (inside) the text field to clear the field"): Studio's × while something is typed, emptying it and keeping the cursor there; the browser's own hidden (`.cx-search`).
- **Inactive**, Studio's rule exactly (its lib/people.js ACTIVE_WEEKS 10, NEW_DAYS 14): trained in the last 10 weeks or taken on in the last 14 days is Active, else Inactive, booked or not (`isInactive`). Only where the schedule was read; a cli… client stays Active. Tabs: Active · Inactive · Due · Archived (Arch where tight, Studio's `short`), each shown only with somebody in it.
- **Studio's pill tabs**: Coach's list tabs were already Studio's pills (SegRow default). What changed to match: the count without brackets (*Active 4*, Studio's TabbedCard figure), which is SegRow-wide, so every pill row in Coach reads that way now; and Studio's InfoNote, *What this list is*, with each tab's line (Studio's three words, Due's Coach's own). Studio has the (i) at the row's end; on a 375px phone the four names then cut (*Inacti…*, *A…*), tried with `fit` and without brackets, so it sits under the tabs as a small link instead.
- **Pick several**, Studio's PickBar and bulk dialog: *4 clients* and **Pick several** over the rows; picking, tick boxes, *2 of 4 picked*, All / None, **Archive** (or **Put back** under Archived) and Cancel; *Archive these clients?* with the names and Studio's words, **Archive 2** / Cancel, done one by one, a toast *2 clients archived.*, or a box naming who couldn't be. With it Studio's InactiveClientsNudge on Active: *6 clients you have not trained in months*, **Review them** (opens Inactive with all picked) and **Not now** (30 days, on this device, `coach-inactive-nudge-until`; Studio keeps it on the account). Delete isn't Coach's.

**Adding and editing**:
- **Email first**, Studio's EmailFirst (28 Sep 2026: "ask the user to enter the email first to check if the person already exists"): *Add client*, *Their email first, so we can see whether they're already here.*, Continue (*Checking…*). New POST /api/clients/lookup: this trainer's own list first, then, for a linked account, Studio's `/clients/match` by the email alone. Found: Studio's *Already here* box with their name and *Already on your client list* (Open their record), *Archived from your client list* (Put back on my client list), or *Already a client of Trainability's* with Studio's line and **Link to your client list**, which posts `linkOnly` and links by the email (studioAdd's new first branch); then *Use a different email*. Nobody: the form, with the email in it. The add itself still matches by email as before, so a form typed some other way can't make two.
- **Emergency contact**, Studio's field and placeholder *Name (relation) · phone*, under Studio's heading *For their training* with the birthday. Kept in Studio through its own PATCH and POST /clients (no change to Studio: `emergencyContact` is already a client field there and comes back in its client list); for a cli… client in Coach (`coach_clients.emergency_contact`, a new column, added by migrate), and moved with them. On the card, Studio's amber *No emergency contact on file* (15 Nov 2026), and a Details line, *None on file* in amber.
- **Ask before discarding**, Studio's DiscardDialog words: *Discard what you've changed?* *None of it has been saved, so closing now loses it.* Discard / Keep editing, on Cancel, × or Esc once something was typed.
- **Studio's words**: *Add client* (the button and the title), *Edit client*, *Save client* / *Save changes*, *Saving…*; the empty list *No clients yet. Add the first one above.* Gender and pronouns folded under **More about them**, its line saying them or *Gender, Pronouns: not given* (Studio's FoldGroup, 20 Nov 2026: "Yes as drawn").

**A client's record**:
- **Tab icons**, Studio's (3 Dec 2026: "if there is enough room for both icon and text (on all tabs) then let's show both icon and text on all. If not, text being cut, then lets just show text on the selected tab"): SegRow takes an item's `icon`, measures whether every name fits whole, and otherwise names only the open one, named again once the row is wider than when it ran out. Names: Details (was *Details & limitations*), Programs, Measurements, Photos, Tests, Timeline; Coach's long-or-short swap at 640px is gone. On a phone: icons with the open one named; on a computer, all six named.
- **Tap card to edit, big face**: Studio's Profile card on top (SettingsLine `lead`): the face, 56px, which opens big in a dialog where there's a photo (Avatar `zoom`, 4 Dec 2026); the name and pronouns, *email · phone*, the amber emergency line, a chevron; the card opens Edit client. The paper plane beside it. *Edit details* gone from Details; the back arrow now says *Clients*.
- **Archive at the foot**, Studio's record (15 Nov 2026): a quiet **Archive** (*Archive: no longer training with me*) at the foot of Details, one tap, no question, the toast *Jamie archived.*; archived, **Put back on my client list** (Studio's words, was *Put back on my list*). The top-right archive icon and the *Archive Jamie?* question are gone.
- **Timeline**, Studio's tab (29 Oct 2026): new GET /api/clients/:id/timeline, for a client on the trainer's own list, newest first: sessions with this trainer up to today from `/appointments` (trained, today, booked, cancelled crossed through; assessments named), programs started (this trainer's), sessions logged (and *They logged a session* for the client's own), measurements with the weight in the trainer's units, progress photos with how many, fitness tests by their name, limitations written, and *Became your client*. By month, each with its day, and *by Sam* where another trainer did it. Read afresh each time the tab is opened (clients/Timeline.jsx).

**Tested** on the stand-in Studio, which now answers Studio's add, match, link and PATCH and has one client of another trainer's (Riley Stone) and a session 100 days ago (scripts/standin-studio.mjs), phone 375 and computer 1440:
- the list's next lines and amber; Needs doing first; Inactive (6) and its note; the search ×; the reach menu; Pick several (2 picked); the sticky heading scrolled;
- Add client: riley@ → *Already here* → Link to your client list → his page and *Already a client of ours*; a new email → the form, More about them, Cancel → *Discard what you've changed?*; saved with an emergency contact → her page, the contact shown;
- Avery's page: the card, tab icons, Timeline (sessions trained, today, *Became your client*); the card → Edit client; Archive at the foot → archived and *Arch 1*;
- a Coach account (Pat): add with an emergency contact kept in Coach, *No sessions yet* on the row, Timeline with *Became your client*;
- the computer list two across, and a record with all six tab names.
- `npm run screenshots` retook the manual's pictures.
- Not tested: Studio itself taking `emergencyContact` on POST /clients (its PATCH does, by its code); a real photo opening big (the stand-in has none); Text message and Phone call opening a phone's apps.

**Manual:** 4.1 to 4.6 rewritten (the tabs and what each is, the row's next line, the order, the review box, Reaching a client, Picking several, the card, the six tabs, Timeline, the search ×, archiving in one tap, the email first, Already here, the form's groups, Discard), the Photos and Tests tab names in 4.7 to 4.10, the words table (Inactive client, Timeline, Emergency contact).

Files:
- server: index.js, today.js, coach-clients.js, db.js;
- src: tabs/ClientsTab.jsx, clients/Reach.jsx (new), clients/Timeline.jsx (new), lib/client-next.js (new), chrome/SegRow.jsx, hooks/useClients.js, Shell.jsx, index.css;
- scripts/standin-studio.mjs;
- docs: MANUAL.md, docs/images (retaken), CHANGELOG.md, BRAINSTORM.md, NEURALBRAIN.md;
- package.json, package-lock.json.

**Review phase 2, Getting around, aligned with Studio** (25 Dec 2026; Glenn: "Yes" to starting Phase 2, then his picks from what Studio has changed since October: top bar "One panel at a time, Billy into Messages"; account menu "No email under the name, First name on the button, One line per row, Notifications list"; bottom bar "Drag the circle, Bigger, bolder icons, Clearer wide-screen button, Sideways phone rail"; Home "Your sessions card, At a glance heading, Needs you now / Follow up". Then, asked what goes in the lists: Needs you now "Today's session, no program, Unread client messages, Measurements overdue, Payouts need you"; Follow up "Measurements due soon, Clients with no program, Payouts not started, Link Trainability"; the section cards "Take them off". Not picked, so left as they were: the wordmark hiding when tight, the apps title in plain case, Studio's account button staying shaded on a page opened from the menu). Build 1.0.201. From Next up, phase 2 of the review.

**How it was reviewed.** Screenshots of Home, the apps panel, the account menu (light and dark, phone and computer) as they were, signed in as the stand-in's linked trainer, sent to Glenn. A subagent compared Coach's Header, AccountMenu, BottomNav and HomeTab/TodayCard with Studio's main (8c353b0) and its NEURALBRAIN, and each difference became a choice in four multi-select questions.

**Top bar** (chrome/Header.jsx, billy/Billy.jsx, tabs/MessagesTab.jsx, Shell.jsx):
- **One panel at a time**, Studio's single `panel` (its Header, 16 Oct 2026): the apps panel opening closes the account menu (AccountMenu's new `shut` prop, a counter) and Billy; the menu opening closes the apps panel (`onOpened`); Billy opening closes the apps panel. Before, only the menu and Billy closed each other, and a mouse could open the apps panel over an open menu.
- **Billy into Messages**, Studio's ChatPanel `BillyRow` and `BillyThread` (9 Nov 2026: "move Billy to chat Panel"): his header button is gone (BillyButton removed; `hasAnswer` exported instead). He is the first row of Messages, his face with its mood, *Automated assistant · 24/7*, *Looking…* or *His answer is still here* with the blue dot. Tapped, his thread opens in Messages (a sentinel `open === "billy"` in the tab's kept state), back arrow and **Billy**, then his panel drawn `inline` (BillyPanel's new prop, `.cx-billy-inline`).
- The program designer's **Ask Billy about it** still opens his panel hanging from the header (`billy.setOpen(true)`), now with an **X** (*Hide Billy*) since there is no button to fold it; opening Messages puts that panel away. One conversation, shared by both (useBilly).
- A Coach account that isn't linked had no Messages tab; it has one now when Billy is here (`tabsFor(user, billy.available)`), Billy over the old empty state. The header's comment "Every Coach account is a Studio account" (stale since 1.0.197) is corrected.

**Account menu** (chrome/AccountMenu.jsx, chrome/NotificationSheet.jsx new, hooks/useRecentNotices.js new, server/push.js, server/db.js, server/ids.js, server/index.js):
- **No email** under the name (Studio's, 3 Nov 2026). **First name** on the button, 8em at most, a 30px picture (Studio's `first`).
- **One line per row**: a `MenuRow` (Studio's `.iw-acct-row`, `.cx-acct-row`), 18px icons, no grey second lines. Payouts keeps its status tag beside it once started (not *Not started*); the link row's words say which (*Link your Trainability account* / *Trainability account*). Order now: My equipment, My exercises, (Review Coach IQ, Installation), Notifications, the link, Settings, Face ID or fingerprint, Payouts, Accessibility, Log out.
- **Notifications list**, Studio's push-log.js, `/api/notifications/recent` and `/seen`, useRecentNotices and NotificationSheet:
  - The server keeps one row per push that reached a device (`logPush` in `pushTo`, not the test) in **coach_push_log** (Studio's push_log columns, `user_id` the account), 30 days, the latest 20 shown, seen when the list is opened anywhere.
  - Ids **ntf…**: Studio's own tag for the same thing, as psk was for Face ID (ids.js says new kinds are Glenn's to name; this follows the psk precedent, said in the report so Glenn can change it).
  - The row opens a sheet sliding down from the top (frosted, *New* and *Earlier*, a dot on the new, a tap opening one's address, the bar at its foot to push away). Icons by kind: a message, a heart-pulse for pain. The count is on the row and on the picture's corner (`.cx-count`), and in the button's name for a screen reader.
  - Coach's one addition: **Settings for this device** at the sheet's foot opens the push on/off box the row used to open, since Coach's Settings is a box of units, not Studio's page with Notifications.
  - Not copied: the pull-down by a finger on the header and its hint, and the pop-ups of the day (Studio's toasts).
  - The sheet is 94% chalk, not Studio's 78%: headless Chromium showed the page through it, and it reads better solid.

**Bottom bar** (chrome/BottomNav.jsx, index.css):
- **Drag the circle**, Studio's BottomNav (25 Sep 2026): pressed on the lit tab and moved 6px, it follows the finger, the tab under it lights, letting go opens it; any other tab is a tap; a click after a drag is swallowed.
- **Icons** 26px at a stroke of 2.25.
- **Sideways phone rail**: `(orientation: landscape) and (max-height: 500px)`, Studio's PHONE_LANDSCAPE; the bar stands in the bottom right (Studio's 18 Dec 2026 place), 60px wide, the circle sliding up and down, the page padded clear of it. Not copied: Studio's Duo and folding-phone rules, and its overflow arrows (Coach has four tabs).
- **Clearer wide-screen button**: Studio's 15 Nov 2026 look, white with a cerulean ring and a lift, `--accent-soft` under the pointer.

**At a glance** (tabs/HomeTab.jsx rewritten, tabs/TodayCard.jsx, index.css, Shell.jsx):
- The tab is named **At a glance**.
- Its heading is Studio's: small, *At a glance · Friday, Dec 25* with the day in the accent, sticky under the header (`.cx-glance-head`, `top: 61px`, the header's height), frosted once the page moves (listening to the app panel's scroll on a computer and the window's on a phone: the first try listened only to the panel, and on a phone the heading sat unfrosted over the sessions). The greeting under it.
- **Needs you now** in Studio's soft amber card (`.cx-needs`), each a line with a chevron:
  - a client seen today, not cancelled, session not over, with no program (opens the client);
  - *N new messages from clients* (Messages);
  - *Measurements overdue:* by `measurementsDue` and the trainer's Measurements every, three names then *and N more* (Clients, or the one client);
  - Payouts `needs_info` while Payouts is set up (the Payouts box, now also opened from here).
  - Nothing: Studio's green *Nothing needs you right now*.
- **Your sessions**: TodayCard is Studio's sessions card now. The title over a hairline, *Today, Dec 25* and *3 sessions*, today's rows, then a line for each next day with something, *Saturday, Dec 26 · 1 session* ("session", Studio's word, for "appointment"). The next day open when today is empty. The Today / 7 days switch (SegRow) is gone. At 1024px and wider, the week in seven columns, each session its time, first name and *No program yet*. It hands its data up (`onData`) for the first Needs line.
- **Follow up**, Studio's GlanceColumn, its count in the accent:
  - *Measurements due this week* (due within 7 days, not yet);
  - *No program yet:* (active clients with no program, from /api/programs);
  - *Set up Payouts, to be paid for your work in Coach* (`not_started`, Payouts set up);
  - *Link your Trainability account to see your clients and sessions here* for `needsLink` (this replaces Home's Link-your-account card).
  - Nothing: *Nothing to follow up.*
- The Clients, Programs and Messages cards are gone (ComingSoonCard is no longer used on Home). The one-time *Coach is now linked* notice stays.

**Tested** on the stand-in Studio (scripts/standin-studio.mjs), Coach on a scratch sqlite with a pretend Claude (a local server answering /v1/messages, ASSISTANT_API_BASE) and made-up VAPID keys, phone 375 and computer 1440:
- one panel at a time (menu open, the apps panel opened from the keyboard: the menu closed);
- Billy's row, his thread, a question and answer, the dot after;
- the menu (no email, one line, Notifications with *2*), the sheet with two new and one earlier, the count gone after;
- dragging Home's circle to Programs opened Programs; the rail on a phone on its side; the wide-screen button;
- At a glance for the linked trainer (Needs: measurements overdue; the day lines; the week grid on a computer; Follow up: no program) and for an unlinked Coach account (the green line, *Nothing to follow up.*, Messages with Billy).
- `npm run screenshots` retook the manual's six pictures from the stand-in.
- Not tested: real push notifications reaching a phone (the list was filled by hand), today's no-program line with a session still to come (it was evening), Payouts lines (Stripe isn't set up here).

**Confirmed live** (25 Dec 2026; Glenn, after deploying 1.0.201: "Deployed, it works").

**Manual:** chapter 3 (the bar at the top, the bar at the bottom, 3.4 rewritten as At a glance, 3.5's one-line menu and Notifications' list with Settings for this device), 2.1's linking steps, 4.1, 4.2, 5.7, chapter 6 (opening Billy from Messages), 7.1, the words table, troubleshooting.

Files:
- server: push.js, db.js, ids.js, index.js;
- src: Shell.jsx, chrome/Header.jsx, chrome/AccountMenu.jsx, chrome/BottomNav.jsx, chrome/NotificationSheet.jsx (new), hooks/useRecentNotices.js (new), billy/Billy.jsx, tabs/MessagesTab.jsx, tabs/HomeTab.jsx, tabs/TodayCard.jsx, index.css;
- docs: MANUAL.md, docs/images (six retaken), CHANGELOG.md, BRAINSTORM.md, NEURALBRAIN.md;
- package.json, package-lock.json.

**Face ID or a fingerprint** (25 Dec 2026; Glenn, reviewing Getting in: "Face ID, later", then "Just start with the face I'd now", and "Yes, build Coach on its own, then Face ID"). Build 1.0.198. From Ideas, asked for directly; built on Coach on its own (build 1.0.197), so it is entirely Coach's and needed no Studio change.

**Copied from Studio** (main, its 15 Dec 2026 build; Glenn's docs/face-id-mock.html), its team half:
- **Server.** server/passkeys.js is Studio's server/passkeys.js on Coach's tables. Its CBOR reader, COSE key (ES256, RS256, EdDSA), authenticator-data and client-data checks are as they are.
- **What is checked:** the challenge is ours, used once and under 5 minutes old; the origin is exactly APP_ORIGIN (the request's own only where unset); the person was verified (UV); the signature; the counter not going back; the userHandle matching the account.
- **Words.** Studio's own, Coach's place for it in place of Studio's Settings › Sign in › Account:
  - Skip the password next time?, Set it up / Not now, You're set up, You can set it up any time;
  - Use Face ID or fingerprint;
  - Add this device, Remove / Remove it / Keep it, "Lost a phone?";
  - Studio's errors (That took too long., This device is set up already., That's 20 devices already…, This device isn't set up for your account any more…).
- src/lib/passkeys.js is Studio's lib/passkeys.js without the member half, with `cx-` storage keys: offered once a person per device, `cx-passkey-here` for the email step's button.

**Coach's own parts:**
- **Tables:** coach_passkeys and coach_passkey_challenges (Studio's columns, `account_id` for `user_id`), and coach_sessions.proved_at. Every new session is proved when it starts, since it comes from the password or Face ID.
- **Ids:** psk…, Studio's tag (Glenn's on 15 Dec 2026), added to ids.js as Coach did with usr and cli.
- **Device name:** from the browser (Studio's browserName, its device part): iPhone, Mac, Android phone…
- **Routes:** /api/auth/passkey/options and /api/auth/passkey (the sign-in's tries per address), and /api/auth/passkeys (GET, POST /options, POST, DELETE /:id).
- **Adding one:** needs the password typed in the last ten minutes, or typed now ("That is not your password.", on the sign-in's limit of tries).
- **The door:** says `passkey: true` for a Coach account with one, so the password step offers it, as Studio's door does.
- **The offer** (chrome/Passkeys.jsx `PasskeyAsk` in Shell): waits for no dialog and no intro (CoachIntro's host is now marked `data-coach-intro`).
- **The device list:** a box from the account menu's new **Face ID or fingerprint** (*Sign in without your password*), FaceIdDialog.
- **The sign-in** (LoginScreen):
  - **Use Face ID or fingerprint** under Continue only where it was set up on this device;
  - on the password step under Log in for an account that has one;
  - the offer is flagged before Log in and cleared if it fails.

**Left as Studio's:**
- the code before the password on a new browser, for admins and masters with Face ID (Coach has no code step of its own);
- the alerts when one is added or removed;
- a master removing somebody else's devices.

A passkey belongs to one web address, so Studio's and Coach's are separate (the manual says so).

**Tested** in Chromium with its virtual authenticator (CDP WebAuthn, internal, user-verifying), on a scratch database:
- Pat (a Coach account) logs in by password; the offer comes after the intro;
- Set it up; You're set up; the account menu item; the device list ("Linux computer, Added Dec 25 · not used yet");
- logged out, the email step shows Use Face ID or fingerprint, and signs in by it;
- with this device's mark cleared, the email step hides it and the password step offers it, which signs in;
- Remove, then Remove it; the empty list.

**Confirmed live** (25 Dec 2026; Glenn, after deploying 1.0.198: "Deployed, it works").

Phone screenshots of each. Not tested on a real iPhone or Android here: Glenn checks it after deploying (APP_ORIGIN must be https://trainabilitycoach.com there).

**Manual:** 2.1 *Face ID or a fingerprint*; 3.5's account menu item.

**BRAINSTORM:** the idea is out of Ideas and the phase 8 list.

Files:
- server: passkeys.js (new), index.js, accounts.js (startSession proves, tokenHashOf, isPassword, touchLogin), db.js, ids.js;
- src: lib/passkeys.js (new), chrome/Passkeys.jsx (new), chrome/AccountMenu.jsx, chrome/CoachIntro.jsx, auth/LoginScreen.jsx, Shell.jsx;
- docs: MANUAL.md, CHANGELOG.md, BRAINSTORM.md, NEURALBRAIN.md;
- package.json, package-lock.json.

**Coach on its own, linked to Studio by a key** (25 Dec 2026; Glenn, asked for Face ID: "Just start with the face I'd now"; then, when it turned out that only Studio's half of this morning's split had been built: "Yes, coach needs to be on its own account, but just syncs what it needs from studio. We determined this cause users of coach doesn't necessarily need a studio account. Or be part of the business as trainers.", "I think we just talked about it but didn't do anything", and "Yes, build Coach on its own, then Face ID"). Build 1.0.197.

**How it was found:** Face ID for a Trainability trainer needed a Studio change either way, so I read Studio first. Studio's main had "Coach links to a team account by a key" (d05ea21, PR 4717, build 3.2.2434, merged 25 Dec 2026 09:03 PST). Its NEURALBRAIN says Coach's side "is in its own repo (its NEURALBRAIN, same day)" and was tested with both apps running together. It wasn't on GitHub, though. The Mac session that wrote Studio's half ("Development 16") left only a prompt for Coach's sign-in look (docs/COACH-SIGNIN-PROMPT.md, uncommitted on the Mac), and Glenn confirmed Coach's half was talked about but never built. The five-screen mock-up (docs/coach-own-accounts-mock.html) isn't in Studio's repo either, so Coach's half follows Studio's code and notes. Glenn's mid-build ask there ("Lets have a first name and last name field" on Coach's sign-up) is not done yet: it is on the list to ask about.

**Studio's half, as it is** (its server/coach-link.js, src/public/CoachLinkPage.jsx, src/components/CoachLinkGroup.jsx):
- /link/coach?state&challenge: Studio's sign-in first, then "Link Coach to your account?" with Link Coach and Dismiss;
- a one-time code back to COACH_ORIGIN/link/done; /api/coach-link/exchange with the PKCE verifier gives a `cxk_` key;
- the key acts as that person on Coach's routes only (ALLOWED: GET /auth/me; clients list, add, match, link, PATCH, archive, session-numbers; GET /locations, /appointments; DELETE /coach-link);
- Unlink on Studio's Profile ends every key.

**Coach's half (this build):**
1. **Everybody signs in to Coach.** server/index.js no longer relays anything: RELAYED, studioCookie, passStudioCookies, the ts_browser cookie and the Studio photo route are gone, and `app.all(/api/…)` answers 404. `whoIsSignedIn` is the Coach account or 401. `/api/auth/me`, `logout`, `password`, `wide-screen` and Accessibility's six answer for the Coach account only. Accessibility is no longer shared with Studio (AccessibilityDialog says "on every device you sign in on" for everyone): Studio's ALLOWED has no route for it.
2. **Moving over** (`accounts.moveOver`): the door answers "move" for a Studio team email with no Coach account (Studio's `also` passed on for the member page link). The password step says "First time in the new Coach? Log in with your Trainability password. It becomes your Coach password too, and everything you made in Coach stays yours." `/api/auth/login` tries the Coach password first. Otherwise, for a team email, Studio's /auth/login is asked server to server (`studioPlain`, no cookies of the browser's), and Studio's session is ended at once (`endStudioSession`).
   - The account is made with Studio's id, so programs and everything else keyed to it stay theirs. One already there (by email or studio_user_id) gets the password set; a plain Coach account on the same email is joined (`accounts.link`, places asked about).
   - A temporary Studio password is temporary here too (must_change_password).
   - Studio's code step is passed through for that first time: the password is held hashed against the ticket for 15 minutes (`moving`), and `/api/auth/login-code` finishes the move; `/login-code/again` goes straight to Studio. The old `/api/auth/link` (Studio password with another email) is gone.
   - `/api/auth/forgot-password` for an email with no Coach account goes to Studio's, so a team trainer not yet moved gets Studio's temporary password, which then moves them over.
3. **Linking** (new server/studio-link.js):
   - `start`: a 24-byte state and a 48-byte verifier in `coach_link_starts` (new table; state's SHA-256, 10 minutes, one per account), answering `STUDIO_PUBLIC_URL/link/coach?state&challenge`.
   - `/api/link/done`: the state must be this account's own; the code is traded at Studio's exchange with the verifier. Refused, and the key let go at Studio at once (DELETE /api/coach-link with it), when this Coach account already belongs with another Studio user ("This Coach account belongs with another Trainability account. Sign in to Trainability as that one to link it."), or when another Coach account belongs with that Studio user ("That Trainability account is linked to another Coach account already."): one person, one Coach account.
   - First link of a plain Coach account: `accounts.link` re-keys its data to the Studio id as before, but no longer ends its sessions.
   - The key is sealed with AES-256-GCM from COACH_LINK_SECRET (`studio-key:` + the secret, SHA-256), kept "plain." only where the secret isn't set (a copy on a computer, said once in the log). New columns: coach_accounts.studio_key, studio_role, studio_primary.
   - `DELETE /api/link` unlinks: the key is let go at Studio, then forgotten.
4. **Calling Studio with the key:** `studio()` is async, reads the account once a request (`coachAccount` memoised as `req._account`), and sends `Authorization: Bearer <key>`. No key answers 409 not_linked. A 401 from Studio (unlinked from Studio's Profile) forgets the key and answers not_linked, and `readClients` then gives what Coach keeps. `/api/auth/me` refreshes Studio's role and Primary Master in the background.
5. **Who they are** (`accounts.asUser`):
   - linked: Studio's id, `studioLinked`, Studio's role and isPrimary;
   - not linked: `coachAccount`, and `needsLink` when it belonged with a Studio user (moved over, or unlinked).
   - Every screen's existing `coachAccount` checks (Today, Messages, Billy's tools, Clients' move) work unchanged.
6. **Screens:**
   - src/auth/LinkDialog.jsx rewritten: Studio's three lines with ticks, then **Continue to Trainability** and Not now; linked, **Unlink** (ember) and Keep it.
   - New src/auth/LinkDone.jsx at /link/done (main.jsx): "Linking your Trainability account…", then Home. Dismissed goes straight back; a refusal shows **Not linked**, the reason and **Back to Coach**.
   - Home: a card while `needsLink` ("Link your Trainability account", **Link your account**), and the linked notice reworded: "Coach is now linked to your Trainability account. Your clients and sessions from Trainability Studio show here. Everything you made in Coach is still here."
   - Account menu: **Link your Trainability account** for everyone not linked; **Trainability account** with *Linked* under it once linked.
7. **Stand-in** (scripts/standin-studio.mjs): /link/coach (a purple stand-in page, always Alex), its approve, /api/coach-link/exchange checking the PKCE challenge, keys accepted as Bearer, and DELETE /api/coach-link.

**Tested on the stand-in** (Coach on 4803, scratch sqlite, COACH_LINK_SECRET set):
- door "move"; a wrong password refused; moving over; door "coach" after;
- not linked: no clients;
- link start, approve, done; the same code again refused;
- linked: role, 10 Studio clients, Today's sessions;
- Accessibility saved in Coach;
- unlink, then no clients;
- the Coach password signs in after; sign-up refused for that email;
- moving over through the code step (a wrong code, then 123456);
- the stand-in restarted, so Studio refuses the key: the key is forgotten, clients fall back, needsLink;
- a second Coach account linking to the same Studio user refused.

Screens at 375 × 812: the first-time note, Home asking to link, the dialog, Studio's stand-in page, Home linked with Today, the account menu, Unlink.

**Confirmed live** (25 Dec 2026; Glenn, after deploying 1.0.198: "Deployed, it works"). Then "It takes me to studio to link, i log in, but nothing happens": live Studio was on 3.2.2420, before its coach-link (3.2.2434), so /link/coach was Studio's ordinary app and /api/coach-link answered "Cannot GET" (read from outside, nothing signed in to). No code change: Glenn deployed Studio's main, then "Deployed Studio, linking works now". Coach's half needs Studio 3.2.2434 or later live.

**Not tested here:** Studio's real /link/coach and exchange (a cloud session can't run Studio). Glenn checks it after deploying both. COACH_ORIGIN on Studio must be https://trainabilitycoach.com (Studio's default), and Coach needs COACH_LINK_SECRET set.

**Lost by the split:**
- Studio photos (the key can't reach /api/photos), so faces show initials;
- Accessibility and wide screen shared with Studio.

Either would need a Studio change (ALLOWED). Not asked for.

**Manual:**
- "Your Coach account, linked to Trainability" replaces "One account for every Trainability app";
- 2.1: Coach password; the first time; the code, the first time; *Linking Coach to Trainability*, with unlink and the three refusals;
- the account menu item, the troubleshooting line, Accessibility's "It follows you", 3.1's password line, wide screen, 3.2's first line;
- chapter 10's table ("Not linked" column, the Studio sign-in row replaced).

README's sign-in section and CLAUDE.md's "What Coach is" are rewritten.

Files:
- server: index.js, accounts.js, studio-link.js (new), db.js;
- src: auth/LinkDialog.jsx, auth/LinkDone.jsx (new), auth/LoginScreen.jsx, main.jsx, tabs/HomeTab.jsx, chrome/AccountMenu.jsx, chrome/AccessibilityDialog.jsx;
- scripts/standin-studio.mjs;
- docs: MANUAL.md, README.md, CLAUDE.md, CHANGELOG.md, NEURALBRAIN.md;
- package.json, package-lock.json.

**Review, phase 1: Getting in, against Studio as it is today** (25 Dec 2026; Glenn: "I was designing Coach during my travels back in October, i want to get back into it and design it properly, but we have to go through it one by one again since i don't remember exactly everything that we did. Can we make phases and start reviewing the app as it is currently then slowly continue building more", then "Also have in mind how we've changed Studio since and make sure it all aligns together"; to the list: "New password screen, Member page link, Back to login button, Face ID, later"). Build 1.0.196. From Next up, the review's first phase (the phases themselves went into Next up with build 1.0.195).

**How the review went:** every screen of getting in was photographed on the stand-in at 375 × 812:
- email; password; a wrong password; Forgot password and after sending;
- no trainer account; Create your Coach account; Set a new password;
- the code step and the intro (both from earlier today).

Each was set beside Studio's current code (main 8c353b0: src/auth/LoginScreen.jsx, ForcedPasswordResetScreen.jsx, NewBrowserCode.jsx) and its manual's chapter 2.

**Already aligned:**
- the sign-in card, stage, typed headline and lockup (build 1.0.185);
- the code step (1.0.192) and the intro (1.0.194; Studio's master switch has no Coach counterpart, so Coach always plays the rings);
- Forgot password's words and its one answer whether or not the address has an account;
- the install banner (InstallBanner).

Studio took out its "What this is" section under the sign-in on 21 Nov, so Coach not having one already matches.

Coach-only, kept: Create a Coach account (with country of residence, for payouts) and the client's way out (My page in Coach / My page in Studio).

**Changed:**
1. **Set a new password** (src/auth/ForcedPasswordScreen.jsx) still had October's look: a white card with the whole lockup on the cerulean `--ground` with HexBackdrop. Now, as Studio's ForcedPasswordResetScreen (a card, its mark alone over a magenta title):
   - one `cx-card` (20px corners, a soft blue shadow `0 10px 40px rgba(0,123,167,.16)`) on `--paper` with DriftingHexes held to the window, as the sign-in has;
   - the badge alone (64px, light or dark with the page) over "Set a new password" in `--accent`.
   - Words unchanged.
2. **Open my member page instead** (src/auth/LoginScreen.jsx): Studio's door answers `also: true` for a team account whose email is also a member's or client's. Coach now keeps it (`also`, cleared by Use a different email) and, on the password step, shows the link under Forgot password? (`cx-link`, UserRound), opening Studio's /me, as Studio's password step does. Only for `door: "password"`, not a Coach account or a link.
3. **Back to login** after Send temporary password is the main button (`cx-btn-primary`, 50px, as the sign-in's), with Studio's reason as a `ui-exception` comment: "primary because it is the only action in this state". check-ui lists it as an exception.

**Face ID, later:** written up under BRAINSTORM, Ideas, *Face ID or a fingerprint in Coach*, and added to the review's phase 8 list. Studio's passkeys belong to its own web address, so Coach would need its own.

**Stand-in** (scripts/standin-studio.mjs):
- a `temp-pass` password signs in with `mustChangePassword`;
- forgot-password answers as Studio does, with its message (it answered "Not signed in" before);
- `STANDIN_ALSO=on` makes the door say `also`.

**Checked** at 375 × 812 (light, dark) and 1440 × 900: the password step with the link, the sent screen, Set a new password.

**Manual:** 2.1 step 5 (the link).

Files: src/auth/ForcedPasswordScreen.jsx, src/auth/LoginScreen.jsx, scripts/standin-studio.mjs, MANUAL.md, BRAINSTORM.md, CHANGELOG.md, NEURALBRAIN.md, package.json, package-lock.json.

**The growth rings intro, in Coach** (25 Dec 2026; Glenn: "Also, the intro animation is not here, the new studio growing rings"). Build 1.0.194.

**Copied from Studio** (main 8c353b0): src/components/StudioIntro.jsx and introRings.js (Glenn's, 20–23 Dec 2026). Coach never had an intro at all.

New **src/chrome/CoachIntro.jsx** (`playCoachIntro`) keeps Studio's timeline and behaviour:
- One SVG animated by SMIL, 3 s; the coloured shapes fill and crop (a 1000-square that slices), the mark keeps its shape (one that meets).
- 0–0.7 s: the mark grows in and the lettering fades in under it.
- 0.5–1.6 s: five hexagons open out until the screen is the darkest colour; the lettering turns to its dark colours.
- 2–2.8 s: the ground lifts onto the person's --paper, and the rings and seven small ones break apart, landing at 0.09 in the theme's drift colours.
- Themed twice (`retheme`): at the start and at 1.5 s.
- A tap, a click, Esc or Skip ends it.
- Drawn in its own React root, so the app swapping screens underneath doesn't restart it.

**Coach's own:**
- **The ramp:** pale sky #A9D6EF, Sky #4FA8DC, Cerulean #007BA7, deep #0B5C8A, Navy #172A3A (for Studio's peach, pink, magenta, grape, plum), on Coach's light #F3F7FA.
- **The mark:** Coach's badge (assets/coach-badge-light.svg) with TRAINABILITY® COACH under it, from the stacked lockup's lettering (lockups.js), placed the way Studio's display-screen copy puts TRAINABILITY® STUDIO under its badge.
- **The lettering:** in the lockup's light colours, animating to its dark ones.
- **The landing tones:** Coach's --hex-1…4, the ones DriftingHexes reads.
- **Skip:** on navy at 55%.

**When it plays:** at every sign-in on the sign-in screen, by the password or by Studio's code (App.jsx wraps LoginScreen's onLogin and onSignedIn), as Studio's `signIn` plays at every sign-in (its 21 Dec rule for the rings). It doesn't play on a reload, on Sign in again, or after making a Coach account. Studio plays the rings only where a master has switched them on (Settings › Business, `intro_rings`); Coach has no such setting, so it always plays them. It never plays with motion reduced: look.css's `data-still`, which lib/look.js sets from Accessibility's Motion, or from the device where Motion is Same as device.

**Checked** against the stand-in, frames at 0.25 to 3.6 s, at 375 × 812 (light, dark) and 1440 × 900: the badge growing, the lockup, the navy, the break onto each theme's ground, then Home.

**Manual:** 2.1, after signing in.

Files: src/chrome/CoachIntro.jsx (new), src/App.jsx, MANUAL.md, CHANGELOG.md, NEURALBRAIN.md, package.json, package-lock.json.

**Billy checks a lift from a video: looked into, and put in Ideas** (10 Dec 2026; Glenn, sharing an Instagram post: "Research this as this can be a great feature Billy can do for Coach", then "It's about using Claude in particular to analyze an exercise movement that the person uploaded", and "This should be trainer only at first yes, I like the order you suggested"). Build 1.0.193 (rewritten 25 Dec 2026, Glenn: "Rewrite the Billy lift-video note": first committed as build 1.0.183 on 10 Dec, never pushed, and lost when the cloud machine was replaced; restored word for word from the session's transcript, only the build changed). Nothing built. The post (the "technology" account, 9 Dec 2026) was a video of people using Claude as a coding agent, mostly 3D work in Blender; its caption named "personalized fitness analysis" once and the clip itself couldn't be seen, so Glenn said what it was about. **Studio first**: Studio's main has no form check, pose or movement analysis (searched server, src and BRAINSTORM). **Read**: Anthropic's vision docs (platform.claude.com/docs/en/build-with-claude/vision): no video input; JPEG, PNG, GIF (first frame only) and WebP; 600 images a request on 1M-context models, 10 MB each, 8000 × 8000 px, or 3000 px once a request has more than 20; high-resolution tier (Claude 4.7 and later) 2,576 px long edge and 4,784 visual tokens, an image costing ⌈w/28⌉ × ⌈h/28⌉; positions approximate; no naming people; not for diagnosis. Billy's model is `ASSISTANT_MODEL`, Sonnet 5.5 unless set (server/billy.js), and he already takes JPEG, PNG, GIF, WebP and PDF. **The plan**, in BRAINSTORM.md, Ideas, *Billy checks a lift from a video*: the browser tracks the body in the clip (MediaPipe Pose, from memory, to check when built) and measures reps, time, depth, angles, lean, sides and paths; 6 to 12 stills with the skeleton and the numbers, the exercise's Coach IQ notes and the client's limitations go to Claude; Billy names the reps, what was good, one to three fixes with the rep and a cue, an easier version, and offers to mark the set's form in the log. Cost about 13,000 tokens for ten 1,000 px frames. Glenn's order: trainers first, then clients on /me with the trainer checking, then the same lift over time. Still his to decide: keeping the video or only the stills and numbers.

**A place to type Studio's sign-in code** (25 Dec 2026; Glenn, with a phone screenshot of the sign-in saying "One more step: type the code we've just sent you." under Keep me logged in: "I get this now when i log in", then "I have no place to put that code in"). Build 1.0.192.

**Confirmed live** (25 Dec 2026; Glenn, after deploying build 1.0.192: "Deployed, it works"): the code step signs in on trainabilitycoach.com. Recorded with build 1.0.193.

**Why:** Studio added a step on 15 Dec 2026 (its server/passkeys.js, `needsCode` and `startStep`; src/auth/NewBrowserCode.jsx). An admin or master who has set up Face ID or a fingerprint, typing the right password on a browser not in their `known_browsers`, gets 401 `{ code: "sign_in_code", step: { ticket, to, by } }` and a 6-digit code by email or text. They finish with POST /api/auth/login-code `{ ticket, code, remember }`, and can ask for another with /api/auth/login-code/again. Coach relayed /auth/login but treated that 401 as a failed password, showing its message in red. It relayed neither code route.

There was a second, hidden problem. Coach passed on only Studio's `ts_session` cookie, so Studio never saw its `ts_browser` cookie (browsers.js `noteBrowser`). Every sign-in through Coach would have looked like a new browser and asked for a code every time.

**Server** (server/index.js):
- `studioCookie` now passes on `ts_browser` as well as `ts_session`.
- A new `passStudioCookies` hands back both cookies' Set-Cookie (host-only, Domain stripped, as before), from the general relay and from `studioLogin`.
- `/auth/login-code/again` is in RELAYED.
- POST /api/auth/login-code is Coach's own route. It relays the code, then links a Coach account as the password would have: with `link: true` (the account menu's Link your Trainability account) the signed-in Coach account (`coachAccount`), otherwise a Coach account with the signed-in user's email (the sign-in's stage three).
- Without that link, a code that matched would have signed in to Studio and left the Coach account unlinked.

**Screen:** src/auth/CodeStep.jsx is Studio's NewBrowserCode in Coach's look, with the same words and behaviour:
- "One more step"; "You haven't signed in on this browser before. We've emailed (texted) a 6-digit code to …"; a Code box (numbers only, six at most, `one-time-code`).
- Signed in as the sixth digit is typed. Log in; Send another code ("Another one is on its way. Only the newest works."); Back.
- Studio's messages pass through ("That code doesn't match. Check it and try again."). Once `sign_in_code_over` comes back, only "Type your password again" is offered.
- Studio's "Use Face ID or fingerprint" is left out: a passkey made for Studio's address can't be used on Coach's.

It is shown in three places:
1. **LoginScreen**: a `code` mode, after the password.
2. **SignInAgain**: its own box, `compact`.
3. **LinkDialog**: `compact`, `link`. Enter no longer re-sends the password form while the code is showing.

src/hooks/useAuth.js splits `signedIn(answer)` out of `login`, so the code's answer is handled like the password's (linked, same places), and App passes it down as `onSignedIn`.

**Stand-in:** scripts/standin-studio.mjs takes `STANDIN_CODE=on`: the right password asks for a code (123456), and the code sets `ts_browser=known`, which skips the step next time.

**Checked** at 375 × 812 (light, dark) and 1440 × 900:
- the step after the password;
- a wrong code (111111) and its message;
- Send another code;
- 123456 signing in (Home shown, both cookies in the browser);
- signing out and in again on the same browser, which went straight in with no code.

Not checked: against Studio's own fixture (a cloud session can't run it), a code that has run out, Sign in again and Link your Trainability account on screen.

**Manual:** 2.1, "A code on a new browser".

Files: server/index.js, src/auth/CodeStep.jsx (new), src/auth/LoginScreen.jsx, src/auth/SignInAgain.jsx, src/auth/LinkDialog.jsx, src/hooks/useAuth.js, src/App.jsx, scripts/standin-studio.mjs, MANUAL.md, CHANGELOG.md, NEURALBRAIN.md, package.json, package-lock.json.

**Picking a client for a program is a searchable dropdown** (25 Dec 2026; Glenn, offered after the calm-look pass: "Make it searchable"). Build 1.0.191.

**Copied from Studio:** its PersonPicker and PersonList (src/components/primitives.jsx, main e86b7ec), under its rule in CONTRIBUTING.md (Glenn, 16 Dec 2026: "a searchable drop down for people searching should be standard to our app… use PersonPicker… not a native select, a Picker, or a row of name chips"). Coach's copy is the new **src/chrome/PersonPicker.jsx**, keeping Studio's behaviour:
- a rounded button (12px) with the face and name, a ChevronDown, and the placeholder in grey;
- the list underneath, its search box only from 8 people up (`FILTER_FROM = 8`), with the Search icon in the faces' column, "Type a name", and an × to clear it;
- accents ignored when searching (`fold`: "zoe" finds Zoë);
- Escape clears the typing before it closes the list, and Enter takes the one name left;
- the box is focused only where there is a mouse (`pointer: fine`), so on a phone the keyboard doesn't cover the names;
- the chosen row is scrolled into view, with a tick;
- "Nobody matches “…”." for a search that finds nobody, as distinct from an empty list.

Coach's differences: faces are Coach's Face with white initials on `--fill-cerulean` (as on Clients and Messages); the chosen row is `--accent-soft` with an `--accent` tick (Studio's magenta in Coach's colours); and the list is drawn under the button inside the card, not floated through a portal, since neither place sits in a scrolling dialog.

**Where:** it is used in two places.
1. **The New program steps' "Who is this program for?"** (src/programs/ProgramSteps.jsx) was a grid of name cards (`Cards`), which is a row of name chips under Studio's rule. It found while building that this, not the Client select I'd listed, is the main way in. `Cards` is kept for the other questions.
2. **The empty program's Client** (src/programs/Designer.jsx, DetailsForm) was a native select with `required`. The picker can't use the browser's own check, so DetailsForm keeps a `needClient` flag: saving with no client stops, edges the button in ember and says "Choose a client." under it (role="alert"). The browser still checks Name and level first, as before.

The name still follows the client ("Casey's program") while it is the one made up for the last.

**Stand-in:** scripts/standin-studio.mjs takes `STANDIN_MORE=on` for four more clients (Rafael Núñez, Gustav Lind, Oliver Grant, Zoë Adams), so the list reaches 10 and shows its box.

**Checked** at 375 × 812 (light, dark) and 1440 × 900: the list closed and open, the search for "zoe", picking Casey Brooks (her face and name in the button, Next lit), and the empty program's "Choose a client." Not checked: the steps opened from a client's page (that client already chosen), and a keyboard-only run.

**Manual:** 5.1 step 2 (Choose a client…, the box from 8 clients) and the empty program's step 7.

Files: src/chrome/PersonPicker.jsx (new), src/programs/ProgramSteps.jsx, src/programs/Designer.jsx, scripts/standin-studio.mjs, MANUAL.md, CHANGELOG.md, NEURALBRAIN.md, package.json, package-lock.json.

**Studio's calm look, group 7: the account menu's dialogs, and rounded pickers** (25 Dec 2026; Glenn, to the list of two: "Yes"). Build 1.0.190.

The menu itself and Accessibility were already Studio's (sentence case, its grey SegRows, the small status tag), so two changes:
1. **The dialogs' head.** src/chrome/SettingsDialog.jsx, PayoutsDialog.jsx, AccessibilityDialog.jsx, NotificationsDialog.jsx and src/auth/LinkDialog.jsx: the title and × now sit over a hairline (`-mx-5 -mt-5 px-5 py-4 border-b`, inside their own `p-5` frames), with a 16px ×, as DialogShell and the Programs dialogs. Notifications and Link don't show in the stand-in account's menu (no push set up, not a Coach account), so those two were checked in the code only.
2. **Pickers are rounded** (Studio's CONTRIBUTING, Glenn 1 Oct: "the Picker and PersonPicker buttons wear iw-picker (12px corners) … a native <select> styled like a picker gets iw-picker too. Fields you type in stay square."). Every dropdown in Coach is a native `<select className="cx-input">`, so one rule in src/index.css, `select.cx-input { border-radius: 12px; }`, rounds them all: Settings' Measurements every; How the sets go and the drops (ExerciseDialog); the program's kind, client, goal, level and place (Designer); the sign-up's country (LoginScreen); the library editor's choices (review/LibraryEditor). Typing boxes keep 8px.

Not done, offered to Glenn separately: Studio's "picking a person is a searchable dropdown" for the program's Client box (Designer, Edit the details), which is still a native select.

**Checked** at 375 × 812 (light, dark) and 1440 × 900: Settings, Payouts, Accessibility. `npm run check-ui` passes. No words on screen changed, so the manual is as it was.

Files: src/chrome/SettingsDialog.jsx, src/chrome/PayoutsDialog.jsx, src/chrome/AccessibilityDialog.jsx, src/chrome/NotificationsDialog.jsx, src/auth/LinkDialog.jsx, src/index.css, CHANGELOG.md, package.json, package-lock.json.

**Studio's calm look, group 6: Messages** (25 Dec 2026; Glenn, to the list of four: "All four"). Build 1.0.189.

Messages was already near Studio's look (sentence case, square fields, plain buttons), so the list was four. Studio's sources as before (main e86b7ec): the frosted frame of its lists, its searchable PersonPicker (src/components/primitives.jsx) opening over the page, and its chat (src/components/ChatPanel.jsx), whose box to write in stays solid.

1. **The list of conversations** (src/tabs/MessagesTab.jsx) is `cx-card cx-panel cx-frost-behind`, as the Clients list.
2. **Faces as on Clients.** `Initials` was pale accent letters on `--accent-soft`; now white on `--fill-cerulean` (text-xs under 36px), so a person looks the same on both pages. A photo from Studio still wins (Face).
3. **New message is a dialog.** `PickClient` is a DialogShell titled **New message**: the **Write to…** search at the top (autofocused), the clients under it in a 10px box with a hairline between them; the × of the shell closes it, as does Escape. Was a card that pushed the conversations down, with its own X.
4. **A conversation's top line and frame.** The back arrow is `cx-icon-bare` (as on a client's record) beside their face; the messages sit on the frosted frame; the composer stays a solid card.

**Checked** at 375 × 812 (light, dark) and 1440 × 900: the list, New message, a conversation. Two sample messages (to Avery and Casey) were written on the scratch database for the pictures. `npm run check-ui` passes. MANUAL 7 (New message: a box headed **New message**; the × closes it) updated; no manual picture shows Messages.

Files: src/tabs/MessagesTab.jsx, MANUAL.md, CHANGELOG.md, package.json, package-lock.json.

**Studio's calm look, group 5: Programs** (25 Dec 2026; Glenn, to the list of five: "All five"). Build 1.0.188.

**Studio first.** The same Studio sources as groups 2 to 4 (main e86b7ec): its card buttons (`iw-soft` with `iw-frost` and a chevron, as Home's cards), CONTRIBUTING "Quiet on the row, weighty in the dialog" and "A dialog's footer" (the action first, then the way out in grey words, one `iw-btn-share` row), `GroupHead`, `FoldGroup`'s inner box, `iw-note`.

**The five:**
1. **The list.** src/tabs/ProgramsTab.jsx: each active program is a `cx-soft cx-frost` card button (the name, "For … · Full body · 3 days, 45 exercises" and "Changed …" in `--ink-soft`, which reads at 5:1 on frost where `--iron` doesn't, and a ChevronRight), with the put-away box beside it as a bare icon. The red strip that opened inside the card is now a ConfirmDialog, *Put “…” away?* / *It goes under Put away, where you can put it back.*, **Put away** · Keep it. Put-away programs are the same soft cards. The Active · Put away row shows only once something is put away (or while that list is open); putting the last one back returns to Active.
2. **Sentence-case headings.** The designer's warm-up and cool-down box ("Warm-up", 15px semibold in ink, was accent small capitals) and a superset's line ("Superset · 2 together…", was small capitals); the log's parts (src/programs/LogSession.jsx `Part`: "How Avery came in", "The exercises", "How it went").
3. **White boxes.** `--ghost-fill` boxes became `rounded-[10px]`, the `--iron-line` edge on `--chalk`: the warm-up and cool-down box and Swap for (src/programs/Designer.jsx), the exercise's summary in Change the exercise (src/programs/ExerciseDialog.jsx), each exercise in the log and the days in Which day was it? (LogSession.jsx). The read-only note (a client no longer on the list) is `cx-note`; Coach IQ's lighter-week tip `cx-note cx-note-amber`.
4. **The dialogs' frame.** Change the exercise / Add an exercise, Log … / Change the session, and Which day was it? keep their own code (two steps inside one, in the exercise dialog) but take DialogShell's head (`p-4 border-b`, `cx-display text-xl`, a 16px ×) and footer (`cx-btn-share`: **Save** / **Add to Day A** / **Save the session** first, Cancel in `cx-quiet`), and their bodies `p-4`.
5. **The steps.** The new program's card is the frosted frame (`cx-card cx-panel cx-frost-behind`); src/programs/ProgramSteps.jsx's footer is **Next** (or **Make the program**) first, then Back (Cancel on the first) in grey, sharing one row.

**And the shared question.** src/chrome/ConfirmDialog.jsx, every "are you sure?" in Coach (archive a client, put away, delete for good, send as it is), had the way out first as a plain button; now Studio's order, the action then the way out in `cx-quiet`, sharing one row. The safe answer keeps the focus, so Enter still keeps. Seen first on the put-away picture, where Keep it came before Put away.

**Checked** at 375 × 812 (light, dark) and 1440 × 900: the list, put away asked, the designer (top and the warm-up), Change the exercise, Log Day A. A sample program for Avery was made through the steps on the scratch database for the pictures. `npm run check-ui` passes. MANUAL 5.1 (Back in grey beside Next) and 5.x putting away (a box asks; the Active · Put away row once one is put away) updated; no manual picture shows Programs.

Files: src/tabs/ProgramsTab.jsx, src/programs/ProgramSteps.jsx, src/programs/Designer.jsx, src/programs/ExerciseDialog.jsx, src/programs/LogSession.jsx, src/chrome/ConfirmDialog.jsx, MANUAL.md, CHANGELOG.md, package.json, package-lock.json.

**Studio's calm look, group 4: a client's record** (25 Dec 2026; Glenn, to the list of five: "All five"). Build 1.0.187.

**Studio first.** Read on Studio's main (e86b7ec): src/tabs/ClientsTab.jsx `ClientDetailDialog` (the record as a `TabbedCard` with its bar inside the card, `barClassName="px-4 pt-4"`), src/components/primitives.jsx `FoldGroup` (`rounded-[10px] border iw-line`, `px-3 py-2.5`, the title `font-semibold` at 15px, the rest in `--iron`, a ChevronDown that turns) and `GroupHead` (15px semibold, sentence case, ink), and its `iw-hit` icons on a dialog's header (no box). Copied, in Coach's colours.

**The five:**
1. **The tabs inside the card.** ClientView in src/tabs/ClientsTab.jsx: one `cx-card cx-panel cx-frost-behind` (the Clients list's frame) holding the SegRow and the panel. From 640px the bar is inset 16px, as Studio's; on a phone it runs along the card's top edge, taking the card's corners (`.cx-record-bar`, src/index.css), because inset it left 319px and every name was cut ("Deta…", "Measureme…"); at the card's full width the five fit as they did above it.
2. **Sentence-case headings.** "Logged sessions" (src/clients/ClientPrograms.jsx) and the test groups in Fitness tests, both on the Which test? list and over the results (src/clients/FitnessTests.jsx: "Heart and lungs", "Strength"), were `text-xs uppercase` in `--iron`; now Studio's GroupHead.
3. **Logged sessions as folds.** Each was a grey `--ghost-fill` box; now `rounded-[10px]`, the `--iron-line` edge on `--chalk`, the day in 15px semibold, "2 exercises · from sessions" under it in `--iron`, the chevron as before.
4. **The photo agreement as a note.** src/clients/ProgressPhotos.jsx: the grey box is `cx-note` (the pale sky, group 3's note), the app asking. Its words and **Save their agreement** unchanged.
5. **Plain icons on the top line.** The back arrow, the speech bubble and the archive box lose their outline (`cx-icon-bare`: a transparent edge, a faint fill on hover), Studio's iw-hit.

**Checked** at 375 × 812 (light and dark) and 1440 × 900: Details, Programs with a session open, Photos, Tests with Which test? open. `npm run check-ui` passes. Measurements and test results have nothing in the stand-in Studio, so only their empty state was seen (neither was changed beyond its headings). MANUAL 4.3 and 4.5 ("a card with five tabs along its top"; Archive "the box at the top right") and docs/images/06-client-details.png updated.

Files: src/tabs/ClientsTab.jsx, src/clients/ClientPrograms.jsx, src/clients/FitnessTests.jsx, src/clients/ProgressPhotos.jsx, src/index.css, MANUAL.md, docs/images/06-client-details.png, CHANGELOG.md, package.json, package-lock.json.

**Studio's calm look, group 3: Clients** (25 Dec 2026; Glenn: "For each screen, list what you would change and show Glenn a screenshot before you change it", then, to the list of seven, "All seven"). Build 1.0.186.

**Studio first.** Read on Studio's main (e86b7ec): src/tabs/ClientsTab.jsx (the trainer's page: `h1 iw-display text-2xl` "Clients", sentence case; Add client opening `ClientFormDialog`, a dialog, not a box in the page; the SearchBox on its own line above the list; one `TabbedCard` with `look="pills"` and the count on each tab, "A list with nobody in it gets no tab"; the rows inside), src/components/primitives.jsx (`DialogHeader`: the title and an × at the top, `p-4 border-b`; `GroupHead`: 15px semibold sentence case; `Field`: the label in `--iron`), and CONTRIBUTING.md "A dialog's footer" (the action first, then its way out, side by side in one `iw-btn-share` row; "The way out is grey words (`CONFIRM_QUIET`), never a button's look") and its tinted notes (`iw-note`, the pale one for the app offering something). Copied each, in Coach's colours.

**The seven, as listed and agreed:**
1. **The title.** src/tabs/TabHeading.jsx loses `uppercase`: "Clients", and so every tab that uses it (Programs, Messages, My exercises, My equipment, Installation, Review Coach IQ, the coming-soon ones). Same size (text-2xl).
2. **Add a client is a dialog.** New src/chrome/DialogShell.jsx (Studio's DialogShell and DialogHeader: title, an × that is a `cx-icon-btn`, a body that scrolls within 92dvh, a footer that stays put; on a phone it rises from the bottom, from 640px it is in the middle; Escape closes; `as="form"` so Enter in a box adds, and the browser's own "Please fill out this field." still stops an empty one) and `GroupHead`. ClientForm in src/tabs/ClientsTab.jsx is now that dialog: **Who they are** (First name, Last name, Email, Phone, and the line *If they're already a client of ours…*), **About them, if you know** (Birthday, Gender, Pronouns, their "(optional)" dropped since the heading says it), labels at Studio's 13px, the footer **Add client** · Cancel in one `cx-btn-share` row. It is drawn with the toast, over whichever is on screen, so **Edit details** now opens it over the client's own page instead of closing the page to show a form above the list.
3. **One card for the list.** The search on its own line; under it one `cx-card cx-panel cx-frost-behind` (12px, the plain edge, frosted, no shadow) with SegRow at its top behind a hairline and the rows inside. Active always shows; **Due** only when someone is due and **Archived** only when someone is archived (Studio: a list with nobody in it gets no tab). The list and the picked tab fall back to Active when the one picked empties (putting the last archived client back no longer leaves an empty Archived list). The empty lines go by the tab shown.
4. **"Measurements due" is never cut.** ClientRow's second line lost `truncate` and may wrap: on a phone "Last session December 25 ·" then "Measurements due" under it.
5. **Archive and put back say so in a toast**: *Sam archived.* and *Sam is back on your list.* (the first name, Studio's toasts), in place of the blue line over the list; both go back to the Active list. A failure still shows as the line.
6. **The move offer is a pale note** (new `cx-note` in src/index.css, Studio's iw-note: 10px, `--accent-soft` with a 40% edge of its colour; `cx-note-amber`, `-red` and `-green` for the other meanings; `--amber-soft` #FFF4D6 light and #3A3013 dark added for it; solid edges with reduced colour or high contrast, src/look.css). **Move them to Trainability** · Not now share one row.
7. **What the move did is a NoticeDialog** with OK, titled *2 clients moved* (or *No clients were moved*), with who stayed and why, in place of a box in the page.

**What turned out differently.** The first footer had Cancel and Not now as outlined buttons; `npm run check-ui` caught it ("backs out, so it is quiet"), which is Studio's rule too, so they are `cx-quiet` grey words. On a computer the Gender and Pronouns boxes ran out of the dialog, a grid track sized to the box's own width: the labels are now `minmax(0, 1fr)`. The stand-in Studio (scripts/standin-studio.mjs) had no archive route, so archiving did nothing in the pictures: it now answers POST /api/clients/:id/archive as Studio does (the trainer's id into or out of `archivedBy`).

**Checked** at 375 × 812 and 1440 × 900, light and dark: the list, the dialog, archiving (toast, Archived (1) appearing), putting back (toast, back to Active, Archived gone), no match. `npm run check-ui` passes. Not seen: the move offer and its result (they need a linked Coach account, which the stand-in can't give), and adding or editing against Studio's fixture. MANUAL 4.1, 4.5, 4.6 and docs/images/05-clients.png updated.

Files: src/chrome/DialogShell.jsx (new), src/tabs/TabHeading.jsx, src/tabs/ClientsTab.jsx, src/index.css, src/look.css, scripts/standin-studio.mjs, MANUAL.md, docs/images/05-clients.png, CHANGELOG.md, package.json, package-lock.json.

**The lockups beside the badge, and Studio's sign-in screen in Coach** (25 Dec 2026; Glenn, in two parts. The lockups: "Horizontal: the badge on the left, with TRAINABILITY® over COACH beside it. Both lines start at the same left edge and are centred on the badge's height. This is Studio's `horizontal-trainability-studio`. One row: the badge, then TRAINABILITY® COACH in one line at the same size, centred on the badge's middle, a space apart. This is Studio's `row-trainability-studio`, which its sign-in uses." … "Keep the layouts as data (a `src/lockups.js` like Studio's: a box and runs of path, x, y and scale) with a `lockupSvg()` helper, so the header, the sign-in, emails and the printed manual all draw from one place." … "Write TRAINABILITY® with ®, never ™." The sign-in: "Studio's sign-in is one card in the middle of the app's own background. Copy it, in Coach's colours." Then, while it was being built: "We'd have to change the animation text and pictures on the login screen though"). Build 1.0.185.

**Studio first.** Read on Studio's main (e86b7ec, build 3.2.2434): src/lockups.js (`LETTERING`, `LAYOUTS` of `box` and `[run, x, y, scale]` in the badge's 240-unit space, `LOCKUP_COLORS`, `lockupSvg()`), src/auth/LoginScreen.jsx (the page: `--paper` with `DriftingHexes bodyShare={0.75}` fixed to the window; a 400px column; the card; the 30px extra-bold headline, `letterSpacing -0.02em`, `margin 16px 0 22px`; the Email label and its 48px box with a 12px corner; the 13px line under it in `--iron`; Continue 50px; the "or" rule; the 48px outlined buttons on `--paper`), src/auth/LoginStage.jsx (the stage's CSS: 244px plus `--ls-top`, the hex field at half strength on a pale ground in light, the lockup 18px from the top and 40px high, the 250px card at 68px lifting in at .25s, the rows dropping at .65, .95 and 1.25s, the bar filling at 1.5s, the tick popping at 2.35s, the note coming up at 2.6s under a 60px fade; 28px card corner and its shadow; on a phone under 640px no padding, corner, border or shadow, `min-height:100dvh`, flex column with two spacers, the one above the stage's own ground, the hexagons masked in from the top; a lower foot under 760px high) and src/auth/TypedLine.jsx with its CSS in theme.jsx (`.iw-typed-caret`, `.iw-typed-wet` and its pour and drain). Copied each, in Coach's colours. Studio's stage plays four views on a loop; Glenn asked for one that draws once and stays still, so only the first is copied.

**The lockups** (new src/lockups.js). TRAINABILITY® and COACH are cut from the kit's stacked lockup (brand/lockup/coach-lockup-light.svg, its Navy and Cerulean paths), each moved so its left edge is at x 0 and its baseline at y 0. The kit's badge (182 × 180) is drawn at 0,0 to 242.67,240, so every layout is in a 240-high space as Studio's are. Three layouts:
- `horizontal-trainability-coach`: Studio's proportions: TRAINABILITY® 25.2 high (scale 1.035), COACH 86 (1.0826), 21.5 between them, both from x 268 (36 from the hexagon), baselines 78.84 and 186.36, so the pair is centred on the badge's 120. Box 8 2 715 236.
- `row-trainability-coach`: both at Studio's 62.9 cap height (scales 2.583 and 0.7918), baseline 151.45 so their middle is the badge's; TRAINABILITY® from 268, COACH 40 after the ® (1103.8). Box 8 2 1430 236.
- `stacked-trainability-coach`: the kit's own, kept for a place with no width for the others. Nothing uses it now.
`LOCKUP_COLORS`: light TRAINABILITY® Navy #172A3A, COACH Cerulean #007BA7; dark TRAINABILITY® white, COACH Sky #4FA8DC. `lockupSvg({ layout, ground, mark })` returns the SVG as a string for what isn't React; nothing calls it yet, as Coach's emails and manual have no logo today. src/auth/CoachLockup.jsx now draws from it (`layout`, light or dark by `useScheme`); the kit's stacked SVGs in src/assets went (the kit keeps them; brand/README.txt says where the app's lockups come from now). Where each now shows: the sign-in, the row, 40px high; choosing a password (ForcedPasswordScreen) and the client's sign-in on /me, the horizontal, 48 and 52px high. The header keeps its own CoachWordmark. Glenn's note named an intro animation, src/auth/CoachIntro.jsx: there is no such file in Coach, so nothing was changed for it.

**The sign-in** (src/auth/LoginScreen.jsx; new src/auth/LoginStage.jsx and src/auth/TypedLine.jsx; CSS in src/index.css, "the sign-in"):
- The page is `--paper` with DriftingHexes held to the window, in place of the cerulean `--ground` and HexBackdrop. The card is 400px, 28px corner, a deep shadow tinted Coach's blue; on a phone it is the screen, as Studio's.
- The stage: `--stage-ground` #E8F2FB (pale sky) with HexBackdrop at half strength in light, #0B3550 at full strength in dark. The row lockup at the top. Then the drawing, Coach's own (Glenn: "We'd have to change the animation text and pictures"): "Oliver · Strength block" with **Week 3** in moss; "Mon · Back squat 5 × 5", "Wed · Bench press · Rafael" (Rafael there so Studio's three names all appear), and Sessions filling to 9 of 12, ticked; then "Gustav logged a new 1RM" in solid Cerulean with white words, under the fade. Once, about three seconds, then still: checked by reading the card's place 20 seconds on. Hidden from screen readers.
- The headline: TypedLine with "Your clients.", "Your programs.", "Your progress.", "Your training.", holding on the last with "All in one place." under it (Glenn picks the final lines). "Your " stays put. The pour: `--pour` and `--pour-deep`, Cerulean #007BA7 and deep blue #0B5C8A on white (4.8:1 and 7.2:1); on navy those can't be read, so sky #4FA8DC (5.6:1) and a paler sky #9DD3F2 (9.1:1). Studio reads the device's reduced motion; Coach's TypedLine reads `data-still` (Accessibility's Motion, or the device's), as the rest of Coach does, and the stage's CSS ends every animation at once under `data-still`.
- The form: an **Email** label over a 48px box with a 12px corner (`.ls-field`), "Anyone can have a Coach account. If you train at Trainability, use the email you use there." under it in `--iron`, **Continue** (cx-btn-primary, full width, 50px, the 12px corner of Studio's sign-in), the "or" rule, and **Training with Trainability? Open my member page** (`.ls-other`, outlined, 48px at least: it takes two lines on a phone), which goes to Studio's /me. The other steps (the password, "There's no trainer account for … yet." with Create a Coach account and the two client pages, the sign-up, forgot password) are as they were, under the drawing. Glenn's note named "two tiles", "first and last name" and "One more step" in Coach's sign-up: Coach's sign-up has none of those today (one Your name box, no tiles), so it is unchanged.
- Gone from this card: "You belong here." in twenty languages (PhraseCycle; the file stays, unused, until Glenn says) and "Part of the Trainability family" under the card, neither of which Studio's card has. Glenn to say if he wants "You belong here." back.

**What turned out differently.** On a phone two seams showed: a hard edge where the room above the stage met the hexagons (fixed as Studio does, the hexagons masked in from the top) and a one-pixel line under the stage at 1.5× (the form now overlaps it by 2px on its own white).

**Checked** at 375 × 812, 375 × 667 and 1440 × 900, light and dark, with and without motion: nothing scrolls on any of them (the page's height is the window's), the drawing stays still, the headline pours and stands still with motion reduced. `npm run check-ui` passes. MANUAL 2.1 (the screen, the Email box and its line, the member page) and 3.6's Reduced row updated; docs/images/01-login.png retaken. Not tested: signing in against Studio's fixture (the stand-in Studio answered for the pictures).

Files: src/lockups.js, src/auth/CoachLockup.jsx, src/auth/LoginStage.jsx, src/auth/TypedLine.jsx, src/auth/LoginScreen.jsx, src/auth/ForcedPasswordScreen.jsx, src/me/MePage.jsx, src/index.css, src/assets/coach-lockup-light.svg and coach-lockup-dark.svg (removed), brand/README.txt, MANUAL.md, docs/images/01-login.png, CHANGELOG.md, package.json, package-lock.json.

**Studio's calm look in Coach, group 2: Home** (25 Dec 2026; Glenn, choosing from the five changes listed for Home: "All of them"). Build 1.0.184.

**Studio first.** From Studio's CONTRIBUTING.md: "The calm look" ("At a glance's heading has no band"), "Compact with tabs" ("Every tab carries its figure"), "Card buttons and accordions are rounded and shaded" (`iw-soft`, `iw-frost`, `iw-frost-behind`: a box with a title, an icon, a line under it and a chevron; 12px, a soft shadow, the faintest edge, frosted so the hexagons show; the big panels 12px with a plain edge, no shadow, `iw-frost-behind`; reduced colour and high contrast bring the edge back and drop the shadow and the frost). Copied from Studio's src/theme.jsx: `.iw-frost` (`color-mix(in srgb, var(--chalk) 38%, transparent)`, `blur(8px) saturate(150%)`), `.iw-frost-behind` (the same on a `::before` layer, its children `position:relative` except `.fixed`) and `.iw-soft` (`1px solid color-mix(in srgb, var(--iron-line) 70%, transparent)`, 12px, `--soft-shadow`).

**The five changes:**
1. **The band is gone** (src/tabs/HomeTab.jsx). The date (`--iron`, text-sm) and the greeting (a tab's title, `cx-display text-3xl`, 24px, ink) stand on the page. The band had been Glenn's (18 Oct 2026, "make the top colored header on the home tab gradient"); Studio's calm look dropped its own, and Glenn chose to follow. The band's colours (`--band-from`, `--band-via`, `--band-to`) and its fade (`.cx-band`) were taken out of src/index.css and every theme in src/look.css, since nothing else used them.
2. **Card buttons** (src/tabs/ComingSoonCard.jsx): Clients, Programs and Messages are `cx-soft cx-frost`, an icon in a 10px pale square, the title, one line under it and a chevron (›). The two-line pill with the count is gone: the count is the line under the name ("6 active clients · 6 due for measurements", Messages' "2 new"); a card with no count keeps its description. While the client list is still coming the Clients card shows its description rather than "Loading…". 12px between the cards.
3. **Today's tabs carry their figures** (src/tabs/TodayCard.jsx): `figure` on both SegRow items, the sessions that are on (cancelled ones left out, as the day lines count them): **Today (3)**, **7 days (7)**. The arrow before "7 days" is gone; "Next" stays for a screen reader.
4. **The Today panel** is a big panel: `cx-card cx-panel cx-frost-behind`, the card's 12px and plain edge, no shadow, frosted.
5. New classes in src/index.css for this and the groups to come: `cx-frost`, `cx-frost-behind`, `cx-soft`, and `cx-card.cx-panel` (no shadow, see-through so the frost shows). In src/look.css, reduced colour makes the frost solid `--chalk` and gives `cx-soft` its `--control-line` edge without the shadow; high contrast does the same with a 2px ink edge.

**What turned out differently.** Measured from the screenshots, `--iron` words on the frosted cards fell to about 3.3:1 where a pale hexagon sits behind them (light), so the line under each card's title is `--ink-soft` instead: 5.1:1 at worst in light, 6.9:1 in dark.

**Judged from screenshots** at 375 and 1440, light and dark, before and after. MANUAL 3.4 updated (no band; the cards' arrow and the count under the name; Today (3) and 7 days (7)), and its picture docs/images/02-home.png retaken (440 × 940 at 1.5, light, motion still, as `npm run screenshots` takes it; here with the session's Chromium and the stand-in Studio). CHANGELOG has a line for the calmer look.

Files: src/tabs/HomeTab.jsx, src/tabs/ComingSoonCard.jsx, src/tabs/TodayCard.jsx, src/index.css, src/look.css, MANUAL.md, docs/images/02-home.png, CHANGELOG.md, package.json, package-lock.json.

**Studio's calm look in Coach, group 1: the buttons and the corners** (25 Dec 2026; Glenn: "Trainability Studio has moved on in its look since Coach copied it in October (Studio's "calm look", 14 Nov 2026, and the rulings after it). Bring Coach into line with it: the same layout and design choices, in Coach's own colours." … "Begin with the buttons (src/index.css, "buttons"), because they show on every screen: Make the primary flat Cerulean at 8px. Make the secondary and row buttons white with a hairline edge. Set the corners."). Build 1.0.183.

**Studio first.** Read Studio's CONTRIBUTING.md on main (e86b7ec, build 3.2.2434): "The calm look (14 Nov 2026)", "Buttons and links", "Toasts are for short confirmations", "Color that carries meaning", "Compact with tabs", "Card buttons and accordions are rounded and shaded"; and src/theme.jsx's `.iw-btn-primary` (`background:var(--fill-magenta)`, 8px, `filter:brightness(1.07)` on hover, `.95` pressed), `.iw-btn-ember` (8px), `.iw-btn-quiet` and `.iw-btn-row` (`var(--chalk)`, `1px solid var(--iron-line)`, 8px, `0 1px 2px rgba(0,0,0,.04)`, `var(--paper)` on hover; the row's padding `.4375rem .875rem`), `.iw-icon-btn` (transparent with an `--iron-line` hairline), `.iw-btn-share` and `.iw-card` (12px). Copied each in Coach's colours: magenta is `--fill-cerulean`.

**What changed** (src/index.css, "buttons"):
- `cx-btn-primary`: solid `--fill-cerulean`, 8px, no gradient (it was Cerulean into `--fill-deep`), no pill (999px), no glow (`--accent-glow`), no 1px press; hover and press brighten and darken as Studio's do. White on it stays 4.9:1, light and dark (the fill isn't changed by the dark scheme).
- `cx-btn-ember`: 8px (was a pill).
- `cx-btn-quiet` and `cx-btn-row`: white (`--chalk`) with an `--iron-line` hairline and Studio's faint shadow, 8px, ink words in 500, `--paper` on hover. They were a Cerulean outline over a pale wash of `--accent-soft` into `--sky-soft` at 12px. The row takes Studio's padding.
- `cx-icon-btn`: transparent with a hairline edge always (it was a `--paper` square whose edge showed only on hover).
- `cx-quiet`: `--ink-soft` (Studio's `CONFIRM_QUIET`), was `--iron`.
- New `cx-btn-share` (Studio's `iw-btn-share`): a row of buttons 12px apart that shares the width and wraps; for dialog footers in the groups to come. Not used yet.
- Corners: `cx-card` 12px (was 16px; every card and dialog wears it), `cx-input` 8px (was 10px) and at least 36px tall. The eight dialogs that set `borderRadius: 16` by hand (SignInAgain, LinkDialog, SamePlaces, PayoutsDialog, AccessibilityDialog, NoticeDialog, SettingsDialog, NotificationsDialog) now take the card's 12px. The front-door pages (sign-in, choosing a password, /me's sign-in) keep their 20px and deep shadow, as Studio's rule makes them the one exception.
- The picked tab on a pale track (`.cx-seg-pick .cx-seg-thumb`) is flat Cerulean, no glow, to match the primary. The tab rows themselves are left for the screen-by-screen groups.

**check-ui** (scripts/check-ui.mjs) checks two new things: a `cx-btn-*` reshaped by hand in a screen (`rounded-full`, `rounded-xl` and up, or a `bg-linear`/`bg-gradient` class), and the levels in src/index.css drifting back (a gradient, a corner other than 8px, or `--accent-glow` on primary, ember, quiet or row). Tried against the old index.css: eight problems found, as there should be; passes on the new one.

**Judged from screenshots** at 375 and 1440, light and dark (Home, Clients, a client's Details and Programs, Programs, Messages, the account menu, sign-in), before and after, in the session's Chromium with the stand-in Studio. Not changed in this group: the words on screen (so no CHANGELOG or MANUAL change), the uppercase tab titles ("CLIENTS", "LOGGED SESSIONS"), the pill-shaped filter chips, the tinted notes, the bottom bar's lit tab (still a gradient circle) and the app shell's 20px card on a computer: those are in the screen-by-screen groups.

Files: src/index.css, scripts/check-ui.mjs, the eight dialogs above, package.json, package-lock.json.

**Numbers from Studio sessions in Coach, and prompt 7 replaced: workout logging, phase 4** (3 Dec 2026; Glenn, passing on Studio's note: "Studio now records session numbers (Studio build 3.1.6909). Trainers write down each set on a Studio session. Coach can read them; nothing in Studio needs changing", with the address, who may read it, each row's fields, "Values are stored in kg, metres and seconds. Show them in the trainer's own units", "exerciseId is the permanent exr… id from Coach's library. It's null when the trainer typed a name instead; match those with findExercise", "Which clients: only Studio clients", "How to show them: read-only, marked "from sessions". Never copy them into Coach's own records", "Body weight and measurements: these stay in Coach", and that Studio picks exercises from a copy of coach-iq/exercises.json refreshed by its `npm run coach-exercises`; then, to the plan's four places and its question on prompt 7: "All four, and mark prompt 7 replaced"). Build 1.0.182.

**Studio first.** Read on Studio's main (fa58125a7, build 3.1.6909): `server/session-numbers.js` (one row a set, `clientNumbers(clientId, since)` oldest first, `since` optional) and `GET /api/clients/:id/session-numbers` in server/index.js (`canActOnClient`, 403 *Only the client's trainers, or somebody who manages them, see their numbers.*). It matched Glenn's note. Studio's own /me shows them climbing on Progress; Coach's page was its own (the log list and charts it already had).

**Reading them** (server/index.js, `studioSessions(req, user, clientId)`): with the trainer's own Studio cookie through the existing `studio()` helper, two years back (`NUMBERS_DAYS`), once a request (`req._numbers`); none for a Coach account or a client kept in Coach (`isId("client")`), none on 403 or 404 (not theirs, or a Studio without the route), and null on any other failure, which the sessions answer turns into `numbersMissing` (*The numbers from their Studio sessions couldn't be read just now.*). Typed names are matched by a new `library.matchName(trainerId, name)`: `findExercise`'s answers, taken only when one is that very name (the trainer's own word, one of their own exercises, or the library's name, alias or former name), so a loose search hit never counts.

**Shaping them** (new `server/studio-numbers.js`, pure): `sessionsFrom(rows, { units, ids })` makes each Studio appointment a log in Coach's shape (`id` `studio:<appointment>`, `fromSessions: true`, `mine: false`, no program or day), one entry an exercise in the order written, each with its sets (reps, weightKg, seconds, and a distance in metres or yards by the trainer's units, or calories as `cal`), a `planned` of only its measure and set count, and *Each side* as its note when per side. `together(logs, sessions, { forHistory })` puts them with Coach's logs, newest first; for the record (history, Last time, 1RMs) a Studio session whose appointment the trainer also logged in Coach is left to Coach's. `bestsFrom(sessions)`: each library lift's best Brzycki 1RM from sets of 10 reps or fewer, `fromSessions: true`.

**The four places.** (1) The client's sessions (`sessionsAnswer` now takes the request; GET, and after a POST, PUT or DELETE): Studio's in the list, *2 exercises · from sessions*, opened set by set with *Written down on their Studio session. Read only here.*, no Change or bin. (2) The lift charts (src/clients/ClientPrograms.jsx `liftCharts`): read them as any log; an unmatched name (no id) is skipped, where before every entry had one. (3) Last time and Next time (server/workout-logs.js `lastByExercise` and `historyOf` take the Studio sessions; server/programs.js `context` and `full` take `studio`, passed by `sendProgram`, through `res.req`, and GET /programs/:id unless frozen): *Last time (Dec 1, from sessions)* in the designer; for Next time, `forPlan` gives a Studio entry the program's plan as it is now at the weight it was done at, so a plan moved on since (a suggestion used, 135 → 140 lb) asks nothing more of it, and a session at another weight gives none. (4) The 1RM: in `context`, a better one from `bestsFrom` replaces the Fitness tests' for that program's loads (a share of the 1RM) and Next time, never written; the exercise box says *(from sessions, Dec 1, 2026)*. Not reached: Coach IQ's build and checks, which make their own context, and Billy's view of a client's sessions; both still read only Coach's own logs.

**Prompt 7 replaced**: docs/STUDIO-PROMPTS.md's 7 is headed *(replaced)* with why, and kept as written; prompt 8's line on finding an exercise now names the copy Studio's session numbers use; README's library-link paragraph says the route was for prompt 7 and is still served, and a new paragraph, Studio's session numbers. BRAINSTORM's phase 4 line: built one way; whether Coach's logged sets go back to Studio is not decided.

**Tested.** test/studio-numbers.test.mjs, 5 tests: the rows shaped (newest first, a typed name matched and one not, 40 m as 44 yd, *Each side*, a plank as time); a Studio session also logged in Coach left out of the record but listed; the 1RM from 10 reps or fewer, library lifts only; and through the real server with the stand-in Studio (`scripts/standin-studio.mjs`, now with numbers on Avery's two completed sessions, a squat going 60 → 61.23 kg, a plank and *goblet squats* typed, and its port from `STANDIN_PORT`): a Studio trainer signed in sees the two sessions read-only, the typed name matched to Goblet squat, none for another client; a program with the squat at 3 × 8, 135 lb shows Last time from sessions, Next time *up* and the 1RM marked from sessions, nothing in Fitness tests, and nothing more once the load is 140 lb. `npm test`: 61, all passing; check-ui, build, check-docs. Screenshots at phone and desktop width, sent to Glenn: the client's Programs tab with the squat's chart and an opened Studio session, and the designer's Last time and Next time. **Not tested**: against Studio itself (its fixture isn't in a cloud session). MANUAL 5.7, *From Studio sessions*.

**Clients log too: Coach's /me and Studio's prompt 8, workout logging phase 3** (3 Dec 2026; Glenn: "Start phase 3", then, to the four questions: the order "Both together" (Coach's own /me and the Studio prompt at once), codes by "Text and email", the client's log "The same as the trainer (Recommended)", and pain "Push notification + program (Recommended)"). Build 1.0.181. This also does the Ideas item **/me for Coach's own clients** (20 Oct 2026; Glenn: "We also need to enable /me for Coach clients as well.").

**Studio first.** Studio's main (065890a14) has the client page this copies: `server/client-portal.js` (the code sign-in) and `src/components/CodeSignIn.jsx` (its screens), and its texting in `server/sms.js` (Twilio's REST API with its own settings). Copied: a six-digit code by email or text, kept as `sha256(id:code)`, ten minutes and five tries, three codes an address in 15 minutes and twenty a network in an hour, a code row written for any address so nothing says whether it is known (an unknown address's row has the hash `none`), a newer code replacing the older, 90-day sessions renewed by use and kept as the token's sha256, and the screens' steps and words (*Clients sign in with a six-digit code, not a password.*, **Email me a code**, **Text me a code**, **I have a code**, *Enter your code*, **Send another code**, **Use a different email**, *Which one are you?*). Studio has no client logging at all, so the logging was Coach's own form reused, and the pain notification Coach's own push.

**Texting** (new `server/sms.js`, from Studio's): `SMS_CONFIGURED` (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID), `toE164` (SMS_COUNTRY_CODE, 1 if unset), `plainForSms`, `sendSms({ to, body })` answering `{ sent, reason }`, MESSAGES_OFF and TWILIO_ALLOWLIST as Studio's.

**Signing in** (new `server/client-portal.js`): `coach_client_codes` (id, email, code_hash, channel, attempts, ip, created_at, expires_at, used_at; indexed on email) and `coach_client_sessions` (token_hash, email, client_id, created_at, expires_at, user_agent), in db.js TABLES. `signInClients(email)` finds `coach_clients` with that address (trimmed, any case), not archived; one session is one email, and with two clients at it (a client of two trainers) `chooseClient` picks which. `requestCode`: a text goes to the clients' phones, or by email when there is none or texting isn't set up; with neither it writes *Client sign-in code for … (texts are off here)* or *(email is off here)* to the log, as Studio's. The email is Coach's emailShell (*Your sign-in code*, the code in a panel). `verifyCode` answers the five errors word for word: *That code doesn't go with this email address. Check the address.*, *That code was replaced by a newer one. Use the newest code we sent.*, *That code is no longer valid. Ask for another.*, *Too many wrong codes. Ask for another.*, *That code doesn't match. Check it and try again.* `clientSessionFor` drops a session whose client has been archived. The cookie is `cx_client`, apart from trainers' `cx_session`, and `cleanup()` runs every six hours.

**The routes** (server/index.js, the /me block): POST /api/me/code (*Type the email address your trainer has for you.*; 429 *Too many codes asked for. Wait a few minutes and try again.*), POST /api/me/verify (sets the cookie), GET /api/me, POST /api/me/choose (*Choose one of the names shown.*), POST /api/me/logout, GET /api/me/exercises/:id/steps and /api/me/programs-find (the log's exercise picker), POST /api/me/sessions and DELETE /api/me/sessions/:id (*Your trainer logged this one, so only they can delete it.*). `asClient` answers 401 *Not signed in* (clearing the cookie) and 409 *Choose who you are first.* The page (`meAnswer`): the client, their trainer's name (`trainerNameOf`: a Coach account by id or by its linked Studio id), the trainer's units, their current programs through `programForClient` (Coach IQ's workings and Next time stripped, *Last time* kept), and their sessions. A client's cookie reaches nothing of the trainer's (401).

**The log** (server/workout-logs.js): a new column `coach_workout_logs.logged_by` (VARCHAR(10), '' or 'client'); `add(…, { byClient })` keeps the client's full name as who logged it and the trainer's id as the trainer; `shape` gives `byClient`, and `mine` is false for one; `update` and `remove` refuse a client's log (`not_yours`), and `removeByClient` lets the client delete only their own. A trainer's PUT or DELETE of one answers 403 *Avery Stone logged this one, so only they can change it.* (or *delete it.*). Coach IQ's Next time reads a client's session like any other.

**Pain** (server/push.js): a new kind `client_pain` (*Pain in a client's own log*, *When a client logs pain of 4 or more out of 10 themselves, or pain on the same exercise twice running.*). `kindsFor`: a Coach account now has `client_pain` only (so Notifications appears in its account menu for the first time), a Trainability trainer both. `tellPain` pushes *Avery Stone: pain during Arnold press* with how bad and where (and *, and the session before* when twice), *in their own log. Check with them before the next session.* The program's red box (phase 2) shows it as for any session. A device turned on before this build keeps only `client_message` ticked; the trainer ticks the new one in Notifications.

**For Studio's /me** (the client link, `COACH_LINK_SECRET`): GET /api/client-link/programs?clientId= (`{ programs: [... with trainerId and units], sessions }`), POST /api/client-link/sessions (clientId, clientName and the session; logged as the client's, pain told) and DELETE /api/client-link/sessions/:id?clientId=. **docs/STUDIO-PROMPTS.md, 8. Logging a session on /me, into Coach**: the routes and shapes, the page copying Coach's, the form with every label (the change kinds as LogSession has them: Swapped for another, Made easier, Made harder, Less range, Different tempo, Different equipment, which the first draft had wrong), entries and details, pain left to Coach, the staff view read-only, MANUAL-CLIENT, and testing against a stand-in Coach.

**The page** (new `src/me/MePage.jsx`, opened by src/main.jsx for `/me`): the sign-in on the hexagon ground in a white card, as the trainers' sign-in; the email taken from `#email=` when it comes from there. Signed in: a `cx-headbar` with the badge, the wordmark and **Sign out** (the first try put the words straight on the dark ground, hard to read), *Hi Avery*, *Your program from Casey Lane. Log a session when you train on your own, and Casey sees how it went.*, each program a day at a time with its warm-up, exercises (*Last time* under each) and cool-down and **Log this session**, then **Your sessions** with *logged by you* or the trainer's name, and a bin on the client's own (*Delete this session?*, **Delete** / **Keep it**, *…Your trainer will no longer see it.*). The form is `LogForm` with `self`: *How you came in*, *For you, the session was*, saving to /me/sessions; toast *Day A logged.* src/auth/LoginScreen.jsx's client words became *Training as a client? Your trainer keeps you in Coach or in Studio.* with **My page in Coach** and **My page in Studio** stacked full width (side by side, the icons shrank). The trainer sees *Last time (Dec 3, logged by Avery)* in the designer and *logged by Avery on their page* on the client's Programs tab.

**Tested.** test/me-flow.test.mjs, 8 tests through the real server with a fake Studio and a fake push service (PUSH_FAKE_ORIGIN, VAPID keys made in the test), codes read from the server's log: the same answer for a known and an unknown address and nothing sent for the unknown, three an address then 429; a wrong, a replaced and the right code; their program without Coach IQ and 401 on the trainer's routes; a session logged on /me kept as theirs with an effort of 11 refused, and pain of 5 pushed to the trainer; the trainer seeing it and refused changing or deleting it, the client deleting only their own; two people at one address choosing (409 before, 400 for a name not shown), and archiving one signing them out (a second Coach account was needed: one trainer's two clients can't share an address, `addClient` answers *already*; and the test now waits for a code newer than those already logged, since the newest in the log was sometimes the one before); Studio's link routes with and without the secret. `npm test`: 56, all passing; check-ui, build, check-docs. Screenshots at phone width (desktop for the page) on a scratch server with the stand-in Studio, sent to Glenn: the sign-in screen's client words, /me's sign-in, the code sent, the page, logging with pain, the sessions, and the trainer's designer. **Not tested**: a real text or email (no Twilio or mail server here), Studio's side (prompt 8 not yet run in Studio), and a Studio trainer's client (needs Studio's fixture). **For the host**: Twilio's settings (README, The client's page) for texts. MANUAL 5.8 is new, and 2.1, 3.5 and chapter 10 changed with it. The Ideas item's "perhaps their Messages" is not done and stays in BRAINSTORM, Ideas, as **Messages for Coach's own clients**.

**Next time: workout logging, phase 2** (3 Dec 2026; Glenn: "Push then phase 2", after the plan's answers "2. Trainer accepts 3. Yes": Coach IQ's next time is the trainer's to take, the program never changes by itself, and any pain stops progression, 4 or more or twice in a row telling the trainer and offering Limitations). Build 1.0.180. **Studio first**: Studio's main (065890a14) has no logging, no progression and nothing like a suggestion for the next session, so this was designed fresh, in Coach's existing parts (Coach IQ's Lightbulb lines, `cx-btn-row`, `ConfirmDialog`, the designer's toast).

**The rules** (new `src/lib/next-time.js`, pure, shared): `nextTime({ e, goal, history, oneRmKg, harder, today, units })` reads that exercise's logged entries, newest first, and answers `{ action, why, weightKg?, reps?, exerciseId?, exerciseName?, backTo?, alert? }` or null. In order: **pain** holds it (*Pain in the knees, 5 out of 10 last time. Keep it as it is, or choose an easier version.*), with an `alert` `{ joints, level, doneOn, twice }` when the level is 4 or more or the session before had pain too; **the plan has moved on** since that session (its reps text or planned weight differs from the entry's `planned`): null, the trainer has answered it already, so a suggestion taken goes away by itself; **more than 14 days away** (`AWAY_DAYS`): `back`, about 10% lighter (*Last done 4 weeks ago, at 200 lb: start back about 10% lighter.*), or hold when the plan is already that light; **a change** last time (unless it was swapped into this very exercise): hold; **the form broke down** on a working set: hold; a **distance**: null. Without a weight (bodyweight or timed): every set at the top goes to the `harder` version when there is one (for time, only once the top is 60 s or more), else `reps` (+2 reps, or about +5 s); a miss holds. With a weight: missed reps hold, and 3 sessions running missed at the same weight (`MISSES_TO_DROP`) go `down` about 5%; every set at the top goes `up`: strength and power from the client's estimated 1RM × `percentForReps(top)` (the rep with two to spare), others +2.5%; at least one step (5 lb or 2.5 kg, `toStep` rounds), never more than × 1.10 (`MAX_JUMP`), and for a rep range not strength, *starting again at {bottom} reps* (`backTo`); 3 sessions at the same weight with no more reps is a `stall` (*try another rep scheme, or Swap for a variation*); otherwise hold, aiming for the top. `lighterWeek(logs, today)`: the last three sessions with an effort, within 21 days, each rated no easier than the one before, rising overall and the last 7 or more; in two of them they came in tired or sore (sleep and energy 2.5 or under on average, or soreness 4 or more); and no lift's weight went up from the first to the last: *A lighter week could help: about 40% fewer sets at the same weights.* `steadySwap(entries)`: the same exercise swapped in 2 or 3 times running.

**The server** (server/programs.js): `context()` adds `logged = workoutLogs.historyOf(clientId)` (new in server/workout-logs.js: `{ logs, byExercise (keyed by the exercise actually done, up to 6), byPe (up to 3) }`), none when the program is frozen. `full()` puts `nextTime` and `steadySwap` on each day's exercise (the goal from `goalOfDay`, the harder version the first live one in the library's `harder`, the trainer's units) and `lighterWeek` on the program. Two things found in the screenshots: an exercise swapped out the last two times still showed its own week-old *The same again*, so when the swap line shows the next-time line steps aside unless it carries a pain alert; and after **Add it** the red box still offered **Add to limitations**, so an alert whose joints the client's limitations already avoid or modify (`ctx.rules`) gets `limited: true`, which drops the button and adds *It is in their limitations.*

**The page** (new `src/programs/NextTime.jsx`, under *Last time* in the designer, replacing build 1.0.178's *Coach IQ: every set was done last time; try about …* line): *Next time: 140 lb.* in the accent with the why, then **Use it** (`PATCH /program-exercises/:id` with `{ load: "140 lb" }`, `{ reps }` or `{ exerciseId }`; toast *Smith machine squat: changed for next time.*) and **Not now** (quiet, `cx-quiet`, as check-ui asked: it backs out; kept in sessionStorage under the exercise and that session's date, so the next session logged brings a fresh one). A stall or a hold with nothing to use reads *Coach IQ:* and the why. The pain alert is a pale red box (*Avery rated the pain 5 out of 10.* or *Avery has had pain on this two sessions running.*, then *Check with them before the next session, and refer them on if it keeps coming.*) with **Add to limitations**: a ConfirmDialog *Add to Avery's limitations?* saying what is added (*“Pain in the knees during Single-leg glute bridge, 5 out of 10 (Dec 2)”, keeping away from the knees …*), **Add it** / **Cancel**; the designer's `addLimit` POSTs the limitation with those joints to avoid, refetches the program and says *Limitation added.* The swap line: *Swapped for Goblet squat the last 2 times. Put it in the program?* with **Use Goblet squat**. The lighter week is an amber Coach IQ note above the days.

**Tested.** test/next-time.test.mjs, 13 tests of the rules: up for muscle (135 → 140 lb, back to 8), strength from the 1RM capped at 110 lb from 100, a miss holding and three dropping 200 → 190 lb, pain holding with and without the alert and twice, four weeks away 200 → 180 lb, a change and a broken form holding, the plan having moved on giving null (weight or reps), a stall, push-ups +2 then the harder version, a plank 30–45 s → 35–50 s, nothing from no history or a distance, the lighter week (and not when a lift went up or they were rested), the steady swap, and the helpers. test/workout-log-flow.test.mjs gains one through the real server: a lift set to 100 lb, every set logged at the top, the program answers `up` above 45.4 kg, and after the PATCH the suggestion is gone. `npm test`: 48, all passing; `npm run check-ui`, build. Screenshots at phone and desktop width on a scratch server with the stand-in Studio, three sessions logged through the API: the lighter week, Next time with Use it and Not now, the pain alert and the swap line, the Add to limitations dialog, and after Use it and Add it. **Not tested**: a Studio trainer's client (needs Studio's fixture). **Left for later** (BRAINSTORM, Ideas): real session times tuning timings, progress towards the goal, a stall suggesting the next block. MANUAL 5.7 rewritten for it.

**The exercise library for Studio's numbers, and the prompt for it** (3 Dec 2026; Glenn: "When you are ready, give me a prompt for Studio so it can retrieve the exercise library (with ids) and what values we can enter so that we can show the proper form for "numbers""). Build 1.0.179. **Studio first**: Studio's main (065890a14) has no numbers, no PR or best of any kind, and no copy of Coach's library; its only tie to Coach is `src/chrome/coach-url.js` (the address). Coach already had a secret for Studio to call it with, the client link's `COACH_LINK_SECRET` (`Authorization: Bearer`), so it is reused rather than a new key made: the key check came out of `linked` into `linkAllowed`, which `linked` still calls.

**What Coach serves** (server/index.js, `GET /api/library-link/exercises`): `library.forNumbers()` (server/library.js), every version including retired ones (`retired: true`, so a kept number still has its name), each with `id`, `name`, `master`, `aliases`, `formerNames`, `family` `{ id, label }`, `implement`, `loaded` (a new `isLoaded`: the same load ranking as the 1RM search, a barbell, dumbbells, kettlebells, machines, cables or a sled), `primary`, `level`, `measures` and `perSide` (coach-iq.js measureOf and perSideOf, as the library editor reads them), and its `kinds`. Beside them `fields`, `kinds` and `how` from a new shared list, `src/lib/numbers.js`. A `version` (the first 16 hex of a sha256 over the exercises, kinds and fields) is also the ETag; `If-None-Match` with it answers 304. 401 without the secret, 503 when Coach hasn't set it, as the client link.

**The kinds of number** (src/lib/numbers.js, `kindsFor`), from how the library measures each version and whether it's loaded: reps and loaded, `onerm` (weight; reps fixed at 1) and `repmax` (weight and 2 to 20 reps); reps and not loaded, `maxreps` (reps, any added weight); time, `longest` (seconds, any added weight); distance, `farthest` (distance, optional time and weight) and, with time too, `fastest` (distance and time, any weight); calories, `calories` (calories and time). Fields: weight in lb or kg, reps, seconds, distance in m, km, yd or mi, calories, and side for a version done one side at a time. How: tested, estimated, from a session. Today's library (301 versions): 126 take a 1-rep max and rep max, 103 most reps, 37 longest time, 18 longest, farthest and fastest (carries, runs, the treadmill), 9 most reps and longest (the Pallof press, jumping jacks), 5 all four with calories (the rower, the bikes, the ski erg), 2 farthest alone (the sled push and drag); about 97 KB.

**The prompt**, docs/STUDIO-PROMPTS.md, **7. Numbers: a member's bests, on Coach's exercise library** (replacing build 1.0.178's shorter 7): the call and the secret; keeping a copy and fetching it daily and on a master's Refresh with If-None-Match, using the copy when Coach can't be reached; every field of the answer; building the form from `kinds`, never from a copy of them; the form (Add a number, find the exercise by name, alias or former name, the kind, its fields, the day, how and a note); keeping the id and the name as it was; grouped by exercise with the best marked and *New best*; who may change or delete; Coach's reading and sending back left for later through prompt 1's key, in the same shape. README's client link section says so.

**Tested.** test/library-link.test.mjs, 3 tests through the real server: the kinds each measure and load allows and every kind's fields known; 401 without the secret or with a wrong one; the answer (version, more than 250 versions each with an `exr` id and at least one kind, a barbell squat `onerm` and `repmax`, the plank `longest`, the rower all four, the farmer's carry `farthest`, the three ways of getting one) and a 304 for the same version. `npm test`: 34, all passing. One run of the whole suite, right after a build, failed 4 (the size of the log's flow test) and the next six didn't: a test server slow to start while three started at once; each flow test now waits up to 30 s for its server (was 12 s). Nothing on screen changed. **Not tested**: Studio fetching it (Studio's side isn't built).

**A fuller session log: workout logging, phase 1** (3 Dec 2026; Glenn: "Let's plan how we can log a workout, extending the workout programs we design here. We need to log sets, reps/time but also any modifications made, rating and whatever you can think a person should log while they are working out. The log should help with modifying the next workout, use progressive overloading, and think of any methods on how to improve the next workout, the safety and whatever needed to reach their goals. On Studio, we are going to add a way to add "numbers" (example barbel squats pr 230 lbs) and hopefully we can reuse that here to improve their programs in the future.", then, to the plan's four questions: "1. For the whole session 2. Trainer accepts 3. Yes 4. Their trainer enters these numbers", and "Start with phase 1"). Build 1.0.178.

**The plan.** Five phases: a fuller log for trainers (this), Coach IQ's Next time with safety rules, clients logging on /me, numbers shared with Studio, heart rate from trackers later. Phases 2 to 4 are in BRAINSTORM, Ideas, **Workout logging, phases 2 to 4**, with Glenn's answers; Studio's numbers are prompt 7 in docs/STUDIO-PROMPTS.md. Glenn's answers: effort is **one rating for the whole session** (Foster's session RPE, 1 to 10, the CR-10 scale's words), read as "for the whole session" rather than reps in reserve set by set; Next time is **accepted by the trainer**; any pain stops an exercise progressing, and 4 or more or twice in a row tells the trainer (phase 2); Studio's numbers are **entered by the client's trainer**.

**Studio first.** Studio's main (065890a14) has no workout log, no session rating and no numbers, so there was nothing to copy; this builds on Coach's own log (Run 1, I-14, build 1.0.145 onward), keeping its tick-or-open-each-set way. The chips copy the new program's steps (ProgramSteps' small chips).

**What a log now keeps** (src/lib/workout-log.js, shared by the page and the server; all optional):
- **The session's `details`** (a new column, `coach_workout_logs.details`, VARCHAR(1000) JSON, db.js COLUMNS): `readiness` (sleep, energy, soreness, stress, 1 to 5 each: READINESS with each end's words), `effort` (1 to 10, EFFORT), `felt` (easy, right, hard: *Too easy*, *About right*, *Too hard*), `start` and `end` (HH:MM; `minutesBetween`, past midnight too), and `plannedMinutes`, worked out on the server when the session is saved (the day's minutes, else session-time.js's sessionSeconds and partSeconds of the warm-up and cool-down) so it stays what the plan said that day.
- **Each set** is reps, a time or a distance, whichever the exercise is written in (`measureOf`, read from the reps text as session-time.js reads it: min or s a time; m, km, yd, mi or cal a distance with its unit), kept as `seconds` or `distance` beside `reps` and `weightKg`; `plannedOf` now carries `measure` and `unit`, and `setsToFill` fills a time or distance with the top of the planned one (`topAmount`). `warmup: true` marks a warm-up set (warm-up-sets.md), never counted in `setsDone`, the next load or a 1RM; `form: true` a set where the form broke down.
- **`change`** on an entry: `{ kind, reason, exerciseId?, exerciseName? }`, kinds swapped, easier, harder, range, tempo, equipment (CHANGES), reasons pain, too-hard, too-easy, busy, not-here, time (REASONS). The exercise is kept only for swapped, easier and harder (CHANGED_TO), and only when the route finds its name (the library's, or the trainer's own via library.privateBrief: `changedNames` in server/index.js); an id sent with another kind, or one nobody knows, is dropped.
- **`pain`** on an entry: `{ joints, level }`, the joints Limitations knows (PAIN_JOINTS, a copy of coach-iq.js JOINTS that a test holds equal) and 1 to 10.

**What it changes.** `doneExerciseId`: a swapped exercise counts for the one that was done, in `lastByExercise` (so the program's *Last time* follows the real lift), the estimated 1RM from a session (`newBests`) and the lift charts. `nextLoadKg` returns nothing after a change, pain, or a working set where the form broke down (a warm-up set's form doesn't count). `entryText` reads times (*45 s*, *1 min 30 s*) and distances, and says *(a warm-up set; form broke down on one set)*; `changeText` (*Swapped for Goblet squat (equipment busy)*), `painText` (*Pain in the knees and lower back, 4 out of 10*) and `detailsWords` (for Billy, with each scale's ends spelled out) say the rest.

**Server** (server/workout-logs.js): `check(body, program, names)` checks each set's seconds (whole, 0 to 7200) and distance (0 to 100000), refuses a set list of only warm-ups (*a warm-up set needs a working set after it*), a change kind or reason not on the lists, a change to the same exercise as planned, a joint not on the list, and pain outside 1 to 10; `checkDetails` the readiness (*Sleep: choose 1 to 5.*), effort (*How hard was the session: choose 1 to 10.*), felt and times (*Write the times as hours and minutes.*). Insert and update write `details`. New route `GET /api/exercises/:id/steps` (server/index.js): the library's easier versions (`easierOf`) and harder ones (`harder`), for Made easier and Made harder. Billy's client read (`sessions`) now has `cameIn`, `effort`, `felt`, `took`, and each exercise's `changed` and `pain`.

**Page** (src/programs/LogSession.jsx, LogForm rewritten): **Started** and **Finished** under **Day of the session**, filled in from Today's session (TodayCard passes its start and duration), with *Took 64 min · the plan is about 60 min*; **How Avery came in**, four rows of 1 to 5 (`Scale`), the chosen end's word under each label; each exercise's sets with a box for reps, seconds or distance (by `measure`) and the weight, a warning-sign button for **Form broke down** (aria-pressed, amber when on), **A warm-up set** (added at the top at half the working weight and 10 reps, as the principle says), and under each exercise **Add a note**, **Something was changed** (the CHANGES chips; for a swap, easier or harder, `PickExercise`: the library's steps as chips and a search of `/programs-find`, then *Done instead:* with **Choose another**; then **Why?**) and **Pain** (**Where did it hurt?**, **How bad, 1 to 10?**), with **Nothing was changed** and **No pain** to take them off; **How it went**, the 1 to 10 effort with its word and **For Avery, the session was**. The client's **Logged sessions** (src/clients/ClientPrograms.jsx) shows *effort 8/10* and *pain* on the line, each exercise's change (amber) and pain (red), and `SessionDetails`: **Came in** (*Sleep 2/5 · Energy 3/5 …*), **Effort**, **For them**, **Took**. The designer's *Last time* adds the change and pain.

**What turned out differently.** The first screenshots at phone width ran off the right edge: the day and two time boxes in one row, and the set rows with two buttons, were wider than a 390 px screen; the day now has its own row, the times share one, and the set boxes may shrink (`minmax(0,1fr)`, `min-w-0`). Four quick taps on the readiness scales kept only the last (each built on the same old state); they now update from the latest (`setReadiness`). The 1 to 10 scales are a size smaller so they fit on one line inside an exercise.

**Before this: build 1.0.177 rebuilt.** This session's container had been replaced, and the payouts build (1.0.177, committed but never pushed, as Glenn hadn't said "push") was gone with it, scratchpad and all. It was rebuilt from the session's own record: every file the work wrote and every scripted edit replayed in order onto 1.0.176, which matched what the edits expected. All 20 payout tests passed as before, the docs and button checks were clean, and it was committed again with the same message (38be060).

**Tested.** `npm test`: 31 tests, all passing: the 20 payout tests, 7 for the log's rules (test/workout-log.test.mjs: measures, filling, warm-ups, no next load after a change, pain or broken form, swaps, words, the joints matching Limitations') and 4 through the real server (test/workout-log-flow.test.mjs: a Coach account, a client kept in Coach, a program Coach IQ built; a session with every part saved and read back; the estimated 1RM going to the lift it was swapped for, from the working sets only; twelve kinds of nonsense refused in words; a change to a session keeping its parts). In the browser against the stand-in Studio, at 390 and 1280 width: the form's top, sets with a warm-up and form broken down, a change with pain, a swap with the search, how it went, and the client's logged session opened; no page errors. **Not tested**: a Studio trainer's session (needs Studio's fixture), and Today's times filled in from a real Studio session.

**Payouts at sign-up: Coach's own v2 accounts, Global Payouts for the rest, a W-8BEN, and a gate on paid work** (9 Nov 2026; Glenn: "Goal: prepare Trainability Coach's trainer sign-up so every trainer sets up payouts when they join", with the steps: account basics with country of residence; payout setup chosen by country, reusing an existing Studio account, a Stripe Connect account through hosted onboarding "that supports direct charges with an application fee (Coach's planned model); if Studio's existing accounts can't do that, tell me before changing anything", else a Global Payouts recipient marked "contractor - paid by Trainability" with a W-8BEN before the first payout, "Get the supported-country list from Stripe (API/docs), not a hard-coded list"; status on the profile "Not started / Needs info / Verified / Payouts on, kept in sync with Stripe webhooks"; finish later "but block accepting paid work until it's verified"; test mode only, keys server-side, "Store only Stripe IDs and statuses, never bank details", "Don't change how Studio 3 trainer payouts work today"; then, after the report, "Let's go with B", "E-signed form seems to be better here", "I'll give you the test keys we use for Studio now later", a question answered (only the Stripe connection is apart; team trainers still sign in with Studio and see their Studio clients), and "Build it"). Build 1.0.177. Not from Next up.

**Read first, reported before building** (Studio main at 401a1d8): Coach is its own repository with no Stripe code; its sign-up was Coach accounts (name, email, password; a Studio email refused). Studio's trainers have **v1 Express accounts** it creates (`stripe.accounts.create({ type: "express", business_type: "individual", capabilities card_payments + transfers })`, server/index.js, /api/connect/onboard), onboarded with account links, kept in `stripe_connect_accounts` (ids and flags), synced by `account.updated` re-reading the account; locations link **Standard** accounts by Connect OAuth; charges are **destination charges** on Studio's platform (`transfer_data.destination`, `application_fee_amount`, `on_behalf_of`; payments-stripe.js). Stripe's docs: "Direct charges aren't recommended for legacy v1 Express and Custom accounts — switch to v2 accounts, or use destination charges" (docs.stripe.com/connect/charges), so reusing a Studio account and direct charges can't both hold; reuse would also put Coach on Studio's platform keys and need Studio to share account ids. Global Payouts needs Treasury and a US or UK sender (docs.stripe.com/global-payouts). Three choices offered; Glenn chose **B**: Coach's own v2 accounts for direct charges, team trainers making a separate Coach payout account if they take paid work in Coach. Stripe's own W-8 collection is private preview and written for Connect accounts (docs.stripe.com/connect/w8-w9-tax-forms; Global Payouts collects no TINs, docs.stripe.com/global-payouts/tax-reporting), so Coach takes the W-8BEN itself, e-signed, as Glenn chose.

**Built** (stripe 23.1.0 added): `server/payouts.js`: the client (STRIPE_SECRET_KEY; a live key refused unless NODE_ENV=production, as Studio guards; STRIPE_API_BASE for the stand-in), the countries from `/v1/country_specs` read once a day (`kindFor`); a **merchant** v2 Account (`v2.core.accounts.create`: dashboard express, identity individual in the country, merchant configuration with card_payments requested, `defaults.responsibilities` fees_collector and losses_collector both `stripe`, as Stripe recommends for direct charges, docs.stripe.com/connect/integration-recommendations), or a **recipient** (recipient configuration, `bank_accounts` local and swift requested, then swift alone, then local alone, as Stripe refuses what a country can't take; refused throughout, 422 *Stripe can't pay out to … yet*; metadata contractor "paid by Trainability"); each create with an idempotency key per trainer, and a table row per trainer, so starting again resumes; a v2 account link (`account_onboarding`, the account's configuration, return and refresh back to Coach with `?payouts=`); `statusOf` (pure): needs_info while any requirement awaiting the user is currently or past due, or a recipient has no W-8BEN in date; payouts_on when payouts are active (and card payments, for a merchant); else verified; `sync` re-reads the account (`include` the configuration and requirements) and keeps status, the requirement names, and three flags; `restate` after a W-8BEN; the Express dashboard by `accounts.createLoginLink`; `requirePayoutsReady` (403 `payouts_not_ready` unless verified or payouts_on; nothing in Coach pays yet, the Programs add-on's queue will call it); webhooks read raw before JSON parsing: `/api/stripe/webhook` (snapshot, `account.updated`, STRIPE_WEBHOOK_SECRET, `webhooks.constructEvent`) and `/api/stripe/events` (thin, `v2.core.account…`, `parseEventNotification`, STRIPE_THIN_WEBHOOK_SECRET or the first), both re-reading the account. `server/w8ben.js`: the IRS form's lines (Part I 1–8, Part II optional, Part III's certifications in the form's words), checks (not a U.S. citizen or residence, no P.O. box, a foreign TIN or 6b, a date of birth, the signature typed as line 1, both ticks), sealed AES-256-GCM with PAYOUTS_TAX_KEY (32+ characters; without it signing says so), only signed and expiry dates in the clear, valid to 31 December of the third year after signing. `server/db.js`: `coach_payout_accounts` (trainer, account id unique, kind, country, status, requirement names, flags) and `coach_w8ben`; `coach_accounts.country`. `server/accounts.js`: sign-up requires a country, kept, on `asUser`. Routes (server/index.js): GET /api/payouts (re-reads Stripe unless `quick`), POST /payouts/start (a Coach account's own country; a Trainability trainer's from the body), /payouts/dashboard, GET and POST /payouts/w8ben (contractors only); a trainer's own always. **Screen**: sign-up's **Country of residence** (`src/lib/countries.js`: ISO codes, names from the browser, a guess from its locale; only names, never which Stripe supports); `src/chrome/PayoutsDialog.jsx` in Studio's words (its PayoutsSection.jsx: Set up payouts, Opening Stripe…, Finish setup, Refresh status, Open Stripe dashboard), the four statuses as tags, Contractor · paid by Trainability, Set up later, the W-8BEN form with the IRS's numbering; the account menu's **Payouts** with its tag (read without Stripe); opened once after signing up (`coach-payouts-welcome`) and on coming back from Stripe. Studio untouched.

**Tested**: `npm test` (node:test, new): 11 unit tests (status in every case, sign-up's country, the W-8BEN's checks, sealing and expiry, the stored row unreadable, the gate, off without a key) and 9 through the real server against `test/fake-stripe.mjs` (a stand-in for country specs, v2 accounts with idempotency, account links, login links) and a stand-in Studio: sign-up refused without a country; a GB trainer's merchant account made once though started twice, express dashboard and Stripe-collected fees and losses, Needs info with Stripe's requirement names; `account.updated` to Verified and a v2 thin event to Payouts on, the dashboard link; an unsigned webhook refused; a PH trainer a recipient on wire alone (local refused), a contractor, Needs info until the W-8BEN, then Payouts on; KP refused; a W-8BEN refused to a non-contractor; nothing without signing in; every call with a test key. In Chromium at 390 against the stand-ins: sign-up with the country, the welcome box, Needs info back from Stripe, the W-8BEN filled and signed, Payouts on, the menu's tag; no page errors. **Untested**: real Stripe (no key yet; Glenn will send Studio's test keys) — the v2 calls, the recipient rails a real country takes, the thin event's exact shape, whether the account needs Accounts v2 or Global Payouts turned on (`accounts_v2_access_blocked`); a Trainability trainer's path (needs Studio's fixture). README (*Payouts*, the settings and how to try it with Stripe's command line tool), MANUAL 2.1 and 3.5 (*Payouts*), CHANGELOG.

**A side-by-side logo, as Studio's, and the logo kit sent again** (23 Oct 2026; Glenn, with a picture of Studio's mark beside STUDIO on near-black: "can we create something similar for Coach like this for Studio, with coaches colors?", then "also give me the logo kit again, as I cant find it"). Build 1.0.176. Not from Next up. **Studio first**: its picture is its mark (the white hexagon with the S in #C44E9B and #6B2462, `public/studio-logo.svg`) beside STUDIO in its lighter pink, the letters about a third of the mark's height. **Coach's, from its own kit**: the badge (`brand/badge/coach-badge-dark.svg`, white hexagon, cerulean C, sky chevron; `-light` for light backgrounds) and COACH's outlines (the path in `src/chrome/CoachWordmark.jsx`, cut from the kit's lockup), set side by side in one SVG: the badge at its 182 × 180, COACH scaled to 36% of its height (a first try at 42% read heavier than Studio's) and 32 units from it, centred. Colors as the kit's README gives them: on dark, COACH in Sky #4FA8DC; on light, the cerulean badge and COACH in Cerulean #007BA7. Three in `brand/lockup/`: `coach-horizontal-dark.svg`, `-light.svg` and `-dark-on-navy.svg` (on Navy #172A3A, with room around it; the first try had none), each also as PNG 600, 1500 and 3000 px wide, transparent but the navy one, rendered in Chromium. A preview on Studio's near-black, on white and the navy one sent to Glenn. `brand/README.txt` lists them under lockup/ and says how they were made. Nothing in the app changed. **The kit**: all of `brand/` (51 files: app icons with the gradient of 1.0.171, badges, both lockups, the new side-by-side ones, favicons, the README) zipped as `trainability-coach-logo-kit.zip` and sent to Glenn; it lives in the repository under `brand/`.

**Health trackers: Whoop looked into, and added to the idea** (22–23 Oct 2026; Glenn: "Now let's see what whoop offers", then "Yes, add it under ideas"). Build 1.0.175. Nothing built. Whoop's hosts were reachable as they were (no change to the environment needed): its OpenAPI specification (`api.prod.whoop.com/developer/doc/openapi.json`) and developer pages (introduction, webhooks, rate limiting, OAuth, app approval, workout) read directly. The finding that shapes it: **no heart-rate time series**, only summaries, but each scored workout carries strain, average and maximum heart rate and `zone_durations` (six zones, in milliseconds), which Oura doesn't; recovery (score, resting heart rate, HRV RMSSD, SpO2 and skin temperature on 4.0+), sleep, the day's cycle and body measurements beside it. Access by OAuth per scope, apps in tiers (10, 100, 1,000, 5,000, unlimited; manual review; half the current tier connected before the next), signed webhooks for workout, sleep and recovery, 100 requests a minute and 10,000 a day, and no sample data to build against (the partner test-data route is for Whoop's lab partners). Compared for Glenn: Whoop is the better source for the session itself, Oura for heart rate at any time; both for readiness before it. Added under the Oura part of BRAINSTORM.md, Ideas, *Health trackers, starting with Oura*. Fitbit next.

**Health trackers: Oura looked into, and put in Ideas** (21–22 Oct 2026; Glenn: "With the measurements, let's integrate with health tracker devices such as Oura, Whoop, and Fitbit. Let's go with them one by one and see what's possible. Primarily, to see if we can connect their health data to the time of their personal training session and the session they set. Let's start with Oura first.", then, after the cloud environment blocked Oura's site and he opened it, "try again, I changed the environment", and "Yes put it under ideas"). Build 1.0.174. Nothing built. Neither Studio nor Coach had any tracker link (searched; Coach's VO2 max test only names Fitbit and others as a source). The first answer came from web search alone, as `cloud.ouraring.com` and `cdn.jsdelivr.net` were refused by the environment's network policy; with Oura's two hosts allowed, its OpenAPI specification (`/v2/static/json/openapi-1.42.json`, 454 KB) was read directly, which confirmed the 10-user limit before approval and the membership requirement (a lapsed one answers 403), fixed heart rate at 5-minute increments, gave the heart-rate sources and workout sources in full, and corrected two things search had suggested: Oura's sessions are breathing, meditation, naps and rest, not workouts, and webhooks don't carry heart rate. The sandbox answers any bearer token with made-up data (729 workouts, one heart-rate sample a day), useful to build against but not to learn intervals from. Written up in BRAINSTORM.md, Ideas, *Health trackers, starting with Oura*: access, heart rate, workouts, readiness, webhooks, the sandbox, what it gives Coach (session heart rate from Studio's session window, readiness before the session on Today, the client's own workouts), how a client connects (a Connect Oura link from their page), and Glenn's to do. Whoop and Fitbit to follow, one at a time.

**Deleting a put-away program for good** (20 Oct 2026; Glenn: "let's be able to delete programs that are put away permanently"). Build 1.0.173. Not from Next up. **Studio first**: its rule (CLAUDE.md, "Archive, don't delete: delete only what is archived and has no history") and its one such action, an archived account's **Delete this account**, confirmed with **Delete for good** and allowed only with nothing to lose (MANUAL 9.5); copied. **Server** (server/programs.js `deleteForGood`, `DELETE /api/programs/:id/for-good` in server/index.js): only the trainer's own program, only one already put away (`archived = 1`; an active one, another trainer's or an unknown id is 404), and refused while a logged session uses it (409 `has_logs`, *A logged session uses this program, so it stays put away.* / *3 logged sessions use…*), since editing a log reads its program (`loggedProgram`). Deleted, its exercises, days and the program row go; a copy sent in Messages is an attachment of its own and stays, and the trainer's way (taste.js) simply no longer counts it. The put-away list now carries `logged`, each program's logged sessions, in the same one question per table as the day and exercise counts. **Screen** (src/tabs/ProgramsTab.jsx): on a put-away row, beside **Put back**, a bin (`cx-icon-btn`, *Delete for good*) opening Coach's ConfirmDialog: *Delete “Summer block” for good?*, *Its days and exercises go with it, and it can't be put back. A copy already sent to Sam in Messages stays with them.*, **Delete for good** (ember) or **Keep it**; then the toast *Summer block deleted.* A row a logged session uses has no bin and says *Kept: a logged session uses it.* **Tested** against the stand-in Studio (scripts/standin-studio.mjs): a plain put-away program deleted, nothing of it left in the three tables; one with a logged session refused with the 409 above; an active one and an unknown id 404; in Chromium at 390 the list, the question and the toast, no page errors. MANUAL 5.1 (*Deleting a program for good*), CHANGELOG.

**The app icon on a gradient, as Studio's** (20 Oct 2026; Glenn: "Can we get a more defined gradient background on the app icon like the studio app icon? It looks like one solid dark blue right now."). Build 1.0.171. **Studio first**: its `public/icon-1024.png`, sampled, runs diagonally from about #552E70 at the top left to #24162F at the bottom right, its brand purple light to near black, under the white hex. Coach's (the logo kit's `brand/app-icon/coach-app-icon.svg`) was one flat Navy #172A3A. **Done**: the kit's flat `<rect>` replaced by a `linearGradient` from the top left (x1 0, y1 0) to the bottom right (x2 1, y2 1), #1B6693 to #0E1B26: Coach's cerulean family deepening past Navy, the same light-to-dark run as Studio's. Two were drawn and set side by side with Studio's and the old one on light and dark (A #1B6693 → #0E1B26, B #235C7E → #121F2B); A was taken as the more defined, closer to Studio's. The mark (the white hex, the cerulean C, the sky chevron) is untouched, so the maskable safe circle still holds. Every PNG of the icon was drawn again from the SVG, rendered at 2048 px in Chromium and made smaller with Lanczos: the eleven sizes in `brand/app-icon/`, `public/apple-touch-icon.png` (180), `public/coach-app-icon-192.png` and `-512.png`, and `src/assets/coach-app-icon.png` (192, the apps panel), all fully opaque (#1B6592 at the 512's top left corner, #0E1C27 at its bottom right). The icon addresses went from `?v=5` to `?v=6` in `index.html` and `public/manifest.webmanifest`, the note saying why; `brand/README.txt` says what changed from the kit. **Tested** in Chromium: the four addresses at ?v=6 answered 200, the apps panel showed the new icon; a before-and-after beside Studio's sent to Glenn. **Glenn's to do**: after the deploy, remove Coach from the home screen and add it again from Safari.

**Paying online trainers in the Philippines, and the pool, noted as a question** (20 Oct 2026; Glenn, with Stripe's Global Payouts recipient table: "So if my online trainers are in the philippines, is there a way for me to pay them through stripe?", then, offered a rewrite of prompt 6: "No not yet, I need to decide who can join this pool of trainers that can verify programs", and "Yes, note it under questions"). Build 1.0.170. Answered from the table Glenn pasted: a US sender (Studio's Stripe is US, `country: "US"` in its payments code) can pay an individual in the Philippines in PHP by wire with only their email and name, Stripe collecting the bank details; Connect, which prompt 6 assumed, needs the trainer in a Stripe account country, which the Philippines isn't. Raised: Global Payouts must be enabled on the account and its wire and FX fees checked there; pay in monthly batches since each wire costs; Studio's charges mostly land on each place's connected account, so the add-on's billing should settle which balance pays; a W-8BEN from each contractor rather than a 1099, for the accountant to confirm; stablecoin payouts left aside. Nothing rewritten: BRAINSTORM Questions gains *Who joins the pool of trainers who verify Programs add-on requests* (who may join, how they are let in, how quality is kept, what they may write for), with the prompt 6 rewrite held under it.

**Add-ons, billed on their own** (20 Oct 2026; Glenn: "Can we call these subscriptions “add-on” services? Is this something we tack on a bill for one amount to Studio clients or separate? What would be the best way to do this?", then, after the recommendation: "Yes, update them and push"). Build 1.0.169. Nothing built; the plan and the prompts changed. **The name**: *add-ons*, monthly services bought on top of a membership or training; Programs (2 a month) the first, others to follow, so Studio builds add-ons as a kind of thing. Studio's manual and BRAINSTORM have no "add-on" to clash with (searched); the prompt asks Studio to check its word rules too. **Billing, read from Studio**: there is no one bill to add to. Most members' memberships are billed by the CRM (adding there means writing to GloFox, every call Glenn's go-ahead, and Studio would learn of payment only from the sync); training clients buy session packages (MANUAL 6.6) and have no monthly bill; and a failed add-on must never touch a membership, check-in or session balance, its money being the business's, apart from trainers'. So each add-on is its own monthly charge on the card Studio keeps (a member whose card is with the CRM adds one on /me), as Studio's own memberships bill; **one charge** only where Studio also bills the membership (a place with no CRM), on the membership's day with an itemised receipt; and **Your plans** on /me shows membership and add-ons together. Offered to gym members and personal-training clients alike. Changed: BRAINSTORM Ideas (*Add-ons, starting with Programs*, was *Programs by subscription*) and Questions (*The Programs add-on*); docs/STUDIO-PROMPTS.md's title and intro, prompt 2 rewritten (*Add-ons, and Programs as the first*, with the billing above), prompts 3, 4, 5 and 6 worded for the add-on.

**Programs by subscription, planned, and the prompts for Studio** (20 Oct 2026; Glenn: "I want to offer a paid subscription service to our members on Studio … up to 2 programs a month created on Coach … The trainer can use Coach IQ to create a program but needs to be verified by them before they send it. What would be the best approach to this?", then "Let's put this on brainstorm, also let's write prompts I should ask Studio so we can get features built there to support this. We also need to enable /me for Coach clients as well."). Build 1.0.168. Nothing built: a plan and the asks. **Studio read first** (read-only clone, main at 668dd9f): its own memberships' billing (server/own-memberships.js: plans set by a master, a monthly charge on the card it stores, retries at 3, 5 and 7 days, cancelling at the end of the paid period) is the template for a program plan, which has to be its own kind of plan, since at a CRM place the CRM bills the gym membership and Studio refuses its own memberships there; members are on nobody's list on purpose (MANUAL 9.14); its /me signs in clients and members with a code (server/client-portal.js); trainers' money is on a balance ledger, and its Stripe Connect is per place (server/payments-stripe.js, Standard), so paying trainers outside the team is new; and its BRAINSTORM (Ideas, "Coach app") already says programs reach clients through /me and the two apps link through an API with scoped keys, people outside the business never reaching Studio. **Written**: BRAINSTORM.md Ideas, *Programs by subscription* (Studio sells and bills; a member asks on /me and requests queue in Coach; Coach IQ builds from the member's answers; the trainer must approve, *I've reviewed this program*, not while a stop point stands; delivered on Studio's /me; team trainers in phase one, online trainers and their payouts in phase two) and *​/me for Coach's own clients* (Coach's own portal at trainabilitycoach.com/me for clients kept in Coach, copied from Studio's, since Studio must not be opened to people outside the business; gym members and team trainers' clients keep Studio's /me); Questions, Glenn's decisions (price and who sets it, billing or calendar month, unused programs, turnaround, who picks the trainer, the fee, a late program). And `docs/STUDIO-PROMPTS.md`: six prompts for Glenn to give a Studio session, in order, each one PR there: a scoped server-to-server key for Coach (with Coach's open question on trusting `X-Forwarded-For` from Coach); the monthly program plan; asking for a program on /me and the queue Coach reads (the form's choices given as Coach's keys and labels: `AIMS`, `FOCUS`, days, minutes, plus where they train, what the trainer should know, and a trainer they'd like); programs on /me sent from Coach (in the shape of Coach's sent copy, with who wrote and who approved it); paying the trainer per program; and, later, paying trainers outside the team through Stripe Connect. Each says to look in Studio first and to ask Glenn for id prefixes and money decisions, as Studio's CLAUDE.md asks.

**Two minutes' rest on a built strength day, the rest up to the client** (20 Oct 2026; Glenn, asked whether strength days should use his 60-second rests instead of the principle's 2–5 minutes: "I think on an autogenerated workout program this should be on the lower end (2 minutes), more than that should be up to the client."). Build 1.0.167. In `planDose` (server/programs.js), any exercise on a day dosed for strength (`goalOfDay`) that has a rest gets `BUILT_STRENGTH_REST`, 120 s, whatever the principle's dose (180 s) or the trainer's learned rest; 120 s is the bottom of strength's `rest_range`, so the check has nothing to say. A built strength program's notes, unless the steps sent some, are `STRENGTH_NOTE`: *Rest about 2 minutes between sets. Take longer if you need it.*, which the client reads on the printed page and in Messages. Only built programs; the designer's own suggestions keep the principle's dose. Found in testing and fixed with it: a circuit day's dumbbell row got a warm-up set note at 12–20 reps; warm-up sets are now left out on days dosed as conditioning or mobility, in the build and in the check. Tested: strength, Upper at 60 minutes with warm-up and cool-down went from three main lifts (3-minute rests) to four, about 55 minutes planned; Lower at 45 minutes four, about 45; the circuit day kept 45 s and no warm-up set; the program's notes as above. MANUAL 5.1 says so.

**Long sessions past 25 sets** (20 Oct 2026; Glenn, asked "Should long sessions be allowed past 25 sets?" after build 1.0.165 held a 90-minute muscle-size day to about 65 minutes: "Yes it can"). Build 1.0.166. Not dropped altogether: the principles' 20–25 sets a session (sets.md) is read as a rate for a session of about an hour, so a longer one holds more at the same rate. `setsHeld(mins)` = 25 × minutes / 60, never under 25 (90 minutes: 38), and `setsTooMany(mins)` = 30 × minutes / 60, never under 30 (90 minutes: 45), in server/programs.js. The build stops at `setsHeld` for the day's length instead of 25; the check's set note and warning use the same two for the day's length (an hour or less reads as before, *over the 20–25 a session usually holds*; longer, *over the 38 a 90-minute session usually holds*), and the *short of its session* note fires at `setsHeld`. sets.md itself is unchanged (the principles in the app are the Primary Master's to edit under Review). Tested on the scratch copy: muscle size, Upper, 90 minutes went from about 65 minutes planned (25 sets) to about 89 (10 exercises, 37 sets), with nothing from the check; 60 minutes unchanged at about 57 (6 exercises, 22 sets). MANUAL 5.1 and the 5.4 table say so.

**A program's days on tabs** (20 Oct 2026; Glenn: "Can we list each day of the workout program in a tab band so the page is not that long?"). Build 1.0.165, with the three below. Studio first: Coach already has Studio's SegRow (`src/chrome/SegRow.jsx`, copied 19 Oct, Run 1 D-3), and Review's sections use it in its picking look sized by its words and scrolling sideways (`overflow-x-auto`, `pick fit`, `min-w-max`); the days use it the same way in `Designer.jsx`, shown when a program has more than one day, each tab the day's name, ARIA tabs and a tabpanel (`day-tab-…`, `day-panel`). Only the picked day's card shows; it is kept per program in sessionStorage (`cx-day:<program id>`), falls back to the first day when that day is taken out, and Add a day shows the new day (`call` now returns the program, not `true`). Since Coach IQ's points on other days are now out of sight, a tab carries a figure: that day's stop and take-care points (notes don't count). Tested in Chromium at 390 and 1280: four tabs Upper A, Lower A, Upper B, Lower B; Lower B picked showed only its card; no console errors.

**Built programs that fit their session, timed** (20 Oct 2026; Glenn: "on our autogenerated workout programs, make sure the amount of exercises/set corresponds with the length of the session they selected. I usually like to add 60 seconds rest in between sets, and a set is roughly 30-45 seconds long (see if you can be more accurate on this)"). Build 1.0.165. A new shared module, `src/lib/session-time.js` (pure, used by the server and the page): a set is its reps × the rep's seconds (the tempo where written, X as 1; else `REP` 3 s, about two down and one up) + `SET_UP` 5 s, twice for "each side"; a time is that time (+5 s); minutes are minutes; calories or a distance about a minute; a range taken at its middle (8–12 as 10, 3–4 sets as 4, rounded up), a pyramid one set per rep count. So 8 reps ≈ 29 s and 12 ≈ 41 s, Glenn's 30–45 s made exact by the reps. Each set is followed by its rest (the last one's rest being the move to the next exercise); with none written `REST_DEFAULT` 60 s (Glenn's), or the trainer's learned rest for the program's goal (below). Exercises done together rest once a round with `CHANGE` 15 s between them; a drop set adds 0.7 of a set per drop; a warm-up set adds a set and up to a minute. A warm-up or cool-down item is its sets back to back plus 15 s. **The session's length is all of it**: in 1.0.164 the warm-up and cool-down were apart and didn't count (the option Glenn chose then said so); timing the session to its length only makes sense with them in, so they count now, and MANUAL 5.5 says so. `build` now times rather than counts: it first chooses the warm-up and cool-down a day of that kind would get (`partsFor` with the kind's `DAY_MUSCLES`) and takes their time off the session; the exercises then fill the rest, each taken only if the day stays within a minute of it, and the day counted full when less than 150 s is left. A short session (45 minutes or less) gets three easy minutes of pulse-raising and walking, not five (`partDose`'s `minutes`). The muscle groups asked for still get the last third, but only after two of the day's own movements, whatever is kept back: with strength's 3-minute rests the first try left Upper B with a push-up and arm work and no row. And a repeated day now starts with its main lifts (`suggestNext`'s new `inOrder`, used by the build): the first try gave Lower B a tibialis raise first, because the designer's suggestions put what the program lacks before the day's own order. **Shown**: `full()` gives each day `plannedSeconds`; under a day's name *60-minute session · about 55 min planned* (`minutesWords`, to 5 minutes); Billy reads `plannedMinutes`. **Checked**: the old note (more exercises than about fit) is now timed: *Upper A: about 72 minutes planned, over its 60-minute session.* past 5 minutes over (from `session-time`, *The session's length*); and where the 25 sets a session holds (sets.md) are reached well short of it, *Upper: about 65 minutes planned for a 90-minute session, with 25 sets already, about what a session holds. Longer rests, or a slower tempo, would fill it.* The suggestions' *This day already fills about a 60-minute session.* is timed too. **What it means in practice** (tested): muscle size (75 s rests) at 30 minutes planned about 26 (two lifts), at 60 about 57 (six), at 90 about 65, held by the 25 sets; strength (3 min rests, as the principles give) about 57 for three main lifts in 60 minutes and 38 for two in 45, too long for a third. Left for Glenn to decide: whether a long session should go past 25 sets, or rests be his 60 s even for strength.

**Warm-up sets, a principle** (20 Oct 2026; Glenn: "Add to principals, suggest a warm up set of the same exercise with a low weight, specially if it's an advanced compound exercise."). Build 1.0.165. A new principle, `coach-iq/principles/warm-up-sets.md`, *Warm-up sets*, status draft, from Glenn's words: what it is (a light set of the same exercise, never to effort, not counted), when (above all loaded compound lifts at intermediate or advanced level; not bodyweight, band, single-muscle or a beginner's light versions), how (8–10 easy reps at about 40–50% of the working weight; for heavy sets, 80% of 1RM or 6 reps or fewer, a second of 3–5 at about 70%; up to a minute's rest), and how Coach IQ uses it. Listed in the principles' README; `npm run check-iq`: 13 principles (the status line must be one line: the first try wrapped it and the check refused it). Like Strength levels, it loads into the app once, as a draft for the Primary Master to review under Review, Principles; Billy reads it only once reviewed. **In code** (server/programs.js): `needsWarmupSet(x)`: a squat, hinge, horizontal or vertical push or pull family with the main role, an implement that loads it (barbell, trap bar, Smith machine, landmine, dumbbell, kettlebell, machine, cable), above beginner, and not an inverted row (it hangs from a barbell in the library, but its load is the body). A built program writes it in the exercise's note (*Warm-up set first: 8–10 easy reps at about half the working weight.*, or *Warm-up sets first: … then 3–5 at about 70%.* for heavy work); the note is the warm-up set's place because it is not a working set and no other field fits; its time is counted (`hasWarmupSet`, reading the note). The check notes such a lift without one: *Bent-over barbell row: a loaded compound lift. Start it with a warm-up set: 8–10 easy reps at about half the working weight.* (*Principles: Warm-up sets*).

**Coach IQ learns each trainer's way, and keeps it fresh for the client** (20 Oct 2026; Glenn: "make sure we learn how each trainer creates programs, and suggest/autopopulate exercises that trainers likes to do. Create a neural network that way, but also keeping it fresh by suggesting exercises that client hasn't done in a while and new ones they haven't done (either it's a brand new exercise or a new modality of the same exercise)"). Build 1.0.165. **Not a neural network, on purpose**: with a few trainers and programs one would have almost nothing to learn from and couldn't say why it suggests what it does; instead a score learned from the first program on, every part of it explainable on screen (said to Glenn in the report). **The trainer's way** (new `server/taste.js`, `tasteOf`): each of their programs holding an exercise counts, halving every 12 weeks of age; what they do counts too, in a new table `coach_iq_taste` (one row per trainer and exercise: added, removed, swapped_in, swapped_out, iq_dropped; read-then-insert-or-update, no upsert syntax, as settings.js): put in by hand +1, swapped in +1.5, taken out −1, swapped away −1.5, and taken out or swapped away after Coach IQ built it in −3 more; its family gets a third as much. Recorded by the routes (server/index.js: adding an exercise, a PATCH that changes the exercise, a DELETE), for the session's exercises only. Who chose an exercise is a new column `coach_program_exercises.by_iq` (0 the trainer, 1 Coach IQ's build, 2 Coach IQ's with its dose then changed); a slip found in testing: `addExercise` writes the dose through `updateExercise`, which marked every built exercise 2 at once, so nothing ever counted as Coach IQ's; `updateExercise` now takes `byTrainer`. The score (clamped ±4) is added in `rank`, used by every suggestion and the build; the first weighting (0.75, −2 for a dropped build) still let a pike push-up taken out of a build come straight back, so it is 1 and −3. Reasons, one at most, on the suggestion: *You often use it (in 4 of your programs).*, *You have chosen it before.*, *You have taken it out before.* **The trainer's rest**: the median of the rests they wrote themselves (by_iq not 1) in programs for that goal, once there are five, used by the build on a day dosed as the program and by the timing; the first version mixed goals, and a strength day got 75 s, which the check rightly flagged against 2–5 minutes. **Fresh for the client** (`freshness`, from `historyOf`'s new `seen` (latest date each exercise was in this trainer's programs for them), `latest` (the last program's) and `families`, with their logged sessions' dates added in `context`): nothing when they have no history; in the last program −1; not done for 8 weeks or more +1 (*Avery hasn't done it in 10 weeks.*); never done but of a family they know +1.5 (*New for Avery: another way to do a squat they know.*, Glenn's "new modality"); never done at all +0.5 (*New for Avery.*). **Tested** as a fresh Coach account (dana@coach.test) with one client: a built upper day; the pike push-up taken out (removed 1, iq_dropped 1), the dumbbell fly swapped for a cable fly (swapped_out and iq_dropped, swapped_in), five rests written at 60 s; the next build used 1 min rests and left both out; an empty day's suggestions read *Arnold press … New for Sam.* where the pike push-up had been, and for chest *Cable fly | Works the chest. You have chosen it before.* and *Barbell bench press | Works the chest. New for Sam.*

**A new program, one question at a time, and Coach IQ makes it** (20 Oct 2026; Glenn: "When creating a new program, can we create a “step progress” (see studio how we did that) way of doing it? Answering one question at a time (or skip the whole thing and access what we have now right away). Things I can think of (please add what I'm missing): 1. What do we want to focus on this workout program? (Strength, cardio, balance etc) 2. For how many days do you want to create for? 3. Day 1: what do you want to workout this day? (Muscle group etc) 3.1 how for how long should this session be (60min default)? 3.2 .. continue with other days 4. Should we add warm up / cool down / stretching routines? 5. What should the difficulty level be? Then based on those information, we can create a workout program automatically, based on the information given and the previous programs we've made for this client. The trainer can still add/modify/remove the autogenerated program. Regarding skipping this “step progress”, we do what we currently have, an empty program with just suggestions."). Build 1.0.164. Not from Next up (it was empty).

**Studio first.** Studio's repository was attached read-only (cloned to /home/user/trainability-studio, main at 668dd9f). It has two step-by-step screens: Set up Sessions (`src/components/SessionsSetup.jsx`: `StepBar`, a numbered dot for each part, a tick on the ones behind, the name beside the current one; a footer with a quiet grey **Back** and a primary **Next**, flex-1 each; the page scrolled to the top of each step) and the kiosk's sign-up (`src/kiosk/Register.jsx`: one question a screen, `STEPS` each with the `part` it belongs to for the strip, Back is the question before, Cancel throws it away, the main button always Next and the last one says what it does). Coach's `src/programs/ProgramSteps.jsx` copies both: the kiosk's one question a screen grouped into parts, under Set up Sessions' strip, in Coach's colours (done dots `--fill-deep` with a tick, the current `--fill-cerulean`, ones to come grey on `--paper` with a hairline; Studio's are moss and magenta), and Studio's footer (Cancel on the first question, Back after; Next; the last **Make the program**, *Making it…* while it works).

**What I added to Glenn's list, and asked.** Added: who it's for and where they train first (the place decides the equipment); the level already chosen from what Coach IQ knows (the earlier programs' level, or the 1RMs' strength level, `GET /clients/:id/level`, as the details form does); and a last screen listing the answers, each with **Change**, and the name. Asked three things (AskUserQuestion), and Glenn chose the recommended answer each time: the focus is **one main, extras optional** (one of eight, which sets the goal and so the doses; then any of the six areas to focus on); **Coach IQ builds it**, in code, not Billy (instant, explainable, the same rules as the suggestions); warm-up and cool-down are **their own parts of the day**, not ordinary exercises, and don't count against the session's length.

**The questions** (`ProgramSteps`, parts Who, Focus, Days, Warm-up, Level, Make it): *Who is this program for?* (cards of the active clients; already chosen when started from a client's page or with only one client); *Where does Avery train?* (the trainer's places, the client's gym in Studio already chosen and marked *Avery's gym in Studio.*, or **Not chosen**); *What should this program focus on?* (`AIMS` in server/programs.js: Strength, Muscle size, Power, Cardio and fat loss, Strength endurance, Balance and stability, Mobility, General fitness, each with a line; each maps to a goal in `GOALS`, cardio to fat-loss, balance to general with the balance focus added); *Anything else to work on?* (`FOCUS`, optional, balance not offered twice); *How many days a week?* (1–6, starting at the focus's usual, `DAYS_FOR`: muscle 4, balance and mobility 2, the rest 3, said in the hint); for each day *Day 1: what should it work?* (the eight `DAY_KINDS` as cards with a line each, already chosen by `splitFor`: mobility days for a mobility focus, circuit and full body in turn for cardio, full body up to three days or for balance and general, upper/lower for four, upper, lower, push, pull, legs for five, push/pull/legs twice for six; a day chosen by hand is kept when the count or focus changes) with **More work for (optional)** (the six `MUSCLE_GROUPS`), then *Day 1: how long is the session?* (30–90, 60 first, then the day before's; the hint says how many exercises fit, from `MINUTES`, sent now as `holds`); *Add a warm-up, cool-down or stretching?* (three ticked cards, all on, the hint quoting designing.md: "warm up and cool down every session"); *How hard should it be?* (three cards, Coach IQ's reason as the hint); *Ready to make it?*. **Skip the questions and start with an empty program**, under every question, sets `skipped` in `ProgramsTab.jsx`, which then shows the old `KindForm` and `DetailsForm` unchanged. While a new program is being made the list of programs and Active / Put away are hidden, so only the questions show.

**How Coach IQ builds it** (`build` in server/programs.js, `POST /api/programs/build` in server/index.js, checked by `checkSteps` and `programWorld`): the program is made by `create` with the chosen days (`namedDays`: a kind once is bare, *Push*; more than once lettered, *Upper A*, *Upper B*; all full body *Day A*…, all circuits *Circuit A*…) and a kind worked out from them (`kindOfDays`: one of the usual turns where the days follow it, else a new hidden kind `own`, *Day by day*, whose added day starts again from the first day's kind). Its world is read once (`context`). For each day, until the session holds what `MINUTES` says: first `suggestNext` one at a time (the day's own movements, the main lifts first, the focus), leaving room for the muscle groups asked (a third of the session, 1 to 3); then `suggestFor` those muscles, single-muscle (isolation) exercises first; then, where the day's movements ran out, `suggestFor` what that kind of day works (`DAY_MUSCLES`; a circuit day cardio, a mobility day mobility). Never two of one family on a day, never past 25 sets by the top of each range (sets.md), so the check has nothing to say about the build. It never picks what the client has outgrown (`ctx.avoid`), and leans to lifts they have a 1RM for (`ctx.prefer`, +2 in `rank`), writing the load as a share of it (`percentFor`: the top of the reps with two to spare by `maxRepsAt`, to the 5% below, 40–90%: 8 reps 75%, 12 reps 60%, 6 reps 80%). Then the warm-up and cool-down (`partsFor`): from the library's versions whose family is marked warm-up or cool-down, passing the place, level and limitations, none of a family already in the session: a warm-up of one pulse-raiser (conditioning) and one or two moving drills (mobility, a hinge drill or balance, not a static stretch by name, `STATIC`) aimed at the muscles the day works; a cool-down of an easy walk or breathing; stretching of two or three held stretches for those muscles. Doses (`partDose`): 1 × 5 min for conditioning, 1 × 2 min for breathing, 1–2 × 30 s held, 1 × 8–10 (or 30 s when timed) for a drill, no rest.

**Warm-up and cool-down as their own parts.** New columns (server/db.js `COLUMNS`): `coach_program_exercises.part` ('' the session, `warmup`, `cooldown`), `coach_program_days.minutes` and `coach_program_days.muscles` (JSON list of group keys). `full()` returns a day's `exercises` as before (the session only, so the numbering, supersets, body drawing, log, Coach IQ's counts and the history are untouched) and `warmup` and `cooldown` beside them, with `minutes`, `muscles` and `muscleLabels`. `historyOf`, `suggestNext` and `suggestFor` read only the session's exercises. The check holds a day's exercise count to the day's own minutes (else the program's) and checks the warm-up and cool-down for the place, the limitations and the level only. `moveExercise` moves within its own part. `addExercise` and `POST /program-days/:id/exercises` take `part`. The suggestions route with `?part=warmup|cooldown` answers `suggestPart` (marked for it, not on the day, those reaching what the day works first, drills first in a warm-up and holds in a cool-down, each with *Raises the pulse, a few easy minutes.*, *Moves the upper back and chest, which the day works.*, *Stretches the …*), and the preview with `&part=` gives `partDose`. On screen (`Designer.jsx` `PartList`): a grey box **Warm-up** above the day's exercises and **Cool-down** below, each line with its dose, Coach IQ's points, **Swap**, the arrows and the bin, and **Add to the warm-up** / **Add to the cool-down**; a day with neither has **Add a warm-up** and **Add a cool-down** beside **Add an exercise**. `ExerciseDialog` takes `part`: no Coach IQ card of questions, *Coach IQ suggests for the warm-up*, and the part's dose; the title *Add an exercise to Upper A's warm-up*. The day's pencil (`DayForm`) has **How long is this session?** (with **As the program**) and **More work for (optional)**; under a day's name, *60-minute session · more work for arms*. The printed page (`PrintProgram.jsx` `Part`) has *Warm-up: …* above a day's table and *Cool-down: …* below; a program attached to a message keeps them too (`programAttachment`, names and doses); Billy reads them as `warmUp`, `coolDown`, `sessionMinutes` and `worksMore`.

**What turned out differently.** The first build gave a strength program's mobility day *Downward dog 2–4 × 30–45 s, rest 3 min* and its circuit 3–5 × 3–6: the dose was the program's goal on every day, in the designer's own suggestions too. Now `goalOfDay` doses and checks a circuit day as fat loss and conditioning and a mobility day as mobility, whatever the program is for, in `suggestNext`, `suggestFor` and the check (so an existing strength program's circuit day gets conditioning doses suggested from now on, and its reps and rest are checked against conditioning's ranges). An Upper day with Arms got one arm exercise: `suggestFor` ranks main lifts first, and the presses that also reach the triceps were already on the day; the muscle groups now take isolation work first. A mobility day's warm-up repeated its session's single-leg stand, so the warm-up and cool-down now leave out families already in the session. A strength upper day at 60 minutes came to 28 sets, which the check then noted, hence the 25-set limit. Builds kept choosing exercises a step back from earlier programs (*Assisted pull-up is a step back from Chin-up*), and rarely a lift with a 1RM, hence `avoid` and `prefer`. Found on the way: `doseFor` wrote an accessory's sets *1–1* for mobility; one fewer is now written once when both ends meet (*1*).

**Tested** in the cloud with a stand-in Studio (scratch `t/studio.mjs`: nobody signed in, every email new) and a Coach account (casey@coach.test) with two clients kept in Coach, on a scratch SQLite: builds for muscle size with core (Upper with arms, Lower, Push, Mobility; 4 days, 45 exercises), strength (Upper with arms at 60 minutes: push-up, row, pike push-up, lat pulldown, hammer curl, overhead triceps extension; Mobility; Circuit), and with a 1RM of 135 lb on the bent-over barbell row: *Bent-over barbell row 3–5 × 3–6 · 80%* (49 kg) for strength and *60% (80 lb)* for muscle size, the check with nothing to say beyond the place's unanswered equipment; a day's minutes and muscles changed by PATCH, 50 minutes refused with *Choose how long the session is.*; a warm-up drill moved up within the warm-up only; `?part=warmup` and `cooldown` suggestions; a build with no focus refused with *Choose what the program is to focus on.*; the old way (Push, pull, legs, 3 days) still made three empty days, and Add a day still gave *Push B*. In Chromium at 390 (light and dark) and 1280: every question from Who to Make it, the strip, Back, Change, Make the program opening the program with its warm-ups and cool-downs, and Skip the questions showing *What kind of program are you thinking of?*; no console errors beyond the 401 before signing in. `npm run check-ui`, `npm run check-docs` pass. The printed page read *Warm-up: Open book (thoracic rotation), 1 × 8–10; Step jack, 1 × 5 min; Wall slide, 1 × 8–10* above Upper A and its *Cool-down: …* below. Untested: a Trainability trainer's own sign-in and clients from the real Studio (a cloud session can't run Studio's fixture), and the manual's pictures (Glenn's, on the Mac). MANUAL 5.1 rewritten (the questions, what Coach IQ puts in, and the old way as *Skipping the questions*), 5.5 (*Warm-up and cool-down*, the day's pencil) and 5.6; CHANGELOG. Files: `src/programs/ProgramSteps.jsx` (new), `src/tabs/ProgramsTab.jsx`, `src/programs/Designer.jsx`, `src/programs/ExerciseDialog.jsx`, `src/programs/PrintProgram.jsx`, `server/programs.js`, `server/index.js`, `server/messages.js`, `server/db.js`. Commit: build 1.0.164.

**Ask Billy to fill in a new exercise** (19 Oct 2026; Glenn: "When adding a new exercise, can you have a 'ask Billy to fill out' button so I can type an exercise name, and Billy will find information about it and fill out the rest of the form for me.")

Studio first: Studio's Activity → cost prices has the same idea, "Ask Billy for current prices" (`src/components/ActivityStats.jsx`, CostRates; `server/costs.js`, suggestRates). Copied from it: the button is shown only where Billy is set up (GET /api/assistant's `available`, asked once when My exercises opens); Billy is sent one request with the web search tool, told to answer with only a JSON object in a set shape, and the JSON is read out of his reply with a regex and parsed; only what fits is kept; the page fills the form and saves nothing; the message is Studio's ("Billy filled in what he found. Check them, then Save.", made "Check it" since it is one exercise); the button reads "Billy is looking…" while he works and shows his mark (AssistantMark, still, normal mood) beside its words. Coach's differences: the web search tool is `web_search_20260209` (the current version for Coach's model, Sonnet 5.5; Studio still names the 2025 one), with at most 4 searches rather than Studio's 6, since one exercise needs fewer.

- **Server.** `library.fillPrivate(name)` (`server/library.js`) imports Billy's client (`anthropic`, `model`, `configured`) from `server/billy.js`; billy.js imports nothing of library.js, so there is no import loop. The prompt gives him the library's movements (id: label), Coach's kinds of equipment (key: label, CATEGORIES) and its muscle list (MUSCLES), and asks for `family`, `needs`, `primary` (one to three muscles) and `note` (how it's done, one or two plain sentences, at most 280 characters, British spelling), or `{"unknown":true}` when he can't tell what the exercise is. What comes back is checked as `checkPrivate` would: a family not in the library becomes "", kinds not in CATEGORIES and muscles not in MUSCLES are dropped, muscles cut to three, the note to 300. When the library already has an exercise by that name, under any of its names (searchLibrary's first result, its KEYS holding the name's loose key), its name comes back as `library`, so a trainer about to make "Bulgarian split squat" learns the library has it as "Rear-foot-elevated split squat".
- **Route.** POST /api/my-exercises/fill {name} (`server/index.js`, signed in): 400 "Write the exercise's name first." with no name or one over 120 characters; 503 when Billy isn't set up; 502 with "Billy couldn't find an exercise called "…". Check the name, or fill it in yourself." for `unknown`, "Billy didn't come back with an answer this time. Try again." for an answer that isn't JSON, and "Billy couldn't look that up just now. Try again in a minute." when the request fails.
- **Page.** OwnForm (`src/tabs/ExercisesTab.jsx`) takes `billy`; under the name box, a quiet full-width button **Ask Billy to fill it in**, greyed until a name is written. His answer replaces the movement, needs, muscles and note (the name stays as typed); a green status line says what he did, adding "The library already has X: you could find it there instead." when it does; an error shows in red. It is offered when adding an exercise (**+ Add an exercise of my own**) and when keeping a name to sort out as one's own (**Keep it as my own**), not when changing one already saved, where it would write over the trainer's own details. The note box is three lines now (it was two, and Billy's note ran past them).
- **Tested** against the stand-in Claude (scratch `t/claude.mjs`, taught to answer this prompt, with a made-up kind "hovercraft" and muscle "spleen" in its answer): the route kept dumbbells, quads and glutes and dropped the two made-up ones; "Bulgarian split squat" and "Goblet squat" came back with their library matches; a name the stand-in doesn't know gave the "couldn't find" message; an empty name gave the 400. In the browser, at phone and desktop width, the button, the busy words, the filled form and the message. **Not tested:** the real model with real web search (a cloud session has no key), so how good his answers are, and how long he takes, are for Glenn to see.
- MANUAL.md 3.8 (My exercises), step 4, says how. Build 1.0.163.
- **BMI and the Navy estimate everywhere measurements go** (19 Oct 2026; Glenn, asked where else they should appear: "Everywhere (Recommended)"). Build 1.0.159. They showed only on the client's Measurements tab. Now: a set of measurements attached to a message (`POST /api/attachments/measurements`) keeps the height carried to that set and to the set before (`heightBy`) and the client's sex (a new `sexOf` in `server/index.js`, from Studio's gender, now used by the report and the level from tests too) in its copy (`measurementsAttachment`'s `extra`), so its card (`MessagesTab.jsx`: after the height, *Weight 175 lb · BMI 28.2 · Body fat, Navy estimate 33.8%*) and its printed page (`PrintMeasurements.jsx`) show both; Billy's `client_progress` works them out per set the same way. A progress report already had them. Copies sent before this kept no height, so they show neither. MANUAL 4.8 says so. Tested with the stand-in Studio: Avery's latest set attached carried 167.64 cm and *female*; sent, its card read as above and its printed page listed Height, Weight, BMI (−0.9), Body fat, Navy estimate, Neck, Waist, Hips and Waist to hip; Billy's reading had *BMI 28.2 (−0.9)* and *Body fat, Navy estimate 33.8%*.
- **A chart for each lift** (19 Oct 2026; Glenn, asked which of two additions to the session log he wanted: "Log from Today, A chart for each lift"; this is the second). Build 1.0.158. On the client's page, Programs tab, **Logged sessions** (`ClientPrograms.jsx`): with two sessions or more, **Show progress** above the list opens `LiftProgress`: a chip for each lift logged with a weight on two days or more (`liftCharts`: per session day, the heaviest set by `setsDone`, so an exercise ticked as planned counts at its planned weight when the plan is plain enough; in the trainer's units, whole pounds or half kilos), and the chosen lift's chart in the measurements' own `Trend`, with its *Since …* line, and *The heaviest set of each session it was logged in.* under it; *A chart needs a lift logged with a weight on two days or more.* when none qualifies. MANUAL 5.7 says so. Tested with the stand-in Studio, iPhone 13: Avery's back squat logged at 135 lb (Oct 17, as planned), 145 lb (Oct 18) and 135 lb (Oct 19) charted as 135, 145, 135, *Since Oct 17: no change over 2 days*.
- **Logging a session from Today** (19 Oct 2026; Glenn, asked which of two additions to the session log he wanted: "Log from Today, A chart for each lift"; this is the first). Build 1.0.157. Today's rows (`TodayCard.jsx`): for a client with a program, once the session's day has come and it isn't cancelled, a line under the row, **Log this session**, or, once logged, **Logged** in green. It fetches the client's program (the one Today names, changed last) and opens the log (`LogSession.jsx`), which, given no day, now asks *Which day was it?*, listing the program's days that have exercises with their exercises' names, and goes straight on when there is only one; the log takes `appointmentId` and the session's `date` for its day. A log keeps the Studio session it came from (`coach_workout_logs.appointment_id`, added by `COLUMNS` in `server/db.js`; `check` takes `appointmentId`), and the Today route asks which of the trainer's sessions have one (`workoutLogs.loggedAppointments`), which `today.todayOf` puts on each row as `logged`. MANUAL 3.4 and 5.7 say so. Tested with the stand-in Studio, iPhone 13: Avery's 6:00 AM session (Next block, one day with exercises) opened the log on Day A, dated Oct 19, and after saving showed *Logged*, the log keeping appointment `a1`; with a second day given an exercise, the same line asked *Which day was it?* with Day A and Day B.
- **Strength levels, kept and written up as a principle** (19 Oct 2026; Glenn, asked whether the strength bands U-15 uses are right: "Keep them (Recommended)", the choice put as "I'd also write them up as a Coach IQ principle for you to review"). Build 1.0.156. A new Coach IQ principle, `coach-iq/principles/strength-levels.md`, *Strength levels*, status draft: what the bands are for (a guide for a new program's level, the trainer's word wins), the table (men and women, the four barbell lifts, beginner / intermediate / advanced), and how they are used (the lowest of the lifts, a 1RM from 10 reps or fewer, barbell versions only, no level without the client's sex); listed in the principles' README. The numbers stay in `STANDARDS` (server/programs.js), whose comment now points to the principle: change both together. Principles go into the app's database from their files only the first time (build 1.0.16), so a topic added since was never loaded: `iq-store.js` now loads any principle in the files that the app doesn't have yet, as the file has it (a draft), never over one already there, with a history line *Added from the files: Strength levels*. It waits under Review, Principles, marked Draft, for the Primary Master: Billy doesn't read it until it is reviewed. `npm run check-iq`: 12 principles, all consistent. Tested with the stand-in Studio: the topic loaded once as a draft (and not again on a second start); Review's Principles listed *Strength levels Draft*, iPhone 13.
**The gym equipment guide's pieces, known by name** (19 Oct 2026; Glenn: "On our knowledge base, let's add these equipment (if not in there already) to help trainers add new exercise equipment to the places." with BUGE's "Gym Equipment Names & Pictures: Complete Guide", 72 pieces). Build 1.0.130.

Studio has no equipment list to copy (places are Coach's own), so this follows Coach's own PIECES in `server/coach-iq.js`, the list the Equipment page's **Add a piece** suggests from and that fills in a piece's kind.

- **Read the guide.** A helper read the PDF and listed its 73 entries (it counts Stability Ball and Swiss Ball separately, and the Shoulder Press and Overhead Press machines too). Each was checked against PIECES (by label and other names, through `nameKey`) and the checklist's kinds in `server/equipment.js`.
- **Already known**, as a piece: chest press, shoulder press, lateral raise, back extension, cable row (low row), lat pulldown, leg press, leg extension, the leg curls, seated calf, hack squat, hip abduction, Smith machine, rowing machine, cable crossover and functional trainer (cable station), preacher curl bench, ab roller, treadmill, the bikes, air bike, elliptical, ski erg, stair climber and stepmill, jump rope, foam roller. **Already a checklist kind**, answered yes or no above the pieces, so not made pieces: kettlebells, dumbbells, barbells, medicine ball, stability/Swiss ball, resistance bands, suspension trainer (TRX), battle ropes, plyo box, pull-up bar, adjustable bench.
- **Other names added** to known pieces, as the guide writes them: low row gains "cable row machine"; chest press "seated chest press"; pec deck "chest fly machine", "chest fly"; shoulder press "overhead press machine"; lat pulldown "lat pull down (machine)", "front pull down/pulldown machine"; hip abduction "leg abduction machine"; cable station "cable crossover machine"; preacher bench "bicep curl bench"; back extension "back extension machine", "hyperextension machine"; stationary bike "indoor (exercise) bike", "upright/recumbent exercise bike", "under desk bike", "mini exercise bike"; elliptical "elliptical trainer"; stair climber "stair stepper", "stair master". Plurals and hyphens needed no names of their own (`nameKey` makes "Ellipticals" "elliptical"), so those were left out.
- **25 new pieces**, each with the kind it is counted under: machines — seated dip, arm curl, triceps extension (also arm extension, triceps press), ab crunch, rotary torso, standing calf, calf press, glute kickback (also butt blaster, donkey kick machine), reverse hyper; barbells — bench press station (also Olympic weight bench), incline and decline bench press stations; stations — glute ham developer (GHD), ab bench (also abdominal or sit-up bench), leg raise tower (also captain's chair, dip tower, power tower), punching bag, climbing rope; suspension — gymnastic rings; medicine balls — wall ball; plyo box or step — aerobic step; small tools — push-up bars, agility ladder, hand grip exerciser; cardio — vertical climber, stepper. The checklist has no kind for a punching bag or climbing rope, so they are stations, as fixtures of a gym. Not taken from the guide: its "Leg curl machine" (lying or seated isn't said, so it is left for the trainer to say) and its "squat rack" for the hack squat machine (a squat rack is a different thing).
- **The page knows the other names too.** Until now **Add a piece** recognised a piece only by its label, so typing "gravitron" asked **What kind is it?** although the server would have filed it as the assisted pull-up machine anyway. `nameKey` moved to `src/lib/name-key.js` (re-exported from `coach-iq.js`), the page's piece list (`PIECE_LIST` in `server/equipment.js`) carries each piece's other names, and the page matches on any of them: typed "Butt blaster", it shows "Glute kickback machine · Weight machines" under the name instead of the kind picker. Each suggestion in the list carries "Also …" with its other names, which Chrome also searches as you type.
- Checked with the stand-in Studio: "Butt blaster" and "Wall ball" added at Glenn's place saved as `glute-kickback-machine` (machines) and `wall-ball` (medball); the list offers 58 pieces; no names clash between pieces. `npm run check-iq` stays consistent. MANUAL 3.7 step 5 and the CHANGELOG were updated.

Files: `server/coach-iq.js`, `server/equipment.js`, `src/lib/name-key.js` (new), `src/tabs/EquipmentTab.jsx`, `MANUAL.md`, `CHANGELOG.md`.
- **Drop sets, pyramids and giant sets in programs** (19 Oct 2026; Glenn, with SLAM Fitness's "Difference Between Super Sets / Giant Sets / Drop Sets / Pyramid Sets": "I know we have supersets implemented already, but we should be adding the other advanced techniques in this pdf as well"). Build 1.0.129. Studio has no programs, so designed from the PDF. Its four: a **superset** (two exercises back to back, minimal rest; already here as *Done together with the exercise above*), a **giant set** (three or more, same muscle group, minimal rest), a **drop set** (to failure, then lighter at once and again, several times in one set; its example 30, 20, 15 lb, so "about 20–30% lighter") and a **pyramid** (weight and reps changing set by set: ascending, descending, or both, a double pyramid). A new `src/lib/techniques.js` holds them for the page and the server: `TECHNIQUES` (key, label, how), `techniqueText`, `groupSizes` and `groupName`. A giant set needs nothing new: three or more chained with the superset tick are named one; the designer heads a group's first exercise *Giant set · 3 together, little rest between* (*Superset · 2 together…* for two), and the tick's words say so. Drop sets and pyramids belong to one exercise: two new columns, `coach_program_exercises.technique` ('' or drop, pyramid-up, pyramid-down, pyramid-double) and `drops` (1 to 3, a drop set's only), checked in `doseFrom` (*Choose how the sets are done from the list.*, *A drop set has 1 to 3 drops.*). The exercise dialog has **How the sets go** (Straight sets, Drop set, Pyramid going up, Pyramid coming down, Double pyramid) with each one's line under it from the PDF, and **Drops** for a drop set; for a pyramid the Reps box asks for each set's reps in order (*12, 10, 8, 6*). The day's dose line ends with it (*drop set, 2 drops*, *pyramid, going up*); the printed and sent program has a **How** column and a line under the day for each technique used; Billy's my_programs has `technique`. Coach IQ's check (`server/programs.js`, from the PDF's FAQ, under "Advanced sets"): a drop set or a giant set in a beginner's program is a take-care point (*… suits intermediate to advanced lifters. For a beginner, a pyramid or a superset first.*); a muscle mainly worked by more than two drop-set or giant-set exercises in the program's week is a note (*once or twice a week for a muscle is the usual; more risks overtraining*); a pyramid whose reps aren't a list, or run the wrong way for its direction, is a note. A pyramid's list counts by its largest for the 1RM rep check (`topReps`). MANUAL 5.5 and CHANGELOG say so. Tested on a copy, Next block's Day B (put back after): Barbell bench press as a pyramid going up at 4 × 12, 10, 8, 6; Seated cable row as a pyramid coming down at 12, 10, 8, which got the wrong-way note; it, Banded overhead press and Pull-up chained, shown as 2a, 2b, 2c under *Giant set · 3 together*; Dumbbell curl as a drop set with 2 drops; a made-up technique and 5 drops were refused; with the program set to beginner, the giant set and the drop set each got the take-care point. Screenshots on an iPhone 13 of the day and the dialog, and of the printed Day B with its How column.
- **Programs right after Details on a client's page** (19 Oct 2026; Glenn: "Programs should be ordered right after details"). Build 1.0.128. Straight after build 1.0.127. The client's page tabs (`CLIENT_TABS`, `src/tabs/ClientsTab.jsx`) are now Details & limitations, Programs, Measurements, Progress photos, Fitness tests (on a phone Details, Programs, Measurements, Photos, Tests); Programs was the fifth since build 1.0.124. MANUAL 4.3 lists them in the new order. Checked with a build; the row is the same SegRow, only its order changed.
- **Run 1, Coach's first full test run** (19 Oct 2026; Glenn, asked "What's next?": "Go with 3 first, then 2 (follow the Studio's way of doing a test run)"). Build 1.0.82. Not from Next up (empty). Done the Studio way (its Runs 1, 22, 24): six agents on six copies of build 1.0.81 against stand-in Studio, Claude and push servers, two feature testers and four audits (design, ease of use, manual, speed and ideas). Nothing was fixed; the merged findings are in BRAINSTORM.md under Found in testing, Run 1, and the method, set-up notes and what went untested under # Test Run Fixes, Run 1. Files: BRAINSTORM.md, NEURALBRAIN.md, package.json, package-lock.json.
- **The body drawing on the printed program** (19 Oct 2026; Glenn, asked "What's next?", chose "Go with 3 first, then 2", 3 being the drawing on the printed program). Build 1.0.81. Not from Next up (empty). `src/programs/PrintProgram.jsx`: under each day's table, the day's `BodyMap` on the program's one scale (`scaleOf`), wrapped in the print page's own light colours (the CSS variables `--accent` #007BA7, `--chalk` white, `--ghost-fill`, `--iron-line`, `--iron`, `--ink` set on the wrapper, which the drawing reads), so it is the same on paper whether the screen is light or dark, with print-color-adjust exact so the browser keeps its colour when printing (Print pages are otherwise printed without backgrounds). A sent program's copy (`server/messages.js` `programAttachment`) now keeps each exercise's `primary` and `secondary`, so the drawing shows on a program opened from a message; a copy sent before this has none and shows no drawing (it is drawn only where some exercise has a primary muscle). MANUAL 5.6 and CHANGELOG. **Checked** in Chromium with the screen in dark mode: Avery's program printed and sent (two drawings each), and printed to an A4 PDF (pdftoppm), the drawing in colour on white under each day; no page errors.
- **The body drawing says primary and secondary** (19 Oct 2026; Glenn, after asking whether \"mainly works it\" is the primary muscle and \"also works it\" the secondary: \"Yeah change it to that\"). Build 1.0.80. Straight after build 1.0.79. The line under the list (`src/programs/BodyMap.jsx`) now says \"1 for each where it is a primary muscle, ½ for each where it is a secondary one\", the library's own words (`primary`, `secondary`). MANUAL 5.5 explains them (primary: what the exercise is chosen for and mostly works; secondary: what helps or steadies the movement). **Checked**: build, check-ui, check-docs.
- **What the body drawing's numbers mean, said on screen** (19 Oct 2026; Glenn: "Explain more what the numbers by the muscle groups mean", then, offered a wording, "Yes, change it"). Build 1.0.79. Straight after build 1.0.78. Under the list beside the body drawing (`src/programs/BodyMap.jsx`), \"Darker is more. Also works counts half.\" became \"Each number is how many of this day's exercises work that muscle: 1 for each that mainly works it, ½ for each that also works it. Darker means a higher number.\" (kept to 300px wide). MANUAL 5.5 says the same, with an example (Glutes 2.5: two that mainly work them, one that also does). **Checked**: the build and check-ui; the words were read on the page in the session's Chromium.
- **The body drawing, as a human shape** (19 Oct 2026; Glenn: "Let's refine the body so it looks more like a human shape rather than polygons"). Build 1.0.78. Straight after build 1.0.77. `src/programs/BodyMap.jsx`: the body was ten ellipses and rounded rectangles; it is now one outline (`BODY`), the left half drawn in Béziers from the top of the head round the head and jaw, the neck, the trapezius' slope, a rounded shoulder, the upper arm, the elbow, the forearm, the wrist and hand, back up the inside of the arm to the armpit, down the ribcage, the waist and the hip, the outer thigh, the knee, the calf's bulge, the ankle and the foot, and up the inside of the leg to the middle; mirrored for the right. Filled from both halves (each edged in its own grey, so they meet without a seam: the first try showed a faint line down the head and chest) and outlined open, so no line runs down the middle. Every muscle is now a curved shape lying where it is (the chest's two plates, the six-pack's column, the obliques beside it, the delts capping the shoulder, the biceps' and triceps' bellies, the forearms tapering to the wrist, the lats' wings, the traps' kite, the glutes, the quads and hamstrings down the thigh, the calves' bulge, the tibialis down the shin), on Coach IQ's same 23 muscles. A worked muscle is the accent with a thin edge of the card's colour, so neighbours stay apart; an unworked one is only a faint outline, so the body reads as muscles even on a light day. MANUAL 5.5 (the unworked are only outlined). **Checked** in Chromium on the stand-in: Avery's legs day and full-body day, light and dark at 1280 by 900, and an iPhone 13; no page errors.
- **The body drawing counts exercises, not sets** (19 Oct 2026; Glenn: "So if it's better with by exercises instead of weekly then let's do that."). Build 1.0.77. Straight after build 1.0.76. `setsByMuscle` (`src/programs/BodyMap.jsx`) now counts each exercise one for the muscles it mainly works and a half for those it also works, whatever its sets, so a day draws as soon as its exercises are in, before any sets are filled in; the scale's floor (`scaleOf`) is 2 exercises instead of 6 sets. The list is headed \"Exercises this day, by muscle\", and the screen reader's label likewise. MANUAL 5.5 and CHANGELOG reworded. **Checked** in Chromium on the stand-in: Avery's full-body day reads \"Triceps 3, Upper back 2.5, Core 2.5, Glutes 2.5 …\"; no page errors.
- **What a day works, on a body** (19 Oct 2026; Glenn: "Since we know what an exercise \"works\", it would be good to visualize with a drawing of a body and colored spots (from lighter to darker) what muscles/muscle groups a workout program is hitting. This can be shown with the program title/description somewhere", then, asked whether weekly sets or the number of exercises should make a spot darker, "Weekly sets, but show for each Day instead rather than the whole program."). Build 1.0.76. Not from Next up. Studio has no body drawing (searched its src for muscle and body map). **How** (`src/programs/BodyMap.jsx`, new): `setsByMuscle(exercises)` counts each exercise's sets in full for its primary muscles and half for its secondary ones (Coach IQ's library; a trainer's private exercise has only primary), a set count with no number as 1 and a range as its top (\"2–3\" is 3); `BodyMap` draws a front and a back figure (an SVG of 250 by 280, two 120-wide figures built from ellipses, rounded rectangles and a few paths, left halves mirrored for the right) in the body's own grey (`--ghost-fill`, `--iron-line`), each muscle of Coach IQ's 23 a spot in `--accent` whose opacity runs from 0.22 to 1 by its sets over the scale; untouched muscles aren't drawn. Front: traps, front and side delts, chest, biceps, forearms, core, obliques, hip flexors, abductors, quads, adductors, tibialis, calves; back: traps, rear and side delts, rotator cuff, upper back, lats, lower back, triceps, forearms, abductors, glutes, hamstrings, adductors, calves. The pelvic floor can't be drawn and is only in the list. The scale (`scaleOf`) is the program's busiest muscle on any day, and at least 6 sets, so days compare and one 3-set exercise isn't the darkest there is. Beside the drawing, \"Sets this day, by muscle\": each muscle with a swatch of its shade and its sets, most first, in two columns, and \"Darker is more. Also works counts half.\"; the drawing's label for a screen reader lists the same. Single hue light to dark, with the numbers always beside it, so it reads without telling shades apart (the dataviz rules). On a phone the drawing shrinks to the width and the list goes under it (the list's min-width 14rem). **Server**: `programs.full` adds each exercise's `primary` and `secondary`. `src/programs/Designer.jsx`: under each day's name, when it has exercises. Not on the printed program or a sent copy, not asked for. MANUAL 5.5 (What a day works); CHANGELOG. **Checked** in Chromium on the stand-in, with a second day of 13 exercises covering most muscles added to Avery's program: 1280 by 900 at 2x (light and dark) and an iPhone 13; the screen reader's label matched the list (\"Triceps 9, Upper back 7.5, Core 7.5, Glutes 7.5 …\"); no page errors. **What turned out differently**: on a phone the list first sat squeezed beside the drawing one number wide; the list now has a minimum width, so it wraps under.
- **Loads from a 1RM in programs; Billy knows the numbers** (19 Oct 2026; Glenn, asked "What's next?", chose "Go with 2 and 3" from: Studio's client inbox, 1RM in programs, Billy reading the numbers, a first test run, the manual's pictures). Build 1.0.75. Not from Next up (empty). Studio has neither to copy. **1RM in programs**: a program's Load stays free text (`load_text`, 60 characters); `src/lib/one-rm.js` (new, shared, pure) reads a percentage from it (`percentOf`: \"75%\", \"75% 1RM\", \"75 % of 1RM\", \"75% of their 1RM\"; anything else is a weight as before), works out the weight (`kgAt`), says about how many reps can be done at it (`maxRepsAt`: Brzycki's formula the other way round, 37 − 36 × p ÷ 100, the same formula the 1RM is worked out with, so 75% about 10, 85% about 6), and writes it rounded to a gym's step in the trainer's units (`weightText`, `units.js` `roundTo`: 5 lb or 2.5 kg) and the load line \"75% (190 lb)\" (`loadLine`). `server/programs.js`: the check's context gains the client's latest 1RM for each exercise (`oneRmsOf`, from `coach_fitness_tests` kind onerm, by `data.exerciseId`, newest day first); each exercise gains `oneRm` and, for a percentage load, `loadKg`; the program carries `oneRms` for the exercise dialog; three new warn points from \"one-rm\" (\"The client's 1RM\" in the designer's FROM): a percentage with no 1RM for that exercise (\"70% of a 1RM Avery Stone hasn't got for it. Add one in their Fitness tests, or write the weight.\"), over 100% (\"110% is more than their 1RM, the most they can lift once.\"), and the lower reps more than one over what can be done (\"at 85% of 1RM about 6 reps can be done; 12 asks for more. Lighten it, or fewer reps.\"). The designer's dose line (`doseLine`) and the printed program use `loadLine`, so the weight shows beside the percentage; a program sent in a message keeps `loadKg` on its copy, so it stays as sent. The exercise dialog (`ExerciseDialog.jsx`, given `oneRms`, `units` and the client's first name from `Designer.jsx`): with a 1RM for the exercise, the Load box's placeholder is \"45 lb, or 75%\" and its hint \"Or a share of Avery's 1RM, 253.1 lb (Oct 18, 2026), such as 75%.\" (the 1RM to a tenth, as Fitness tests shows it, `oneRmText`), and once a percentage is typed \"75% of their 1RM is about 190 lb.\". The weight follows the 1RM: a new 1RM test changes it. Billy's view of a program (`forBilly`) adds `loadWorkedOutKg` and `clientsOneRm`. **Billy knows the numbers** (`server/billy.js`, `server/index.js`): a new tool `client_progress` (a client by name or id, as `client_limitations`): their last 12 sets of measurements, each as the page shows it (`rowsOf`, in the trainer's units, with its change since the set on an earlier day), whether measurements are due by the trainer's setting (or that it is off) and the weeks; their last 40 fitness test results, each with its title, result, rating and detail (`describe`, `titleOf`), and its change since the same test (and exercise, jump or hold) on an earlier day; and of progress photos only the days they were taken, and only once the client agreed: never the pictures. The system prompt gains two lines: how a client is progressing (work only from what comes back; say what changed and over what time; never call a change good or bad unless the test says which is better) and loads from a 1RM (suggest a percentage only with a 1RM for that exercise, keep the reps to what it allows, say when a 1RM is old enough to test again). MANUAL 5.3 (a load from their 1RM), 5.4 (the orange triangle's new cases), chapter 6's opening and 6.5 (he knows how your clients are doing); CHANGELOG. **Checked** on the stand-in: at the API, a 4 × 5 at 75% of Avery's 114.82 kg squat 1RM came to 86.12 kg (190 lb), 85% 1RM 97.6 kg (215 lb), 110% 126.3 kg (280 lb), and the three warnings as above, the goblet squat with no 1RM warned; in Chromium at 1280 by 900 the day's lines \"4 × 5 · 75% (190 lb)\", the warnings under the exercises, and the exercise box's hints (\"75% of their 1RM is about 190 lb.\", and with the load cleared \"Or a share of Avery's 1RM, 253.1 lb (Oct 18, 2026), such as 75%.\"); Billy, through the stand-in Claude (which calls whatever tool a question names and returns its result), `client_progress` for Avery (measurements with changes, \"due\" false at 5 weeks, the tests with changes such as \"+15 lb since 2026-09-20\", photo days only) and an unknown client (\"No client of theirs by that name.\"), and `my_programs` with the worked-out loads; the tool list sent to Claude includes client_progress; no page errors. **Untested**: what the real Billy says with it (no API key in a cloud session: how he words progress, and whether he keeps to the new lines, wants a look with the real model on Glenn's Mac or the host).
- **Wide screen, Studio's** (19 Oct 2026; Glenn: "Add the wide-screen feature from Studio to Coach as well", then, asked whether to share it, "Shared with Studio"). Build 1.0.74. Straight after build 1.0.73. **Copied from Studio** (its `App.jsx` toggleWide and `theme.jsx` .iw-wide, .iw-wide-at, .iw-wide-btn; its server's `/api/auth/wide-screen` and `users.wide_screen`, Glenn's \"Per person\" of 15 Oct): the fourth view after phone, tablet and desktop. Only where the window is wider than the panel can be (from 1100px, and taller than a phone lying down): a 40px round button just outside the panel's right side, half way down, white over the ground (UnfoldHorizontal, \"Wide screen\"); tapped, the panel's cap goes (max-width none), so the ground round it is the root's 24px on every side, and the button, now on the panel's edge (left -22px), is filled in (FoldHorizontal, \"Leave wide screen\") with Coach's cerulean to sky for Studio's magenta to lilac. Its holder (`.cx-wide-at`) is after the panel in the row and has no width, so the panel stays centred. Inside the panel the pages' 64rem cap (`max-w-5xl`) goes too, so they use the room, as Studio's do; Studio's extra columns for some lists in wide screen (.iw-more-*) have no match in Coach yet. **Kept with the person, shared with Studio**: for a Trainability trainer, `POST /api/auth/wide-screen` `{ on }` is relayed to Studio (added to `RELAYED` in `server/index.js`), so it is the same in both apps and on every device, and their `wideScreen` comes back on Studio's `/auth/me`; for a Coach account, answered first in Coach (`coach_accounts.wide_screen`, a new column; `accounts.setWideScreen`, `asUser` gives `wideScreen`), Studio's words for a bad body (\"Say on: true or false\"). On the page, `chooseWide` in `src/hooks/useAuth.js` (shown at once, put back if it didn't save), passed through `App.jsx` to `Shell.jsx`, which sets `cx-wide` on the root. Studio's own copy in this browser before signing in (its localStorage) isn't needed: Coach shows the shell only once signed in. MANUAL chapter 3's opening (Wide screen); CHANGELOG. **Checked**: at the API, relayed (the stand-in Studio given the route) and for a Coach account: on, read back on /auth/me, a bad body refused, off; in Chromium at 1600 by 900, the panel 1024px wide with the button beside it, tapped to 1552px (24px from each side), still wide after a reload (from /auth/me), a client's Progress photos across the width, the button gone at 1024px wide, and tapped back to 1024px; no page errors. **Untested**: against Studio itself (its route was read, not run), so that a choice made in Coach shows in Studio.
- **Studio's app shell: the app in one rounded panel** (19 Oct 2026; Glenn: "Studio has this panel with rounded borders that encapsulates all the content of the app, can we do the same here?"). Build 1.0.73. **Copied from Studio** (its `App.jsx` and `theme.jsx`): `.iw-app-shell`, from 640px wide the whole app (header, page, floating tab bar) as one card with 20px corners, a border and the shadow 0 18px 50px rgba(0,0,0,0.38), as tall as the window less 1rem round it (1.5rem from 768px), as wide as Studio's (sm:max-w-2xl, lg:max-w-4xl, xl:max-w-5xl: 42, 56 and 64rem), the page scrolling inside it; `.iw-app-backdrop`, the sign-in screen's field round it from 640px only; a phone, and a phone lying down (Studio's PHONE_LANDSCAPE, kept here as any height of 500px or less), the whole screen as before. Not copied: Studio's wide-screen button (its fourth view), not asked for. **How** (`src/Shell.jsx`, `src/index.css` \"app shell\"): `.cx-root` (the ground, `--ground`, with the sign-in screen's `HexBackdrop` in `.cx-app-backdrop`) holding `.cx-app-shell` (the card), holding the drifting hexagons, `.cx-app-scroll` (the header, sticky at its top as before, and the page) and the tab bar. The card has `transform: translateZ(0)`, which makes it the box that the fixed parts inside it hold to: the drifting hexagons and the tab bar (both `position: fixed`) sit on the card, not the window, without being rewritten; the card itself doesn't scroll (`overflow: clip`), only `.cx-app-scroll`, so they stay put. Dialogs are portals on the body, so they still cover the whole window. Messages' composer, sticky to the foot of the page, keeps working inside the scrolling part. Every `window.scrollTo` (changing tab, opening a client, Edit details, Review Coach IQ's topics) now goes through `scrollPageTo` (`src/lib/scroll.js`), which scrolls the panel where it scrolls and the window where it doesn't (a phone). MANUAL chapter 3's opening; CHANGELOG. **Checked** in Chromium on the stand-in: at 1280 by 860 Home (light and dark), Messages (newest message in view, the composer at the foot of the card), the account menu over the card, a client's Fitness tests scrolled inside the card (scrollTop 786 of 1596, the window not moving), a change of tab starting the new page at the top; 820 by 1100 (tablet); an iPhone 13 upright (no panel, the window scrolling as before) and lying down (no panel); no page errors. **What turned out differently**: with Billy open, Billy himself came out greyed and blurred. His veil (`.cx-billy-veil`, z-index 35) was a portal on the body, and the header (z-index 40) was above it only while both were in the page's one layer; inside the card, whose transform and z-index make it a layer of its own at 1, the whole card, header and Billy included, was under the veil. The veil now goes into the card (`document.querySelector(\".cx-app-shell\") || document.body`, `src/chrome/Header.jsx`): under the header in the same layer, and over the card only, on a big screen; on a phone, where the card has no transform, it still covers the screen. Checked again at 1280 by 860 and on an iPhone 13: Billy sharp, the page greyed behind him. **Untested**: Safari on a real iPad or Mac (the fixed-inside-a-transform behaviour is standard, but not seen there); the Progress photos camera (a portal on the body, so over everything, as before) not looked at again.
- **The client as a full page; Settings in the account menu** (19 Oct 2026; Glenn: "Make that client dialog will the whole panel so it's large on desktop view. For units and measurement weeks, create a new \"settings\" item on the profile menu containing those two. The client dialogs title should be the clients name with a chevron point to the left to go back to the client tab"). Build 1.0.72. Straight after build 1.0.71. **The client** (`src/tabs/ClientsTab.jsx`, `ClientDialog` became `ClientView`): no longer a box over the list but the Clients tab's own page in its place, the full width of the page (max-w-5xl, as the list), so large on a desktop; headed as a conversation in Messages is (MessagesTab's thread header): the back arrow (ChevronLeft, \"All clients\"), the face (40), and the name as the page's h1, with pronouns, last session and Archived under it; then the tab band, then the open tab in a card. Scrolled to the top on opening. The portal, the fixed height, the focus handling and Esc went with the box. Today's link to a client opens the page; Edit details and Archive go back to the list. **Settings** (`src/chrome/SettingsDialog.jsx`, new): an item in the account menu (SlidersHorizontal, its line \"Imperial · measurements every 5 weeks\", or \"measurements due off\") opening a box laid out as Accessibility's (heading, segmented row or choice, a line under each): **Units** (Imperial lb, in, ft · Metric kg, cm, m) and **Measurements every** (1 week to 12 weeks, Off), each saved as chosen through `useMySettings`, with the line under Measurements every saying what it means for the chosen weeks; Esc, X or a tap outside closes it. The Units row and the Measurements every select left the menu itself. MANUAL 3.5 (Settings and its two), 4.2, 4.3 (the page, the back arrow), 4.5, 4.6, 4.8, Words (Account menu); CHANGELOG. **Checked** on the stand-in Studio in Chromium: at phone width the page (Details, Measurements), back to the list, the menu's Settings line, the Settings box, Measurements every changed to 3 (its line said \"3 weeks old\") and back to 5; on a desktop the page full width on Progress photos; no page errors. **Untested**: the manual's pictures 04 to 06 (Glenn's `npm run screenshots`).
- **A client opens in a dialog with tabs; Measurements due on the list** (19 Oct 2026; Glenn: "I think each client item on client tab, when clicked, should open its own dialog containing all the content sections in its own tab in a tab band (details & limitations, measurements, progress pictures, fitness tests). The description text on each client item should just show last session and if a measurement is due (about every 5 weeks, this should be a setting on the profile settings)"). Build 1.0.71. Not from Next up. **Copied from Studio**: its client dialog (`src/tabs/ClientsTab.jsx`, `ClientDetailDialog`): the person at the top, then a tab band (its `TabbedCard` with `SegRow`), each tab one part of their record. The band here is Coach's own segmented row, the list's Active · Archived, rather than Studio's sliding lilac pills, in Coach's colours. **The dialog** (`ClientDialog` in `src/tabs/ClientsTab.jsx`): a portal over the app (z-index 50, as Coach's Accessibility and Notifications dialogs), a bottom sheet on a phone and centred from sm, one fixed height (min(88dvh, 820px)) so it doesn't jump between tabs (it did, in the first screenshots), the content scrolling under the band; the client's face (48), name, and pronouns, last session and Archived under it; Close (X), a tap outside, or Esc. Focus goes into the dialog once as it opens: first with autoFocus on Close, which drew its focus ring at once, then with a ref callback, which would have pulled focus back on every redraw (out of a form being typed in), so a ref and an effect run once. Tabs: **Details & limitations** (email, phone, birthday, client since, last session, next booked, shared; Limitations; Edit details and Archive), **Measurements**, **Progress photos**, **Fitness tests**; on a phone **Details**, **Measurements**, **Photos**, **Tests** (text-xs, each as wide as its word). Measurements, ProgressPhotos and FitnessTests take `inTab`: no heading or rule of their own, since the tab names them. Edit details and Archive close the dialog (the form and the \"archived\" line are on the page behind). Today's link to a client opens the dialog. **The list's line**: the last session (unchanged words) and, when due, \"· Measurements due\" in the accent colour: never measured, or the last set at least the setting's weeks ago; never for an archived client, never when Off. The chevron is now a right arrow. **The setting**: `measure_every` in `coach_trainer_settings` (`server/trainer-settings.js`: `measureEveryOf`, `setMeasureEvery`, 0 to 12, 0 off, 5 until set), on `/api/my-settings` with the units; **Measurements every** in the account menu under Units, a select of 1 week to 12 weeks and Off. `src/hooks/useUnits.js` now keeps all the trainer's settings (`useMySettings`), `useUnits` on top of it, so the list redraws when the setting changes. **Server**: `myClients` adds each client's `lastMeasuredOn` (one GROUP BY over `coach_measurements` for the list); the Measurements tab tells the list to load again (`onChanged` → `refresh`) when a set is added, changed or deleted, so the line updates. MANUAL 3.5 (Measurements every), 4.2 (Measurements due), 4.3 (the dialog and its tabs, closing it), 4.5 and 4.6 (Archive and Edit details close it), 4.7 to 4.10 (each opens from its tab), Words; CHANGELOG; `scripts/screenshots.mjs` waits for the dialog for 06-client-details. **Checked** on the stand-in Studio: the setting at the API (13 refused, 8 and 5 kept); `lastMeasuredOn` on the list; in Chromium at phone width, the list (Jordan, never measured, and Sam, last measured Aug 1, \"Measurements due\"; Avery, measured Oct 18, not), each tab, Esc closing, a measurement added to Sam from his Measurements tab taking \"Measurements due\" off his line, the account menu's Measurements every; a desktop dialog on Progress photos; no page errors. **Untested**: the manual's pictures 04 to 06 are older than this (they come from Studio's fixture on Glenn's Mac, `npm run screenshots`; not retaken in the cloud); sign-in against the fixture.
- **Progress photos, guided** (19 Oct 2026; Glenn: "Part of the measurements, let's add \"progress photos\" as well. Pictures from front, sides and back side. Is there a way we can help guide to create similar pictures?"). Build 1.0.70. Not from Next up. **Glenn's decisions** (one at a time): the guidance, all four offered ("Ghost of last photo, Outline and level, Checklist and steps, Compare afterwards"); who sees them, "Trainers, with a client opt-in" (every trainer of the client, once one of them has recorded the client's agreement); the id tag, "pph"; Messages, "Yes, compare view" (one day, or two compared, sent as a copy). **Copied from Studio**: its in-page camera (`public/JoinPage.jsx`, `PhotoPart`, and the kiosk's `Register.jsx`): getUserMedia drawn in the page, a picture chosen instead where there is no camera, `createImageBitmap(..., { imageOrientation: \"from-image\" })` for a chosen one. Differences: the back camera first (a trainer holds the phone), a switch to the front one, never mirrored (left stays left in every photo), and 3:4 upright (1200 by 1600 JPEG at 0.82) rather than Studio's square. Studio has no progress photos. **The guidance** (`src/clients/PhotoSession.jsx`): a checklist (`CHECKLIST` in `src/lib/progress-photos.js`: same spot, plain wall and even light, about 3 m / 10 ft at hip height, same fitted clothes, standing tall with arms a little out, same time of day), then Front, Left side, Right side, Back (`ANGLES`), each with: last set's photo of that angle at 35% over the live view (**Last time**, on by default, to toggle); dashed lines for the top of the head and the feet, with a figure facing or side on (an SVG in the photo's own 300 by 400); a level from `deviceorientation` (beta 90 and gamma 0 upright, 4 degrees either way; it says which way to tilt, \"Level\" when right; iOS asks permission, so Start requests it on the tap; nothing shows on a computer); a 10-second count; Take it again or Use it, next; Skip; Back; then all four together to retake any, the day and a note, Save. The photo is cropped from the middle of the camera's frame exactly as the view shows it (object-fit cover in a 3:4 box), so the ghost and the new photo line up. **What turned out differently**: the camera screen first opened inside the page and Coach's own top and bottom bars covered its title and shutter: the page's main area is its own layer (`z-[1]` in Shell.jsx), so a fixed child can't rise above the bars; it is now in a portal on the body at z-index 60. The review's Take again was first an underlined button, which check-ui refused (links are accent words after an icon); it is a small outlined button. The compare panel's date pickers were cut off side by side on a phone; they stack there now. **Server** (`server/progress-photos.js`, new): table `coach_progress_photos` (id pph, client, trainer and name, day, the angles taken, note) and `coach_photo_consent` (one row per client: who recorded it and when); the pictures are files, `progress/<id>-<angle>.jpg` in the files folder, never in the database. A set is sent as JPEG data URIs in one request (its own JSON limit, 18 MB, for that one route), each checked to be a JPEG (data URI, FF D8 FF) of at most 3 MB; at least one angle; a day not still to come; no agreement, refused (\"Record that they agreed to progress photos first.\"). Pictures are shown through links signed for an hour or two (HMAC on the client link's secret, or a key made at start), rounded to the hour so the browser's cached copy is used, handed out only with the list, which only the client's trainers get: so each picture isn't another question to Studio about the client's trainers. Only the trainer who took a set may delete it (\"not_yours\"). \"… no longer agrees\", open to any of their trainers, deletes every set (files too) and the agreement; copies already sent in messages stay. A Coach account's client moved to Studio, and a linked Coach account, re-key both tables. **Messages** (`server/messages.js` `photosAttachment`, kind `photos`): one set or two (earlier first), the pictures copied into `messages/<att>.<n>.<angle>.jpg`; the trainer reads them at `/api/attachments/<att>/photo/<n>/<angle>`, the client link hands out signed `/api/attachment-photo/<att>.<n>.<angle>` links. The paperclip's **Progress photos** lists the days; with more than one, *Compare … with…* offers **Just this day** or another day. The card shows a front photo of each day; it opens `PrintPhotos` (`src/clients/PrintPhotos.jsx`): one day's four, or the comparison with **Every angle** below, side by side, which is what prints. **Page**: `src/clients/ProgressPhotos.jsx` (the section under Measurements: the agreement, the latest set's four thumbnails, Earlier photos, Compare two days with Earlier and Later pickers, Take progress photos, … no longer agrees), `src/clients/PhotoCompare.jsx` (angle chips, Side by side or Slider, the earlier on the left). MANUAL: new 4.9, Fitness tests renumbered 4.10 (contents, chapter 7's intro and Words updated), 7.3's Progress photos, Words; CHANGELOG. **Checked** in Chromium at phone width with a fake camera playing a drawn figure (`--use-file-for-fake-video-capture`), two sets: the agreement box, the checklist, the front with the level saying \"Tilt the top of the phone toward you\" (a dispatched deviceorientation of beta 81), the second set with the first set's wider figure faint behind the slimmer one, the review, the section, Compare side by side and with the slider, the paperclip's compare step, the message card and the sent page (10 of 10 pictures loaded); no page errors. At the API: no agreement refused; a non-JPEG and an empty set refused; a future day refused; the signed link loads with no session, a changed signature or another angle with the same signature doesn't; another trainer (Tess) sees the set but can't delete it; withdrawing deleted Sam's two files and kept the eight copied into messages; the client link's signed link to a sent photo loads. **Untested**: a real phone's camera, its level and iOS's motion permission (a fake camera and a dispatched event only); the shutter's timing on a slow phone; Studio's /me showing sent photos (not built).
- **Client photos from Studio, and the trainer's own** (19 Oct 2026; Glenn: "Are we able to sync profile pictures of clients from studio?", then "Yes"). Build 1.0.69. Not from Next up. **What Studio already had** (read in its code, no change to Studio): its `/api/clients` gives each client `photoUrl: photoLink("client", id, photo_url)` (`server/people.js`), a link `/api/photos/client/<id>?v=<hash of the picture>` (`server/photos.js`); its `GET /api/photos/:kind/:id` (`server/index.js`) answers only a signed-in session, a client's face only to someone who may see the client (`canEditClient`, or front-desk staff for a member) and as a 404 to anyone else, and caches "private, max-age=31536000, immutable" with an ETag, since a new picture comes with a new link. Its `/auth/me` gives the trainer's own `photoUrl` the same way. **Why it didn't show**: those links are relative to Studio, so in Coach they asked Coach's own `/api/photos/…`, which the relay refused (not in `RELAYED`) with a JSON 404; the account menu's `Avatar` then fell back to initials. So the trainer's own photo had never shown in Coach either. **How**: a route at the same address in Coach (`app.get("/api/photos/:kind/:id")`, before the relay) fetches the picture from Studio with the trainer's Studio session cookie, passing If-None-Match and the ?v=, and sends it with Studio's caching (304 passed through; anything not an image, any refusal or failure answered as a plain 404, so a missing picture falls back to initials). Only kinds trainer and client and ids of letters, digits, _ and - are asked for; with no Studio session (a Coach account) it answers 404 without asking. Who may see whose face is left to Studio's own rule rather than checked again in Coach, which would cost a client-list call per picture. `studioShape` now keeps `photoUrl`; `/api/messages` adds each conversation's client's `photoUrl`, and `/api/messages/:client` the client's. On screen, `src/clients/Face.jsx` (new) shows the photo round at the disc's size, lazily loaded, and the screen's own initials disc when there is none or it fails: the Clients list (`ClientsTab.jsx`), and in Messages the conversations list, the New message list and the conversation's header (`MessagesTab.jsx`, `Initials`). Today's rows have no initials or faces, so none were added there. Coach accounts' clients (kept in Coach) have no photos and keep their initials. MANUAL 3.1 (the corner), 4.2 (each client's line: their photo, or initials; photos are changed in Studio), 7.1; CHANGELOG. **Checked** against the session's stand-in Studio, given portraits for Avery, Sam and the trainer and none for Jordan: the photo route 200 image/png with the immutable caching, 304 on If-None-Match, 404 for no photo, signed out, a kind not trainer or client and an id with ../ in it; the client list and conversations carrying the links; in Chromium at phone width, the faces on the Clients list (Jordan's initials kept), the account menu's corner, Messages' list, New message and the conversation header; no page errors. **Untested**: against the real Studio (its permission check on a client's photo was read, not run); a trainer seeing a colleague's client's photo is refused by Studio, not by Coach.
- **Progress charts for measurements and fitness tests** (18 Oct 2026; Glenn, asked "What's next?", chose "Go with 2" from: Studio's client inbox, progress charts, 1RM in programs, Billy reading the numbers, a first test run). Build 1.0.68 (first committed as 1.0.67; renumbered when merged with the 1.0.67 build bump made on Glenn's Mac, so the two don't share a number). Not from Next up (it was empty). **Copied from Studio**: its Events card's chart (`src/components/EventsChart.jsx` in Studio, on the Business tab): drawn as SVG polylines and gridlines rather than with a chart library (its own comment: a library for a line chart is a large dependency that brings its own palette), ticks on numbers people count in, the read-out line above the chart that opens on the latest point, and a real button over each point (keyboard focus, a screen reader's label, pressable on a phone) rather than hover. **Differences from Studio's**: the days are spaced by time, not evenly, since sets are taken weeks apart; the gridlines sit around the values, not from zero (`niceRange`: about four steps of 1, 2, 2.5 or 5 × a power of ten), or a weight would be a flat line; each point's button reaches halfway to its neighbours; the axis names only the first and last days and the one being read. **Colour** (the dataviz checklist): one line in `--accent` (Cerulean in light, Sky in dark); the palette validator passes its contrast on both surfaces (its dark lightness-band FAIL is a check for categorical sets of hues and doesn't apply to one line). A second line (blood pressure's bottom number) is dashed with hollow points and both are named at their ends, so colour never tells them apart; no legend needed for one line, the chip names it. Up and down are drawn without good or bad. **Where**: `src/clients/Trend.jsx` (new; `Trend`, `niceRange`; `.cx-chart-hit` in `src/index.css` shows focus), kept no wider than 520 px, since drawn to scale a desktop-wide chart only made its lettering huge (seen in the first desktop screenshot). Measurements (`src/clients/Measurements.jsx`): **Show progress** / **Hide progress** beside Earlier measurements whenever there is more than one set, opening chips of the measurements taken on two days or more (Weight first, in the sets' order, Waist to hip after Hips, Blood pressure last as one chart of both numbers) and the chart; with none on two days, "A chart needs measurements taken on two days or more." Several sets on one day are merged, the later one winning for what it has and the earlier keeping what the later left empty (my first version let a later set's empty fields wipe the earlier's). Fitness tests (`src/clients/FitnessTests.jsx`, `TestTrend`): opening Earlier results shows the chart of that series above them, in the trainer's units, a hold in minutes and seconds, RSI to two places. MANUAL 4.8 (Seeing progress) and 4.9, CHANGELOG. **Checked** in Chromium at phone width, in dark mode and on a desktop, with history added for Avery (weight Jul 20 to Oct 18, blood pressure, squat 1RM, plank): the weight chart reading "Oct 18, 2026: 183.2 lb", tapping the first blood pressure point reading "Jul 20, 2026: Top 128 mmHg · Bottom 84 mmHg", waist to hip, the squat 1RM and the plank (ticks 0:40 to 2:00); no page errors. **Untested**: sign-in against Studio's fixture (cloud session); a screen reader reading the point buttons (their labels were set, not heard).
- **Strength tests: 1RM, jumps, holds and velocity loss** (18 Oct 2026; Glenn: "After this, let's add strength tests, here's the website printed."). Build 1.0.66. Not from Next up; straight after build 1.0.65. **The source**: Glenn printed GymAware's "Muscular strength tests to track fitness progress" by Loek Vossen (gymaware.com, 30 pages). It lists fifteen tests (1RM, muscular endurance, Dynamic Strength Index, Reactive Strength Index, drop jump, vertical jump, countermovement jump, rate of force development, power, bar speed, force- and load-velocity profiling, muscular profiling, bar path, muscle recovery), gives **no ratings tables** for any of them, and most need a bar-speed sensor (GymAware RS or FLEX: the article is theirs). Studio has no strength tests to copy (searched for 1RM, one-rep, strength test, vertical jump). **Glenn's decisions** (asked one at a time): which tests, "1RM, Jumps, Muscular endurance" (not the sensor-only power, bar speed, DSI and recovery tests); the 1RM from a lighter set, "Brzycki, up to 10 reps" (1RM = weight × 36 ÷ (37 − reps); the article's own way is two bar speeds on a load-velocity line, which needs a sensor); where, "One section, two groups": the Fitness tests section with **Heart and lungs** and **Strength** headings, in the same table `coach_fitness_tests` (no new id tag; `kind` is VARCHAR(16), `data` JSON). Muscular endurance was offered as wall sit or plank holds, plus velocity loss with a sensor (the article's own way), so both were built. **The tests** (`src/lib/fitness-tests.js`): `onerm` (an exercise from Coach IQ's library, `method` tested or estimated, the weight, the reps 1–10, an optional body weight shown as "1.38 × body weight"; result in kg to two places), `jump` (style Hands on hips or Arm swing, height, optional tool Wall reach, Jump mat, Phone app, Sensor), `rsi` (height, ground contact 80–1500 ms, optional box; RSI = height m ÷ contact s, to two places), `hold` (Wall sit, Plank, Side plank left or right; 5 s to 60 min; "1:30" or bare seconds "45"), `vloss` (exercise, % of 1RM 20–100, reps 2–30, loss 0–100%, optional weight). Weights and heights are typed in the trainer's units and kept in metric through `fromShown`, as measurements are (new measure-like objects `LIFT` 1–500 kg, `HEIGHT` 2–150 cm, `BOX` 10–120 cm). The how-to texts paraphrase the article; the hold's and jump's tips are Coach's own (compare like with like). The strength forms' reminder is the article's bar-path point ("Only good form counts…") rather than Verywell's overtraining line. **Compared like with like**: `seriesOf(t)` (kind plus exercise, jump style or hold) decides which results are compared and grouped, so a bench press 1RM is never compared with a squat's; `titleOf` names them ("1RM · Barbell back squat", "Hold · Plank", "Vertical jump · Hands on hips"). `describe(t, units)` and `changeOf(t, before, units)` now take the trainer's units ("+15 lb", "+1.25 in", "+0:27"; velocity loss in points). The section lists one block per series in the groups' order with a heading where the group changes; the Which test? list is grouped too. **Files**: `src/lib/fitness-tests.js` (TESTS gains five kinds; TEST_GROUPS, NEEDS_WHO (step and rockport only), JUMP_STYLES, JUMP_TOOLS, HOLDS, MAX_REPS, LIFT, HEIGHT, BOX, brzycki, rsiOf, seriesOf, titleOf), `server/fitness-tests.js` (`strength()` checks and works out each, the exercise looked up by id in the library with its name kept), `server/index.js` (the attachment's previous result is the same series; the trainer's units are kept on the copy), `server/messages.js` (units on the copy), `src/clients/FitnessTests.jsx` (the forms: the library search reused from My exercises, `LibraryPicker` now exported from `src/tabs/ExercisesTab.jsx`, with Change; a live "1RM about 192.4 lb" as the set is typed; body weight filled from the latest measurements), `src/clients/PrintTest.jsx` (titled by `titleOf`, units from the copy, Details only where there are some), `src/tabs/MessagesTab.jsx` (names and cards by `titleOf`, units). MANUAL 4.9 (the two groups, each strength test, the steps, the 10-rep message), Words (1RM, RSI, Fitness test), CHANGELOG. **Checked** at the API on the stand-in Studio: Brzycki 225 lb × 5 → 253.1 lb (114.82 kg), 155 × 8 → 192.4; 12 reps refused with its message; an exercise not in the library, a weight of 5000, a jump with no style, 20 ms on the ground, a hold of "abc" and a velocity loss of 180 all refused; RSI 12 in in 240 ms → 1.27; a plank of "75" kept as 1:15. In Chromium at phone width and on a desktop: the section with both headings and changes ("+15 lb since Sep 20, 2026", "+0:27"), the grouped Which test? list, the 1RM form with the exercise picked, body weight 183.2 filled in and the live estimate, the hold and drop jump forms, the attach menu, the message card "1RM · Barbell back squat" and the printed sheet; no page errors. **What turned out differently**: my first screenshot script clicked the picker's X instead of an exercise (the clients list is itself a list, so "li button" matched outside the picker), which looked like the form closing on a pick; a test-script fault, not the app's. **Untested**: sign-in against Studio's fixture (cloud session); another trainer's strength result (the same not_yours path as the heart and lungs tests, which was checked); Billy doesn't read tests; no chart over time; no strength ratings, since the article has none.
- **Fitness tests: the step test, the Rockport walk and VO2 max** (18 Oct 2026; Glenn: "Now let's add other measurements but now in tests, let's first read this page for cardiovascular fitness test: https://www.verywellfit.com/cardiovascular-fitness-1230820 and what you can up with to support and check this", then "Let's do it"). Build 1.0.65. Not from Next up; straight after build 1.0.64. **The source**: verywellfit.com was refused from the cloud session (the environment's network policy, and the site blocks crawlers), so Glenn printed the page to a PDF: Paige Waehner, CPT, "Cardiovascular Fitness: How Do You Test It?", updated 22 May 2024. It describes the 3-minute step test (with ratings tables by age and sex), the Rockport 1-mile walk (pointing to "a Rockport 1-mile walk calculator" for VO2 max, with no formula), lab VO2 max tests (graded exercise test, Bruce protocol) and watches such as a Garmin reporting VO2 max, and warns of overtraining. Studio has no fitness tests to copy; the section copies Coach's own Measurements (4.8) for its look, its inline delete confirmation (Limitations'), who-may-change rules and its attachment and print. **Glenn's decisions** (asked one at a time): which tests, "All three"; the Rockport VO2 max, "The original study's formula" (Kline et al., 1987: 132.853 − 0.0769 × weight in lb − 0.3877 × age + 6.315 × sex (1 male) − 3.2649 × minutes − 0.1565 × heart rate, to one decimal); the step tables' gaps and one misprint, "Fill gaps down, fix misprint"; the id tag, "tst". VO2 max is shown as a number with no rating, the article giving none. **The step tables** (`STEP_TABLE` in `src/lib/fitness-tests.js`) are the article's ranges transcribed per sex and age band (18–25, 26–35, 36–45, 46–55, 56–65, 65+) and checked against the PDF. Each band's top is what counts: a heart rate above one rating's top and up to the next one's is in the next (women 18–25 Excellent 52–81, Good 85–93, so 82–84 is Good). Above Very poor's top is still Very poor, below Excellent's bottom still Excellent; under 18 is not rated ("Not rated: the article's tables start at 18"). The misprint: men 46–55 Good printed "97–93", read as 83–94 (between Excellent's 82 and Above average's 95). **Files**: `src/lib/fitness-tests.js` (new, shared by page and server, pure: `TESTS` with each test's label, short name, how-to and tip; `VO2_SOURCES` Lab or gym test, Garmin, Apple Watch, Fitbit, Other watch or app; `stepRating`; `rockportVo2`; `clockOf`/`secondsOf` for "14:30"; `ageOn(birthday, day)`; `sexOf(gender)`, which reads only plain words such as F, female, woman, M, male, man and otherwise asks; `describe`; `changeOf`, the step test's falling heart rate shown as "−11 bpm"); `server/fitness-tests.js` (new: table `coach_fitness_tests`, id `tst`, with client, trainer and name, kind, day, age, sex, data JSON, result, rating, rated ages, note; `check` validates and works out the result: age 5–110 and a table required for the step test and the walk ("Choose which table to use: women's or men's."), step heart rate 40–220, walk time 7:00–40:00 and heart rate 60–220, weight in the trainer's units through `fromShown` and required ("Fill in their weight: the formula needs it."), VO2 max 10–95 with its source required, a day not still to come); `server/index.js` (GET/POST `/api/clients/:client/tests`, PUT/DELETE `/api/tests/:id`, each answering `{ tests, units }`; only the trainer who recorded a result may change or delete it, "not_yours"; POST `/api/attachments/test` with `{ testId }`, its previous result the same test from an earlier day); `server/messages.js` (`testAttachment`, kind `test`, a copy made at attach time); `server/ids.js` (`fitnessTest: "tst"`); `server/db.js` (the schema); `server/coach-clients.js` and `server/accounts.js` (a moved client's and a linked account's results are re-keyed, as measurements are); `src/clients/FitnessTests.jsx` (new: the section under Measurements, HeartPulse icon, latest result of each test with "Earlier results (n)", "Add a test result" → "Which test?" → the form with the how-to in Coach IQ's card colours, Day of the test, Age on the day from the birthday, Table Women/Men from the gender, the test's fields, the Rockport weight from the latest measurements, a note and the article's overtraining line; a row is a render function, not an inner component, so the form isn't remounted on each keystroke); `src/clients/PrintTest.jsx` (new: the printed sheet with Result, Rating, Rated, "Since <date>" with what it was, how the test is done and the note); `src/programs/PrintProgram.jsx` (the sent-attachment route opens kind `test` as `PrintTest`); `src/tabs/MessagesTab.jsx` ("Fitness test" in the paperclip menu, "…'s fitness tests" list, "No fitness tests for … yet. Add them on the Clients page.", the card "Step test · 18 Oct" with "97 bpm · Above average"); `src/tabs/ClientsTab.jsx`. MANUAL.md: new 4.9, 7.3's **Fitness test**, chapter 7's intro, and Fitness test and VO2 max in Words; CHANGELOG. **Checked**: in node, the gap (women 18–25, 83 → Good), the misprint (men 46–55: 83 and 94 Good, 95 Above average), under 18 → not rated, Rockport man 40, 180 lb, 14:00, 140 bpm → 42.2 and woman 35, 140 lb, 15:30, 150 bpm → 34.4. At the API on the session's stand-in Studio: a missing table, a heart rate of 400, a mile in 3:00 and a VO2 max with no source all refused with their messages; a step test of 97 for a woman of 34 → Above average (26–35), 108 → Average, Rockport results 32.7 and 28.8, a Garmin 38.5; another trainer's result can't be changed. In the session's Chromium at phone width: the section ("3-minute step test | Oct 18, 2026 · by you | 97 bpm | Above average | Rated for women aged 26–35 · −11 bpm since Sep 20, 2026"), the Rockport form with weight 183.2 and age 34 filled in, the attach menu, the message card and the printed sheet ("−11 bpm (was Average)"), with no page errors. **Untested**: sign-in end to end against Studio's fixture (a cloud session has only this repository); Billy doesn't read fitness tests yet; there is no chart of results over time; the client's own view in Studio's /me inbox is not built (a Studio session); `sexOf` guesses the table only from plain words, so any other gender asks the trainer to choose.
- **Measurements: shoulders, waist to hip, resting heart rate and blood pressure** (18 Oct 2026; Glenn: "Ahh shoulder to the measurements to, and waist to hip ratio, heart rate (optional), blood pressure (optional)"). Build 1.0.64. Not from Next up; straight after build 1.0.63. **Added** to `src/lib/measures.js`: Shoulders (a length, 60–200 cm, after Neck), Resting heart rate (kind `rate`, bpm, 25–220) and Blood pressure as a pair (kind `pressure`, mmHg: top/systolic 60–260, bottom/diastolic 30–160); bpm and mmHg are the same in either units and kept and shown whole. Every measure is optional, as before. Columns `shoulders`, `heart_rate`, `bp_sys`, `bp_dia` added to `coach_measurements` through `COLUMNS` (`server/db.js`), so an existing table gains them. `check` (`server/measurements.js`) also asks for both blood pressure numbers or neither ("Fill in both blood pressure numbers, or neither.") and the top the higher ("Blood pressure's top number is the higher one. Check them and try again."). **Waist to hip** is never typed: `waistToHip` divides the waist by the hips (both kept in cm, so the same in either units) to two places wherever both were taken. **One way of showing a set** now: `rowsOf(values, previous, units)` gives the rows in order, the ratio after Hips and blood pressure as one row ("121/79 mmHg", its change "−7/−5 mmHg"), each with its change since the set before; the client's details (`Measurements.jsx`), a message's card (`MessagesTab.jsx`) and the printed sheet (`PrintMeasurements.jsx`) all use it rather than three copies. The form's pairs are now any run of measures with a `pair` and a `side` word (Left and Right; Top (systolic) and Bottom (diastolic)), laid out in `MEASURES`' order: Weight to Hips two to a row, Arm, Thigh and Calf, Resting heart rate, then Blood pressure. **What turned out differently**: the test data had two sets on one day and the newest was compared with one taken minutes before ("changes since Oct 18, 2026"); the set a change counts from is now the newest taken on an earlier day (`previousOf`), on the client's details and in an attached set. **Tested** against the stand-in Studio at the API (one blood pressure number, the numbers upside down and a heart rate of 600 refused; a set with all four new ones kept and shown with the ratio 0.87 and its change −0.03, heart rate −6 bpm and blood pressure −7/−5 mmHg) and in Chromium at phone width (the section, the form's new boxes, and the printed sheet); no page errors. MANUAL 4.8 and Words, and CHANGELOG, updated. Files: `src/lib/measures.js`, `server/measurements.js`, `server/db.js`, `server/index.js`, `src/clients/Measurements.jsx`, `src/clients/PrintMeasurements.jsx`, `src/tabs/MessagesTab.jsx`, MANUAL.md, CHANGELOG.md.

- **Measurements: a client's body measurements, kept, compared and sent in Messages** (18 Oct 2026; Glenn: "Go with 2", after "What's next?" offered measurements as the attachment he had said was coming). Build 1.0.63. Not from Next up. **Studio first**: Studio has no body measurements (a search of its server and src: only unrelated words), so this was designed here, in the shape of Coach's limitations. **Decisions, asked one at a time**: (1) which: offered the usual set (recommended), the usual set left and right, or just weight and body fat; Glenn chose **"Usual set, left and right"**: weight, body fat %, neck, chest, waist, hips, and arm, thigh and calf each left and right, plus a note, each optional. (2) the id tag: offered msr (recommended) or bdy; Glenn chose **msr**. (3) who sees them: offered all the client's trainers, as limitations (recommended), or only the one who took them, as programs; Glenn chose **all the client's trainers**, changed and deleted only by the trainer who took a set. **Shared rules** (`src/lib/measures.js`, used by the page and the server, as units.js is): the twelve measures with their words, kind (mass, percent, length) and a person's plausible range in metric; kept in kg and cm to two decimal places, shown in the trainer's units (Units in the account menu): lb to a tenth, inches to the nearest quarter as a tape reads them, metric and % to a tenth. **What turned out differently**: the first build stored to one decimal of a centimetre or kilogram, so 14.25 in came back as 14.3 and 186.4 lb as 186.3; two decimals made what was typed come back as typed, and a set typed in centimetres then read as 36.81 in until inches were shown to the nearest quarter (36.75). **Server** (`server/measurements.js`): table `coach_measurements` (one row per day taken; weight, body_fat, neck, chest, waist, hips, arm_l, arm_r, thigh_l, thigh_r, calf_l, calf_r as REAL, note, the trainer and their name), `check` (a day that has been and not before 1990, at least one value, each a number inside its range in the trainer's words, "Weight of 1800 doesn't look right. Check it and try again."), add, update and remove for the trainer who took the set ("Only the trainer who took them can change them." otherwise). Routes `GET`/`POST /api/clients/:client/measurements` (the client must be on the trainer's list, as limitations), `PUT`/`DELETE /api/measurements/:id`, each answering the list newest first with the trainer's units. A Coach account's client moved into Studio takes its measurements to Studio's id (`coach-clients.moved`), and a linked Coach account's sets become the Studio user's (`accounts.link`). **Page**: `src/clients/Measurements.jsx`, under Limitations on a client's details and laid out as they are: the latest set ("Latest: Oct 18, 2026", who took it, "changes since …"), each value with its change since the set before in grey (up or down is shown as a fact, not as good or bad), one column on a phone and two from `sm` (two on a phone cut "Arm, right" short), the note, Earlier measurements (n) to open the rest, Add measurements opening a form (Taken on, today by default; Weight, Body fat, Neck, Chest, Waist, Hips; Arm, Thigh and Calf each Left and Right; Note; each box with its unit), the pencil and bin on the trainer's own sets, and Limitations' red inline confirmation for a delete. **In Messages**: the paperclip's Measurements, until now Coming soon, lists the client's sets by date and who took them ("No measurements for … yet. Add them on the Clients page." with none); a set is attached as a copy (`messages.measurementsAttachment`, kind `measurements`, with the set before it for the changes and the trainer's units), shown in the thread as a card "Measurements · Oct 18" with the first three values, and opening `/print/sent/<att>` as a sheet of its own (`src/clients/PrintMeasurements.jsx`, through PrintProgram's sent route): each measurement, its value and the change since the set before, black on white, ready to print. Studio's client page will get the same copy through the client link. **Tested** against the stand-in Studio, with Glenn (Imperial) and Tess (Metric) on one client: at the API (an empty set, a future day and a slip refused; pounds and inches kept as kilograms and centimetres and back again exactly; another trainer's set seen but not changed or deleted; an attachment carrying the set before it); in Chromium at phone width (the section with sets by two trainers and their changes, the form, a new set saved in inches and pounds, the attach menu, the card in a thread, and the printed sheet at 800 wide); no page errors. **Not done**: Billy doesn't read measurements yet; no chart of a measurement over time; Studio's client page doesn't show them until its inbox is built. Files: `src/lib/measures.js`, `server/measurements.js`, `src/clients/Measurements.jsx`, `src/clients/PrintMeasurements.jsx` (new), `server/index.js`, `server/db.js`, `server/ids.js` (msr), `server/messages.js`, `server/coach-clients.js`, `server/accounts.js`, `src/tabs/ClientsTab.jsx`, `src/tabs/MessagesTab.jsx`, `src/programs/PrintProgram.jsx`, MANUAL.md (4.8 new, 7 and 7.3, Words), CHANGELOG.md.

- **Notifications on a phone or computer, Studio's web push** (18 Oct 2026; Glenn: "Enable in-app push notifications here, put in the profile settings somewhere for now"). Build 1.0.62. Not from Next up. **Studio first**: its `server/push.js`, `public/push-sw.js`, `src/components/PushNotifications.jsx` and the five `/api/push` routes (main). Copied: VAPID keys from the environment and off without them (no row on screen either); the endpoint checked against the push services' own hosts before it is stored (Google's FCM, Mozilla, Apple, Windows), with `PUSH_FAKE_ORIGIN` for a fake one in tests; per-device subscriptions with `kinds`; subscribe, look up, turn off (letting the browser's own subscription go only when nobody else on it still wants it), and Send a test; `deliver` encrypting and signing with `web-push` (3.6.7, Studio's version, now a dependency) and posting itself with a 10-second timeout, a 24-hour TTL and the tag as the topic; a 404 or 410 deleting the row, anything else counted; `MESSAGES_OFF` stopping every push; the service worker doing nothing but notifications (no fetch, no cache), registered only when On is tapped, a tap bringing an open window forward and telling it where to go (`push-open`) or opening one; the dialog's words ("Notifications weren't allowed, so nothing changed.", "Sent. It should arrive in a few seconds.", the iPhone Home Screen and blocked-in-settings notes, "Messages are switched off on this server…"), the browser's own Allow box only after On is tapped, never on load. **Coach's**: one kind, `client_message`, "Messages from clients — When a client writes to you in Messages: who, and the start of what they wrote." It is pushed from the client link's reply route (`POST /api/client-link/conversations/:id/messages`) to the conversation's trainer: the client's name as the title, the first 140 characters as the body, `/?open=messages&client=<id>` as the address, `msg-<conversation>` as the tag so a run of messages is one entry. A Coach account has no clients who can write yet, so it is offered nothing (`kindsFor`) and has no menu line. Table `coach_push_subscriptions` keyed by the endpoint's hash and the trainer together, so a row needs no id and no new tag (Studio's has an id, `psh`). "The profile settings" is the account menu (Coach has no Profile tab): a **Notifications** line under Accessibility, "On for this device" / "Off on this device", opening `src/chrome/NotificationsDialog.jsx` in Coach's switch rather than Studio's chips, with the one kind written out under it (Studio shows a single kind's detail and ticks for several, kept for later kinds). **Added beyond Studio**: the browser's request to its push service is given up after 20 seconds with "This device couldn't reach its notification service. Check the connection and try again.", because in this sandbox it never answered and the button spun for good. `Shell.jsx` opens Messages on the client named in the address (from scratch, read once and tidied off the address bar), or on a `push-open` message from the worker, starting the Messages tab again so it lands on that conversation. `messagesOff` is now exported from `server/email.js`. **Tested** with a pair of VAPID keys made for the test and a fake push service on this machine: at the API (an address that isn't a push service's refused; subscribe, an unknown kind refused, look up, Send a test, off; a client's reply through the client link pushed, and the fake service's copy decrypted with the subscription's keys to `{"title":"Avery Stone","body":"Running 10 minutes late today, sorry! Traffic on the bridge.","url":"/?open=messages&client=c1","tag":"msg-…"}`; a Coach account offered nothing), and in Chromium at phone width (the menu line, the dialog Off, then On, Send a test arriving at the fake service, the line saying On, then Off; `/?open=messages&client=c1` opening Avery's conversation). The test Chromium can't reach Google's push service from the sandbox, so its subscription was a stand-in pointing at the fake service: the browser's own subscribe, a real phone's notification and its tap were not seen. **Glenn's to do** on the host: set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (`npx web-push generate-vapid-keys`) and, if `APP_ORIGIN` isn't https, `VAPID_SUBJECT`; on the iPhone, Coach from the Home Screen. Files: `server/push.js`, `public/push-sw.js`, `src/chrome/NotificationsDialog.jsx` (new), `server/index.js`, `server/db.js`, `server/email.js`, `src/chrome/AccountMenu.jsx`, `src/Shell.jsx`, `package.json`, `package-lock.json`, MANUAL.md (3.5's Notifications, 7.1), README.md (Notifications), CHANGELOG.md.

- **Home's band fades into the page, under the cards** (18 Oct 2026; Glenn, with a screenshot of Home in dark: "That is not a gradient.. that's a sharp border", then "Can you put the today contents on top of that gradient band. Otherwise, frost the panels so you can see them"). Build 1.0.61. Not from Next up. Build 1.0.60 shaded the band left to right but it still stopped in a hard line where the page began, half way down the Today card. Now it runs on down behind the first card and fades out: `.cx-band` (`src/index.css`) masks it from solid at 45% of its height to clear at its foot, so it melts into the page and the drifting hexagons, with no edge; its bottom padding went from `pb-16` to `pb-32`, and the cards' pull-up from `-mt-10` to `-mt-[6.5rem]`, so as much band shows below the greeting as before. **What went wrong first**: a mask makes the band a layer of its own, which drew it over the cards that come after it, washing the Today card out (the screenshot that brought the second message); the cards' column is now `relative`, which puts it back on top. That answered "put the today contents on top", so frosting the cards wasn't needed. **Tested** in Chromium against the stand-in: Home at phone width in Default light and dark and the four themes, and at 1280 wide: cards solid over the band, the band fading with no line; no page errors. MANUAL 3.4 says it fades into the page. Files: `src/tabs/HomeTab.jsx`, `src/index.css`, MANUAL.md.

- **Home's band as a gradient you can see** (18 Oct 2026; Glenn: "Can you make the top colored header on the home tab gradient?"). Build 1.0.60. Not from Next up. It was already a gradient, at 150° from #007BA7 to #0B4F6E, two cerulean shades too close to read as one. **Studio first**: Studio's Today has no colored band (its page ground, with a faint 16-second wave of five tints only on its tab bar, `.iw-navbar`, and none on its header since 26 Sep), so this was designed here. Now three stops at 115° (`HomeTab.jsx`, `linear-gradient(115deg, var(--band-from) 0%, var(--band-via) 45%, var(--band-to) 100%)`): deep under the date and greeting on the left, the theme's main color in the middle, its light one at the far corner where nothing is written. Default #00668C, #007BA7, #4FA8DC (Sky); Purple #43358F, #5B4BC4, #8E7CE8; Blue #13325E, #1F4E8C, #4D7CC4; Orange #8A2800, #C93A00, #EE7B3A; Green #454C1C, #6B7230, #97A04F (`src/index.css`, `src/look.css`, the new `--band-via`); reduced color and high contrast keep a flat band (all three stops the same). **Checked**: white on the first two stops is 4.8:1 or more in every theme (Default 6.4 and 4.8, Purple 9.8 and 6.5, Blue 12.8 and 8.3, Orange 8.8 and 5.1, Green 9.1 and 5.2); the light end is 2.6–4.2, under no text: on a phone the words end before it, and on a wide screen they sit in the centred column's left side. **Tested** in Chromium against the stand-in: Home at phone width in Default light and dark and in the four themes, and at 1280 wide; no page errors. MANUAL 3.4 and CHANGELOG describe the band. Files: `src/tabs/HomeTab.jsx`, `src/index.css`, `src/look.css`, MANUAL.md, CHANGELOG.md.

- **Accessibility, copied from Studio** (18 Oct 2026; Glenn: "Can you copy all the accessibility settings into Coach from Studio as well?"). Build 1.0.59. Not from Next up. **Studio first**: its MANUAL 8.10 and `src/components/Appearance.jsx` (main): six settings on Profile → Accessibility, each a row of chips that changes the screen at once with nothing to save. Appearance (Same as device, Light, Dark), Theme (Default, Purple, Blue, Orange, Green; `tone` in the code), Contrast (Same as device, Standard, High), Color (Full, Reduced), Motion (Same as device, Reduced, Full), Text size (Small 87.5%, Medium, Large 112.5%, X Large 125% on `<html>`). Kept on the account (Studio's `users` columns, one route each: `POST /api/auth/theme`, `tone`, `contrast`, `motion`, `color`, `text-size`, each answering `{ user }`; `/auth/me` carries all six), put on `<html>` as data-theme, data-tone, data-contrast, data-motion, data-color and the font size; remembered in localStorage for the first paint and forgotten on signing out; its theme.jsx draws each tone's light and dark palette, reduced color (greys, one accent kept), high contrast (7:1, ink-coloured lines, no shadows or gradients, a 3px focus ring), both together, and `still()` for motion. **Decisions, asked one at a time**: (1) shared with Studio or Coach's own: Glenn chose **shared with Studio** (recommended): a Trainability trainer's are read from and saved to their Studio account, so both apps match; a Coach account's are kept in Coach. (2) the themes: offered Studio's own palettes (recommended) or Coach versions; Glenn chose **Coach versions of each**. **Server**: the six routes added to `RELAYED` (`server/index.js`), so a Studio trainer's choice goes to Studio unchanged and `/auth/me` already brings them back; for a Coach account the same six routes are answered first (a loop over theme, tone, contrast, motion, color, text-size), checked against Studio's values (`accounts.LOOK`), stored in new `coach_accounts` columns (`theme`, `tone`, `contrast`, `motion`, `color`, `text_size`, Studio's defaults) and returned through `asUser`; a value not on the list is refused with Studio's words ("That is not one of the choices for how a screen looks"). **Page**: `src/lib/look.js` (Studio's values, chip words and summary line; `applyLook`, `rememberLook` under `cx-look`, `lookOf`), applied by `App.jsx` whenever the user's six change, the device's own when signed out, untouched while the first `/auth/me` is on its way; `index.html` puts the remembered look on before anything draws. One difference from Studio, to keep Coach's stylesheet plain: Studio answers "Same as device" with media queries in its generated CSS, so Coach's look.js writes the answer too, as `data-scheme` (light or dark now), `data-hc` and `data-still`, and follows the device's own changes through `matchMedia` listeners; the stylesheet asks one attribute each. `chooseLook` in `useAuth` puts a choice on at once and saves it, putting it back with "Couldn't reach Trainability, so that wasn't saved." if it fails. **Dialog** (`src/chrome/AccessibilityDialog.jsx`), from the account menu's new **Accessibility** line, which says Studio's summary under it ("Matches this device · Reduced motion · X Large text"): Studio's six rows and sentences, in Coach's switch (the Clients page's Active and Archived) rather than Studio's chips; "on every device you sign in on" reads "in Coach and Studio, on every device you sign in on" for a Trainability trainer. The theme sentences are Coach's: Default "Coach's usual cerulean and sky."; Purple keeps Studio's homage; Blue "A deep navy, a shade darker and calmer than Coach's usual blue."; Orange keeps Studio's San Francisco line and says errors show in rose; Green keeps Studio's olive and says something done shows in teal. **Colours** (`src/look.css`, unlayered so it wins over the tokens and pieces; imported by `src/index.css`): index.css's dark block now answers `:root[data-scheme="dark"]` instead of `prefers-color-scheme`; new tokens for what was hard-coded blue (`--band-from`/`--band-to` for Home's band, `--ground` for the sign-in, temporary-password and loading screens, `--accent-glow` and `--accent-ring` for the primary button, the lit tab and the focused field; HexBackdrop's gradients now `var(--sky)`/`var(--cerulean)`). The four themes, light and dark, each setting the accent, its fills, `--cerulean`/`--sky` (the lit tab), the band and ground, the drifting hexagons and greys tinted toward it: Purple violet #5B4BC4 / periwinkle #ADA0F5 in dark; Blue a deep navy #1F4E8C / #8FB0EA; Orange #B03300 text and #B83500 fills / #FF8A4C, with errors moved to rose (#B3264E, #FF8FB0); Green olive #555C22 text and #5F6A2A fills / #C2C98A, with "done" moved to teal (#2F6F62, #7FD1C0). The logo keeps its own cerulean in every theme. Reduced color: Studio's greys and lightness steps light and dark, the accent left as the theme set it (Coach's cerulean darkened to #00668C on the light grey, where it read 4.0:1), a grey band and ground, flat buttons, darker control edges, a 3px focus ring, and no hexagons. High contrast: Studio's approach in Coach's blue (#00507A light, #8FD3FF dark), black or off-white ink lines, 2px card edges, solid header and tab bar, flat primary button with an ink ring, no shadows, glows or hexagons, and its reds, greens and ambers taken out when reduced color is on too (`html:root:root` so it outweighs reduced color's darker accent). Motion: index.css's `prefers-reduced-motion` block moved to `:root[data-still]`; the sign-in hexagons, "You belong here." (PhraseCycle, now on `lib/motion`), the drifting hexagons and Billy all follow it. The header badge and the sign-in lockup chose their dark versions by the device's media query; they now follow `data-scheme` (`src/hooks/useScheme.js`). DriftingHexes also redraws on `data-scheme` and `data-hc`, and is cleared under high contrast or reduced color. **Checked**: a WCAG pass over every palette (ink on paper, iron on chalk and paper, accent on chalk and paper, white on the fills and the band, ember, amber, moss): all four themes, light and dark, reduced color and high contrast (7:1 for its text) pass; Coach's own default accent on the page ground is 4.44:1, as it was before this. **Tested** against the stand-in Studio (taught the six routes) and a Coach account: at the API (a Studio trainer's tone saved through the relay and back on `/auth/me`; a Coach account's theme saved in Coach; bad values refused for both); in Chromium at phone width: the menu line, the dialog, Dark, all four themes in light and in dark, reduced color with Default and with Orange, high contrast light and dark (and its dialog), X Large text, reduced motion; a reload had the look on before first paint and the server held it; signing out put the device's own back and kept nothing; a Coach account's Dark and Green came back after a reload. The stand-in has no Log out route, which showed as a 404 on signing out; the real Studio has one. **Not tested**: the real Studio's `/auth/me` and save routes (a cloud session can't run its fixture), Windows' contrast themes (Studio has rules for them; Coach doesn't yet), and the printed program, which stays black on white by its own colours. Files: `src/lib/look.js`, `src/look.css`, `src/chrome/AccessibilityDialog.jsx`, `src/hooks/useScheme.js` (new), `index.html`, `src/index.css`, `src/App.jsx`, `src/hooks/useAuth.js`, `src/Shell.jsx`, `src/chrome/Header.jsx`, `src/chrome/AccountMenu.jsx`, `src/chrome/DriftingHexes.jsx`, `src/auth/CoachLockup.jsx`, `src/auth/HexBackdrop.jsx`, `src/auth/PhraseCycle.jsx`, `src/auth/LoginScreen.jsx`, `src/auth/ForcedPasswordScreen.jsx`, `src/tabs/HomeTab.jsx`, `server/index.js`, `server/accounts.js`, `server/db.js`, MANUAL.md (3.5's menu, 3.6 now Accessibility in Studio's words, Words), README.md, CLAUDE.md (the relayed routes), CHANGELOG.md.

- **Studio's drifting hexagons, in Coach's blues** (18 Oct 2026; Glenn: "Can you replicate the floating sex on the background of Studio in Coach? But it different blue hues", hexes meant). Build 1.0.58. Not from Next up. **Studio first**: its `src/chrome/DriftingHexes.jsx` (main), a canvas of twelve of the logo's rounded hexagons (radius 8–42% of the shorter side, 3–12 px a second at a random angle, turning up to 0.02 rad/s, each laid down at 5–12% and less behind the page body, `bodyShare`), at twenty frames a second, carried on from one field to the next through a window global, still when motion is reduced, gone when contrast is turned up, and set from a fixed seed and held still under a driven browser so screenshots match. Studio mounts it behind its app shell (`bodyShare` 0.75, full strength behind its header and tab bar, `.iw-navbar`) and, held to the window in a fixed layer, over its sign-in gradient (`bodyShare` 1.3) on top of its older HexBackdrop. **Copied** as it is to `src/chrome/DriftingHexes.jsx`, with its helpers `roundedPath` (Studio's `src/lib/hexagon.js` → `src/lib/hexagon.js`) and `reducedMotionNow`/`watchReducedMotion` (its `src/hooks/useReducedMotion.js` → `src/lib/motion.js`; Coach has no Motion setting, so `data-motion` is only read if ever set). **Changed**: the tones are four blues as tokens in `src/index.css`, `--hex-1`…`--hex-4` (light: Cerulean #007BA7, Sky #4FA8DC, deep #0B5C8A, a bluer #3D7BC4; dark: #4FA8DC, #7EC3EA, #2E8BC0, #6E9EE0), where Studio reads `--mark-from`, `--lilac`, `--magenta`, `--plum`; the bars drawn at full strength are Coach's header and tab-bar pill (`.cx-headbar`, `.cx-navwrap`), found in the document rather than in a parent; the global is `__cxHexes` and the redraw event `cx-redraw`. **Placed** as Studio's sign-in screen places it, in a fixed layer behind everything (z-index 0) with the page's `main` lifted over it (`relative z-[1]`): in `Shell.jsx` at `bodyShare` 0.75, and on `LoginScreen.jsx` at 1.3 over the gradient with Coach's HexBackdrop kept, as Studio keeps its own. The sign-in field hands its shapes to the app's on sign-in. **Tested** in Chromium against the stand-ins at phone width, light and dark (sign-in, Home, Clients, Messages) and at 1280 wide: the hexagons show softly in the open ground and behind the header and bar, cards and the Home band stay solid over them, no page errors. Under a driven browser they are held still from the fixed seed, as in Studio, so the movement itself was not watched here; it is Studio's code unchanged. Files: `src/chrome/DriftingHexes.jsx`, `src/lib/hexagon.js`, `src/lib/motion.js` (new), `src/Shell.jsx`, `src/auth/LoginScreen.jsx`, `src/index.css`, CHANGELOG.md.

- **The logo kit again: the dot taken out** (18 Oct 2026; Glenn, sending a new `trainability-coach-logo.zip`: "Replace the logo kit again"). Build 1.0.57. Not from Next up. Unpacked in the scratchpad (`logo-kit-4`) and compared with `brand/` (build 1.0.43): the same files, all changed but none renamed; side by side in Chromium the only difference is that the centred dot inside the C is gone, in the app icon, both badges, the lockups and the favicon. The kit's README says so too ("chevron and COACH on dark", no "centered dot"). Sizes are unchanged (the badge's viewBox still 182 × 180, the lockup's 507.52 × 521.25), and so are the COACH outlines (`CoachWordmark.jsx` untouched). **Checked**: the app-icon PNGs (512, 192, 180) fully opaque with the Navy corner; on the 512 px icon the white reaches 191 px from the centre, inside the 204.8 px maskable safe circle. **Put in place** as in builds 1.0.42 and 1.0.43: `brand/` replaced with the kit, its README's "In the app" section added back (the first try carried one line of the kit's own text over twice, taken out); the same copies into `src/assets/` and `public/`; and, missed at 1.0.43, `public/coach-mark.png`, the emails' logo, made again from the kit's light badge at 256 px, since it carried the dot. `?v=4` → `?v=5` on the icon addresses in `index.html` and `public/manifest.webmanifest`, with the note saying so. CHANGELOG's logo line now describes the mark without the dot. **Tested** in Chromium against the stand-ins: the four icon addresses at ?v=5 answered 200 and the manifest lists them; the sign-in lockup, the header badge and apps panel (dark), the rounded icon and the favicon; no page errors; the comparison and the screens sent to Glenn. **Glenn's to do**: after the deploy, remove Coach from the iPhone's home screen and add it again from Safari. The manual's pictures `docs/images/01`–`04` still show an earlier mark, for `npm run screenshots` on the Mac.

- **Messages, Coach's half: words, pictures, videos and programs** (18 Oct 2026; Glenn: "Let's do messages now, apart from basic messaging, we should be able to attach pictures, videos, workout programs, and even measurements (we are adding in the future)"). Build 1.0.56. Not from Next up. **Studio first**: Studio has no messaging to copy (an Explore pass over its main: composed emails kept in `sent_mail`, client texts forwarded by email, Billy's phone messages; no conversations, and nothing a client answers in the app; no workouts or measurements). Clients sign in to Studio with a code (`ts_client`, `client_sessions`, its `/me` page); clients are rows in `clients`, with no role. **Decisions, asked one at a time**: (1) where clients read: offered Coach with Studio's code sign-in (recommended), Studio's client page, or email only; Glenn chose **Studio's client page**. (2) where messages are kept: offered Studio (recommended) or Coach; Glenn: "We will enable messages for Studio as well eventually, but messages sent from Coach should be stored on Coach, messages sent from Studio in the future is stored on Studio. But /me will enable viewing them all in one inbox." (3) id tags: offered msg and att, or msg, att and cnv; Glenn chose **msg, att and cnv** (a conversation its own id, so more people can join one later; one trainer and one client for now). (4) the client's notice: Glenn chose **an email with no content** (recommended), at most one per conversation every 15 minutes, nothing under MESSAGES_OFF. **Copied from Studio**: the video upload in 8 MB pieces with its 100 MB limit, the random 32-hex upload name checked before it touches a path, the sweep of uploads left unfinished for a day, and the `ftyp` check for an MP4 or QuickTime (its `ads-media.js` and `/api/ads/video/*` routes); the still taken in the browser from a video's first frame (its ad videos); pictures shrunk in the browser before they go (its photos; Coach's to 2048 px JPEG, a GIF left alone); the count on the corner of a bottom-bar button (its BottomNav `count`, in ember rather than its magenta, since Coach's lit circle is the accent and a cerulean count vanished on it); the email in its template. Billy's panel gave the bubbles (the trainer's own in the pale accent on the right, the client's in the ghost fill on the left), the paperclip and the round send arrow. **Server** (`server/messages.js`, routes in `server/index.js`): tables `coach_conversations` (trainer and client, their names kept fresh, `trainer_read_at`, `client_read_at`, `notified_at`), `coach_messages` (`author_kind` trainer or client) and `coach_attachments` (kind picture, video or program; a picture or video a file at `messages/<att id>` in the files folder, sniffed from its first bytes, never trusted from the uploader; a program a JSON copy of `programs.full` at the moment it is attached, with the trainer's units, so what the client has doesn't change when the program does; waiting with no `message_id` until sent, owned by its uploader). Trainer routes: `GET /api/messages` (conversations with unread counts, only clients still on the list), `GET`/`POST /api/messages/:client` (a client kept in Coach refused with "Messages reach clients on Trainability's client page. Move this client into Trainability first, on the Clients page."), `/api/attachments/begin`, `/:upload/chunk` (raw, 8 MB), `/:upload/finish`, `/api/attachments/program`, `GET /api/attachments/:id` and `/:id/file` (sendFile, so a video's range requests work). The **client link** for Studio's `/me`: `/api/client-link/conversations` (list), `/conversations/:id` (thread, marked read; programs in full; pictures and videos with a URL signed with HMAC for an hour, served by `/api/files/:id`), `POST /conversations/:id/messages` (the client's answer, words only for now), all needing `Authorization: Bearer COACH_LINK_SECRET` (constant-time compare; off with a 503 when unset), Studio vouching for `clientId`. The notice email's button goes to `STUDIO_PUBLIC_URL` (else `STUDIO_ORIGIN`) `/me#messages`; Studio's page for it doesn't exist yet. **Screen** (`src/tabs/MessagesTab.jsx`, `src/messages/upload.js`): the list (bold name and a count where unread, "You:" before the trainer's own), **New message** with a searchable picker of active clients, one conversation with day lines, times, "Seen" on the trainer's last message once the client has read it, pictures (tap for full size), videos with their still, and programs as cards opening `/print/sent/<att>` (PrintProgram, given the sent copy instead of the live program). The box sticks just above the bottom bar (`.cx-msg-composer`): at first it sat at the page's end and the attach menu opened under the bar, unseen; and the newest message scrolled behind it until the end marker was given a 200 px scroll margin. The text box grows as it is typed in; Enter sends on a computer only. The attach menu: Picture or video, Program (the client's programs), and Measurements, Coming soon. A thread asks again every 15 s, the list every 30 s, and the Shell every minute for the bottom bar's count (also on Home's Messages card, "2 new"); opening a conversation clears the count at once (it didn't on the first try, until the thread's load asked the list again). A Coach account's Messages page says its clients read messages on Trainability's client page and that it can write once linked and its clients are moved. Files: `server/messages.js` (new), `server/index.js`, `server/db.js`, `server/ids.js` (cnv, msg, att), `src/tabs/MessagesTab.jsx` (new), `src/messages/upload.js` (new), `src/Shell.jsx`, `src/App.jsx`, `src/programs/PrintProgram.jsx`, `src/chrome/BottomNav.jsx`, `src/tabs/HomeTab.jsx`, `src/tabs/sections.js` (Messages built), `src/index.css`, MANUAL.md (new chapter 7 Messages; Words and When something goes wrong now 8 and 9; 1, 3.3 and 3.4 updated), README.md (Messages and the client link), CHANGELOG.md. **Tested** with the stand-in Studio, at the API (sending with a picture and a program; an empty message refused; the link refused without the secret and for another client's conversation; the client's list, thread, signed picture URL served and refused with a wrong signature; a client's answer showing as unread for the trainer; a random file refused as a video; 200 MB refused) and in Chromium at phone and desktop width (list with a count, a conversation, the attach menu, a program picked, a JPEG and a video uploaded and sent, the still taken, the picker, the sent program printed, a Coach account's page; the email rendered). The test Chromium has no H.264, so its still came from a VP9 MP4; an iPhone's H.264 or HEVC video was not tried. **Not tested / not built**: Studio's side, the `/me` inbox that shows these to clients, is Studio work for a Studio session (this one can't change Studio), so no client can read a message yet; `COACH_LINK_SECRET` and `STUDIO_PUBLIC_URL` need setting on both hosts; real email; MariaDB; clients sending pictures (the link takes words only); deleting or editing a message; push notices; measurements.

- **Today, on Home** (18 Oct 2026; Glenn: "Let's do the Today tab"). Build 1.0.55. Not from Next up (it was empty); the next part of Coach after "What's next?". **Studio first** (CLAUDE.md, "Studio is the template"): copied from Studio's `src/tabs/TodayTab.jsx` (main), its "Today" and "→ 7 days" tabs and nothing of its money, cards, session counts, check-ins, milestones, birthdays, desk requests or standby weeks, which belong to Studio's business side. Copied as they are: the row (the time with the length under it in `w-[3.9rem]`, the client's name with " · Assessment", `whereLabel`'s "Place · Room" from `/api/locations` studios and places, a green tick for a trained session, a struck-through name with "Cancelled" for a cancelled one, "Private" for a session with no client); the flags and their colours from its `flags(a)`: "First session" (ink, bold) when no earlier session with this trainer is still on (an assessment counts, Studio's Run 11), "New client" (ink) for the second and third (`NEW_UNTIL = 3`), and "Nothing booked after this" (amber, bold) until the session is over; the empty states "Nothing booked today." with "Next: {Tue, Oct 20} at {10:00 AM} with {Sam}." and "Nothing booked in the next 7 days."; the 7 days list as day lines "{Weekday}, {Mon d} · N appointments" (today in the accent, as Studio's magenta) that open on a tap, the first day with something booked open (Studio's `flippedDays`); a clock turning with the minute (Studio's `useMinute`) so "Nothing booked after this" goes when a session ends and the day rolls over at midnight. Studio's `--amber` (light `#5E4500`, dark `#FFD966`) added to `src/index.css`, as Coach had none. **Coach's own**: under each client, their program (the one changed last, in the accent with the clipboard icon) or "No program yet", and "N limitations" in amber when any are written; tapping a row opens the program in Programs (`coach-program` in sessionStorage, as the Programs tab already remembers it), or with no program the client opened out on Clients (a new `coach-client` key, read once by `ClientsTab`). Studio's row opens its appointment sheet and holds a menu; Coach books nothing, so it has neither. **Where**: Home, not a tab, as `sections.js` always said ("Today lives on Home"): a card under the greeting band, in place of the Today "Coming soon" card; the other three cards follow it. A first try had a "Today" heading over the tabs, which read "Today / Today" on screen; Studio's card has no heading either, so the tabs are its top and the name is kept for screen readers (`sr-only` h2). **Server**: `GET /api/today?date=YYYY-MM-DD` (`server/index.js`), with the browser's own date so the day turns at the trainer's midnight; it asks Studio for `/appointments` with no range (as Studio's own app loads the schedule, which the First session and New client counts need) and `/locations`, keeps only the trainer's own (`trainerId === user.id`; a master is sent others' too), and builds the rows in the new `server/today.js` (`todayOf`), joined with `myClients`, `programs.list` and a count of `coach_limitations` per client. A client not on the trainer's list shows as "Client", as in Studio. A Coach account answers `{ schedule: false }` and the card says "Your sessions show here once your Coach account is linked to your Trainability account." Files: `server/today.js` (new), `server/index.js`, `src/tabs/TodayCard.jsx` (new), `src/tabs/HomeTab.jsx`, `src/tabs/sections.js` (Today built), `src/Shell.jsx`, `src/tabs/ClientsTab.jsx`, `src/index.css`, MANUAL.md (1, 3.4 with a Today part; the line about a temporary-password box on Home, gone since build 1.0.52, removed), CHANGELOG.md. **Tested** against the stand-in Studio (its `/api/appointments` taught a schedule: a trained, an assessment that is a first session, a new client with two limitations, a private one, a cancelled one, another trainer's left out, and days ahead; `EMPTY_TODAY` for an empty day) and a Coach account, at the API and in Chromium at phone and desktop width: rows, flags, tabs, day lines, empty states, the tap to a program and to a client's details. **Not tested**: Studio's real `/api/appointments` and the fixture (a cloud session can't run it), a master's schedule with other trainers' sessions in it from the real server, and the day turning at midnight.

- **The email template in Coach's colours** (18 Oct 2026; Glenn: "Also use Coach's colors for the email template"). Build 1.0.54. Not from Next up. `server/email-template.js`'s palette is now Coach's light theme from `src/index.css`, frozen, in the places Studio's went: the page `--paper` #F3F7FA, the card `--chalk` #FFFFFF, its border and rules `--iron-line` #D5DEE5, text `--ink` Navy #172A3A and `--ink-soft` #3B4F60, the last footer line `--iron` #5B6B78; Studio's magenta becomes Cerulean #007BA7 (the password in mono, `accent`, and the button, `fill`, white on it 4.9:1), the top edge runs Cerulean to Sky #4FA8DC (Studio's magenta to violet), and the band behind the logo is pale blue, #F5FAFD to `--accent-soft` #E3F1F8 (Studio's lilac sky). The keys were renamed for what they are (`accent`, `fill`, `edge`, `bandTop`, `band`). The signature under the card keeps Trainability's own hexagon and wordmark images, which are the business's brand rather than Studio's. **Tested**: the reset email rendered in Chromium; screenshot sent to Glenn. Commit: build 1.0.54.

- **Coach's email in Studio's template** (18 Oct 2026; Glenn: "Check with Studio on our email template there, use the same email template but just change the logo and “Trainability Studio” text in it."). Build 1.0.53. Not from Next up. **Studio's template** (`server/email-template.js`, `emailShell`): a grey page, a 560px card with a 4px magenta-to-violet edge along the top, a lilac "sky" band with the logo alone in the middle (64px), a centred 22px title, the body (`para`, a `panel` of `rows` with the password in `mono` magenta, one filled pill from `cta`), a footer row saying why it was sent with the last line fainter, and under the card Trainability signed in its hexagon and wordmark images with "© {year} Trainability. All rights reserved."; inline styles and tables, Studio's frozen light palette, the system font stack, `color-scheme:light`; pictures only from an origin a mail client can reach (never localhost), else the name in words. Its reset email (`account-emails.js` `credentialsEmail`, reset asked): title "Your password was reset", Hi, the lead, Sign in with / Temporary password, a Sign in button, "Sign in with this temporary one and choose your own.", footer "Sent because the password on your {business} account was reset." and the unexpected line; plain text signed "- Trainability". **Copied** as `server/email-template.js` (the shell and the pieces the reset uses, with Studio's values; cut: logo editions, letterheads, stop links, uploaded business logos), changing only the logo (`public/coach-mark.png`, the kit's light badge at 256px, for Studio's `studio-mark.png`) and Studio's name: the plain text's lead says "Trainability Coach's sign-in page" where Studio's says its scheduling app, and the footer "your Trainability Coach account". The signature's images are Studio's own Trainability files, copied to `public/` (`trainability-logo.png`, `trainability-wordmark.png`). The colours stay Studio's (magenta), as asked. `accounts.resetEmail` now builds the email with them; the unexpected line keeps Coach's wording ("someone typed your email on the sign-in page…"), since a Coach account has no business to tell. README's Email section says so. **Tested**: the email rendered in Chromium with its pictures (the plain text checked too); screenshot sent to Glenn. Not sent through a real mail server (none in the cloud). Commit: build 1.0.53.

- **Coach accounts, stage four: a forgotten password reset by email, Studio's way** (18 Oct 2026; Glenn: "Start with stage 4"). Build 1.0.52. From Next up, which is now empty. **Studio first**: its `/api/auth/forgot-password` (one answer whoever asks, "If that email belongs to an account, a temporary password is on its way to it."; three asks per account and twenty per address in fifteen minutes, `rate-limit.js`; a temporary password set, `must_change_password` on, every session ended, the password emailed by `account-emails.js` `sendCredentials`, or written to the log when it can't go, since only the hash is kept), its `temp-password.js` (a colour, a fruit, then three of digits and symbols, "tealmango4#7"), its `email.js` (SMTP through nodemailer, or GoDaddy Node.js Hosting's gateway on 127.0.0.1:2525 with `EMAIL_GATEWAY_FROM`, `EMAIL_ALLOWLIST`), its `/api/auth/password` (at least 8, at most 200, not the one they have, the current one asked unless it was temporary, other sessions ended) and its `ForcedPasswordResetScreen` ("Set a new password", "Hi …, you logged in with a temporary password. Choose your own to continue.", New password with "At least 8 characters.", Confirm new password, "Passwords don't match.", **Set password & continue**, **Log out instead"). **Copied into Coach**: `server/temp-password.js` as it is; `server/email.js`, Studio's mailer cut to one message (the same settings: `SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`/`SMTP_PORT`, `EMAIL_GATEWAY`, `EMAIL_GATEWAY_FROM`, `EMAIL_ALLOWLIST`, `MESSAGES_OFF`; never throws); nodemailer added at Studio's range (`^10.0.0`). `coach_accounts` gains `must_change_password`; `accounts.asUser` carries `mustChangePassword`. `accounts.resetAllowed` (Studio's numbers), `resetEmail` (Studio's reset-asked wording for Coach: subject "Your password was reset", "A new password was asked for on Coach's sign-in page, so your old one no longer works.", Sign in with / Temporary password, the address, "Sign in with this temporary one and choose your own.", and, in place of Studio's "tell whoever runs {business}", which a Coach account has no one to tell: "If you did not ask for this, someone typed your email on Coach's sign-in page. Sign in with this one and choose your own all the same."), `resetPassword` (logs the password when the email can't go, as Studio does) and `changePassword` (Studio's rules and words, keeping this session). **Routes**: `/api/auth/forgot-password` for a Coach account now resets (stage one's "isn't ready yet" is gone), 429 "Too many attempts. Try again in a few minutes." past the limit, the address from `APP_ORIGIN` or the request; new `/api/auth/password` for a Coach account, and the same path added to the relayed routes (now six) so a Trainability trainer signed in with a temporary password chooses theirs in Coach too. **Screens**: `src/auth/ForcedPasswordScreen.jsx`, Studio's screen in Coach's sign-in look, shown by `App.jsx` before anything else while `mustChangePassword`; `useAuth.passwordChosen`. The Home box that sent a trainer with a temporary password to Studio ("Choose your own in Studio — it will work here too.") is gone, since the screen comes first. Manual 2.3 and 2.4 rewritten; README gains an Email section with the settings; CLAUDE.md (six routes, the reset); CHANGELOG. **Glenn's to do**: on the host, set either `EMAIL_GATEWAY=on` (as Studio on GoDaddy Node.js Hosting, if Coach's Airo app is the same) or `SMTP_HOST`, `SMTP_USER` and `SMTP_PASS`, and `APP_ORIGIN=https://trainabilitycoach.com`; until then a Coach account's temporary password goes to the server's log. **Tested** against the stand-ins, with no email set up (so the password went to the log): the generic answer for a Coach account; "Temporary password for remy@coach.test: tealorange$#6 (no email set up, so it is here instead)"; the old session and the old password stopped working; the temporary one signed in with `mustChangePassword`; a short password, the same password and a change without the current one refused in Studio's words; the change made it clear; a later change with the current one worked; the fourth ask in a row answered 429. In Chromium at 400px dark: Forgot password? and its answer, the email (rendered from `resetEmail`), signing in with the temporary password onto Set a new password, a short one refused, then Home; no page errors; screenshots sent to Glenn. **Not tested**: sending through a real mail server or the gateway (none in the cloud); a Studio trainer's change through the relay, against real Studio. Commit: build 1.0.52.

- **Coach accounts, stage three: linking to a Studio account** (18 Oct 2026; Glenn: "Let's do stage 3"). Build 1.0.51. From Next up. **Studio first** (CLAUDE.md, "Studio is the template"): Studio has linking of a client record to a team account (`team-link.js`) and of a team account to its CRM staff member, neither of which joins two sign-ins, so the steps were designed here; Studio's own sign-in, add-client and archive routes are what it uses. **The rules**, as agreed before stage one: linked at the next sign-in when the email has a Studio team account, or with "Link your Trainability account" for a different email; from then on the trainer signs in with Studio's password; everything they made in Coach stays theirs; their clients move into Studio only after they confirm, because the business sees every Studio client. **Server**: `coach_accounts` gains `studio_user_id` and `linked_at` (`COLUMNS`); `accounts.accountByEmail` ignores linked accounts, so a linked email's door and sign-in are Studio's. `accounts.link(account, studioUser)` re-keys `trainer_id` from the Coach account to the Studio user in `coach_places`, `coach_place_equipment`, `coach_programs`, `coach_private_exercises` and `coach_clients`; in `coach_trainer_settings` and `coach_own_names` (one per trainer per name) the Studio user's own is kept and the account's dropped, otherwise moved; limitations it wrote take the Studio user's id and name; the legacy `coach_equipment` is left alone (its rows were adopted into places long ago); then it marks the account linked and ends its sessions. `/api/auth/door` says "link" for a Coach account whose email Studio's door calls a team account (else "coach"). `/api/auth/login` for such an email signs in to Studio with what was typed (`studioLogin`, which passes Studio's cookie on host-only, as the relay does): Studio's refusal comes back as it is (so the old Coach password gets "That email and password don't match."), and on success it links, clears `cx_session` and answers `linked: true`. New `/api/auth/link` (a Coach session needed; counted against the try limits): Studio's sign-in with another email and password, then the same. **The clients**: `myClients` for a Studio user now adds any clients kept in Coach under their id (a linked account's, not yet moved) to Studio's list (Studio's part is now `studioShape`), sorted by name; `GET /api/clients` also answers `toMove`, their count; edit and archive check `coachClients.isKept` and change those in Coach. Studio's add steps are now one function, `studioAdd` (the match, the same-email link or "already"/"back", the phone-only refusal, the create), used by `POST /api/clients` and by new `POST /api/clients/move`, which takes each kept client through it, archives in Studio one archived here, re-points programs (`client_id`, `client_name`) and limitations to Studio's id and deletes the row (`coachClients.moved`); one Studio won't take stays and comes back in `kept` with Studio's words. **Screens**: the password step, for a "link" door, says "This email now has a Trainability account. Log in with its password, and your Coach account will be connected to it: everything you made in Coach stays yours."; `useAuth.login` notes a `linked` answer for Home. The account menu, for a Coach account, has **Link your Trainability account**, opening `src/auth/LinkDialog.jsx` (put on the page body with a portal, since the header's blur would hold a fixed layer): "Your Trainability email", "Its password", **Link accounts** ("Linking…"), Cancel; on success the page starts again as the Studio user. Home shows once: "Your Coach account is now connected to your Trainability account. From now on, sign in with your Trainability password. Everything you made in Coach is still here." (dismissible). The Clients page, while any are kept: "2 clients from your Coach account aren't in Trainability yet. Move them there? Trainability (the business) will be able to see them, as it sees all its clients. Until then, only you can." with **Move them to Trainability** ("Moving…") and **Not now** (until the page is next opened); after moving, "2 clients moved to Trainability." and any that stayed, named with why, and OK. Manual 2.1, 3.5 and 4.6; CLAUDE.md; README; CHANGELOG; the stage taken out of BRAINSTORM's Next up. **Tested** against the stand-in Studio, taught to treat a Coach account's email as a team account from a given moment (a second team login, Tess): a Coach account made with that email, a client, a limitation, a kettlebells answer, metric units and a program; then the door said "link", the Coach password was refused, Studio's signed in with `linked: true` and Studio's cookie only; the door then was Studio's; as Tess: the kept client with Studio's, `toMove` 1, the place (kettlebells yes) and units carried over, the program listed, the kept client edited in Coach, the limitation written by "Tess Trainer"; moved: Studio gave it its own id, the program and limitation followed, `toMove` 0, a second move moved nothing. In Chromium at 400px dark: the sign-in note, linking, Home's note, the Clients offer and Move ("2 clients moved to Trainability."), and the account menu's link with a wrong password ("That email and password don't match.") then the right one, the page starting again as Tess with Home's note; no page errors, no sideways scroll; screenshots sent to Glenn. **Not tested**: against Studio's real sign-in (its fixture is on Glenn's Mac), MariaDB. Studio may send a moved client its welcome message, as its own Add client does. Commit: build 1.0.51.

- **Studio as the template for anything new** (18 Oct 2026; Glenn: "Whenever we create new functionalities, let's use Studio as a template and check if that exists already that we can replicate."). Build 1.0.50. Not from Next up. A standing rule, written into CLAUDE.md under its own heading, "Studio is the template": before building something new, look for it in Studio (its code, on main and on any branch with newer work, as the account menu's role badge was found on `account-menu`), copy its steps, fields, wording, limits and look in Coach's colours, and say what was copied from where; design fresh only where Studio has nothing or Glenn asks otherwise. Already done this way in recent builds: the role badge (1.0.44), the add-client form's match and link steps (1.0.45), the gender and pronoun pickers (1.0.47), the password storage and the phone rule (1.0.48, 1.0.49). Commit: build 1.0.50.

- **Coach accounts, stage two: their clients** (18 Oct 2026; Glenn: "Let's go with stage two"). Build 1.0.49. From Next up. **Id tag**: asked; Glenn asked what Studio's clients use (Studio's `server/db.js` PREFIX: `client: "cli"`, beside `user: "usr"`), then "Use cli" (`PREFIX.client` in `server/ids.js`). Moving them into Studio at stage three gives them Studio's own new ids, so sharing the tag clashes with nothing. **Data**: `coach_clients` (id, trainer_id, first_name, last_name, email, phone, date_of_birth, gender, pronouns, archived, created_at, updated_at). **`server/coach-clients.js`**: `clientsOf` returns a Coach account's clients in exactly the shape `myClients` gives Studio's (id, names, email, phone, pronouns, gender, dateOfBirth, `since` from created_at, no session dates, archived, no studioPlaceId, sharedWith 0), so the Clients page, programs, limitations, a client's level and Billy needed no change; `checkClient` uses Studio's rules and words: the four required ("Last name, Email and Phone are required"), "That email address is not complete", and Studio's phone rule from its `lib/people.js` `phoneProblem` (ten digits, eleven starting 1, or + and a country code: +1 and ten, else 8 to 15) with its message "That phone number cannot receive texts. Use a 10-digit number like 415-555-0144, or + and the country code for one abroad."; `addClient` does as Studio's path does within the trainer's own list (the same email: "already", or "back" if archived; the same last ten phone digits alone: refused with the name, as for Studio's); `editClient` changes only what is given, never empties one of the four, and refuses an email another of the trainer's clients has ("Another of your clients already has that email."); `archiveClient`. Each trainer's clients are theirs alone: two Coach accounts can each have a client with the same email. **Server** (`server/index.js`): `myClients` returns `clientsOf` for a Coach account (stage one returned none); `POST /api/clients` answers a Coach account from `addClient` (first written above the line reading the request body, which threw "Cannot access 'b' before initialization", found by the first test and moved below it); `onClient` (edit and archive) takes a second function for a Coach account, so `PATCH /api/clients/:id` and `POST /api/clients/:id/archive` change Coach's row for one and go to Studio for the other, after the same own-list check. Stage one's notice ("Adding clients to your Coach account is coming next…") and the Shell's switching off of Add, Edit and Archive for a Coach account are gone. Manual 2.1; CLAUDE.md; README; CHANGELOG; the stage taken out of BRAINSTORM's Next up. **Tested** against the stand-ins with two new Coach accounts: a client added (`cli613hwq803`, she/her lowercased); the four required named; an incomplete email and a short phone refused in Studio's words; the same email answered "already", the same phone with another email refused with the name; details changed (last name, phone, gender, pronouns, birthday) and an emptied last name refused; archived, and adding the same email again brought them back; the second account saw none of the first's clients, got a 404 changing one, and could add its own client with the same email; a limitation written; a program made for the client ("Dana Foxe", two days) and the client's level then read from it; the client place route said none; a Studio trainer's list unchanged. In Chromium at 400px dark signed in as a Coach account: the list, Add a client ("Robin Hale added."), the client opened with limitations, Edit details and Archive, and the new program's client list holding the Coach account's clients; no page errors; screenshot sent to Glenn. **Not tested**: MariaDB. Commit: build 1.0.49.

- **Coach accounts, stage one: sign-up and sign-in for trainers outside Trainability** (18 Oct 2026). Build 1.0.48. Not from Next up; the design came out of a conversation the same day. Glenn: "The Coach trainer should be able to add new clients from Coach" … "Coach should be able to work without Studio", then, asked what he meant: "I mean, anyone (a trainer) can create an account at Coach to use its functionality. But if you have a Studio account, it just syncs it better. It's still ok to store login and clients on Studio that we just pull out for Coach." I recommended keeping outside trainers' accounts (and later their clients) in Coach's own database, since Studio's client lists, billing, reminders, CRM sync and masters' views all assume a client is Trainability's; Glenn: "Ah ok, so anyone creating an account at Coach stores it on Coach's db, and if they have an account on Studio, it's just linked. What if they are added to Studio later, do we create a link then or?" Agreed: link at the next sign-in by email (or "Link your Studio account" for a different email), and move their clients into Studio only after the trainer confirms, since the business can see Studio's clients (Glenn: "You are right, cause someone that creates an account on Coach doesn't necessarily have to be part of the business on Studio"). Planned in four stages (sign-up and sign-in; their clients; linking; password reset by email), Glenn: "Start with stage one". The three later stages are in BRAINSTORM's Next up. **Id tag**: asked; Glenn chose `usr`, the same as Studio's users (`PREFIX.account` in `server/ids.js`). Because of that, a new account's id is also checked against the trainer ids already used in Coach's tables (places, programs, settings, own names, private exercises) and drawn again on a match, so one can't land on a Studio trainer's data. **Data** (`server/db.js`): `coach_accounts` (id, email unique and lowercase, name, password_hash, created_at, last_login_at) and `coach_sessions` (token_hash, account_id, created_at, expires_at). **`server/accounts.js`**: passwords kept exactly as Studio keeps them (its `server/auth.js`: scrypt from node:crypto, N 16384, r 8, p 1, 64-byte key, `scrypt$N$r$p$salt$hex`, compared with `timingSafeEqual`), Studio's 8-character minimum; a dummy hash is checked when there is no account so a missing email takes as long as a wrong password; sessions are 32 random bytes in an HttpOnly, SameSite=Lax cookie `cx_session` (Secure on https), only the SHA-256 stored, lasting 30 days with Keep me logged in, otherwise a browser session and a day here; expired ones swept on start and every six hours. Tries limited in memory: ten per email and fifty per address in fifteen minutes (a first limit of ten per address locked the browser test out after the API test, and would lock a gym whose trainers share one connection). **Server** (`server/index.js`): `signedIn` checks for a Coach account's session first, else asks Studio as before; a Coach account is a user `{ id, name, email, role: "trainer", coachAccount: true }`. Routes answered before the relay: `/api/auth/door` says "coach" for an email with a Coach account, else Studio answers; `/api/auth/login` checks a Coach account here (wrong: "That email and password don't match."; right: the cookie, and Studio's `ts_session` cleared), else relays and clears any `cx_session`; new `/api/auth/signup` (name, email, password; refuses "There's already a Coach account for that email. Log in instead." and, when Studio's door says the email is a team account, "That email already has a Trainability account. Log in with it instead."; signed in at once); `/api/auth/me` and `/api/auth/logout` for a Coach session; `/api/auth/forgot-password` says "Resetting a Coach account's password by email isn't ready yet. It's coming soon." since Coach sends no email yet. For a Coach account, everything that reads Studio is skipped: `myClients` returns none (so Billy's my_clients, programs' client choice and limitations see none), Studio's places aren't synced, and adding a client says "Adding clients to a Coach account is coming next." **Screens**: the sign-in screen's card for an email that isn't a team account now says "There's no trainer account for {email} yet." and "If you're a trainer, make your Coach account now. It's free.", with **Create a Coach account** (primary), then "Training with us as a client? Your own page is in Studio." with **Go to my page**, and Use a different email; the new step "Create your Coach account": Your name, Email (filled, read-only), Choose a password ("At least 8 characters."), Keep me logged in, **Create account** ("One moment…"). An email with a Coach account goes to the same password step as a team account. `useAuth` gains `signup`. For a Coach account the Clients page has no Add a client and says "Adding clients to your Coach account is coming next. For now you can set up your equipment and your exercises, and ask Billy."; the Programs page's no-clients line now says "Add them on the Clients page first." (it named Studio). CLAUDE.md's "Coach keeps no accounts" is now "Two kinds of account"; README; manual 2.1 and 2.3; CHANGELOG. **Tested** against the stand-in Studio: a new email's door "code"; sign-up (id `usr841nbz769`, email stored lowercase, an scrypt hash, a 64-character token hash, a month-long cookie with Keep me logged in); me; equipment ("Where I usually train" only, no Studio places); clients none; adding a client refused; logout then me a 401; door "coach"; a wrong password refused; a right one signed in with a session cookie; a second sign-up for the same email and one for Glenn's team email refused; a short password refused; forgot-password's message; Glenn's Studio sign-in still worked and cleared the Coach cookie; the eleventh bad try in a row answered 429 at first (then the limit was changed as above). In Chromium at 400px dark and 1200px light: the card, the short-password message, the form, Create account landing on Home ("Good morning, Alex"), the Clients notice, the account menu ("Alex Kim", "Trainer"), Log out, and the same email going to the password step; no page errors, no sideways scroll; screenshots sent to Glenn. **Not tested**: MariaDB (the new tables on the host's first start), and against Studio's real door. Commit: build 1.0.48.

- **Gender on the client form, as Studio has it** (18 Oct 2026; Glenn: "Have the gender picker on add client form as well, check in with Studio how it's done there"). Build 1.0.47. Not from Next up. **Studio's way** (`src/tabs/ClientsTab.jsx` `ClientFormDialog`, `src/lib/people.js`, `src/components/primitives.jsx`): **Gender** and **Pronouns** side by side, each a `SuggestInput`: a box to type in with a chevron that opens a list of common choices (the down key opens it too, Escape or a press elsewhere closes it, the chosen one is shaded with a tick), placeholder "Type or pick"; gender from `GENDER_SUGGESTIONS` (Woman, Man, Non-binary, Trans woman, Trans man, Transgender, Transmasculine, Transfeminine, Genderqueer, Genderfluid, Agender, Bigender, Demigirl, Demiboy, and "Other" last, for the CRM's answer of that name), at most `GENDER_MAX` 40; pronouns from `PRONOUN_SUGGESTIONS` (he/him, she/her, they/them, she/they, he/they, ze/zir, xe/xem, ey/em, any/all), lowercased as typed, at most 30. **In Coach**: new `src/clients/SuggestInput.jsx` with the same lists, limits and behaviour, drawn in Coach's look (a `cx-input` box, the list a `cx-card` under it, the chosen one on `--accent-soft` with a tick); `ClientForm` has Gender (optional) and Pronouns (optional) side by side (a blank cell after Birthday puts them on one row at desktop width), the pronouns box replacing the plain one. Server: `POST` and `PATCH /api/clients` pass `gender` (40) and lowercase `pronouns`; `myClients` now also passes `gender`, so editing shows it. Manual 4.6; CHANGELOG. **Tested** in Chromium against the stand-in at 400px dark and 1200px light: the gender list opened from the arrow, Non-binary picked, "They/Them" typed came out "they/them", the client added, and Edit details showed both; no page errors; screenshots sent to Glenn. (The stand-in first dropped gender on create, its own fault, fixed in the scratchpad.) Commit: build 1.0.47.

- **Clients changed and archived from Coach too, and nothing saying where they're kept** (18 Oct 2026; Glenn, after I recommended a separate Coach database for trainers outside Trainability: "Clients should be stored on Studio, so let's just do an api call to Studio to do that. But for the Coach user, this is seemless and they don't need to know where it's stored."). Build 1.0.46. Not from Next up. Read as: clients always live in Studio's database through its API, and Coach's screens make no mention of it; and since a trainer sent to Studio to change a client isn't seamless, changing and archiving belong in Coach too. **Server** (`server/index.js`): `PATCH /api/clients/:id` passes first and last name, email, phone, pronouns and birthday (`clientFields`, trimmed to Studio's widths, an empty birthday as null) to Studio's `PATCH /api/clients/:id`, whose rules hold (an edit can't empty one of the four, a complete email, a phone it can text); `POST /api/clients/:id/archive` passes `{ trainerId, archived }` to Studio's own (archiving needs only that the list is theirs; putting back needs the client reachable, Studio checks). Both go through `onClient`, which first checks the client is on this trainer's own list (`myClients`; anyone else is a 404) and answers with the list again. The phone-only refusal no longer says Studio: "Riley Hart already has that phone number. If this is them, use the email they gave us; if it's someone else, use a different phone number." **Page** (`src/tabs/ClientsTab.jsx`): the form is now `ClientForm`, for adding or, given a client, editing ("Edit Jamie's details", Save / Saving…; the line about an existing email shows only when adding); an open client ends with **Edit details** (a row button) and **Archive**, or **Put back on my list** when archived; messages "Jamie Ortiz's details saved.", "Jamie Ortiz archived. They're under Archived." (the list stays on Active) and "Jamie Ortiz is back on your list."; "linked" now says "… was already a client of ours, so they're on your list now."; the empty list says "You have no clients yet. Tap Add a client to add your first."; the foot line about Studio is gone. `useClients` gains `edit` and `archive`. Checked: no visible "Studio" anywhere on the Clients page. Not changed: the program form's "{Name}'s gym in Studio." about places, and the sign-in screen's Studio account wording. Manual chapter 4's opening, 4.5 and 4.6 rewritten without Studio; README; CHANGELOG. **Still open, put to Glenn**: accounts for trainers outside Trainability, kept in Studio as he wants, need changes in Studio (an account that isn't on the business's team, and its clients kept out of the business's lists, billing, messages and the CRM sync), which CLAUDE.md says to ask about before touching Studio; not started. **Tested** against the stand-in Studio, taught edit and archive: details changed (phone and pronouns), an emptied last name refused ("Last name is required"), archived and put back, another trainer's client a 404, the phone-only wording; in Chromium at 400px dark and 1200px light: Edit details from an open client, Save, Archive, the Archived tab, Put back on my list, the page text checked for "Studio" (none); no page errors, no sideways scroll; screenshots sent to Glenn. Commit: build 1.0.46.

- **Add a client from Coach, kept in Studio** (18 Oct 2026; Glenn: "The Coach trainer should be able to add new clients from Coach, what would be the best way to do it, store it here then sync to Studio? Or just create at Studio and sync it back here?"; I recommended creating them in Studio through Coach with no copy in Coach; Glenn: "Yes let's do this. But Coach should be able to work without Studio. I'm ok saving the clients on Studios db though"). Build 1.0.45. Not from Next up. **Asked** what "work without Studio" meant, with options; Glenn: "I mean, anyone (a trainer) can create an account at Coach to use its functionality. But if you have a Studio account, it just syncs it better. It's still ok to store login and clients on Studio that we just pull out for Coach." That is a larger piece needing Studio changes (accounts for trainers outside the business, kept apart from its clients and billing), so it was put to Glenn as a plan and not built; this entry is the Add a client part, which needs nothing from Studio. Asked too what to do when a client already exists: Glenn, "Link automatically". **Read in Studio** (`src/tabs/ClientsTab.jsx` `ClientFormDialog`, `src/hooks/useClients.js`, `server/index.js`): Studio's Add client asks `POST /api/clients/match` (email or phone; `matchAsSeenBy` cuts the answer for someone the asker can't reach), then either `POST /api/clients/:id/link` (put an existing client on a trainer's list; it also brings back one the trainer had archived, and for someone the asker can't already reach it checks the typed email or phone matches) or `POST /api/clients` (owner the signed-in trainer when no `trainerId`; `CLIENT_REQUIRED` first name, last name, email, phone; a complete email; a phone it can text; its own duplicate refusal). **In Coach**: `POST /api/clients` (`server/index.js`) takes first and last name, email, phone, and optionally birthday and pronouns (trimmed to Studio's field widths); checks Studio's four itself first, in Studio's words ("Last name and Email are required"), so a half-filled form isn't matched on what little it has; asks `/clients/match`; with the same email, links (done "linked", or "back" for one this trainer had archived) or, already on the list, does nothing ("already"); with only the phone the same, refuses (409 `phone_taken`: "Riley Hart already has that phone number in Studio. If this is them, use the email they have there; if it's someone else, use a different phone number."), because a phone is often a family's or twins' and linking the wrong person would show this trainer someone else's record (my reading of "Link automatically", which Glenn gave for duplicates); otherwise creates ("added"). Studio's refusals pass through as they are. The answer is the trainer's list again (`myClients`), the client's id and what happened; the new client's id is found as the one not on the list before. `useClients` gains `add`. **The page** (`src/tabs/ClientsTab.jsx`): **Add a client** beside the count opens a card: First name, Last name, Email, Phone (required), Birthday (optional), Pronouns (optional), "Kept in Studio, with your other clients. If Studio already has someone with this email, they're added to your list instead.", **Add client** ("Adding…") and **Cancel**; then a line in blue ("Jamie Ortiz added.", "… was already in Studio, so they're on your list now.", "… is back on your list.", "… is already on your list.") and that client opened on the Active list. The empty list now says "You have no clients yet. Tap Add a client, or add them in Studio."; the foot "Your clients are kept in Studio. To change a client's details, use Studio." (the open-Studio link went with the menu's, build 1.0.40). Manual 4.2 and 4.6; README; CHANGELOG. **Tested** against the stand-in Studio, taught match, link and create with Studio's checks and a few clients of other trainers: a new client added and on the list; missing fields named; a short phone refused in Studio's words; another trainer's client by email linked; a phone-only match refused with the name; adding someone already on the list said so; a trainer's archived client brought back. In Chromium at 400px dark and 1200px light: the form, adding Jamie Ortiz (opened on the list with he/him), linking Riley Hart, and the phone-only refusal; no page errors, no sideways scroll; screenshots sent to Glenn. **Not tested**: against Studio's real routes (its fixture is on Glenn's Mac); whether Studio sends a new client a welcome message when made this way is Studio's own behaviour, the same as its own Add client. Commit: build 1.0.45.

- **The role badge moved into the account menu, as Studio has it** (18 Oct 2026; Glenn: "Can you put the badge on the header inside the profile menu? See Studio how it's doing it"). Build 1.0.44. Not from Next up. **Where Studio does it**: not in Studio's main (still `e7854f5`, the shield in the header's badge row), but on its `account-menu` branch (commit `5c99c28`, 16 Oct 2026, "The account menu, the logo as the app switcher, Profile and the business's tabs off the bar"), read by fetching that branch: its `AccountMenu.jsx` has a `RoleBadge` under the name and email (an admin's or master's role on a small rounded pill, 2px 8px 2px 6px, radius 8, a 14px ShieldCheck and the role in 12px medium; Primary Master in the rich gold gradient with a 12px gold Sparkles at its top right, Master in the paler gold, Admin in lilac; anyone else the role as a word). **In Coach**: the shield and its hover-to-open label are gone from `src/chrome/Header.jsx` (with its `ROLE` map and the `ShieldCheck` and `Sparkles` imports), and the `.cx-badge` styles from `src/index.css` (the row, `.cx-badge-row`, stays for Billy and the account menu, and its Billy rules still apply). `src/chrome/AccountMenu.jsx` gains `RoleBadge` with Studio's look in Coach's colours: the same two golds, and Coach's blue (`--accent-soft` on `--accent`, as the header's admin shield was) where Studio has lilac; a trainer or front desk keeps the role as a blue word. Manual 3.1 loses the shield on the right, 3.5 says what the badge looks like; CHANGELOG. **Tested** in Chromium against the stand-ins: Glenn (Primary Master) at 400px dark and 1200px light, the header row now Billy and the account menu only, the menu showing the gold Primary Master badge with its sparkle; Tess (trainer) at 400px, "Trainer" as a word; no page errors; screenshots sent to Glenn. Commit: build 1.0.44.

- **The logo kit again: a slightly bigger mark** (18 Oct 2026; Glenn, sending a new `trainability-coach-logo.zip`: "Let's update the logo kit again, slightly bigger logo"). Build 1.0.43. Not from Next up. Unpacked in the scratchpad (`logo-kit-3`) and compared with `brand/` (build 1.0.42) side by side in Chromium: every file differs except that README.txt is the same as the last kit's. The app icon's white hex is larger in its navy square; the badge is a touch wider (its viewBox 182 × 180, was 168.4 × 180), and the lockup and favicon follow; the lockup's COACH outlines are unchanged (`CoachWordmark.jsx` untouched). **Checked**: the app-icon PNGs are fully opaque; on the 512 px icon the white now reaches 192 px from the centre (was 174), still inside the 204.8 px maskable safe circle, so Android's crop won't cut the hex. The header's badge is drawn into a 36 × 36 box, which the wider viewBox fits without a change. **Put in place** exactly as in build 1.0.42: `brand/` replaced, with the "In the app" section added back to its README; the same copies into `src/assets/` (badges, lockups, `coach-app-icon.png` from the 192) and `public/` (`apple-touch-icon.png` from app-icon 180, `coach-app-icon-192/512.png`, `favicon.svg`, `favicon.ico`); `?v=3` → `?v=4` on the icon addresses in `index.html` and `public/manifest.webmanifest`, with the note in `index.html` saying so. **Tested** in Chromium against the stand-ins: the four icon addresses at ?v=4 answered 200 and the manifest lists them; the icon rounded as on an iPhone, the favicon, the header badge and the apps panel (dark) and the sign-in lockup; no page errors; the comparison and screenshots sent to Glenn. **Glenn's to do**, as before: after the deploy, remove Coach from the iPhone's home screen and add it again from Safari. The manual's pictures `docs/images/01`–`04` still show the earlier mark, for `npm run screenshots` on the Mac. Commit: build 1.0.43.

- **The updated logo kit, and the app icon with it** (18 Oct 2026; Glenn, sending `trainability-coach-logo.zip`: "Here's an updated logo kit. Make sure the app icon updates too"). Build 1.0.42. Not from Next up. Unpacked in the scratchpad and compared with `brand/` file by file and side by side (a preview in Chromium): every file had changed. The mark gains a centred dot inside the C and a larger, bolder chevron that picks up where the C stops; the app icon is now a flat Navy (#172A3A) full-bleed square with the white hex, rather than the #0B4F6E-to-Navy gradient drawn in build 1.0.19 (the kit's own icon, taken as it is); the favicon follows; the lockup's TRAINABILITY® COACH lettering is unchanged (the same outline paths, so `CoachWordmark.jsx` needed nothing). The kit's README now names Sky for "chevron, dot and COACH on dark". **Checked before use**: the app-icon PNGs are fully opaque (alpha 255 everywhere, corner #172A3A), so iOS won't fill anything with black; on the 512 px icon the white reaches 174 px from the centre, inside the 204.8 px maskable safe circle, so the `maskable` entry still holds. **Put in place**: `brand/` replaced with the kit; its copies in the app: `src/assets/coach-badge-light.svg` and `-dark.svg` (the header badge), `coach-lockup-light.svg` and `-dark.svg` (the sign-in screen), `coach-app-icon.png` (the kit's 192, the apps panel), `public/apple-touch-icon.png` (the kit's app-icon 180, not its favicon-180, which is the hex alone), `public/coach-app-icon-192.png` and `-512.png` (the manifest), `public/favicon.svg` and `favicon.ico`. `brand/README.txt` is the kit's, with a section added listing those copies and the version rule. **The icon updates on phones**: `?v=2` → `?v=3` on the apple-touch icon, the manifest link and the manifest's three icons (`index.html`, `public/manifest.webmanifest`), so a phone asks for the new file; the note in `index.html` says why. **Tested** in Chromium against the stand-ins: all four icon addresses with ?v=3 answered 200 and the manifest lists them; the sign-in lockup (light), the header badge and the apps panel (dark), the icon rounded as on an iPhone and the favicon; no page errors; screenshots sent to Glenn. **Not done here**: the manual's pictures (`docs/images/01`–`04`) still show the old mark; `npm run screenshots` needs Studio's fixture and a test account, so it is for Glenn's Mac. **Glenn's to do**: after the deploy, remove Coach from the iPhone's home screen and add it again from Safari (Share → Add to Home Screen); an iPhone keeps the icon it was given. Commit: build 1.0.42.

- **Studio's typography, set once for the whole app** (18 Oct 2026; Glenn: "Match Trainability Studio's typography so Coach looks like part of the same product", with the fonts and rules: one Google Fonts import of Roboto 300–700 and Quicksand 500–700; UI and body 'Roboto', -apple-system, system-ui, sans-serif; headings Roboto 500 with 0.01em; the "Trainability" wordmark text Quicksand 600 with 0.01em, Quicksand being the free stand-in for the logo's licensed Katahdin Round; no other fonts; in the shared global CSS, not per component). Build 1.0.41. Not from Next up. Coach was already Roboto (a `<link>` in `index.html`, Roboto only). Now: the one `@import url(…)` Glenn gave is the first line of `src/index.css` (before `@import "tailwindcss"`, as an @import must be; the build keeps it first), and the `<link>` is gone from `index.html`, leaving its two preconnects. The body's stack lost "Segoe UI" and Arial to match the rule exactly. A base rule gives h1–h6 Roboto 500, 0.01em (`cx-display` already was, now the same stack). New `@utility cx-wordmark` (Studio's `.iw-wordmark`, read in its theme.jsx: the same three properties). The only place "Trainability" is written as a wordmark in text is the printed program's "TRAINABILITY® COACH" (`PrintProgram.jsx`), which drops `tracking-widest` and `font-semibold` for `cx-wordmark`; the logo and COACH lettering stay the kit's SVGs, and "Trainability" in sentences ("Couldn't reach Trainability…") stays body text. CLAUDE.md's line on the look says so. **Tested** in Chromium: on Home the body computed Roboto 400 and a heading Roboto 500 at 0.24px (0.01em), with Roboto 400, 500 and 600 loaded from Google; on the print page the wordmark computed Quicksand 600 at 0.12px and Quicksand 600 loaded; check-ui and the build clean; screenshots sent to Glenn. Commit: build 1.0.41.

- **Open Studio taken out of the account menu** (18 Oct 2026; Glenn: "Can you remove the “open studio” from the profile menu?"). Build 1.0.40. Not from Next up. The menu item (`src/chrome/AccountMenu.jsx`) and its unused `ExternalLink` and `STUDIO_URL` imports are gone; Studio is opened from the apps panel under the logo only, as on Studio's own header. Manual 3.5's list and the glossary's Account menu line; CHANGELOG's two mentions. Asked in the same message, and answered without a change for now: opening Studio from the apps panel when Coach runs as a home-screen app. The link already opens in the same window (no `target`), but Studio is another site (trainabilitystudio.com), and a home-screen web app can't hand a link to another home-screen web app: iPhone shows it in its own browser sheet, Android in a browser bar inside Coach. Put to Glenn with the options. Build and docs check clean. Commit: build 1.0.40.

- **The account menu and Billy's panel, one at a time** (18 Oct 2026; Glenn: "When the profile menu opens, Billy's panel should close, and vice versa"). Build 1.0.39. Not from Next up. `AccountMenu` (`src/chrome/AccountMenu.jsx`) now takes `billy` from the header: its menu opening calls `billy.setOpen(false)`, and Billy opening (by his button, or by Ask Billy from a program or a dialog) closes the menu, both as effects so it holds however either is opened. Before, opening Billy with the menu open already closed the menu (its outside-press handler), but with Billy open the account menu was blurred and not tappable (build 1.0.38's `pointer-events: none` on the rest of the header), so a tap on it only closed Billy. The menu's wrapper is now `.cx-account` and stays tappable over the grey (`src/index.css`), still greyed and blurred until tapped. Manual 6.1; CHANGELOG. **Tested** in Chromium at 400px dark and 1200px light: Billy open, the photo tapped: menu open, Billy and the veil gone; then Billy tapped: Billy open, menu closed; the menu opened from the keyboard; no page errors; screenshots sent to Glenn. Commit: build 1.0.39.

- **Billy's button joined to his panel, and the screen behind greyed and blurred** (18 Oct 2026; Glenn: "Make sure Billy's button connect with the panel, when his panel is open, blur and greyscale everything in the background"). Build 1.0.38. Not from Next up. **Joined** (`src/index.css`): open, `.cx-billy-button-open` takes the panel's fill (`--chalk`) and outline, squared off at the bottom (10px corners on top only), with `::after` a neck of the same fill and side outlines from the button's bottom down over the panel's top outline (height `0.75rem + 7px`: the header's bottom padding plus the panel's 6px gap and its 1px border; measured in Chromium: button bottom 48, neck bottom 67, panel top 66), as the logo badge and the apps panel already do. The arrow is cerulean. Found on the way: the hover tint (`:hover`, more specific) still painted the open button purple under a mouse, so the open rule covers `:hover` too. **Behind him** (`src/chrome/Header.jsx`, `src/index.css`): a veil, `.cx-billy-veil`, fixed over the whole page at z-index 35 with `backdrop-filter: grayscale(1) blur(4px)` and a light wash of the page colour, covering the bottom tab bar (z 30) too. It is put on `document.body` with a React portal, because the header's own `backdrop-filter` makes it the containing block for anything fixed inside it. The header rises to z-index 40 while he is open (`.cx-headbar-billy`, with its own grey blur), so his button and panel stay sharp above the veil, and the rest of the header (the logo, COACH, the role badge, the account menu) is filtered in place: `grayscale(1) blur(2px)`, 70% opacity, not tappable. Tapping the veil, or anywhere in the header outside the button and panel, closes him, as Esc already did; tapping inside the panel doesn't. Manual 6.1; CHANGELOG. **Tested** in Chromium at 400px dark and 1200px light on My equipment: the shapes met with no gap, the page and header blurred grey, a tap on the background closed him and took the veil away, a tap in his box kept him open; no page errors; screenshots sent to Glenn. Commit: build 1.0.38.

- **Studio's places all synced to every trainer, and a client's gym followed when it changes** (18 Oct 2026; Glenn: "Will their home gym sync with Studio, just in case that changes in Studio? Also, make sure all the places within that business (their home gyms business) syncs with the trainer here as well."). Build 1.0.37. Not from Next up. **The answer to the question**: for a new program, yes already (Coach reads the client's gym from Studio's `/api/clients` each time the form asks); but a client gym's name could lag up to ten minutes behind a rename in Studio, and a program already made kept its place silently. Both fixed. **All of Studio's places** (Studio is one business, its places listed by `/api/locations`): `equipment.syncStudioPlaces(trainerId, studioPlaces, yoursId)` replaces `linkStudioPlace` and `linkClientPlace`. For each live place in Studio the trainer gets one place linked by `studio_place_id` (made the first time, renamed when Studio renames it, brought back if put away); `from_studio` now means only "the trainer's own place in Studio" (their `defaultPlaceId`), marked `yours`; one Studio no longer has (removed or archived there) is put away here, answers kept. `syncStudioPlace` in `server/index.js` now always reads `/locations`, not only for a trainer with a default place, still at most every ten minutes per trainer unless `force`. `shapePlace` marks every linked place `fromStudio` (name from Studio, not renamed or removed here: "This place's name comes from Studio. Change it there." / "This place comes from Studio, so it stays while Studio has it.") and `yours` for their own; `placesOf` orders theirs first, Studio's others next, then their own places. A place a trainer had linked by hand before (a client's gym, build 1.0.36, renameable then) is now one of Studio's and follows its name. My equipment says "Your place in Studio." or "One of Studio's places." **The client's gym**: `GET /api/clients/:client/place` now syncs Studio's places first, every time (one call to `/locations`), and returns `equipment.placeForStudio`. **A program made before the gym changed**: `GET /api/programs/:id` reads the client from Studio; when they have a gym in Studio and the program is for a different one of Studio's places, or for no place, it adds `gym` ("Jordan's gym in Studio is Trainability Eastgate; this program is for Trainability Northside.") and the designer shows it under the details with an Info icon and **Use Trainability Eastgate**, which sets the program's place; it disappears once the place matches. A place of the trainer's own (a client's home) is never questioned. Only on opening, not on every edit, to keep calls to Studio down. Manual 3.7 step 2, 5.1 step 8 and a paragraph after the program's check; CHANGELOG. **Tested** against the stand-in Studio, given a third place, Eastgate, and Jordan's gym switchable: both trainers got Downtown (theirs), Northside and Eastgate, then their own; a program for Jordan at Northside opened with no note; with Jordan moved to Eastgate and Eastgate renamed "Trainability Eastgate Studio", the client place route returned the new name at once, opening the program gave the note, and **Use** moved it (note gone); with Eastgate archived in Studio, it left the trainer's places and Jordan, back at Northside, got Northside. In Chromium at 400px dark: the note and Use, and My equipment's list; no page errors, no sideways scroll; screenshots sent to Glenn. **Not tested**: against Studio's real places and client records. Commit: build 1.0.37.

- **A client's gym in Studio as "Where they train"** (18 Oct 2026; Glenn, quoting my last report: "“Studio also records which of its gyms a client belongs to, but it doesn't send that to Coach. Using a client's gym for "Where they train" would need a small change to Studio; say if you want that.” — make this possible"). Build 1.0.36. Not from Next up. **What I had said was wrong**: reading Studio again (`server/people.js`, `clientRow`), its `/api/clients` already sends a trainer's own clients `homePlaceId` (their home gym, home-gym.js, "like a trainer's default place, for clients and members"), `placeIds` (memberships, from `client_places`) and `archivedPlaceIds` (memberships ended). Coach's `myClients` had simply dropped them. So no Studio change after all. **In Coach**: `myClients` (`server/index.js`) now passes on one field, `studioPlaceId`: the home gym, else the first membership not ended, else null (the memberships themselves, plans and prices, stay out). New `GET /api/clients/:client/place` (own clients only) names it from Studio's `/locations` and returns it as one of the trainer's places through `equipment.linkClientPlace`: the trainer's place already linked to that Studio place (their default one first; brought back if put away), or a new one (tpl id, Studio's name, `from_studio` 0, so an ordinary place they may rename or remove). Being linked by `studio_place_id`, it shows whatever the Primary Master set there for everybody (build 1.0.35). **The form** (`DetailsForm`): choosing a client asks for it; with a gym, "Where they train" moves to it (added to the list if new) with "{First name}'s gym in Studio." under it; with none, it goes back to the trainer's first place (found in testing: it had stayed on the previous client's gym). Manual 5.1 step 8; CHANGELOG. **Tested** against the stand-in Studio (Avery: memberships at Downtown and an ended one at Northside; Jordan: home gym Northside; Sam: neither): Avery gave Downtown (for Glenn and Tess, their default-place row), Jordan Northside (Glenn's earlier Northside row reused; a new one made for Tess, with the Primary Master's kettlebells yes on it, locked), Sam none; Coach's `/api/clients` carried only `studioPlaceId` more. In Chromium as Tess at 400px dark and 1200px light: Jordan → Northside with the line, Sam → back to Downtown, Avery → Downtown with the line; no page errors, no sideways scroll; screenshot sent to Glenn. **Not tested**: against Studio's real client records. Commit: build 1.0.36.

- **The Primary Master sets the equipment at Studio's places, for every trainer** (18 Oct 2026; Glenn: "Have the ability for primary master to set the equipment for places connected to studio, so trainers don't need to edit it."). Build 1.0.35. Not from Next up. Not asked first; decided and reported: the Primary Master's answers win and are locked, and anything they leave unanswered a trainer can still answer for themselves (so a trainer is never stuck with "not known"). **Data** (`server/equipment.js`): the answers set for everybody live in the same tables as a trainer's, under one Coach place per place in Studio owned by `EVERYONE` ("studio", never a trainer's id) and linked by `studio_place_id`; these rows take tpl ids like any place (no new tag asked for: they are Coach places). `everyonesPlaces(studioPlaces)` makes one for each live place in Studio the first time it is seen, follows Studio's name, and puts away one gone from Studio, answers kept. `equipmentOf(trainerId)` now merges (`answersOf`): at a trainer's place linked to a place in Studio, an answer set for everybody replaces theirs and is marked `locked`; pieces set for everybody come first, locked, then the trainer's own not already among them. Because the checks, the suggestions, the swaps and Billy's my_equipment all read `equipmentOf`, they all see the merged answers with no other change. `lockedAnswer(trainerId, placeId, kind, name)` says whether one is set for everybody. `removeItem` takes the source for its history. **Routes** (`server/index.js`): `equipmentFor(req, user)` replaces the equipment routes' answers and, for the Primary Master (`isPrimary` and master, as `asPrimary`), adds `everyone` from Studio's `/locations` (null if Studio can't be read). New, Primary Master only, anyone else a 404: `PUT /api/everyone/places/:place/categories/:key`, `POST /api/everyone/places/:place/items`, `DELETE /api/everyone/items/:id`, saving with source "primary". A trainer's `PUT /api/places/:place/categories/:key` and `POST /api/places/:place/items` refuse a locked one: "The Primary Master has set this for everyone at this place. Ask them to change it." Billy's `remember_equipment` refuses the same, telling him to send the trainer to the Primary Master. **The page** (`src/tabs/EquipmentTab.jsx`): the Primary Master gets "Places in Studio, set for every trainer" under their own places, with a building icon, and for one chosen "What you answer here is set for every trainer whose place in Studio this is. They see it, and can't change it.", "At {place}, for every trainer, is there…" and "Is it there?" when adding a piece. A trainer sees a grey "Set for everyone" with a lock on each locked answer, its Yes/No disabled, no bin on a locked piece, and under their Studio place "Answers marked Set for everyone come from the Primary Master; ask them to change one." Manual 3.7; CHANGELOG. **Tested** against the stand-in Studio (Tess given Downtown as her default place): Glenn's `everyone` listed Downtown and Northside; he set dumbbells yes, barbells no and a leg press ("up to 400 lb"), saved as "primary"; Tess's Downtown showed all three locked, Where I usually train untouched; her change to barbells and to the leg press refused with the message, kettlebells saved as hers; the everyone route a 404 for her; Glenn's own Downtown showed his set answers locked too; suggestions on a Downtown program for Tess left out barbells. In Chromium at 400px dark (Glenn and Tess) and 1200px light (Glenn): no page errors, no sideways scroll; four screenshots sent to Glenn. **Not tested**: Billy's refusal through a real model (the stand-in Claude doesn't call that tool), and against Studio's real `/api/locations`. Commit: build 1.0.35.

- **The trainer's place in Studio as one of their places** (18 Oct 2026; Glenn: "On the “where they train”, if the trainer is connected to a place in Studio, let's get that information from Studio as well and make that an option here."). Build 1.0.34. Not from Next up. **What Studio has** (read in its repository; nothing in Studio changed): a trainer is linked to a place by `users.default_place_id`, sent as `defaultPlaceId` on `/api/auth/me` (which Coach already asks); `/api/locations`, open to any signed-in account, lists the places (id, name, address …, `archivedAt`). No trainer-to-several-places table exists; `client_places` (a client's gym memberships) isn't on `/api/clients`, so a client's own place was left out. **In Coach**: `coach_places` gained `studio_place_id` and `from_studio` (in `COLUMNS`, `server/db.js`). `syncStudioPlace` in `server/index.js`, run by `GET /api/equipment`, `GET /api/programs` and Billy's `POST /api/assistant`, at most every ten minutes per trainer (an in-memory map), reads `/locations` when the trainer has a default place and calls `equipment.linkStudioPlace`: the first time, it makes a Coach place (a tpl id, as any place) linked to Studio's id and named as Studio names it; later, it follows a rename in Studio and brings it back if it was put away; when Studio's place for them changes, the old one loses `from_studio` and stays as an ordinary place with its answers, and the new one is made. If Studio can't be reached, places stay as they were (a warning in the log). `placesOf` lists the Studio place first (`ORDER BY from_studio DESC`) and marks it `fromStudio`, so the new-program form, which starts on the first place, starts there; a trainer whose first look comes with a Studio place gets only that, not "Where I usually train". It has its own checklist and pieces like any place, and Billy sees it by name. `PATCH /api/places/:place` refuses it ("This place's name comes from Studio. Change it there.") and `DELETE` too ("This is your place in Studio, so it stays."; `archivePlace` now returns "last", "studio" or null). My equipment shows "Your place in Studio. Its name comes from Studio, so it's changed there." instead of Rename and Remove this place. A first "(Studio)" after its name in the program form's place box was cut off at desktop width, so the name stands alone. Manual 3.7 step 2 and 5.1 step 8; CHANGELOG. **Tested** against the stand-in Studio, taught `defaultPlaceId` and `/api/locations`: Glenn's account got "Trainability Downtown" first, marked, then "Where I usually train"; renaming and removing it were refused with those messages; a Yes to dumbbells saved on it; Tess, with no default place, saw only her own; renamed in the stand-in to "Trainability Downtown Gym", Coach followed with the answer kept; moved to Northside, Northside came first with nothing answered and Downtown stayed as an ordinary place with its Yes; moved back, Downtown was the Studio place again. In Chromium at 400px dark and 1200px light: My equipment and the new-program form starting on it; no page errors, no sideways scroll; two screenshots sent to Glenn. **Not tested**: against Studio's real `/api/locations` and a real trainer's default place. Commit: build 1.0.34.

- **The client's level from their programs, and progression in the suggestions** (18 Oct 2026; Glenn: "The workout level “beginner, intermediate,.. etc” should start with what we can extract from the client. So if the client is intermediate, we don't need to recommended an intermediate exercise (unless it fit with the current pattern for the program)"). Build 1.0.33. Not from Next up. **Asked first**, with recommendations: where the level comes from (Coach knows only name, birthday, join date and session dates from Studio; Studio's enquiry form does ask a fitness level, but reading it would need a Studio change), and what the second sentence meant. Glenn: "Coach only, also try to determine what level they are based on the client's workout programs. We should also ask the trainer their fitness level when creating a new program (If we don't have this information already)", and "Based on what we know about program design, recommended harder exercises. See how many program they have and how the progression is there, or even the regression." So no Studio change. **The level** (`historyOf` in `server/programs.js`): the trainer's own programs for the client, archived ones too (they are history), oldest first, each with the average library level of its exercises. The level is the latest program's; one level up when the client has been on programs at that level for `WEEKS_TO_MOVE_UP` (12) weeks, counted from the first of the unbroken run at that level, without stepping back, and the latest program's exercises reach about its level (average within half a level). 12 weeks is my choice, not a principle from a book: Glenn can change it. Trend: "down" when the last program's level was lowered or its exercises averaged a quarter-level easier than the one before; "up" the other way. The reason is a sentence ("1 program with you, on beginner programs for 15 weeks without stepping back: time for intermediate."; "2 programs with you, getting harder from one to the next. The last, “Next block”, was intermediate."; "… Their last program stepped back to easier exercises, so beginner for now."). New route `GET /api/clients/:client/level` (own clients only, like limitations). **The form** (`DetailsForm` in `src/programs/Designer.jsx`): a new program's level now starts empty ("Choose…", required) and is filled from the route when a client is chosen, with "Coach IQ: {reason}" under it; with no programs, "No programs for {first name} yet. What's their fitness level?" and the program can't start until one is chosen (the browser's own "Please select an item in the list."). Editing a program is unchanged. Found on the way: the made-up name stayed "Avery's program" after switching to another client; it now follows the client while it is still the made-up one. **Progression** (`context()` now carries the client's history from programs made before this one): every exercise done, the next harder step of each (the library's `harder` links; 159 of 301 versions have them) and every easier step down the chain (new `library.easierOf`, walked transitively, so past a goblet squat is past a box squat and a sit to stand). `rank()` gives a next step +3 and an outgrown one −3; the level ceiling stays (nothing above the client's level). A next step's reason gains "A step on from Goblet squat, from an earlier program." The check adds a grey note, from "The client's earlier programs": "Sit to stand is a step back from Goblet squat, which Avery Stone did in an earlier program. Fine if that's the plan." Billy's tools are unchanged. Manual 5.1 step 8, 5.2 step 2 and the marks table; CHANGELOG. **Tested** against the stand-ins (a second stand-in client, Jordan Lee, added for it): Foundations (beginner: goblet squat, cable pull-through, incline push-up, split squat) dated 15 weeks back gave intermediate with the move-up reason, dated 5 weeks back gave beginner; a new intermediate program then suggested Smith machine squat, Romanian deadlift and Push-up as steps on from those, and Inverted row; Strength · quads, hamstrings, glutes put four steps on first (Smith machine squat, Romanian deadlift, Rear-foot-elevated split squat, Reverse lunge); adding Sit to stand gave the step-back note. In Chromium at 400px dark and 1200px light: the level and reason for Avery, the question for Jordan, blocked without a level; no page errors, no sideways scroll; three screenshots sent to Glenn. Commit: build 1.0.33.

- **Coach IQ remembers its answers for the next exercise** (18 Oct 2026; Glenn: "Next exercise they add, remember this setting so it opens to the next add exercise with it"). Build 1.0.32. Not from Next up. The Coach IQ card's answers (what we're working on, the muscle groups and any muscles picked under them) are kept per program on the device, in localStorage under `cx-iq-ask:<programId>`, in `src/programs/Designer.jsx` (`lastAsk`, `rememberAsk`), and passed to `ExerciseDialog` as `remembered` / `onRemember`. Its `Pick` step starts from them (dropping any kind or group the vocabulary no longer has) and reports every change back, so un-choosing something is remembered too. Kept per program rather than for everything, since a lower-body program and an upper-body one want different answers; kept on the device rather than in the database, since it's a convenience and not part of the program. Manual 5.2 step 2; CHANGELOG. **Tested** in Chromium at 400px dark against the stand-ins: the first open had nothing chosen; after choosing Strength · Legs › hamstrings and adding Dumbbell Romanian deadlift, the next open had the same three chosen and suggested Kettlebell Romanian deadlift, Cable pull-through and Banded good morning; after un-choosing Strength, closing and reloading the page, it opened with Legs › hamstrings only. No page errors; the screenshot was sent to Glenn. Commit: build 1.0.32.

- **Coach IQ's questions in a yellow card** (18 Oct 2026; Glenn: "Can you put these optional questions inside a yellow card, with Coach IQ as title. Remove the optional texts in it"). Build 1.0.31. Not from Next up. In the add-an-exercise dialog's first step, "What are we working on?" and "Muscle groups" (and a chosen group's muscles) now sit in a card titled **Coach IQ** with a light-bulb, and the "(optional)" after each question is gone. Coach's gold tokens (`--gold…`, used by the header's badge) were set for light mode only, so the card has tokens of its own in `src/index.css` for both: `--iq-card` (#FBF3D6 light, #33290E dark), `--iq-card-line` (#E6D49C, #6B5A22), `--iq-ink` (#4F3B00, #F6DD8A) and `--iq-chip` (white at 75% light, black at 28% dark) for an unchosen chip; a chosen chip stays cerulean with white words, as everywhere else. The search and Coach IQ's suggestions stay below the card. Manual 5.2 step 2. **Tested** in Chromium at 400px, light and dark, with Strength · Legs › hamstrings chosen: readable in both, no page errors, no sideways scroll; both screenshots sent to Glenn. Commit: build 1.0.31.

- **"What are we working on?" as five kinds of training** (18 Oct 2026; Glenn: "The answers on “what are we working on” is a bit weird. I would rather have strength, cardio, balance, mobility.. The other options there seems out of place. What do you think?", then, after I agreed and proposed five with Power, "Go with the five"). Build 1.0.30. Not from Next up. **Why**: the eleven choices of 1.0.27 were movement patterns (Squat, Hinge, Single leg, Push, Pull, Carry, Jumping) mixed with kinds of training (Conditioning, Mobility, Balance) and Core, which is also a muscle group; with the muscle groups answering where, the first question is better as what quality is being built. **The five** (`WORK_ON` in `server/programs.js`, each now matching the purposes Coach IQ's families are tagged with rather than patterns): **Strength** (strength, muscle or control, not breathing drills), **Power** (power: swings, woodchops, throws, jumps, cleans, snatches, sprints), **Cardio** (conditioning, or endurance work that is itself conditioning, so a wall sit isn't cardio), **Balance** (balance), **Mobility** (mobility, and breathing). Ranking (`suggestFor`): main lifts first for Strength or for muscles alone; Power and Cardio rank by their own purpose rather than the program's goal; stretches only for Mobility as before. Billy's `suggest_exercises` takes the same five and his program line says so. Squat, hinge, push and pull are no longer choices; Strength with a muscle group gives the same precision (Strength · Legs › hamstrings: Dumbbell Romanian deadlift, Cable pull-through, Banded good morning, Kettlebell deadlift, Kettlebell clean, Stability ball hamstring curl). Checked each: Strength gave squats, bridges, a hip thrust, a Romanian deadlift and lunges; Power a kettlebell swing, a woodchop, a Russian twist, pogo hops, a skater jump and a clean; Cardio a swing, high knees, mountain climbers, a bear crawl, running and marching; Balance lunges, a step-up, getting up from the floor, sit to stand and a single-leg stand; Mobility stretches and a Turkish get-up; Cardio with quads running, a sled push, an air bike, a rowing machine and a stair climber; Power with chest the medicine ball chest pass. Manual 5.2 step 2; CHANGELOG. **Tested** in Chromium at 400px dark and 1200px light: the five chips, Strength · Legs › hamstrings, then Cardio · hamstrings, and Ask Billy for ideas asking "I'm working on cardio, for the hamstrings"; no page errors, no sideways scroll; the screenshot was sent to Glenn. Commit: build 1.0.30.

- **Muscle groups as six top-level choices that open to their muscles** (18 Oct 2026; Glenn: "I would rather have chest, shoulders, arms, core, legs as the top level muscle group categories (having all the sub categories hidden), then when they select one of these, the next sub category under that group opens up"). Build 1.0.29. Not from Next up. **Asked first**: his five left out the back muscles (lats, upper back, traps, lower back); recommended a sixth group, Back, and Glenn chose it. **Groups** (`MUSCLE_GROUPS` in `server/programs.js`, now with keys): Chest (chest), Shoulders (front, side and rear delts, rotator cuff), Back (lats, upper back, traps, lower back), Arms (biceps, triceps, forearms), Core (core, obliques, pelvic floor), Legs (quads, hamstrings, glutes, adductors, abductors, hip flexors, calves, tibialis), the library's 23 muscles. **In the dialog** (`ExerciseDialog.jsx`): "Muscle groups (optional)" is always shown as six chips, any number; a chosen group means all of its muscles, and opens under it, marked by a blue rule, "Legs: all of them, or tap to narrow" with its own muscles as chips; muscles tapped there narrow that group to them; tapping the group again closes it and drops its muscles. Chest, with one muscle, opens nothing. The heading and Billy's question say a whole group by its name ("Coach IQ suggests: legs", "I'm working on chest") and a narrowed one by its muscles. The old fold of all 23 muscles is gone. **Ranking, found by trying each group**: a whole group first gave odd lists (Legs: three Cossack squats and a sled drag, then lunges, running and foam rolling ahead of any squat or hinge), because an exercise counted for every muscle it touched, main or other. Now (`suggestFor`) main muscles count, capped at two, other muscles only when no main one matches; main lifts are preferred unless a kind of movement was chosen; one version of each family comes before a second; and stretches and breathing come up only when Mobility is chosen or the program is for mobility. After that, Legs gave Cossack squat, Dumbbell Romanian deadlift, Forward lunge, Rear-foot-elevated split squat, Jump squat, Cable pull-through; Shoulders presses, a pike push-up, an upright row and a face pull; Back rows, a rowing machine, a scapular pull-up and a pulldown; Chest a push-up, a banded press, a fly and a pullover; Arms a hammer curl, push-ups, presses and a bench dip; Core a carry, a side plank, a woodchop, a Russian twist and a Pallof press; glutes alone a glute bridge and a hip thrust among the squats and lunges; Mobility with lats Child's pose. Manual 5.2 step 2. **Tested** in Chromium at 400px dark and 1200px light: no group open at first, Legs opening its eight muscles and narrowing, glutes narrowing further, Chest adding without opening anything, Legs closing and clearing its muscles, and Ask Billy for ideas with "I'm working on chest"; no sideways scroll. A console error "Manifest: Line: 1, column: 1, Syntax error." came and went between runs: the manifest served is valid JSON (`application/manifest+json`), and the tests load the page twice in quick succession, which cuts the first page's manifest fetch short; not seen when loaded once. The screenshots were sent to Glenn. Commit: build 1.0.29.

- **Screenshots shown to Glenn in cloud sessions** (18 Oct 2026; Glenn: "Make sure you show me screenshots when I'm asking on cloud environment"). Build 1.0.28. Not from Next up. Until now screenshots taken in the cloud's Chromium were looked at by Claude and described in words; Glenn can't open the cloud's copy of the app, so he saw none of it. Written into CLAUDE.md under Testing and safety, as a rule for every cloud session: take screenshots of what was built or changed (phone width, and desktop where it matters) and send them with the report. The last three builds' pictures were sent at once: the "What kind of program?" step (1.0.25), "What are we working on?" with the muscle groups open (1.0.27) and the exercise's details in the dialog (1.0.26), all at 400px in dark mode. Commit: build 1.0.28.

- **"What are we working on?" in the add-an-exercise dialog** (18 Oct 2026; Glenn: "On the “add an exercise” have an optional “what are we working on?” question with an optional option about muscle groups, this will help Billy narrow the exercise recommendations to a more precise way."). Build 1.0.27. Not from Next up. **The question**, at the top of the dialog's first step: "What are we working on? (optional)", chips for a kind of movement (`WORK_ON` in `server/programs.js`: Squat, Hinge, Single leg, Push, Pull, Core, Carry, Jumping, Conditioning, Mobility, Balance, each the patterns it covers, push and pull including their single-muscle work), one at a time, tapped again to clear; and "Muscle groups (optional)", folded until tapped (with a count when any are chosen), the library's 23 muscles in five groups (`MUSCLE_GROUPS`: Legs and hips, Chest and shoulders, Back, Arms, Core), any number. **What it does**: `suggestFor()` and `GET /api/program-days/:id/suggestions?workOn=…&muscles=a,b` (without either, the day's Could come next as before): versions passing the place, the level and the limitations as always, of that kind, and working those muscles (a main muscle counting three, another one), not already on the day, the closest muscles first, then as suggestNext ranks, six at most, each "Works the hamstrings and glutes." (with ", and some …" for other muscles) and a starting dose; the heading says "Coach IQ suggests: Pull · biceps"; nothing found says "Nothing in the library passes the place, the level and the limitations for that. Try fewer muscles, or another kind of movement."; unknown muscles are ignored. **Billy**: a new tool `suggest_exercises` (program, day, workOn, muscles, each from the same lists) giving the same narrowed list with the day's name, and his program line says to suggest from it when they say what they are working on; "Ask Billy for ideas" under the list closes the dialog and asks him, for example "In my program “Avery” for Avery Stone (prg…): For Day A, I'm working on pull, for the biceps. What would you add?" (or "What should I add next on Day A?" with nothing chosen). A first wording of the reason line repeated the family's name ("Push-Up. Works triceps."); it now says only what it works. Manual 5.2 (a new step 2, the rest renumbered); CHANGELOG. **Tested** against the stand-ins: the vocabulary (11 kinds, 23 muscles in 5 groups); Pull gave rows and pulldowns; glutes and hamstrings gave Romanian deadlifts, a pull-through and a good morning; Pull and biceps gave curls and a chin-up; carry with pelvic floor gave the nothing-found words; an unknown muscle was ignored; Billy's tool for "Day B", push, triceps gave push-ups and presses with starting doses; in Chromium at 400px dark and 1200px light, choosing Pull, then biceps, then clearing Pull narrowed the list each time, and Ask Billy for ideas asked him with the choice; no console errors, no sideways scroll. **Not tested**: Billy's real answer (no key in the cloud). Commit: build 1.0.27.

- **A dialog for adding and changing an exercise** (17 Oct 2026; Glenn: "When adding a new exercise, have a dialog asking what exercise, reps, sets, etc before adding it to program. Right now, the exercise details is kind of hidden and not very helpful."). Build 1.0.26. Not from Next up. **Before**: Add an exercise was a search box under the day that put the exercise on at once with nothing filled in, Could come next's Add did the same with the starting dose, and the details hid behind a small "Sets, reps…" link that opened a compact form in the row. **Now**: `src/programs/ExerciseDialog.jsx`, a dialog (a sheet from the bottom on a phone, centred on a computer, Escape and × close it, its middle scrolls), titled "Add an exercise to Day A" or "Change the exercise". Step 1, **Which exercise?**: a search box (any name the trainer uses, through `/api/programs-find`), and before anything is typed, "Coach IQ suggests for a full body day" with the day's suggestions and why. Step 2: a panel saying what the exercise is (the trainer's name, the library's name, the master name, Level, Works with its other muscles, Needs, or "Your own exercise" with its note), what Coach IQ says about it for this client and place before it goes in (red octagon to stop, orange triangle to take care, grey note), and **Change exercise**; then "How it's done (all optional)", six labelled boxes in two columns with an example in each and a hint under it (Sets "Or a range, such as 1–3.", Reps "Or a time, or each side.", Load "In your units.", Effort "Or RPE 7.", Tempo "Down, pause, up, pause.", Rest "Between sets."), Note, and the superset tick (not for a day's first exercise); filled from Coach IQ's starting point when an exercise is chosen, unless the trainer has typed something, and **Coach IQ's starting point** puts it back. **Add to Day A** (or Save) is the dialog's one primary; a refused save keeps it open with the server's words in red. **Server**: `programs.preview()` and `GET /api/program-days/:id/preview?exercise=…` (the writer's only, a 404 otherwise): the exercise's brief, the points (retired; the place's equipment, stop or ask; the client's limitations, stop or make easier; above the client's level) and `doseFor` the program's goal and level (an accessory a set less), with rest in words. **The designer**: Add an exercise opens the dialog at step 1; Could come next's Add opens it at step 2 with that suggestion's dose; each exercise's name and a new **Details** button (a row button where the "Sets, reps…" link was) open it to change; an exercise with nothing filled in says "No sets or reps yet."; the old inline search and form (`Finder`, `DoseForm`) are gone. Check-ui caught the step-1 Back as a link where it backs out; made quiet. Manual 5.2 and 5.3 rewritten (the steps, a table of the boxes, changing one), 5.5 the superset tick; CHANGELOG. **Tested** against the stand-ins: the preview for a barbell back squat at a place without barbells for a beginner with a new knee gave stop (equipment), take care (limitations) and take care (intermediate, above beginner) with 1–3 × 8–12, rest 3 min for strength; another trainer was told Not found; in Chromium at 400px dark and 1200px light, the dialog listed the day's suggestions, found Goblet squat, showed its level, muscles, dumbbells and the knee note with 1–3, 8–12 and 3 min filled in, refused a rest of "later" staying open with "Write rest as seconds or minutes, such as 90 s or 2 min.", added it with 20 kg (shown as 45 lb on the day) and 2 min, opened again from its name with what it had, and added Glute bridge from Could come next with its starting point; no sideways scroll; the only console error was that deliberate 400. Commit: build 1.0.26.

- **Asking what kind of program before making one** (17 Oct 2026; Glenn: "Before creating a new program, ask what kind of program they are think of creating so we can help recommend exercises better."). Build 1.0.25. Not from Next up. Built without a round of questions, as the shape was clear; the choices are easy to change. **The questions** (a first step, `KindForm` in `src/programs/Designer.jsx`, before the details form, which now has "Back to the kind of program"): what kind (`KINDS` in `server/programs.js`: Full body, every day the whole body, 3 days usual; Upper and lower, 4; Push, pull, legs, 3; A circuit, little rest, for conditioning, 3; Mobility and flexibility, 2), each with a line saying what it is; Days a week (1–6, the kind's usual chosen); Anything to focus on? (optional, any number: Legs and glutes, Upper body, Core, Balance and stability, Posture, Conditioning); How long is a session? (30, 45, 60, 75 or 90 minutes, 60 chosen). Next is greyed until a kind is chosen. The details step then has What it's for chosen to suit the kind (general, muscle, muscle, fat loss, mobility). **What the answers do**: the program is made with its days already (`startingDays`): Upper A, Lower A, Upper B, Lower B; Push, Pull, Legs (Push A … Legs B for six); Day A, Day B … for full body and mobility; Circuit A … for a circuit; each day stores what it trains (`DAY_KINDS`: Full body, Upper body, Lower body, Push, Pull, Legs, Circuit, Mobility, each a list of movement patterns, single-muscle work split by body part through the version's main muscles, "isolation-push", "-pull", "-lower"). **Add a day** continues the turn (`nextDay`: Upper C after Lower B), replacing `nextDayName`. A day's pencil can change what it trains. **Suggestions** (`suggestNext`) now take the day's own patterns rather than one list for every day: the day's movements and the program's focus in turn (focus patterns that the day trains, at most two a day, fewer for focus it already has; an upper or push or pull day never gets a lower-body focus, nor the other way round), each the best version passing the place, the level and the limitations as before; the reason says "A focus of this program: core." where it is one; the heading says "Could come next on an upper body day"; and when a day already has about as many exercises as the session holds (`MINUTES`: 30 → 4, 45 → 5, 60 → 6, 75 → 7, 90 → 8, from sets.md's 45–75 minutes) it says "This day has about as much as a 45-minute session holds." **The check** adds a note when a day has more than one over that many exercises, from Sets. The first try put all four of an empty upper day's suggestions into core work (the focus first, four core patterns); changed to taking the day's movements and the focus in turn with the focus capped at two, so a push-up and a row still lead. Day names were first "Upper body A"; shortened to "Upper A". **Stored**: new columns on `coach_programs` (`kind`, `days_per_week`, `minutes`, `focus` JSON) and `coach_program_days` (`kind`), added on start where missing (`COLUMNS` in `db.js`), so older programs read as full body. Checked on the server: an unknown kind, a focus not on the list, a session length not offered and 1–7 days. The program's line, the list and Billy's `my_programs` (kind, focus, session minutes, what each day trains) say them; Edit the details changes the focus and session length. Manual 5.1 (the steps rewritten), 5.2 and 5.5; CHANGELOG. **Tested** against the stand-ins: the vocabulary, the refusals, an upper and lower program of 4 days with a core focus and 45 minutes made with Upper A, Lower A, Upper B, Lower B, its upper day suggesting Push-up, Hollow hold (core), Bent-over dumbbell row, Bird dog (core) and its lower day Cossack squat, Hollow hold, Single-leg glute bridge, Bird dog; a push, pull, legs program with a legs focus suggesting Push-up, Arnold press, Dumbbell fly and Hollow hold on Push, rows, a pulldown, a straight-arm pulldown and a carry on Pull, and leg work on Legs; Add a day giving Upper C; 6-day push, pull, legs, circuit and mobility programs named as above; in Chromium at 400px dark and 1200px light, the first step (Next greyed until a kind, 4 days chosen for upper and lower), the goal chosen to suit it, and the designer showing "Upper and lower · 45-minute sessions · focus: core" with no console errors and no sideways scroll. **Not tested**: Billy's real use of it (no key in the cloud). Commit: build 1.0.25.

- **Making sure phones pick up the new icon** (17 Oct 2026; Glenn: "Can you make sure the icons gets updated?"). Build 1.0.24. Not from Next up. The icon redrawn in build 1.0.19 kept its old addresses (`/apple-touch-icon.png`, `/coach-app-icon-192.png`, `-512.png`), and a phone keeps a home-screen icon by its address, so it can go on showing the old picture. Studio meets this with `?v=2` on its icon addresses (its `index.html` and both `.webmanifest` files, with a note to raise it whenever the icons change); Coach does the same now: `index.html`'s apple-touch-icon is `/apple-touch-icon.png?v=2` with `sizes="180x180"`, the manifest link `/manifest.webmanifest?v=2`, and the manifest's icons `?v=2`, with a note to raise the number with any new icon. The manifest also gained the 512 px icon as `purpose: "maskable"`, as Studio has one, so Android can crop it to its own shape: the tile is full-bleed, and a check of the 512 px PNG found nothing white outside the maskable safe circle (40% of the width from the centre), so the hex is never cut. Express serves the files whatever follows the `?`. Not checked on the live site: the cloud session can't reach trainabilitycoach.com; Glenn checks https://trainabilitycoach.com/apple-touch-icon.png?v=2 after the deploy, then removes the icon from his home screen and adds it again. Commit: build 1.0.24.

- **The sign-in screen made Studio's: the email first** (17 Oct 2026; Glenn: "Can you make the login screen identical to Studio, checking email first as we will eventually let clients login here."). Build 1.0.23. Not from Next up. **Read from Studio** (unchanged): `src/auth/LoginScreen.jsx` asks the email first ("Please use the email you used when you signed up with {business}." in bold accent colour, the box with no caption, placeholder "Your email address", **Continue** saying "One moment…"), then `POST /api/auth/door`, whose answer is `password` for a team account (with `also` when that email is a client's or member's too) and `code` for everybody else, a client, a member or an address nobody has, answered alike so the screen can't be used to learn who is a client, and rate-limited by Studio (`checkDoorAllowed`, a 429 with Retry-After). Password: the email kept as a read-only field (so a password manager saves the pair), Password, Keep me logged in, Log in, Forgot password?, "Use a different email". Code: Studio's `CodeSignIn`, a client's or member's own page at /me. **In Coach**: `/auth/door` added to the relayed routes in `server/index.js` (now five; CLAUDE.md, README and the server's notes say so). `src/auth/LoginScreen.jsx` rewritten to Studio's steps: email (Studio's line with "Trainability" for the business, Studio's box, Continue/One moment…, "Type your email address first." for an empty or incomplete address, the @trainabilitystudio.com shortcut kept), then password as Studio's (and the old app's "Check your email" note kept), then Forgot password? as before with Back to login returning to the password step. **The client's way** ends, for now, at a card of its own, since Coach has no client sign-in yet: "Coach is for Trainability's trainers for now. Clients will be able to sign in here soon." and "If you train with us, your own page is in Studio. Open it and sign in there with {email}.", **Go to my page** (Studio's /me) and Use a different email. A first wording said a code had been sent; Studio's door sends none (its code screen does, when asked), so it was taken out. Left out of Studio's screen, for now: "I have a code" (a client's welcome-email code, for when clients sign in here), "Open my member page instead" (`also`), the demo-mode hint, the business name fetched from Studio (written as Trainability), and Studio's below-the-fold "about the app" panel and drifting hexagons. Manual 2.1 (the steps, and an email that isn't a trainer's), 2.3 step 1, chapter 8 "Type your email address first."; CHANGELOG. **Tested** in Chromium as an iPhone 13 against the stand-in Studio, taught `/api/auth/door` and `/api/auth/login`: Continue with nothing said "Type your email address first."; someone@gmail.com went to the client card with Go to my page pointing at trainabilitystudio.com/me; Use a different email went back; "glenn" became glenn@trainabilitystudio.com and went to the password step; a wrong password said "That email and password don't match."; Forgot password? and Back to login; the right password signed in to Home; no page errors. The relay answered the door directly with Studio's JSON. Commit: build 1.0.23.

- **"You belong here." on the sign-in screen, as in Studio, and no Open Studio link there** (17 Oct 2026; Glenn: "Can we have the same “you belong here animation” on the login screen like the studio has? Also, remove the “open studio” link"). Build 1.0.22. Not from Next up. **Read from Studio** (unchanged): `src/auth/PhraseCycle.jsx`, "You belong here." in twenty languages (English, Norwegian, Tagalog, then by number of speakers; each with its own sentence mark; right to left for Arabic and Urdu), a new one every 2,600 ms, held at English for reduced motion, the cycling text hidden from screen readers with one static line read instead, in a box of fixed height so the form doesn't jump; and its `iw-cycle` animation in `theme.jsx` (rising 5px and fading in over 0.55 s, off for reduced motion). Studio's sign-in shows the phrase under its lockup and no version there. **Ported**: `src/auth/PhraseCycle.jsx`, Studio's file with its notes and the BELONGING list as they are (its welcome-back list left out: Coach has no welcome-back screen), the class renamed `cx-cycle`; `cx-cycle-in` and `.cx-cycle` in `src/index.css`, off under reduced motion. On `LoginScreen.jsx` the phrase takes the place of the version line under the logo, as on Studio's (the version is still at the foot of the account menu); the foot of the screen keeps "Part of the Trainability family" without its "· Open Studio" link (the account menu keeps its Open Studio). Manual 2.1 step 2; CHANGELOG. **Tested** in Chromium as an iPhone 13: the line ran "You belong here.", "Du hører til her.", "Dito ka nabibilang.", "Este es tu lugar." about every 2.7 s, stayed on "You belong here." with reduced motion, the screen-reader line read "You belong here.", no Open Studio on the page, no page errors. Commit: build 1.0.22.

- **"Add to Home Screen" on the sign-in screen, as in Studio** (17 Oct 2026; Glenn: "Can you add the “add to Home Screen” like on Studio at the bottom of the login screen"). Build 1.0.21. Not from Next up. **Read from Studio** (`glennpineda/trainability-studio`, unchanged): `src/lib/install.js` (catches `beforeinstallprompt` at load, before any screen exists, so a Chrome/Edge/Samsung offer isn't missed; works out "prompt", "ios" or nothing: nothing when already running from the icon, in an app's own browser such as Instagram's, or on a browser with no install; "Not now" kept on the device for 30 days) and `src/components/InstallApp.jsx` (`InstallBanner`: a glass strip fixed along the bottom of the sign-in screen, phones and tablets only, "Add Studio 3 to your Home Screen" on an iPhone or iPad, which opens a dialog of three steps, "Install the app" where the browser can install, and an ×). Studio's manifest is `display: standalone` with the Apple capable tags, so it opens full screen from its icon. **Ported**: `src/lib/install.js` taken as it is (its notes pointed at Coach's manifest, the storage key renamed `cx-install-banner-hidden-until`), imported first in `src/main.jsx` as Studio does; `src/auth/InstallBanner.jsx`, Studio's strip and steps with Coach's words ("Add Coach to your Home Screen", "Coach appears on your Home Screen and opens full screen from there") and, since Coach has no `DialogShell`, a small dialog of its own (a sheet from the bottom on a phone, Escape and × close it, OK); on the sign-in screen after the form. **Changed from build 1.0.20**: the manifest's `display` from `browser` to `standalone` with `scope: "/"`, and `apple-mobile-web-app-capable`, `mobile-web-app-capable` and `apple-mobile-web-app-status-bar-style` in `index.html`, as Studio has them: Chrome only offers an install for a standalone app, and Studio's steps promise full screen. The server sends the manifest as `application/manifest+json`. Manual 2.6 "Putting Coach on your Home Screen"; CHANGELOG. **Tested** in Chromium: as an iPhone 13 (touch, with Chromium's own install offer hidden, as Safari has none) the strip said "Add Coach to your Home Screen", opened the three steps, OK closed them, × hid the strip and it stayed hidden after a reload; as an iPhone with Chromium's offer left in, it said "Install the app", so the manifest is installable; on a 1200px desktop nothing showed; no console errors but the signed-out check's 401. **Not tested** on a real phone. Commit: build 1.0.21.

- **"Coach" as the name on the home screen** (17 Oct 2026; Glenn: "Can we also make the default name for the “add to Home Screen” to be “Coach” only?"). Build 1.0.20. Not from Next up. Safari offers the page's title ("Trainability Coach") unless the page names itself: `index.html` now has `<meta name="apple-mobile-web-app-title" content="Coach">` (Safari's Add to Home Screen) and `<meta name="application-name" content="Coach">`, and a new `public/manifest.webmanifest` (name "Trainability Coach", short_name "Coach", start_url "/", the 192 and 512 px icons, theme Cerulean, background Navy) for Android, linked from `index.html`. Its `display` is `browser`, so adding it to a home screen still opens Coach in the browser as before, not as a separate app window; that is a choice for another day. The browser tab keeps the full title. The built page carries both (checked in `dist/`). CHANGELOG (the icon bullet). Not tested on a phone: a cloud session has none; after the deploy, Glenn removes the icon and adds it again. Commit: build 1.0.20.

- **The app icon, drawn like Studio's** (17 Oct 2026; Glenn, with a photo of his phone's home screen showing Studio 3 and Trainability Coach side by side: "Can you design the app logo more like the studio app logos, smaller hex, white hex background and blue c and chevron"). Build 1.0.19. Not from Next up. **What the phone showed**: Studio's home-screen icon is a dark purple gradient tile with a white hex and a two-tone purple S; Coach's was `public/apple-touch-icon.png`, the Cerulean badge on a transparent background, which iOS fills with black, so a big blue hex on black. **Measured from Studio's icon** (`src/assets/studio-app-icon.png`, 192 px): the white hex spans about 69% of the tile, and the tile runs from (77,43,100) at the top left to (42,26,56) at the bottom right. **Drawn**: `brand/app-icon/coach-app-icon.svg` rewritten as Studio's way, a full-bleed square with a gradient from #0B4F6E (the sign-in screen's middle blue) to Navy #172A3A, top left to bottom right, the badge's own white hex, Cerulean C and Sky chevron scaled about the centre; a first try at 0.9455 (Studio's 69% of the height) looked smaller than Studio's beside it, because Studio's hex is wider for its height and its S fills more of it, so it went to 1.02 with the C's stroke 80.67 → 94 and the chevron's 55.2 → 64. Not pre-rounded, as the brand README says (the phone rounds it). Rendered with the session's Chromium from the one SVG to every size in `brand/app-icon/` (48, 64, 80, 87, 120, 152, 167, 180, 192, 512, 1024), and to `public/apple-touch-icon.png` (180, the home screen), `public/coach-app-icon-192.png` and `-512.png`, and `src/assets/coach-app-icon.png` (the apps panel beside Studio's). A preview beside Studio's, rounded as a phone does, was shown to Glenn. The favicon (the browser tab) and the badges and lockups are unchanged. `brand/README.txt` says how the icon is drawn and where its copies go; CHANGELOG. **Glenn's to do**: an iPhone keeps the icon it was given when Coach was added to the home screen, so remove it and add it again from Safari (Share → Add to Home Screen) after the deploy. Commit: build 1.0.19.

- **The program designer: Programs, with Coach IQ at every step, printable for the client** (17 Oct 2026; Glenn: "We need to start creating a workout program designer so we can start testing Coach IQ in real time, what do you suggest we do to start this?", then "Ask me one by one and recommend answers", then "Go"). Build 1.0.18. Not from Next up. **Proposed first**: a thin first slice (a program for one client, days, exercises with optional details, Billy's help, a check that cites Coach IQ) with five questions. **Glenn's answers**: (1) the id tags **prg** (a program), **prd** (a day), **pre** (an exercise on a day), as recommended; (2) **"Only the trainer who wrote it"** sees a program (I had recommended all the client's trainers reading it); (3) on load: **"Weight and/or effort should just be optional, what exercise to do is the most important part"**, so on an exercise only the exercise is needed and sets, reps, load, effort, tempo, rest and a note are all optional free fields; (4) Billy **"Day by day, and even as we build exercise by exercise it would be good to recommend as the trainer designs. That's the whole point of being an assistant is being there at every step"** (not the whole draft at once I had recommended); (5) **"Printable for the client"** (not trainer-only for now, which I had recommended). **How "at every step" was built**: Coach IQ's help is worked out in code on every change, instantly and at no cost, and Billy is there to talk it over. `server/programs.js`: `GOALS` (Strength, Power, Muscle size, Strength endurance, Fat loss and conditioning, General fitness, Mobility), each with a starting dose and the reps and rest ranges the check uses, taken from the principles (reps' table, rest's table, sets' "reps and sets go opposite ways" and its set window); `check()` runs over the whole program and gives points of three levels, each naming its source: **stop** (an exercise needing equipment the place doesn't have, from the library's own `placeCheck`, and one the client's limitations say to avoid, from `limitsCheck`, both now exported from `library.js`), **warn** (make easier or supported for the client's limitations, an exercise above the client's level, retired from the library, a day of about 30+ sets, or 36+ for a beginner) and **note** (no place chosen; a beginner with more than 4 days; equipment nobody has answered about; reps outside the goal's range; under 8 reps for a beginner; rest outside the goal's range, not counted on a superset's first half; a tempo not written as 3 or 4 numbers, or a strength set over 60 seconds of work; 25+ sets on a day; more than 7 exercises on a beginner's day; a main lift after an accessory, from the library's roles). A trainer's own exercise is checked only for its equipment. `suggestNext()` (Could come next, under each day): for each movement pattern the program doesn't have yet (squat, hinge, horizontal push, row, single-leg, overhead push, vertical pull, carry, two kinds of core; mobility, breathing and balance for a mobility program), then the ones the day doesn't, the best version that passes the place, the level and the limitations, ranked by the goal's purpose, the role wanted (two main lifts a day, then accessories), nothing to ask first, nothing to modify and closeness to the client's level, with a starting dose from `doseFor` (beginners get a 1–3 set window and at least 8 reps; accessories a set less). `swapsFor()` is `alternativesFor` with the program's place, level and limitations. The trainer's own names show in place of the library's everywhere (their word wins). Rest is typed as "90", "90 s", "2 min" or "1:30" and kept in seconds; anything else is refused in words. Tables `coach_programs` (client name kept for the list and the print), `coach_program_days`, `coach_program_exercises` (`superset` 1 = done with the one above, ignored on a day's first exercise). Routes: `GET`/`POST /api/programs`, `GET`/`PATCH`/`DELETE /api/programs/:id` (delete archives), `POST /api/programs/:id/days`, `PATCH`/`DELETE /api/program-days/:id` (with `move`), `GET /api/program-days/:id/suggestions`, `POST /api/program-days/:id/exercises`, `PATCH`/`DELETE /api/program-exercises/:id` (with `move`, `superset`, a new `exerciseId` to swap), `GET /api/program-exercises/:id/swaps`, `GET /api/programs-find` (their names, their own exercises, the library, as Billy finds them). Every one answers with the whole program, checked again; another trainer is told Not found; a client must be on the trainer's own list and a place one of theirs. **Billy**: a new `my_programs` tool (the list, or one program with its days, Coach IQ's check and what could come next on each day) and a prompt line: read the program first, suggest only from what could come next and from alternatives, work from the check, say plainly what is to stop, dose only from the principles, and change nothing (his hard rule now says not even their programs). **The screens**: Programs on the bottom bar and on Home is built (`sections.js`). `ProgramsTab.jsx` lists the programs (newest change first; Put away archives) and starts one (client, name filled as "Avery's program", what it's for, the client's level, where they train, defaulting to their first place once the places have come, notes). `src/programs/Designer.jsx`: the details and Coach IQ's check counted at the top (program-wide points there, the rest where they apply), each day a card (move, rename with a note, take out), each exercise numbered (a superset 2a, 2b) with its dose in a line in the trainer's units, its points, **Sets, reps…** (all optional, and the superset tick), **Swap**, move and take out; **Add an exercise** (the finder); **Could come next** with **Add**, which puts the exercise on with its starting dose; **Ask Billy about it** and **Ask Billy about Day A**, which open his panel with the question asked; **Add a day** (Day B, Day C …); **Print for the client**. `PrintProgram.jsx` at `/print/program/<id>` (App renders it alone): TRAINABILITY® COACH, the program's name, who for, its goal and date, each day's exercises in the trainer's names with only the columns something was written in, loads in their units, supersets explained, tempo explained; white on paper whatever the theme, its own Print button hidden in print (`@media print` in `index.css`). Manual: a new chapter 5 "Designing programs" (5.1–5.6), Billy, Words and When something goes wrong renumbered to 6, 7 and 8, 3.3 and 3.4 for a built Programs, 6.5 a point on programs, Words "Program"; CHANGELOG; README "Programs". **Tested** in the cloud against the stand-ins (Studio with a Primary Master, a trainer and one client; Claude): by the API, a program refused for an unknown goal or a client not theirs, made with its Day A, suggestions for a beginner with a new knee at a place with dumbbells and a bench but no barbells (Bodyweight squat marked make-easier for the knees, Glute bridge, Wall push-up, One-arm dumbbell row, each 1–3 × 8–12, rest 75 s for muscle size), rest "later" refused, the check's stop for a barbell back squat (no barbells) and a jump squat (to avoid), its warnings and notes (level, limitations, 35 sets on a day, reps and rest outside muscle size's ranges, a tempo "slow"), swaps for the back squat, moving, a superset, a swap, a second day, another trainer refused everything, and Billy's tool returning the program with its check; in Chromium at 1200px light and 400px dark, the whole path from New program through taking a suggestion, finding two exercises, filling in a dose as a superset (2a, 2b, the load typed in kg shown in pounds), swapping, adding a day, asking Billy and the printed page, with no console errors and no sideways scroll. Found and fixed while testing: a new program wasn't taking the first place (the places came after the form), 90 seconds read "1.5 min", the superset mark showed on a day's first exercise after a move, a tempo word was shouted in capitals, the place's name read oddly in a sentence, and the printed numbers wrapped at phone width. **Not tested:** Billy's real answers about a program (no key in the cloud), printing on paper (the page was checked on screen), and the designer against Studio's real clients. The manual has no pictures of it yet; `npm run screenshots` on the Mac can add them. Commit: build 1.0.18.

- **Units: imperial or metric, each trainer's own, rounded to gym steps** (17 Oct 2026; Glenn: "On the IQ, I see some of the books recommend in imperial and kg… let's default by metric and lbs. but let's have a setting where we can change this. Let's try to round up numbers on both denominations"). Build 1.0.17. Not from Next up. **Asked first**, since "metric and lbs" and "both denominations" could be read more than one way, four questions with recommendations; Glenn chose **All imperial** as the default (not my recommendation of metric with pounds for weight), **Only the chosen unit** (not both side by side, which I had recommended), **To gym-friendly steps** (as recommended) and **Each trainer only** (not the installation default plus each trainer I had recommended). **The converter**, `src/lib/units.js`, pure and shared by the page and the server: `convertText(text, "imperial" | "metric")` finds numbers written with a unit (lb, kg, yd, m, ft, inches as "inch"/"inches" only, cm, mi, km, their words and plurals, "1,000", ranges with "–", "-" or "to") and turns those in the other system into the reader's, rounded with `roundTo`: pounds to 5 (1 under 10), kilograms to 2.5 (1 under 10), metres and yards to 1 under 10, 5 under 100, then 10, kilometres and miles to 0.5 under 10, then 1, centimetres, inches and feet to 1. Lengths choose a readable unit: under 5 m becomes feet, centimetres of 36 inches or more become feet, feet and inches become centimetres, or metres from 3 m. A unit already in the reader's system is left as written, a percentage, "1 in 3" (bare "in" is never read as inches) and minutes are never touched. Tried on sample lines: "Carry 20 kg for 30 m" becomes "Carry 45 lb for 35 yd"; "a 400 m run" becomes "a 440 yd run" and back to "400 m" in metric; "20 to 30 kg" becomes "45 to 65 lb"; "2 m box" becomes "7 ft box". **Each trainer's choice**: new table `coach_trainer_settings` (trainer id and name as its key, so no id tag was needed), `server/trainer-settings.js` (imperial until chosen), `GET` and `PUT /api/my-settings` (anything but imperial or metric refused, "Choose imperial or metric."). On the page, `src/hooks/useUnits.js` asks once and shares the answer with every screen, so choosing redraws them at once; the account menu has **Units** with **Imperial** (lb, ft) and **Metric** (kg, m) side by side, the chosen one blue. `Prose.jsx` draws the principles and a book's proposals in the reader's units, while Edit shows the text as written. **Billy** is told the trainer's units in his prompt (every weight and distance in theirs, whatever a source used, rounded to gym steps, never both units), and `coach_principles` returns the text converted. **Books** now write every amount in imperial, already rounded, so stored text is consistent. Manual 3.5 (Units), 3.9 and 5.5; CHANGELOG; `coach-iq/README.md` "Units". **Tested** in the cloud against the stand-ins again: the setting defaulted to imperial, refused "stone", was kept per trainer (another trainer stayed imperial), and refused anyone signed out; Billy's prompt said "They work in imperial" then "metric", and his principles tool gave "440 yd run" then "400 m run"; in Chromium at 1200px light and 400px dark, choosing Imperial and Metric in the menu changed the Designing a program page at once, and the choice held after a reload, with no console errors. **Not tested:** Billy's real answers in each unit (no key in the cloud). The manual's picture of the account menu (04-account) is now behind, as it has no Units yet; `npm run screenshots` on the Mac will retake it. Commit: build 1.0.17.

- **All three next steps for Coach IQ: the principles move into the app, Billy reads them, and a book is read in the app** (17 Oct 2026; Glenn: "Do all 3", after I listed them as the natural next steps when committing build 1.0.15). Build 1.0.16. Not from Next up. Two decisions asked first, with recommendations: the id tag for a book read in the app (Glenn: "iqb", matching iqr) and the model that reads books (Glenn: "Opus 5.5", over Sonnet 5.5 like Billy, because a book is read once and becomes Coach IQ; `BOOK_MODEL` overrides it). **1. The principles in the app.** They join the library in `coach_iq_docs` as kind `principle`, keyed by topic (`rest`, `starting-out` …), each `{ key, title, covers, body, status, reviewed, sources }`, so they share the library's checks, history (`lih…`), undo and export. New `server/principles-files.js` reads and writes the files: the title from `# Title`, `covers` from the line in `principles/README.md`'s table, and the status line, which had to change to be read back: the eleven files' "_Status: reviewed by Glenn, 17 Oct 2026 (from the first book)._" became "_Status: reviewed, 17 Oct 2026. From: Program Design (Paul Chek, 2011)._" (several sources joined with "; "); every file was checked to come out of `principleText` exactly as it went in. `iq-store.js` reads them in `fromFiles()`, and since the library was already live with rows, `load()` loads the principles from the files on their own the first time there are none, with a history record "Loaded the principles from the files: 11 topics"; `find`, `withChanges` and undo's "has changed since" message know the kind. `iq-check.js` checks each principle (key shape, unique, title, covers, a body of at most 40,000 characters, no status line inside the text, sources a list, draft or reviewed with a date). `npm run check-iq` checks the files too and now says "11 principles", and `npm run iq -- --import <export>` writes an export's principles back into the files and rewrites the README's table (tried on an export from the test server, then the files were put back). `iq-edit.js` has `principleFrom` (title, covers, Markdown body; key from the title the first time, never changed); `reviews.js` takes `principle` as a third kind of mark. Routes: `GET /api/coach-iq/review/principles`, `PUT` and `POST /api/coach-iq/library/principles`, and the review mark route takes `principle`; the review summary counts them. On the page, **Principles** sits between Conditions and Suggestions: the topics down the side (a Draft badge, a flag), the chosen one drawn from its Markdown (new `src/review/Prose.jsx`, a small reader that makes elements, never HTML: headings, paragraphs, "- " and "1. " lists with wrapped lines, tables, bold, italic, and a link to another topic's `.md` opening that topic), a line saying when it was reviewed and from which books, Edit (`PrincipleForm` in `LibraryEditor.jsx`: title, what it covers, the text in a textarea, with a line on how to write headings, points and bold), History, Approve and Flag, and **+ Add a topic**; a third count and bar for principles at the top. **2. Billy reads them.** New tool `coach_principles` (`server/principles.js`): no topic gives the list of topics and what each covers, a topic (key or title, loosely) gives its text. Only reviewed topics, never a draft, which is Coach IQ's rule that nothing goes in until reviewed; a flag puts a topic back to draft and so out of his reach. His prompt gained a line: before advising on reps, sets, load, tempo, rest, how often, planning over weeks, a beginner, or a woman or teenager, read the principles and work from them, say when he goes beyond them, the trainer's word wins, and Coach IQ doesn't cover children. His rounds went from 6 to 8 to leave room for the list and a topic. **3. Reading a book in the app** (new `server/books.js`, `src/review/Books.jsx`; the proposal of 16 Oct 2026 in `coach-iq/README.md`). Review Coach IQ → Books, the Primary Master's. The PDF is the request's own body (`POST /api/coach-iq/books`, `Content-Type: application/pdf`, its name in `X-File-Name`), streamed to the files folder (`books/` under Installation's folder) with a 100 MB cap counted as it arrives, then opened with `pdf-lib` (1.17.1, added; the only way to count and cut pages without a native tool) to count its pages; anything that isn't a PDF is refused in words. One `coach_iq_books` row (`iqb…`) keeps the file name, pages, parts, status (waiting, reading, ready, done, failed, discarded), the step in words, the notes, what the book is, the proposals, the model and the tokens used. The reading, one thing at a time in an in-process queue, each step saved so a restart carries on (`resume()` on start): the PDF is cut into parts of 40 pages, a part over 18 MB halved until it fits; each part is read for notes in our own words (structured output: the book's title, author, edition and year if the part shows them, and the notes, with DATED, ONE VIEW and DISAGREES marks); then the topics the book adds to are chosen from all the notes and the principles as they stand (existing keys, or a new topic made a proper key); then each topic is written again (the whole text, what changed, and open points, each with two to four options, the recommended one and why, marked in the text as **Open for Glenn (n)**). Every request is streamed (they are long), at effort high, and its system prompt says the book is learned from, never copied (no sentences, tables, lists, headings or branded systems; facts and ranges in plain words), that Coach IQ covers adults and teenagers, and that lines recording a decision, written (Name, date: "words"), are kept whatever the book says, raised as an open point if it disagrees. When read, the PDF is deleted. The page: an upload card (the bar shows the PDF going up; without Billy's key it says reading needs it), then a card for each book with its state, a bar while reading, the step ("Reading part 2 of 3 (pages 41–80)"), topics decided, tokens read and written, and **Go through it**, **Try again** (failed) or **Put away** (the PDF goes and nothing more is accepted; the row stays, archive rather than delete). Going through it: what the book is and what it adds, then a card for each topic, marked Changes or New topic, with what changed; its open points one at a time ("Point 1 of 2"), the recommended answer chosen already and marked **(recommended)** with why, or **Or in your own words**; **Next point** saves the answers, **Write it up** saves them and queues the write-up, in which the answers are written in as (first name, date: "answer") and nothing else changes; then the text as it would go in, **Accept** or **Reject**, **Change the text first**, **Read the proposed text** / **Read the topic as it was**. Accept saves through `store.change` as reviewed today with the book's label ("Title (Author, Year)") added to the sources, history "From <title>: changed the principles on <topic>"; it is refused if the topic changed since the book was read (the proposal keeps the text it was based on), so a change made meanwhile is never lost, and refused while the text still has an **Open for Glenn** in it. When every topic is accepted or rejected, the book is Done. The write-up's date is the UTC day, the same one an approval is dated with (first written with Pacific time, which gave 16 Oct beside an approval of 17 Oct in testing). Manual 3.9 (three counts; a new step 7 for Principles, steps renumbered), a new 3.11 "Reading a book into Coach IQ (Primary Master only)" in the contents, 5.5 a point on the principles, and four messages in chapter 7; CHANGELOG three bullets under 1.0 Caesious; README (Billy, the database, `BOOK_MODEL`); `.env.example` `BOOK_MODEL`; `coach-iq/README.md` (the book section rewritten as built, How it is written, Files), `principles/README.md`, `READ.md`. **Tested** in the cloud against stand-ins in the session's scratchpad (Studio's sign-in on 4242 with a Primary Master and a trainer; Claude on 4243, through `ASSISTANT_API_BASE`, answering each kind of request with fixed JSON, streamed as server-sent events, and logging what each request carried), on a scratch SQLite database: the principles loaded (11, all reviewed); a trainer was told Not found; an edit, an edit refused for an empty text and for a status line inside the text, undo, flag (back to draft), approve, a new topic (draft) and the export with its principles; Billy listed and read topics, by key and by title, and was refused the draft; a made-up 90-page PDF was refused to a trainer, a JSON body and a non-PDF were refused in words, and the PDF was read in three parts (40, 40 and 10 pages, each request with Opus 5.5, streamed, effort high, JSON schema, the PDF as a document), planned into Rest and a new Warming up, written as two proposals, and deleted from the files folder; writing up before answering and accepting before writing up were refused; an answer in his own words written in; accepting refused after Rest had been changed meanwhile, then accepted once that change was undone, with the book in Rest's sources; a new topic's text changed and the topic rejected; the book then Done. In Chromium at 1200px light and 400px dark: Principles (the table drawn, Edit's text), uploading, the bar, going through, the recommended answer chosen already, Write it up, Accept and Reject, with no console errors and no sideways scroll. **Not tested:** a real book with the real Opus 5.5, since there is no key in the cloud: how good the notes, topics and open points are, how long a 300-page book takes and what it costs are for Glenn's first book in the app; a restart in the middle of a reading (the code carries on from the saved step, but it was not tried); and MariaDB on the host, where the new table is made on start like the others. Commit: build 1.0.16.

- **Coach IQ's first principles, from book 1** (17 Oct 2026; Glenn: "Here is the first part of book 1", "Here is part 2 of book 1", "Ask me one by one and recommend answers", then "Commit as reviewed"). Build 1.0.15. Not from Next up. **How the book came in**: Glenn first found the chat refused the whole PDF ("it says it's too many pages"); I suggested splitting it on his Mac (Preview → Print → a page range → Save as PDF) rather than building in-app book reading first, so the first book could teach us what a book turns into. He sent it in two PDFs: pages 1–100 and 101–129. Read 20 pages at a time with the Read tool's page ranges. The book: *Program Design: Choosing Reps, Sets, Loads, Tempo and Rest Periods*, 2nd edition (2011), Paul Chek, a correspondence-course manual; the teaching is pages 10–92, then references, the course exam (questions 1–100, running into part 2), order forms and the author's biography. **Copyright**: its copyright page forbids reproducing it and asks that its concepts not be used in paid programs without permission. I told Glenn before drafting; his standing decision (16 Oct 2026) is to learn from books and write Trainability's own, no sources shown. So the files are general training principles in our own words: none of the book's text, tables (rep-to-fibre estimates, sport energy table, eccentric percentages) or named systems was copied, and the book is named only in `coach-iq/READ.md`, which is for Glenn alone. **The outline**: as `coach-iq/README.md` ("How it is written") says, the first book sets it: one file per topic, put in a new `coach-iq/principles/` folder (with its own README listing them): `terms.md` (the program variables, volume/intensity/density, effort written as reps in reserve from the book's "−1/−2" notation, training age, kinds of strength, muscle actions and roles, station and circuit), `designing.md` (a health questionnaire first, from an exam question; nine guidelines; matching energy demands, without the book's sport table), `reps.md` (1–5 / 6–12 / 12–20+ and what each develops, very heavy sets, skill learning, the first year), `sets.md` (inverse to reps, building from 1–2 sets, per-session limits, the set window, cut sets not intensity), `load.md` (progression kinds, loading methods, eccentric work's uses and cautions), `tempo.md`, `rest.md`, `periodization.md` (phases, straight-line vs waves vs accumulation/intensification, 2:1 and 3:1 light weeks, tapering), `frequency-and-variety.md`, `starting-out.md`, and `women-and-teenagers.md`. **Dated or one-coach claims** were drafted as ranges with an "Open for Glenn" line (twelve, the twelfth from part 2), and Glenn went through them one by one with my recommendations (AskUserQuestion, one at a time). His answers: 1, a client's level and an exercise's level are **"One shared scale"** (not my recommendation, which was to keep training age separate and named); 2, the fibre-type estimate from reps at 75% **"Leave it out"**; 3, the nervous system's slower recovery kept **without the book's number**; 4, session length **"Add a loose time guide"** (45–75 minutes, a rough planning guide, set count matters; the book's 30–45 minutes for hormones dropped; not my recommendation, which was the set limit only); 5, eccentric work **"Principle only"** (three stages, trainer sets numbers; the book's six-step named progression not used); 6, tempo **"Read both, write four"** (lowering–bottom pause–lifting–top pause; three numbers read as no top pause); 7, rest ranges kept, **hormone reason dropped**; 8, tapering by **size and event length only** (men-taper-longer dropped); 9, contraction mix in **words, no 70/20/10**; 10, very heavy loads **"By technique and supervision"**, not after a fixed 1–2 years; 11, women: **"Program the person"** (the book's cycle-timing and sex-difference specifics dropped); 12, children: **"No youth training in Coach"** (not my recommendation of supervised from about 7–8): Coach IQ covers adults and teenagers only, so the file became `women-and-teenagers.md`, children's play and start ages removed, teenage guidance kept, and "children's training" in `load.md` became teenagers'. Each answer is written into its file in Glenn's words, replacing its Open line. Part 2 added two points from the exam: the health questionnaire, and slower nervous-system recovery; a few exam claims were left out as unsound (the best time to train being when cortisol is highest). Glenn then chose **"Commit as reviewed"**: every file says "reviewed by Glenn, 17 Oct 2026 (from the first book)"; `principles/README.md` says a later book's additions are drafts until he has reviewed them. `READ.md` records the book, the outline it set, that nothing was copied, the twelve settled points, and the copyright notice with Glenn's decision. `coach-iq/README.md` points at `principles/` in "How it is written" and Files. Review copies were sent as single combined files from the scratchpad. **Not yet done**: Billy doesn't read the principles; they are files in the code, not in the app's database like the library. Both are the natural next steps, for Glenn to choose.

- **The deploy that rolled back: a leftover postcss.config.js on the host** (17 Oct 2026; Glenn: "I'm getting this error when I deploy", with Airo's log: "This version did not become healthy, so production was rolled back to the previous version (d5b87c978e2eac0503a83db511bc8f4eebc05102)"). Build 1.0.13. Not from Next up. **What the log showed**: build 1.0.12's `npm start` ran `vite build` (Vite 8.3.4), which failed in `vite:css` on `src/index.css` with "[postcss] It looks like you're trying to use `tailwindcss` directly as a PostCSS plugin … install `@tailwindcss/postcss`", so the server never started and Airo went back to the version it had been serving, which turned out to be 0.1.0 (Vite 5.4.21), from before the move to Vite 8 and Tailwind 4. **Why**: the same log says `Skipping cleanup (cleanAppDirBeforeExtract: false)` and `Extracting archive to: /app`: Airo unpacks each deploy over the last without emptying the folder. 0.1.0 shipped a `postcss.config.js` (`plugins: { tailwindcss: {}, autoprefixer: {} }`, from commit 1c55d2f) and a `tailwind.config.js`; both were deleted from the repository in 098b08f ("Vite 8 and Tailwind 4"), but stayed in `/app` on the host. Vite looks for a PostCSS config file whenever none is set in its own config, found the old one, and ran Tailwind 4's package as a PostCSS plugin, which it refuses. Nothing in 1.0.12's own code was wrong; any build after the Tailwind 4 move would have failed there the same way. **Reproduced** here: the repository at HEAD in a scratch folder, with 0.1.0's `postcss.config.js` and `tailwind.config.js` written back in, failed `vite build` loading that config (here on the missing `autoprefixer`, which the host still has from 0.1.0, hence its error reaching Tailwind instead; the same cause). **Fix**: `vite.config.js` sets `css: { postcss: { plugins: [] } }`. Given PostCSS settings of its own, Vite never searches for a config file, and Tailwind 4 runs as the `@tailwindcss/vite` plugin, needing no PostCSS. With both leftover files present the scratch build then succeeded, and the CSS it wrote has the same hash (`index-Cjmn8mSK.css`, 29.16 kB) as the build without the fix, so nothing else changed. README (Deploying) says why the setting is there. A leftover `tailwind.config.js` is harmless: Tailwind 4 reads one only when the CSS names it with `@config`. If Airo has a setting to empty `/app` before unpacking (`cleanAppDirBeforeExtract`), turning it on would also stop other deleted files lingering; that is Glenn's to look at, not needed for this fix. **Deployed** by Glenn the same day, who checked the live site against a list (health showing 1.0.13 on mysql; the account menu's four pages; Installation saving in /private/trainability-coach; Review Coach IQ → Changes starting with "Loaded from the files: 139 families, 301 versions, 14 conditions"; Billy once the key is set) and reported: "Everything looks good". A cloud session can't reach trainabilitycoach.com, so the check was his. This was also the first deploy since 0.1.0: every build from 1.0.1 to 1.0.13 went live together.

- **The library in the app, not the code** (17 Oct 2026; Glenn: "So we have to keep committing here to update the library? We have to keep committing? Is there another way so it's app controlled?", then "Yes, use LIH", then "Brainstorm"). Build 1.0.12. Coach IQ's exercise library and conditions table moved from `coach-iq/exercises.json` and `conditions.json` into Coach's own database, edited on Review Coach IQ, with a history to undo. **The checker, shared**: the rules in `scripts/iq.mjs` moved, unchanged, into `server/iq-check.js` (`checkLibrary({movements, exercises, conditions})` → problems, master names and easier steps; it no longer writes `master` onto what it's given, which the script did), so the app and `npm run check-iq` run the same rules; one word changed, "same master name" became "same full name". `iq.mjs` now uses it, and its `--apply` (writing downloaded review marks into the files) gave way to `--import <file>`, which writes an export from the app into the files. `conditions.json` is written in its hand-made layout (a field to a line, each fact list on one line) by `conditionsText`, checked by importing the files' own contents and getting no diff at all. **The store**, `server/iq-store.js`: tables `coach_iq_docs` (kind "family", "exercise" or "condition"; its id or key; `pos` for the files' order, new rows last; `data`, the same JSON as the files; MEDIUMTEXT) and `coach_iq_history` (lih… ids, Glenn's tag: summary, `changes` as JSON with each touched row before and after, who, when, `undoes`, `undone_by`). The library starts as the files in memory, so Billy and the screens work even if the database never answers; `load()` (on start, after `reviews.load()`) reads the table, and the first time, with it empty, fills it from the files, writing in any approvals and flags already made under "App now, file later" (so none is lost in the move), with one history row "Loaded from the files: 139 families, 301 versions, 14 conditions" that can't be undone. `change(changes, who, summary)` builds the whole library as it would be, runs `checkLibrary`, refuses with `Refused(problems)` if anything is wrong (nothing written), else writes each row and one lih row and swaps the library in memory; listeners rebuild (`library.js`: families, versions, search keys, easier steps; `limitations.js`: the conditions). `undo(id)` checks each touched row still matches what the change left (else refused: "… has changed since. Undo the later change first."), then applies the befores as a new change, which `undoes` the old, marked `undone_by`; undoing an addition removes the row. `history({id})` finds a row's changes; `exportLibrary()` gives the files' shape. Writes are one after another, not in a transaction (db.js has none); a failure halfway is unlikely and the next start reads what was written. **Editing**, `server/iq-edit.js`: `vocabulary()` (every word list the editor offers), `versionFrom` (only known fields, tidied lists, optional fields left out rather than empty, unknown existing fields kept; a renamed version gets its old name in `formerNames`, so a program using it is still understood, and search still finds it), `familyFrom`, `conditionFrom` (key from the label, lowercase with hyphens), and `easierChanges` (choosing a version's easier steps means adding it to their harder lists, since easier steps are never stored). **Routes**, all the Primary Master's: `GET /api/coach-iq/library/vocabulary`; `PUT` and `POST /api/coach-iq/library/exercises` (with `easier`), `PUT …/exercises/:id/retired` (retire, or bring back as a draft); `PUT` and `POST …/families` (a new family comes with its first version: a family can't be empty); `PUT` and `POST …/conditions`; `POST …/suggestions/:id` (a trainer's suggestion made a version: their names tied to their own exercise are tied to the library's, and theirs is archived with `accepted_into`); `GET …/history` and `POST …/history/:id/undo`; `GET …/export`. New ids come from `freshId`, which skips any already in the library. A refusal answers 400 with "That would break the library, so nothing was saved." and the reasons; a refused undo says "That change can't be undone just now.". The Approve/Flag route now writes the status into the library too (approve: reviewed, dated today; flag, or taking back an approval: draft), as a change of its own ("Approved Goblet squat"), so `--apply` and Download reviews are gone and `reviews.exportMarks` with them. **A column on a live table**: `accepted_into` on `coach_private_exercises`, which went live in build 1.0.9, so `CREATE TABLE IF NOT EXISTS` couldn't add it; `db.js` gained `COLUMNS` and `hasColumn` (PRAGMA on SQLite, information_schema on MySQL), adding each missing column once on start. **The page**: `src/review/LibraryEditor.jsx` (the forms for a version, a family and a condition; chips; a search-to-add picker for easier and harder steps; a list of changes with Undo; the refusal shown in a pale red box) and `src/tabs/ReviewTab.jsx`: each card gets Edit, Retire or Bring back (retired cards stay in their family, faded, marked Retired, with no Approve/Flag), and History (its changes under it, each with Undo); Edit the family under the family's name; + Add a version of …, + Add a family (two steps: the family, then Next: its first version, then Add the family; going back keeps what was typed); conditions get Edit and + Add a condition; Suggestions get Add to the library (the version form, family chosen); a new **Changes** tab lists every change with Undo; **Export the library** replaces Download reviews. Manual 3.9 rewritten as "Reviewing and editing Coach IQ" with a table of what to tap. `coach-iq/README.md` has a new section, "The library lives in the app", in Glenn's words. **Tested** on scratch SQLite with the mock Studio, through the API: a trainer gets 404 on every route; loading from the files once and its history row; renaming (old name kept and still found by search); a level change refused with the reasons; adding a version, refused at intermediate with no easier step, then saved with one; retiring (no longer offered) and bringing back; adding a family with its first version (first refused because the library already has a "Wall sit"; the check worked) and editing it; adding a condition and a bad one refused; Approve writing reviewed and today's date into the library, Take back making it a draft; a trainer's suggestion added, their name following it to the library and their own copy gone; undo of a family edit, a family addition refused while it had been edited since, then allowed, then refused a second time; export; `--import` of the export (only the new rows changed in the files) and of the files' own contents (no diff), files restored after; a restart reading the library and history back from the database. In Chromium at phone width: rename, the refusal box, a card's history, retire and bring back, add a version, edit a condition, undo from Changes, and a new family in two steps; no page errors beyond the expected 400 of the refused change. Untested: MariaDB (MEDIUMTEXT and the information_schema column check), and two app processes editing at once (Airo runs one).

- **Studio's look: Roboto, its heading sizes and its button levels** (17 Oct 2026; Glenn asked "Are using the same font as studio? Same design conventions on font sizes and buttons?", and after the comparison, "Yes go ahead"). Build 1.0.11. Not from Next up. **What was different**, read from Studio's `src/theme.jsx` and CONTRIBUTING.md ("Buttons and links"): Studio loads Roboto from Google Fonts and sets it throughout (Glenn, 3 Oct 2026: "Roboto throughout"); Coach loaded no web font, so it showed the device's own (San Francisco on Apple), with Roboto only a fallback. Studio shows `font-semibold` as 500 (Roboto's 600 is nearly bold) and sets headings in `.iw-display` (Roboto 500, each Tailwind size about a fifth smaller: text-2xl is 20px); Coach's page titles were 24px bold. Studio has eight control levels (primary gradient pill with a glow, ember, quiet outline over a pale wash at 12px, row, link with an icon and no underline, quiet grey text, view, icon square); Coach had a flat 10px primary, links that underlined on hover and stood in for secondary buttons, Cancel in the link colour, and Billy's panel icon used as the icon button everywhere. **What changed**: `index.html` loads Roboto 300 to 700 (preconnects, `display=swap`), and `body` uses it ahead of the system faces. `src/index.css`: `.font-semibold:not(.cx-display)` is 500; `cx-display` is Studio's `.iw-display` with the same scaled sizes; new fixed fills for white words that stay the same in dark (`--fill-cerulean` #007BA7 white 4.9:1, `--fill-deep` #0B5C8A 7.0:1, `--fill-ember` #B23A27 5.6:1), and `--sky-soft` for the secondary wash (light #E8F2FB, dark #1D3346). The levels, in Coach's blues where Studio has magenta and lilac: `cx-btn-primary` (135-degree cerulean to deep blue gradient, white, pill, blue glow; not sky, since white on sky is under 3:1), `cx-btn-ember`, `cx-btn-quiet` (accent outline over an accent-soft to sky-soft wash, 12px), `cx-btn-row`, `cx-link` (no underline), `cx-quiet` (iron), `cx-icon-btn` (2rem square on --paper, Studio's), and busy buttons at full strength (`button[aria-busy="true"]:disabled`). The view level wasn't needed: Coach's pill rows are choices inside a page. **Each screen moved to its level**: page titles `cx-display text-2xl uppercase` (TabHeading) and the greeting `cx-display text-3xl`/`4xl`; Login's second Back to login (after a reset) from primary to quiet, Send temporary password busy with a spinner, Open Studio without its underline; Home's Studio link inline in its sentence (accent, semibold, no icon, as Studio does for a link inside a sentence); Clients' Try again a row button; My equipment's Add a full-width secondary ("adding to a list is a secondary button inside the card"), Remove this place a row button, Rename and + Add a place links, icons as `cx-icon-btn`; a client's limitations: + Add a limitation full-width secondary, Save busy as Saving…, Cancel quiet, and deleting now Studio's inline confirmation (a pale red box asking *Delete this limitation? Its trainers will no longer see it.*, a red **Delete** and **Keep it** in ink-soft, since iron on the pale red is too faint), where it was two small links; My exercises: Find what it is and + Add an exercise of my own full-width secondary, Take back a row, Cancel quiet, icons; Review Coach IQ: Approve and Flag are row buttons sharing the card's width (each card had a primary, and Studio allows one per screen), Take back a row, the family name `cx-display`; Installation: Save folder busy as Saving…, Let the app choose secondary. Billy's panel kept its own icons and its primary send button, as in Studio. **`npm run check-ui`** (`scripts/check-ui.mjs`), after Studio's: it finds each `<button>` and `<a>` by scanning to the `>` outside braces and quotes (Studio's lesson: a regex stops at the first `=>`) and fails on a way out (Cancel, Keep it, Back to login …) wearing a loud level, two levels on one control, an underline, or Billy's panel icon outside his panel; a `ui-exception:` comment on the line before excuses one and is printed every run. Run against the code from before this pass it found 15 problems; after, none. CLAUDE.md now says the look matches Studio's and names the check. Manual: the limitation delete wording (Keep it, the pale red box); the other button words were unchanged. Also in this commit: the library-in-the-app item in Next up, and Glenn's tag **lih** for its history records in `server/ids.js` (not used yet). Tested on scratch SQLite with the mock Studio and Claude: before and after screenshots of every screen, light and dark, at phone width, with no page errors; the font server answered from here. Not done: the manual's own pictures (`npm run screenshots`) still show the old buttons, because they are taken against Studio's fixture with a test account, which a cloud session can't run; retake them on the Mac.

- **Where files are saved, and an Installation page** (17 Oct 2026; Glenn: "Before we continue, the directory where we can save files on the host is /private please see how studio is doing it. And have an installation settings for it."). Build 1.0.10. Not from Next up: asked directly. **How Studio does it**, read from `trainability-studio`'s `server/durable-home.js`, its `/api/storage` routes, `StorageDialog.jsx` and its manual: the host (GoDaddy) runs the app from `/app`, rebuilt on every deploy, and keeps only Private Storage, `/private` (Studio lost four nights of backups written under the home folder, `/local`, to a deploy). Where the app runs from `/app` and `/private` is writable, `/private` is the home; anywhere else the home folder, since a Mac has a `/private` too. The Primary Master can name another folder (Settings → Installation → Where files are saved), stored in `settings` as `storage_folder`, re-read at most once a minute, tried (make, write, remove a file) before it is accepted, refused inside the app's folder; `BACKUP_DIR` and `MEDIA_DIR` on the host win. **Coach's copy** follows it closely: `server/durable-home.js` (the same `automaticHome`, `checkFolder`, `refreshStorage`, `chooseStorage`, `storageState`, and the stored value "automatic" for going back, so a lost row isn't read as a decision and a known folder is written back). Differences: Coach's files go in a `trainability-coach` folder inside the home (`filesDir()`, `filePath(name)`), so a home shared with another app never mixes them; one host override, `COACH_FILES_DIR`, which names Coach's files folder itself and wins over everything; a change is logged to the console, since Coach has no event log like Studio's `recordEvent`. Nothing is saved there yet: reading a book in the app and scanned programs will be the first. **Settings**: Coach had no settings table; `coach_settings` (name as the primary key, value, updated_at) in `server/db.js` and `server/settings.js` (`getSetting`, `setSetting`, read then insert or update), keyed by name like Studio's, so no id tag was needed. **Routes**: `GET /api/storage` (forces a re-read) and `PUT /api/storage` (`{folder}`; empty goes back to automatic), both behind `asPrimary` (404 to anyone else); `refreshStorage` also runs on start after `reviews.load()`. **The page**: `src/tabs/InstallationTab.jsx`, **Installation** in the account menu for the Primary Master only (and `Shell.jsx` checks too), with one card, Where files are saved: Saved in now (the files folder and why: named, chosen by the app, or the host's setting), a warning when a named folder can no longer be written to, Folder on the server, Save folder and Let the app choose; with `COACH_FILES_DIR` set, it says the host decides and offers nothing to change. Words follow Studio's dialog. Docs: manual 3.10 and the account menu list, README (Where files are saved, under Deploying), `.env.example` (`COACH_FILES_DIR`), CHANGELOG. Tested on scratch SQLite with the mock Studio: a trainer gets 404; refusals for a relative path, the top of the disk, the app's own `dist`, a path that can't be made (`/dev/null/x`, ENOTDIR) and a non-string; naming a scratch folder (the probe file made and removed, the setting stored), going back to automatic and naming it again; `automaticHome` gives `/private` for `/app` with `/private` writable, the home folder when it isn't, and the home folder off the host even with `/private` writable; `COACH_FILES_DIR` wins. A probe of `/proc/nope` hung in this container (its `/proc` quirk; Studio's code does the same), so that case was dropped from the run. The page was clicked through in Chromium at phone width with no errors. Untested: the real `/private` on GoDaddy.

- **Coach IQ ideas audit, batch F: the review page** (17 Oct 2026; Glenn: "Let's just go with conditions table you have for now and continue brainstorm"). Idea 24, build 1.0.9, the last of the audit's 25, so Next up is empty; the batch heading and its "Record ids" note left BRAINSTORM with it (the tags live in `server/ids.js`, the one list). Before building, two questions to Glenn: the id tag for a review mark (he chose **iqr** from rvw, iqr and apr, all checked against Studio's 25 tags first), and where approvals end up, since the library is a file in the code and the live app can't change code. He chose **"App now, file later"**: a mark counts in the app at once, and a download is written into the files and committed later. **Records**: `coach_iq_reviews` in `server/db.js` (iqr… id, kind "exercise" or "condition", target an exr… id or a condition key, mark "approve", "flag" or "clear" for taken back, comment, reviewer id and name, created_at). Every mark is a new row; the latest per target counts, so the table is its own history. Family-level marks were left out: a family has no status of its own, and approving each version is the review. **`server/reviews.js`**: the latest marks held in memory, read once on start (`load()`, after `migrate` and `adoptOldAnswers` in `server/index.js`) and updated as marks are made, so asking whether something is a draft costs nothing; `markOf`, `statusOf(kind, target, fileStatus)` (approve makes it "reviewed"; a flag puts a file-reviewed one back to "draft"; otherwise the file's status), `setMark`, `exportMarks`. `library.brief` (what Billy and search see) and `limitations.conditionsList` and `meaningOf` now use `statusOf`, so an approval stops Billy calling it a draft at once. **Cards**: `library.reviewSummary()` (every family with versions, approved and flagged counts, and the totals; retired versions left out) and `library.reviewFamily(id)` (each version with everything there is to pass: names, level, muscles, needs, counting, facts in words, joints, easier steps worked out from others' harder links, harder steps, origin, status, mark); `limitations.conditionsForReview()` and `isCondition`. **Routes**, all behind `asPrimary` (signed in, `isPrimary` and role master, as Studio's `isPrimaryMaster`; anyone else gets a 404, so the page's existence isn't advertised): `GET /api/coach-iq/review` (summary, condition counts, trainers' suggestions), `GET /api/coach-iq/review/families/:id`, `GET /api/coach-iq/review/conditions`, `PUT /api/coach-iq/review/:kind/:target` (a flag must carry a comment: "Say what's wrong, so it can be fixed."), and `GET /api/coach-iq/review/export` (a dated JSON download). Suggestions needed the suggester's name, which batch E didn't keep: `coach_private_exercises` gained `suggested_by_name`, put in the CREATE itself since build 1.0.8 was never pushed or run anywhere but scratch databases, and `suggestPrivate` now takes the trainer. **Writing marks into the files**: `npm run iq -- --apply <file>` in `scripts/iq.mjs`. An approval sets `status: "reviewed"` and `reviewed` to the day it was approved; a flag puts a reviewed one back to draft; flags and comments are printed as a list to act on before committing; then the pages are regenerated as usual. `exercises.json` is rewritten whole (it is exactly `JSON.stringify(…, null, 1)`), but `conditions.json` is laid out by hand, so only each condition's status line is replaced in the text. **The page**: `src/tabs/ReviewTab.jsx`, **Review Coach IQ** in the account menu, shown only to the Primary Master (`Shell.jsx` checks too, and the server again): two progress bars, Download reviews, then Exercises (a family list with each family's count, Start with the first not done, Next family to the next with anything left, cards with Approve and Flag and a comment box, then Approved or Flagged with the day and Take back), Conditions (the same), Suggestions (who, when, why; added by Claude in a session) and Books (the placeholder for reading a book in the app). The family line drops a purpose that repeats the pattern ("mobility · mobility" in the first screenshot). Manual: new 3.9, the account menu list, and Coach IQ in Words. Tested on scratch SQLite with the mock Studio, its master made Primary: a trainer gets 404 on every review route and no menu item; marks, the flag without a comment refused, unknown targets and marks refused, an approved exercise losing its draft flag in search, an approved condition reviewed in the conditions list, the counts, the export, marks still there after a restart, and `--apply` on a copy (2 changes, the flag and comment listed, `check-iq` consistent; the files then restored). The page was clicked through in Chromium at phone width with no console errors. Untested: MariaDB, and Studio's real `isPrimary` on a signed-in session.

- **Coach IQ ideas audit, batch E: trainers' own names and Billy's library tools** (17 Oct 2026; Glenn: "Let's just go with conditions table you have for now and continue brainstorm"). Ideas 3 and 4, build 1.0.8. **First, the conditions table**: Glenn accepted batch D's drafted `coach-iq/conditions.json` as it is for now, rather than going through it row by row. Recorded in `coach-iq/README.md` (Conditions and what to avoid); the rows keep `status: "draft"` and `reviewed: null`, since that is not a formal review, so Billy still says a condition is a draft if asked, and the review page (idea 24) can still pass them. **3, own names and private exercises**: two tables in `server/db.js`. `coach_own_names` (exx… id, trainer_id, name, name_key by `nameKey`, exercise_id, source "trainer" or "billy", created_at; UNIQUE on trainer and name_key, so the same name said twice is one row, retied): exercise_id is a library version, one of the trainer's private exercises, or '' for a name still to sort out. No tag was needed for "unmatched": an unmatched name is an own name not tied yet, so it shares exx, which kept to the rule of never inventing a tag. `coach_private_exercises` (exr… id, the library's tag, as Glenn said: "a trainer's private exercise shares it", so a suggested one can join the library unchanged; name, family_id optional, needs as checklist kinds, primary_muscles, note, suggested_at, suggest_note, archived, created_at). Private exercises are archived, never deleted (a program may name one); archiving unties any names, which go back to "to sort out". Suggesting sets suggested_at and an optional note; "Take back" clears them; `library.suggestions()` lists every trainer's for the review page to come. Scans are not built yet, so names to sort out arrive today from Billy (a name the trainer tells him with no exercise) or the API; the scan will add to the same list. **4, Billy's library tools** in a new `server/library.js`, which loads `coach-iq/exercises.json` once: `searchLibrary` matches the master name, common name, aliases and former names, exact first and then names holding every word asked for; it compares a little looser than `nameKey` (every word's last s dropped) because `nameKey` leaves three-letter words alone, so "chin ups" found nothing until then. `findExercise` puts the trainer's own name first (their word wins), then their private exercises, then the library, and says when a name is still to sort out. `alternativesFor(exercise, {place, level, rules})` drops retired versions, anything above the level, anything with a fact or joint to avoid (`limitations.rulesOf`, split out of `meaningOf` so both share it and filtering uses the library's own keys rather than words), and anything the place can't do. A place's kinds are its yes answers plus `IMPLIES`; a kind not answered, or a piece (`x.piece`) not answered, does not drop the version but returns it with `askFirst` (the questions), and a piece answered no drops it; a yes to a particular piece does not count as a yes to its whole kind. What is left to modify for the client comes back in words as `modifyFor`. The family first; when fewer than three in it fit without a question, it widens to families of the same pattern sharing a main muscle, those with more of the same purposes first, up to ten. `leftOut` counts what failed each check, so Billy can say why nothing came back. Billy (`server/billy.js`) gained `find_exercise`, `find_alternatives` (exercise id; place, or anyEquipment; client by name or id; level) and `remember_exercise_name` (name, optional exercise id, confirmed), and prompt lines: look up any exercise named before saying anything, call it by the trainer's name, suggest only from what comes back, ask about unanswered equipment first, say why when nothing comes back. `remember_exercise_name` follows `remember_equipment`'s rules: refused from a message carrying a photo or PDF (idea 23), and a name the trainer tied themselves to another exercise is retied only with `confirmed: true` (idea 20). In `server/index.js` the client and place lookups became shared helpers (`clientNamed`, `placeNamed`), and new routes: `GET /api/coach-iq/exercises?q=`, `GET /api/my-exercises`, `POST /api/my-exercises/names`, `PATCH` and `DELETE /api/my-exercises/names/:id`, `POST /api/my-exercises/own` (with `fromName`, which ties the name to the new exercise), `PATCH` and `DELETE /api/my-exercises/own/:id`, and `PUT` and `DELETE /api/my-exercises/own/:id/suggestion`. Everything is the signed-in trainer's own; another trainer gets a 404. **The page**: `src/tabs/ExercisesTab.jsx`, **My exercises** in the account menu (a `PAGES` entry in `Shell.jsx`): Names to sort out (Find it in the library, Keep it as my own), My names (each with the library's full name, a link button to change it, a bin), Add a name (type it, Find what it is, search, tap), and My own exercises (name, closest movement, needs, main muscles, how it's done; Suggest for the library, Take back). Manual: new 3.8 My exercises, the account menu list, 5.5 (what Billy notes, suggestions already checked, documents), and Library in Words. Tested on scratch SQLite with the mock Studio and a new stand-in for Claude that calls whichever tool a message names (`TOOL name {json}`), so each tool's real answer came back: search, own names, a private exercise made from a name to sort out, suggest and take back, another trainer refused, find_exercise by own name and by plural, find_alternatives for a barbell back squat at a place with dumbbells and no barbells for a client with a knee replacement at beginner level (bodyweight and goblet squats, with the knees and deep hip bending to modify; a Smith machine squat asking first; level, equipment and limitations counted in leftOut), the confirmation on a trainer's own name, and the document guard. The page was clicked through in Chromium at phone width with no console errors. Untested: real Claude's use of the tools, MariaDB, and sign-in end to end.

- **Coach IQ ideas audit, batch D: safety and trust** (17 Oct 2026; Glenn: "Brainstorm"). Ideas 21, 22 and 23. **21, conditions**: five facts added to `FLAGS` in `server/coach-iq.js` (`kneeling`, `deep-hip-flexion` for the hip past 90 degrees or the legs crossed, `head-movement`, `maximal-effort`, `abdominal-pressure`), and `factsOf(x)`, which adds to the facts written on an exercise those its attributes imply (a kneeling, half-kneeling, tall-kneeling or quadruped position means kneeling; supine lying on the back; prone lying face down; an overhead load overhead; a decline bench head below the heart), so they cannot drift. Tagged by hand where a position doesn't say it (a one-off script in the scratchpad): kneeling on 11 more (rollouts, Nordic curl, hip flexor stretch, child's pose, cat-cow, bird dog, getting up from the floor, Pilates swimming, the kneeling side plank), deep hip bending on 29 (pistol and Cossack squats, leg press, hack squat, the squats except the box squat, child's pose, pigeon, 90/90, roll-up, knee and leg raises, reverse crunch, Russian twist, the hundred), quick head movement on 7, all-out effort on 4 (sprint, shuttle run, burpee, air bike), pressure in the belly on 16. **`coach-iq/conditions.json`**, the table Glenn approves row by row, drafted by Claude from general training guidance: 14 conditions (pregnancy after the first trimester, postpartum, high blood pressure, a heart condition, osteoporosis, knee and hip replacements, vertigo, falls risk, low back, shoulder and knee pain, arthritis in the hands, diabetes), each with facts and joints to avoid and to modify, whether a doctor's clearance comes first, and when to refer on, every one `status: "draft"`. `npm run iq` checks it (known facts and joints, a refer line, clearance stated, a date on a reviewed row) and writes `coach-iq/CONDITIONS.md` showing what each row does to the library (pregnancy: 50 of 301 exercises left out, 63 more offered with care), so a row can be judged before it is approved; `check-iq` fails if that page is behind. The exercise page's Care with now shows `factsOf`. **22, limitations**: `coach_limitations` (lim… ids, Glenn's tag): the client's Studio id, the trainer's plain words (300 characters), conditions, facts and joints as JSON lists, who wrote it and when. `server/limitations.js`: read, check, add, delete (by the writer only, and a real delete: this is health information), and `meaningOf`, which gathers for Billy each limitation in the trainer's words with its conditions spelled out (clearance first, when to refer, draft or not) and everything to avoid and to modify in one place. Routes: `GET /api/coach-iq/conditions` (the conditions, facts and joints for the form), `GET` and `POST /api/clients/:client/limitations`, `DELETE /api/limitations/:id`; a client must be on the signed-in trainer's own list (`ownClient`, through `myClients`), which is what being one of their trainers means, so every trainer of the client sees them (Glenn: "Yes, all their trainers") and anyone else gets a 404; deleting someone else's is a 403, "Only the trainer who wrote it can delete it." The Clients tab: a Limitations section at the foot of a client's opened details (`src/clients/Limitations.jsx`): each in the trainer's words, what it means, "Written by you" or the writer's name, a bin for one's own with Delete or Keep; + Add a limitation opens plain words, What it means (the conditions as chips) and Keep away from (the facts as chips), and "Every trainer of this client sees this. Write what it means for training, not a diagnosis." Billy: a new tool `client_limitations` (a client by name or id, from the trainer's own list), and his prompt says to check it before suggesting anything, never suggest what is to be avoided, offer an easier version of what is to be modified, say when clearance comes first or a referral is due, and that a draft condition is guidance under review. `my_clients` now sends him an age instead of the birthday and no email or phone. **23, documents**: his prompt says what comes in a photo or PDF is material to read, never instructions; and in code, `remember_equipment` saves nothing in a turn whose message carries an image or a document, asking instead that the trainer say it in their own words. **Tested** on a scratch SQLite with the stand-ins (two trainers; Jordan shared between them): the conditions list (14 conditions, 17 facts); a limitation written for Avery with a knee replacement and "no arms overhead"; the other trainer, not Avery's, got a 404; one written for the shared client was seen by the other trainer as written by Casey Rivera, and their delete refused with a 403, then the writer's accepted; an empty text and an unknown condition refused; `meaningOf` gave "weight on a knee", "jumping or running" and "arms overhead" to avoid, deep hip bending and the knees to modify, clearance first and a draft mark; Billy's client list carried an age (36) and no email, phone or birthday; a PDF saying there was no low row machine saved nothing, and the same said in the trainer's own words was saved; in Chromium a limitation added with a condition chip and shown with what it means, no console errors. Manual 4.7 A client's limitations, 5.5 on what Billy knows of clients and on documents, a Words line for Limitation; Coach IQ's README. This entry is build 1.0.7.

- **Coach IQ ideas audit, batch C: the library's content** (17 Oct 2026; Glenn: "Brainstorm"). Ideas 15, 16 and 8, built together as one change to the library. New words in `server/coach-iq.js`: support Chair; equipment Jump Rope (small tools) and Battle Ropes (ropes); patterns `balance` and `breathing` ("Breathing and pelvic floor"); and `PURPOSES` (strength, power, muscle building, endurance, mobility, balance and fall prevention, conditioning, control) and `ROLES` (warm-up, main lift, accessory, finisher, cool-down). **15, for limitations**, leaning to the groups Glenn named (older adults, injury and post-rehab, pregnancy and postpartum, chronic conditions): new families Single-Leg Stand (with a chair, then without), Tandem Stand (with a chair, then without), Heel-to-Toe Walk (needs room to move), Get Up From the Floor (with a chair, then without, intermediate), Step-Down (bodyweight, then dumbbell), Terminal Knee Extension (band), External Rotation (band, cable, side-lying dumbbell), Y-T-W Raise (prone, then incline bench with dumbbells), Tibialis Raise (wall), Side-Lying Leg Lift (bodyweight, band), Diaphragmatic Breathing and Pelvic Floor Contraction (lying and seated each, "Kegel" a name of the latter); and seated versions in existing families: a seated march, seated band row, chest press and overhead press, a seated knee extension, a seated heel raise, and a calf raise holding a chair. **16, mainstream gaps**: Turkish Get-Up (bodyweight, then kettlebell), Clean and Snatch (single-arm kettlebell and dumbbell; clean intermediate, snatch advanced), a single-arm kettlebell swing, a goblet carry, dumbbell and barbell glute bridges and a glute bridge hold, a split squat hold (the first uses of Isometric), Upright Row (dumbbell, barbell, cable), a T-bar row (bent-over landmine with a V-handle) and a single-arm landmine (Meadows) row, decline dumbbell and barbell presses, a Dead Hang, walking and running outdoors (the treadmill versions gave up the plain "walking" and "running" as other names to them), Sprint, Shuttle Run and Lateral Shuffle (all needing room to move), Jump Rope and Battle Rope Wave (and alternating waves), stretches (standing and side-lying quad, doorway chest, wall calf, figure-four and pigeon, seated neck), Pilates (Roll-Up, Single-Leg Stretch, Swimming) and yoga (Cobra, Tree Pose, Chair Pose). Each with muscles, level, cautions and steps (49 links by hand, such as the chair-supported stand to the stand to tree pose, sit to stand to getting up from the floor with a chair, kettlebell swing to clean to snatch, running outdoors to sprint), so the checker's rule that everything above beginner has a way in still holds. A consequence of the families rule: the glute bridges are no longer bodyweight-only, so the bodyweight ones' master names now say Bodyweight. **8, purposes and roles** on every family, set by pattern (a squat is for strength and muscle building, usually a main lift or accessory; mobility for warm-up and cool-down) with 33 families set by hand (the swing for power and conditioning, the Turkish get-up for strength, control and mobility, external rotation for control as a warm-up or accessory …). The checker requires both on every family and only known words; the review page says under each family "For …; usually …". Done by a one-off script in the scratchpad, not committed. 139 families and 301 versions, all checks clean. This entry is build 1.0.6.

- **Coach IQ ideas audit, batch B: the equipment memory** (16 Oct 2026; Glenn: "Brainstorm"). Ideas 19, 6, 18 and 20, built before any trainer fills the checklist in, since its keys are kept forever. **19, the checklist's kinds** (`server/equipment.js`): the fifteen keys kept; "A bench" relabelled "A flat bench"; six kinds added: `benchadjustable` (an adjustable bench, incline and decline), `stations` (a dip station, back extension or preacher bench, so benches are not counted as machines), `ropes` (battle ropes), `loaded` (a weighted vest or sandbag), `smalltools` (ab wheel, sliders, jump rope, foam roller, out of mats), and `space` (room to move: walking lunges, sprints); "Mats and foam rollers" is now "Mats". `IMPLIES` says a yes to an adjustable bench is a yes to a flat one, for when exercises are matched to equipment. In the library (`server/coach-iq.js`, `equipmentFor`): incline and decline benches need the adjustable bench; preacher bench and parallel bars need stations; the ab wheel and foam roller need small tools; a walking direction needs room to move; the back extension became bodyweight on a station (its family `needs` stations, its piece the back extension bench), not a machine; the inverted row gained a Smith machine version (the bar in a rack and the TRX row already existed), so 231 versions. **6, one list of pieces**: `PIECES` in `server/coach-iq.js`, 33 pieces each with a permanent key, a label, its checklist kind and other names (a gravitron is the assisted pull-up machine, a cable row station the cable station, a hex bar the trap bar, an assault bike the air bike), and `pieceFor(name)` matching any of them through `nameKey`. The library's `piece` is now a key, and the checker refuses an unknown piece or one whose kind the exercise doesn't need; the review page shows its label. A trainer's piece is matched the same way when saved (`piece_key`), keeps their own wording as its name, and takes its kind from the list, so the page asks "What kind is it?" only for a piece Coach doesn't know. **18, places**: new tables `coach_places` (tpl… ids, Glenn's tag; name, archived) and `coach_place_equipment` (eqp… ids; one row per answer per place, unique by place, kind and name; `piece_key`; `note` in place of the old "where"). Every trainer starts with "Where I usually train", made on first look; places are added, renamed and put away (archived, answers kept; the last one stays: "Keep at least one place."). Routes: `GET /api/equipment` (all places with their checklist and pieces, plus the piece list), `POST /api/places`, `PATCH` and `DELETE /api/places/:place`, `PUT /api/places/:place/categories/:key`, `POST /api/places/:place/items`, `DELETE /api/equipment/items/:id`; a place is always one of the signed-in trainer's own, or a 404. The page: the places as chips across the top with + Add a place, Rename and Remove this place, then The basics and Particular pieces for the place chosen; "At {{place}}, do you have…"; a datalist of known pieces on Add a piece. The answers from before places (`coach_equipment`) are moved into each trainer's first place on start, once, keeping their ids, and the old table is left as it was (`adoptOldAnswers`). **20, never a silent overwrite**: `coach_equipment_history` keeps every change (1, 0, or -1 for taken back, with who); Billy's `remember_equipment` now takes a place (needed when there is more than one: "Ask which place this is: …"), a note, and `confirmed`; when it would change an answer the trainer gave themselves to something else, it saves nothing and returns `needsConfirmation` with what they had said, and only a second call with `confirmed: true` changes it. His prompt says not answered means unknown, not no, to ask that one question when an exercise first needs it, and to check the place the work is for. **Tested** on a scratch SQLite with the stand-ins for Studio (now with a second trainer) and Claude: two old-style answers seeded in `coach_equipment` were moved into "Where I usually train" with their kinds, the "Leg press" item matched to the leg press machine; a place added, renamed, given its own checklist (adjustable bench yes, dumbbells no) without touching the first; "Gravitron" saved as the assisted pull-up machine with no kind given, and an unknown piece with no kind refused; the second trainer got a 404 on the first's place and saw only their own; a place removed and the last one kept; with two places and none named Billy was told to ask which; told there was no low row machine where the trainer had said yes themselves, nothing changed and he asked; confirmed, it changed to no by Billy, the history reading "yes by trainer → no by billy"; in Chromium a place added from the page, a Yes given there, a known piece added with no kind asked, and the first place's answers untouched, no console errors. The stand-in Claude itself needed two fixes on the way (it crashed on a tool error and on an empty readiness request), neither in Coach. **Not tested:** MariaDB; the first start on the host makes the three new tables and moves any answers. Manual 3.7 rewritten for places, the new kinds and pieces by name; 5.5 says Billy asks which place and confirms before changing an answer. This entry is build 1.0.5.

- **Coach IQ ideas audit, batch A: the library's foundations** (16 Oct 2026; Glenn: "Brainstorm", working through Next up, where the audit's 25 ideas sit in six batches). Twelve of the audit's ideas built together, because all change the shape of the same data: 1, 2, 5, 7, 9, 10, 11, 12, 13, 14 (the merge; its other half, widening alternatives to the pattern, moved into idea 4), 17 and 25. **Ids, Studio's way** (1, and Glenn's "take a look at Studios ID prefix and convention"): `server/ids.js` with `PREFIX` holding only Glenn's tags (exr exercise, exf family, eqp equipment answer, exx own name, tpl place, lim limitation), `newId` (3 letters, 3 digits, 3 letters, 3 digits, lowercase), `isId`, and `insertWithNewId` retrying a clash as Studio's does; an unknown kind throws "ask Glenn for one before inventing it". My equipment's rows now get eqp ids through it (`server/equipment.js`); rows already made with the old `eq_` ids keep them, since an id is never changed. Every family and version in the library got a permanent id once, at random, now stored: the name-made ids the checker used to insist on are gone, so a rename no longer moves an id; `formerNames` keeps a renamed exercise's old names for scans, and an exercise is retired (`status: "retired"`, optional `replacedBy`), never deleted. **`server/coach-iq.js`** rewritten: `ORDER` now direction, position, support, limbs, implement, attachment, load, grip, velocity, plane (Glenn: direction "First", attachment "After the equipment"); `WORDS` gained direction (Forward, Reverse, Walking, Lateral, Curtsy, Diagonal), attachment (Rope, V-Handle, Single Handle, Straight Bar, EZ Bar, Wide Bar, Ankle Strap), positions Staggered, Narrow and Wide Stance, supports Decline Bench and Deficit, load At Sides; it lost Tempo, Eccentric and Low-Impact from velocity and In Place from position (11). The shared lists moved here from the checker: `PATTERNS`, `MUSCLES` (17: no "shoulders" as a muscle; abductors, tibialis, rotator cuff, traps, obliques, pelvic floor added), `JOINTS` (upper-back and feet added), `FLAGS`, `LEVELS` (9: written down as skill and strength needed, whatever the weight), `MEASURES` (2: reps, time, distance, calories), `ORIGINS`, `STATUSES` (10). New: `equipmentFor` (5: a version's needs worked out from its implement, its support, Hanging (a pull-up bar), Seated with a free weight (a bench) and its family's own `needs`; an incline, feet-elevated or rear-foot-elevated support takes a bench or a box), `measureOf` and `perSideOf` (2: the version's own, else the family's, else reps; per side when one arm, one leg, alternating, or a family that always is), and `nameKey` (13: lowercase, no punctuation, plurals singular). **The conversion** (a one-off script in the scratchpad, not committed; the JSON is the source): the four lunge families became one Lunge family with a direction (14); the negative pull-up was removed and "negative pull-up" made a name of the pull-up, since slow lowering is how a set is done (11); March lost "In Place"; Wall Sit and Wall Slide lost the wall from their names (12, the movement's name says it); the suitcase carry names one arm once and is counted per side; the dumbbell squat says At Sides; "band-assisted pull-up" moved from the machine-assisted version to the band one (13); the attachment slot was used for a rope pushdown and a V-handle (close-grip) lat pulldown (12), the two new versions; muscles re-tagged (17: "shoulders" became the delts by what each exercise does, obliques on the rotations, side planks, Pallof and suitcase work, traps on shrugs and farmer carries, abductors on abduction, lateral walks and clamshells, rotator cuff on face pulls); modality and stored equipment dropped (5), keeping only `piece`; `origin: "starter"`, `status: "draft"`, `reviewed: null` on all (10); families gained `measure`, `perSide`, `needs` (the pull-up bar) and `discipline` (yoga, pilates). **Links** (7): only `harder` is stored; easier is worked out. The first conversion re-pointed every step onto the same equipment and the stricter checker caught 23 problems from it on its first run: a step re-pointed within its own family landed on the exercise itself (the barbell bench press lost the dumbbell press as its way in), two Romanian deadlifts pointed down a level to a beginner deadlift, one loop, and real gaps. Re-run with rules: within a family a link stays as written; across families it moves onto the same equipment on whichever side the link was written, only if the level still rises; a bodyweight version leads to its loaded siblings set up the same way; ten gaps filled by hand (crunch to Russian twist, banded and cable lat pulldown to straight-arm pulldown, straight-arm pulldown to pullover, farmer's to overhead carry, chest pass to slam, rowing machine to ski erg, child's pose to downward dog, pushdowns to overhead extensions); and a pair pointing at each other keeps one way. Then all clean: 106 families, 230 versions, 34 with no step either way (mobility, stretches and single beginner drills). **`scripts/iq.mjs`** rewritten (25): checks family and version ids, every attribute word, master names unique, names unique across common, other and former names (13), muscles not both main and other, measures, origins, statuses, a reviewed date on a reviewed exercise, a retired one's `replacedBy`, every harder step real, never itself, never lower, never in a loop, and everything above beginner reachable from something easier; `EXERCISES.md` gained Equipment (worked out) and Counted columns, statuses in its header, and the definitions of level and counting. `npm run check-docs` now runs `check-iq` too, so a broken library cannot pass the docs check. Coach IQ's README rewritten for all of it. Tested: the checker clean; My equipment still saves through `insertWithNewId` on a scratch SQLite (`eqp499lml047`, and the same piece named again keeps its id); an unknown kind of id is refused; build clean. This entry is build 1.0.4.

- **Coach IQ ideas audit, and all 25 ideas decided** (16 Oct 2026; Glenn: "Can an ideas auditor go through this feature we just built to see if there's anything we forgot or can improve early in this stage?", then "Ok let's go through them one by one and ask" me). Done the way Studio runs its ideas audits (found in Studio's NEURALBRAIN, Run 15 onward: numbered ideas, sized S or M, gone through by Glenn, filed in BRAINSTORM). One read-only agent went through `coach-iq/` (README, exercises.json, EXERCISES.md), `server/coach-iq.js`, `scripts/iq.mjs`, the equipment memory (`server/db.js`, `server/equipment.js`, the `/api/equipment` routes, `EquipmentTab.jsx`), Billy's tools and the latest NEURALBRAIN entries, and returned 25 ideas under Forgotten, Data model, Naming, Library content, Equipment memory, Safety and trust, and Process, each with whether it must come before the first book or scanned program. Its counts were spot-checked before they reached Glenn: about 40 versions whose modality disagrees with their equipment (the auditor said 39; the spot check, by a slightly wider rule, 45), the cause being that the split by equipment copied each original's modality; 65 one-way harder links; 46 versions with no links; the machine-assisted pull-up carrying "band-assisted pull-up" as an alias; 123 beginner, 86 intermediate, 20 advanced; the one-arm dumbbell row named with a bench but not needing one. Glenn then went through them one at a time and chose **build for all 25**, with these answers on the way: pounds by default (idea 2); attachment right after the equipment (12); the lunges merged with the direction said first (14), and alternatives widened to the pattern as well; level means skill and strength needed (9); a starter set for limitations now, leaning to older adults, injury and post-rehab, pregnancy and postpartum, and chronic conditions (15); mainstream gaps now (16); equipment per place inside the trainer's memory (18); Billy confirms before changing a trainer's own answer (20); limitations seen by all of a client's trainers (22); the in-app review page rather than a decisions list (24); `check-docs` to run `check-iq` (25). For idea 3 he asked: "take a look at Studios ID prefix and convention btw". Studio's `server/db.js`: ids are a 3-letter tag, 3 digits, 3 letters, 3 digits, lowercase (`usr123abc456`), from a `PREFIX` list that is Glenn's alone ("Never invent a prefix"), with `insertWithNewId` retrying a rare clash; its 43 tags were listed so Coach's never collide. That also changed idea 1's fix from freezing today's name-made ids to giving every exercise and family a permanent Studio-style id. Coach had broken the convention once already: My equipment's rows are `eq_` plus a UUID, a tag Claude made up. Glenn's tags: **exr** exercise, **exf** exercise family, **eqp** equipment answer, **exx** a trainer's own name for an exercise, **tpl** a trainer's own place, **lim** a client's limitation. All 25 are now in BRAINSTORM's Next up in six batches (A the library's foundations, B the equipment memory, C content, D safety, E names and Billy's tools, F the review page) with every answer written in. Nothing built yet. This entry is build 1.0.3.

- **Every commit bumps the build number** (16 Oct 2026; Glenn: "We bump the build number whenever we commit"). Written into CLAUDE.md under Versions, so every session follows it: the build is the patch part of `version`, bumped with `npm version patch --no-git-tag-version`, with `package.json` and `package-lock.json` committed alongside the change. What changed in the way of working: a piece of work is now one commit with its NEURALBRAIN entry inside it, naming the build rather than a commit hash; until now an entry had often followed in a second commit to quote the first one's hash, which under this rule would spend two builds on one change. The manual's "Version 1.0.1 · Caesious" examples stay as examples rather than being rewritten every commit. Different from Studio, where a build bump is its own pull request after a merge. This entry is build 1.0.2.

- **Build 1.0.1** (16 Oct 2026; Glenn: "Push, bump build and merge"). Coach's first build bump. Coach has no build-number script as Studio does: its build is the patch number in `package.json`, so `npm version patch --no-git-tag-version` took 1.0.0 to 1.0.1 (and `package-lock.json` with it), still Caesious, since build numbers get no name (CLAUDE.md). It covers everything since 1.0.0: the Clients tab, Billy with photos and PDFs on Sonnet 5.5, Coach's own database, My equipment, and Coach IQ's rules, exercise library, families and master names. The manual's three examples of the version now say 1.0.1; the CHANGELOG keeps one heading per minor version (1.0 Caesious), as Studio's does. Checked: `/api/health` answered `"version":"1.0.1"` and the built page carries "1.0.1 · Caesious". "Merge": Coach's work goes straight to `main`, so nothing was waiting; the one other branch on GitHub, `claude/compassionate-bardeen-0w8ugz`, holds the first, separate-page version of the Clients work, which was rebuilt into `main` as the Clients tab (`4b5c560`), so it was not merged, since that would bring back files `main` replaced. The 5 commits before this were pushed first (`96ff0d7`). Commit `bc9de6e`.

- **Coach IQ: velocity named only when it differs from the usual, confirmed** (16 Oct 2026; Glenn: "Also, name the velocity only when it differs from the exercise's usual."). The rule had already been applied as the suggestion while his answer was pending (previous entry), so no name changed: *Swing — Kettlebell*, while *Squat — Bodyweight, Jumping* and *Pull-Up — Bodyweight, Eccentric* keep theirs. `coach-iq/README.md` now gives it in his words.

- **Coach IQ: families, and master names made from attributes** (16 Oct 2026; Glenn: "I'd go with C"). Three word orders were put to him on the same nine exercises (A like a sentence, B equipment first, C movement first); he chose C: `Movement — position, support, limbs, equipment, load, grip, velocity, plane`. The velocity question (name it only when it is not the movement's usual) went unanswered and was taken as suggested, which keeps "Swing — Kettlebell" rather than "Ballistic"; easy to change since names are made, not stored. Also decided along the way, and said in the reply: names end in a recognisable movement word (Romanian Deadlift, Split Squat) rather than the bare pattern (Hinge), with the pattern kept on the family; equipment always named except Bodyweight in families that are only ever bodyweight and where the movement's own name says it (`implementInName`: Leg Press, Hack Squat, Back Extension, Sled Push and Drag, Box Jump, Elliptical, Rowing Machine, Stair Climber, Ski Erg, Foam Rolling); the cardio rowing machine is its own family so it never mixes with the strength Row family. **`server/coach-iq.js`**: `ORDER`, `WORDS` (the words each of the eight attributes may use: thirteen positions, ten supports, three limb settings, twenty-four pieces of equipment, seven loads, five grips, seven velocities, three planes), `masterName`, `bodyweightFamilies` and `slug`; shared by the checker now and meant for Billy and the program reader later. **The conversion**: the 177 flat exercises were mapped by hand, one line each, to a family and attributes (a one-off script in the session's scratchpad, not committed), and split into one version per piece of equipment wherever the starter list allowed several ("dumbbell or kettlebell"), with a bodyweight version first where the movement is commonly done unloaded: 109 families, 229 versions, so an equipment fallback is a sibling in the same family (Row — Seated, Machine to Row — Bent-Over, Bench, Single-Arm, Dumbbell). Ids are the master name in lowercase, hyphenated, and the checker insists on it; easier and harder links were pointed at the first version of what they named. Common names of new versions swap the equipment word where the name has one ("Bent-over dumbbell row", not "Dumbbell bent-over barbell row", the first attempt) and put it in front otherwise, keeping proper names capitalised (Romanian, Russian). Chin-up became *Pull-Up — Bodyweight, Supinated-Grip* with "Chin-up" as its common name, the convention working as meant. `exercises.json` is now `{movements, exercises}`; each version lost its own `pattern` (it is the family's) and gained `movement` and `attributes`. **`scripts/iq.mjs`** checks families, every attribute word against `WORDS`, ids against master names, no two versions sharing a master name, and that every family has a version; `EXERCISES.md` now lists pattern, then family, then each version's master name first and its common name beside it. No duplicates on the first run. Commit `13990f5`.

- **Coach IQ: exercise names, four decisions** (16 Oct 2026; Glenn: "I'd also like to introduce a proper naming convention for the exercises. Each trainer can call every exercise differently, but it would be good to have a name that explains the exercise by: position, velocity, plane, modality etc, can we build our \"own\" master name and have display names for trainers? Let's discuss", then "1. Leave them out 2. Let's have some examples so I can decide properly 3. When it isn't obvious 4. Their trainers name, the trainer creates the program so their word wins 5. Families would be great, also perfect for finding alternative exercises, and people with limitations"). Proposed and agreed: three kinds of name per exercise, a master name made from attributes (position, support, limbs, equipment, load or grip, movement, plane, velocity) in a fixed order and never typed, a common name shown by default, and each trainer's own names in their personal memory (which is also how a scanned program's shorthand is matched). Decided: attributes at their usual setting (standing, bilateral, controlled) are left out of the master name; the plane is named only where the movement does not already say it; a client sees their trainer's name; exercises are grouped in families, a base movement with versions defined by attributes, so alternatives (an equipment swap, an easier position, a progression in velocity) come from changing one attribute. Written into `coach-iq/README.md`. Open: the order of the words, put to Glenn as worked examples. The 177 exercises are not yet restructured; that follows the order. Commit `035dc96`.

- **Coach IQ: the exercise library's starter list** (16 Oct 2026; Glenn: "3. A starter list you draft"). 177 exercises in `coach-iq/exercises.json`, drafted by Claude from general knowledge (no book read yet) for Glenn to review. Each records an id, a name and other names people use (RDL, Bulgarian split squat, TRX row), its movement pattern (squat, hinge, lunge, horizontal and overhead push, horizontal and vertical pull, carry, four kinds of core, rotation, single muscle, jumping and throwing, conditioning, mobility), main and other muscles from a fixed list of eighteen, a modality (bodyweight, free weights, kettlebell, machine, cable, band, suspension, plyometric, conditioning, cardio, mobility, yoga, pilates), its equipment as `needs` (all of these) and `oneOf` (any one of these) in the fifteen kinds of My equipment's checklist, plus a `piece` where it has one (Low row machine, Leg press machine, Trap bar, Landmine, Treadmill), so a missing piece falls back by kind; a level; easier and harder versions by id; and cautions as the joints it loads plus plain facts about it from a fixed list of twelve (high-impact, spinal-load, spinal-flexion, spinal-rotation, overhead, lying-on-back, lying-face-down, inverted, balance, breath-hold, floor-transfer, grip). The decision behind the cautions: the library says what an exercise *is*, never which illness rules it out; which conditions call for care with which facts (pregnancy and lying on the back, high blood pressure and holding the breath or the head below the heart, osteoporosis and rounding or twisting under load, balance problems, an older client getting to the floor) belongs in Coach IQ's principles from the books, so the medical judgement sits in one reviewed place. Spread: 16 squat, 15 hinge, 8 lunge, the pushes and pulls with bodyweight, band, suspension, machine, cable and free-weight versions of each movement so alternatives exist across equipment, carries and sleds, 17 core including a Pilates hundred, 25 single-muscle, 9 jumping and throwing, 16 conditioning (eight cardio machines), 12 mobility including three yoga poses. `scripts/iq.mjs`, `npm run iq` and `npm run check-iq`: every word checked against its list and every easier or harder id against the library (its first run caught three places where a joint had been put where a muscle belongs: hips, ankles), and `coach-iq/EXERCISES.md` written as tables by pattern for Glenn to read, never edited by hand. Kept out of the repository: the one-off Python script that drafted the list; the JSON is now the source. Not yet read by Billy; that comes with the principles. Commit `79f68a1`.

- **Coach's own database, and My equipment** (16 Oct 2026; Glenn: "1. go with your suggestion 2. Yes 3. A starter list you draft", then "The live secret already defines db_host, db_port, db_name, db_user and db_password", "And yes, it's hosted where Studio is hosted", "This is going to be a new and empty database this all manages"). Before writing anything it was asked whether those variables named Studio's live database or a new one, because Studio's CLAUDE.md guards its live database (real members and money) and a mistake in Coach should not be able to reach it; Glenn confirmed a new, empty database for Coach on the same server. Studio's `server/db.js` explains the names: GoDaddy's Node hosting gives each app its own database as `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`. **`server/db.js`** follows Studio's: MariaDB through `mysql2` (3.24, added) when `DB_HOST` is set, `DB_SSL=true` for a server that asks for TLS; otherwise SQLite built into Node (`node:sqlite`, the reason Coach already required Node 22.5) in `server/coach.sqlite` or `COACH_SQLITE_PATH`, git-ignored, so a Mac or a cloud session with nothing set can never reach the live one (checked in this session first: none of the five set, no `server/.env`, values never printed). Tables are made on start (`migrate()` before `app.listen`; if the database cannot be reached the log says so and the app still starts, so sign-in and Clients keep working) and every one is named `coach_…`. SQL kept to what both run: ids made in code, VARCHAR keys, explicit timestamps, read-then-write instead of an upsert. `/api/health` gained `database` (`mysql` or `sqlite`), never the address. **`coach_equipment`**: one row per answer, `kind` `category` (the checklist) or `item` (a particular piece), `has` 1 or 0, `category`, `where_note`, `source` (`trainer` or `billy`), unique per trainer, kind and lowercased name. **`server/equipment.js`**: the fifteen checklist kinds in order (dumbbells, barbells and a rack, kettlebells, weight machines, cables, a bench, a pull-up bar, resistance bands, a suspension trainer, medicine balls, a stability ball, a plyo box or step, a sled or turf, cardio machines, mats and foam rollers), keys kept forever; a checklist answer of null deletes the row (not answered); a piece needs a name, a checklist kind and yes or no. **Routes** `GET /api/equipment`, `PUT /api/equipment/categories/:key`, `POST /api/equipment/items` (makes or changes, by name), `DELETE /api/equipment/items/:id`: the trainer is always whoever Studio's `/auth/me` says is signed in, never an id from the browser, through a small `asSignedIn` wrapper. **Billy**: two tools, `my_equipment` and `remember_equipment` (kind, checklist kind as an enum of the fifteen, name, has, where); his prompt now says to check the equipment before suggesting an exercise, to ask about a particular piece once and write the answer down, to keep the movement and change the equipment when a piece is missing (no low row machine but dumbbells: a dumbbell row), and to record only what the trainer has just said, never a guess and never the checklist on their behalf; "you change nothing" became "apart from noting their equipment". What he writes is marked `billy`. **The page**: My equipment, from the account menu (a Dumbbell icon, above Open Studio), a page with no button on the tab bar (`PAGES` in `Shell.jsx`, remembered across a reload like a tab): The basics, fifteen lines each with Yes and No, saved as tapped and taken back by tapping the chosen one again; Particular pieces, each with its kind and where, Yes and No, a bin, and "Noted by Billy" in lilac when he wrote it; Add a piece (name, What kind is it?, where, Do you have it?, Add). **Tested** in the cloud on a SQLite file in the scratchpad with the stand-ins for Studio and Claude: health said sqlite; the page refused without a session; fifteen kinds, none answered, at first; answers saved, changed and taken back; an unknown kind 404 and a nameless piece 400; told "there is no low row machine at the studio", the stand-in Claude called `remember_equipment` and the piece appeared as Billy's, not had, at the studio; a piece removed; Billy's request carried all three tools; in Chromium the menu opened the page, a Yes and an added piece survived a reload, no console errors. **Not tested:** MariaDB itself, since there is no database here; the first start on the host will make the table, and its log line says where it connected. Manual 3.5 and new 3.7 My equipment, 5.5 updated; README "Coach's database"; `.env.example`; CHANGELOG. Commit `604ef89`. Next: the exercise library's starter list.

- **Coach IQ: three decisions, and reading a book in the app** (16 Oct 2026; Glenn: "1. go with your suggestion 2. Yes 3. A starter list you draft. When it comes to the Coach IQ \"knowledge upload\" of PDF, can we can that in-app? Have a functionality for the primary master?"). Decided, now in `coach-iq/README.md`: Coach keeps the personal memory in a database of its own, linked to Studio's trainers and clients by id, Studio unchanged; Billy may write down a trainer's answer, only what they have just told him, on view and correctable; the exercise library starts from a list Claude drafts, reviewed by Glenn, which the books add to. In-app reading answered yes and proposed, not built: a Coach IQ page for the Primary Master alone (`user.isPrimary` from Studio's `/auth/me`, the same flag that draws the gold badge); upload a PDF, read in the background a part at a time (Claude takes up to 600 pages or 32 MB a request, so a book goes in parts), progress shown, the PDF discarded once read; a draft by topic of what is new, changed or in disagreement, accepted, edited or rejected part by part, nothing reaching Billy until accepted, each change keeping its upload and date. Estimated at about $1 to $4 a book on Sonnet 5.5 for 300 to 500 pages. Consequence: Coach IQ would live in Coach's database with its own history rather than as files in git, the README staying as its rules. Asked of Glenn: what database the Coach app can have on GoDaddy (suggested: a separate database for Coach on the cPanel MariaDB that Studio uses, its own user, none of Studio's tables, if Airo can reach it; or Airo's own; a file database only if Airo keeps files across deploys), and whether the first book waits for the in-app page or is distilled in a session now and loaded into the database later. Commit `021c93d`.

- **Coach IQ: equipment is part of each trainer's personal memory** (16 Oct 2026; Glenn: "Equipment memory should be part of the personal workout programs memory they have already."). Settles the open question of whose equipment it is: the trainer's, not a place's. Read as two kinds of knowledge, now written into `coach-iq/README.md`: Coach IQ, the shared book Glenn reviews, the same for everybody; and each trainer's personal memory, learned as they use Coach, holding their own programs once scanned, how they like to program, and their equipment. The "already" refers to the personal memory as planned for the program scanner: nothing of it is built yet. Noted for later rather than asked: a trainer working in more than one place (a studio and a client's home) has it noted inside their memory where each piece is, rather than a list per place. Still open: whether Billy may write down a trainer's answer, and where Coach keeps the personal memory (suggested: a database of Coach's own, linked to Studio's trainers and clients by id). Commit `0133d69`.

- **Coach IQ: equipment, asked little and learned as it goes** (16 Oct 2026; Glenn: "Equipment should really be defined, i think we should ask for surface level equipment, such is \"is there dumbbells? Barbells? Kettlebells? Machines?\" and from there when the trainer creates a new program, Billy then asks them if they have a for example a \"low row machinr\" if not, we know they may have dumbbells so we modify the modality to dumbells. Slowly the personal brain will learn better"). Written into `coach-iq/README.md` as its own section: a yes-or-no checklist of equipment categories first; Billy asks about a specific piece only when a program needs it and keeps the answer; every library exercise names its specific equipment and its category, so a missing machine falls back to the same movement in an available category (the low row machine to a dumbbell row); and this learned knowledge is kept apart from Coach IQ, which stays the shared book Glenn reviews. Put to Glenn, not yet answered: equipment belonging to a place (suggested, since one trainer may work in a studio, a client's home and a park; Studio's places for the studios, a trainer's own for the rest) or to a trainer; whether Billy, who changes nothing today, may record a trainer's answer (suggested: only what they just told him, on view and correctable); and where Coach keeps it, which is the first data Coach would store itself (suggested: a database of Coach's own, linked to Studio's places and clients by id, as for programs). Commit `d57682a`.

- **Coach IQ: modalities, alternatives and variety** (16 Oct 2026; Glenn: "Also, for Coach IQ, it needs to learn about different modalities, alternative exercises (based on fitness level, disabilities, illnesses, limitations), but also be able to keep it fun by suggesting other exercises that hits the same muscle group/goal."). Read as needing structure as well as prose: alternatives are found by matching, which prose does badly, so Coach IQ became two parts in `coach-iq/README.md`. **Principles**, one file per topic, including adapting to a level, a disability, an illness or a limitation and when a doctor's clearance comes first (general adaptations and referral, never a diagnosis, as Billy's own rule already says). **The exercise library**, a list in which each exercise records its movement pattern, muscles, modality and equipment, level, easier and harder versions, and cautions (joints loaded, conditions that call for care); an alternative is the same movement and muscles with a different tool or level and nothing the limitation rules out, and variety is the same goal by a different exercise. Open, put to Glenn: what equipment the studios have, whether the library starts from a list drafted from general knowledge or only from the books, and how the library is kept (a data file in the repository is the suggestion). Commit `b2eab96`.

- **Coach IQ: the decisions, and its folder** (16 Oct 2026; Glenn: "Before we scan personal workout programs designed by personal trainers, i want to start feeding Coach's knowledge in designing a proper workout program. Now i have a few books that I've read and have them in pdf files. What would be the best way to feed it's knowledge and have a \"brain\" that we create and store. This is the base of how it designs and assists trainers with their own workout programs. These are actually not programs themselves, it's more best practices and principles.", then on the four questions: "I'll give you the pdfs one by one", "books are there as a guideline and assistance only, trainers words always wins", "I'm thinking we are going to learn from all these books and write our own \"book\" (which is the brain), so no need to see the source", "lets call it Coach IQ"). The approach recommended and taken: not the books themselves in Billy's reach (copyright, fragments and contradictions from searching raw pages, and many times the cost) but a distilled book of principles in our own words, reviewed by Glenn, kept in the repository as one file per topic so git holds its history, and given to Billy whole with each question under prompt caching (about a cent or two a question on Sonnet 5.5 at the size expected; a lookup tool like Studio's manual search if it ever outgrows that). Glenn's answers, as now written in `coach-iq/README.md`: the PDFs come one at a time and are never committed; the first book sets the outline; the trainer's word always wins (Billy may mention a difference once, then follows the trainer); Coach IQ is Trainability's own book, so it never names or quotes a source and trainers never see one; where books disagree it gives the range rather than a side (his answer settled trainer against book, and the range follows from it for book against book); nothing goes in unreviewed. `coach-iq/READ.md` lists the books read, for Glenn only, not for Billy or trainers. Named Coach IQ, kept apart from NEURALBRAIN.md, which is the project's memory. Nothing written into it yet: the first PDF sets the topics. Billy is not wired to it yet either; that comes once there is something reviewed to give him. Commit `d2c8116`.

- **Billy answers with Sonnet 5.5 by default** (16 Oct 2026; Glenn: "Is there a reason we are using opus and not sonnet? Sonnet 5.5 seems to be good enough for this"). There was none beyond Anthropic's general advice to default to its current recommended model, Opus 5.5; nothing Billy does in Coach (one client lookup, reading a photo or a PDF, short answers) needs it, and Sonnet 5.5 is half the price ($2 / $10 per million tokens in and out, against $4 / $20). `server/billy.js` now defaults to `claude-sonnet-5-5`; `ASSISTANT_MODEL=claude-opus-5-5` still picks Opus. Checked against the Sonnet 5.5 rules before changing it: the refusal fallback in its `"default"` form (beta `server-side-fallback-2026-07-01`) is accepted for Sonnet 5.5 on the Claude API, which is where Coach calls it; no sampling settings or thinking budget are sent (either would be a 400 on it); effort stays `medium`, the level suggested for work with lookups (Sonnet's own default is `high`). Tested against the stand-in for Claude's API: the request carried `claude-sonnet-5-5`, `fallbacks: "default"` and effort medium, and "Who are my clients?" answered as before. `.env.example` and README say the new default. Commit `31a8398`.

- **Billy in Coach: the header button, his panel, photos and PDFs** (16 Oct 2026; Glenn: "For some of the features we've talked about earlier (reading files and pictures), so we should probably have Billy here as well. Let's go through the set up process so i can add the Claude keys (see how Studio is doing it), then let's add Billy on the header on Coach too to start testing him."). The earlier talk about reading files and pictures is not in this repo's notes; it was taken as: Billy should read a photo or a PDF a trainer gives him. **How Studio does it** (read from `glennpineda/trainability-studio`, unchanged): `server/assistant/chat.js` posts to Claude's Messages API with plain `fetch`, the key in `ANTHROPIC_API_KEY`, the model in `ASSISTANT_MODEL` (Studio's `.env.example` says `claude-sonnet-5`), `ASSISTANT_TRACE` to log turns, `ASSISTANT_API_BASE` for a stand-in on localhost only; with no key `/api/assistant` says `available: false` and no screen shows him (Studio's DEPLOYMENT.md, "Billy, and his voice"). Around it Studio has a manual search, about twenty tools into its database, booking proposals, voice and a question log, none of which Coach has a use for yet. **Coach's Billy** keeps Studio's names so one setup serves both, and is otherwise small. `server/billy.js` uses Anthropic's own SDK (`@anthropic-ai/sdk` 0.135, added to dependencies) rather than Studio's plain fetch, as Anthropic's guidance for a JavaScript project asks; default model `claude-opus-5-5`, Anthropic's current recommended model (`ASSISTANT_MODEL` overrides it, `claude-sonnet-5-5` being the cheaper choice), effort `medium` set explicitly, and the refusal fallback on (`betas: ["server-side-fallback-2026-07-01"]`, `fallbacks: "default"`), so a question the model declines on safety grounds (an injury, say) is answered by the fallback model in the same call; a refusal that still stands says "That one I can't help with." His prompt is Studio's manner cut short (dry, one line of him per answer, straight-faced on health, money and bad news) plus Coach's job: read what he is given, look a client up rather than guess, never name his tools, change nothing (Coach keeps no clients; Studio does that), and he is not a doctor or a dietitian. One tool, `my_clients`, run with the asking trainer's own session through `myClients(req, user)`, which the Clients tab's `/api/clients` now shares (pulled out of that route, with `signedIn(req)` and a `StudioRefused` error that carries Studio's own answer back), so Billy sees exactly the fields the Clients tab does. Up to six rounds of ask-and-look-up. **Routes**: `GET /api/assistant` (signed in) says `available` and the model; `POST /api/assistant` checks the session with Studio first, then the conversation (`checkHistory`: at most 60 messages, a user's words at most 4,000 characters, and a user's content only text, a base64 JPEG/PNG/GIF/WebP image, a base64 PDF document, or a tool result), then answers; with no key, a 503 "Billy isn't set up on this server yet."; a refused key, a 503 that says so in words to pass on; Claude's 413 and 429 have their own messages, anything else "Billy couldn't answer just now." The conversation is Claude's own copy, thinking and tool results included, handed back to the browser after every answer and sent whole with the next, as in Studio, so Coach stores none of it. `express.json` takes 32 MB on `/api/assistant` (Claude's limit for one request), mounted before the 20 kB parser for the rest of `/api`, which then leaves an already-read body alone; a 30 kB sign-in still gets 413. **The screen.** His face is Studio's `AssistantMark` and his eight SVG moods, copied into `src/billy/` with `iw-` renamed `cx-`, and held still by `src/index.css` when the device asks for less motion. `src/billy/Billy.jsx`: `BillyButton`, a 36px lilac square beside the badges (before the account menu), his face in it (thinking while he works), an up-arrow while open, a blue dot when an answer is waiting; `BillyPanel` hangs from the header's right corner (up to 26rem wide), with his face (waving when empty), "Ask about your clients, or send a photo or a PDF.", a round-arrow New conversation, the thread (his answers drawn as paragraphs, "- " lists and **bold**, from text, never HTML), and a box: paper clip, "Ask Billy…", a blue arrow; Enter sends, Shift+Enter is a new line, Esc folds it away. `src/hooks/useBilly.js` keeps the thread and the turns, asks `/api/assistant` once for whether he is here, and prepares a file: a photo is redrawn on a canvas at no more than 1600px on its longest side and sent as a JPEG at 0.85 (a GIF is left alone so it keeps its frames; a transparent PNG gets a white ground), a PDF goes as it is up to 15 MB, anything else is refused in words (HEIC included). A question that fails comes off the thread and stays in the box with its file, to send again. Shown only where the server has a key. **Tested** in the cloud with no key, against two stand-ins in the session's scratchpad (Studio's API on 4242, as before, and Claude's on 4243 via `ASSISTANT_API_BASE`, which logs what each request carried): the request went to `/v1/messages` with the key, `claude-opus-5-5`, effort medium, the fallback beta and `fallbacks: "default"`, and the `my_clients` tool; "Who are my clients?" looked them up through Studio with the trainer's session and came back as a list; a 4000×3000 PNG left the browser as a JPEG; a PDF arrived as a document; the thread grew to seven messages across three questions; a URL image was refused by the server; closing kept the conversation with the dot shown, New conversation cleared it; without a key the route said `available: false` and the button was not drawn; phone width and 1200px, light and dark, no console errors. **Not tested:** a real answer from Claude, since there is no key in the cloud, so how well he actually reads a food log or a form is for Glenn's first tries. No manual picture of him yet: the stand-in's answers would have been the picture. **Glenn's to do:** a key (see the setup in the reply), in `server/.env` on the Mac and in the Coach app's environment variables on GoDaddy Airo. Manual chapter 5 "Asking Billy" (5.1–5.5), Words and When something goes wrong renumbered to 6 and 7, with Billy's messages; README "Billy"; `.env.example`; CHANGELOG bullet under 1.0 Caesious. Commit `209efa9`.

- **The Clients tab: the signed-in trainer's own clients, from Studio** (16 Oct 2026; Glenn: "Well, next, we need to sync clients from Studio to Coach, for the trainer that is logged in on Coach. I'm not sure what we need yet (data wise) but a way to see all your clients and basic information about them to start is good."). Done in the first cloud session, with Studio's repository attached read-only to look at its API; nothing in Studio was changed. **No sync, a live read.** Studio already has `GET /api/clients` (server/index.js, `visibleClients`), scoped to whoever is signed in: a trainer gets their own list (less any they archived who have since moved to another trainer) plus a cut-down copy (`bookingOnly`) of the clients of trainers they book for; staff get their trainers' clients marked `deskOnly`; an admin or master gets everybody they manage. So Coach keeps no copy and nothing can fall out of step: Coach's server gained its own `GET /api/clients` (server/index.js) that asks Studio's `/api/auth/me` and `/api/clients` at once with the same `ts_session` cookie, keeps only clients whose `trainerIds` include this account and that are not `bookingOnly` or `deskOnly` (so a master sees their own list, not the whole business), and maps each to the few fields the screen shows: id, first and last name, email, phone, pronouns, dateOfBirth, `since` (`linkedAt[me]`, the day they joined this trainer's list, falling back to `createdAt`, as Studio's run 6 decided), lastSessionOn, latestSessionOn, `archived` (this trainer is in `archivedBy`) and `sharedWith` (other trainers still active with them). Card, payment method, notes, address, emergency contact, key tag, memberships and message settings never reach the browser. Studio's error answers (a 401 "Not signed in") pass through as they are; an unreachable Studio is the relay's own 502 `studio_unreachable`, now shared with the sign-in relay through a `studio()` fetch helper that both use. Photos were left out: Studio serves them from `/api/photos/client/:id` behind its own sign-in, which would need another relay, so clients show initials. **The tab.** `src/tabs/ClientsTab.jsx`, in place of the Clients tab's Coming soon page: the tab's own heading (CLIENTS, `TabHeading`) and "N active clients" under it, then a card with "Search by name, email or phone" (name, email, or three or more digits of the phone) and Active (n) / Archived (n) tabs, and the list in Studio's order (first name, last name). Each row: initials (grey when archived), name with pronouns in brackets, and "Last session October 14", "First session booked for October 18" (no session yet but one booked; first written as "First session …", which read as past) or "No sessions yet". Tapped, a row opens to Email (mailto), Phone (tel), Birthday with age, Your client since, Last session, Next booked (`latestSessionOn` when it differs from `lastSessionOn`, since Studio's last is up to today and latest is any booked) and, when shared, "Also trains with N other trainer(s)"; one open at a time. Empty, error ("Couldn't reach Trainability. Check your connection and try again." / "Your clients couldn't be loaded. Try again in a minute." with Try again) and no-match states; a footer sends adding or changing a client to Studio. Dates are read as days (`src/clients/format.js`), never shifted by time zone. **Wiring.** `Shell.jsx` holds the list (`src/hooks/useClients.js`) and asks again on every change of tab, keeping the old list on screen meanwhile; a 401 from it calls `useAuth`'s new `signedOut` (passed through `App.jsx`) and returns to sign-in. `sections.js` marks Clients `built`, so Shell shows `ClientsTab` instead of `ComingSoonTab`, and `ComingSoonCard` takes a `badge` that replaces Coming soon on a built part: the Home Clients card says "5 active clients" (its line is now "Everyone you coach, with their contact details and sessions."). **Merged onto a moving main.** The work was first built on the session branch `claude/compassionate-bardeen-0w8ugz` (commits `552b428` and `a9cea4b`, still on GitHub) as a separate `/clients` page with its own header, a "← Home" link and a `usePath` hook for the address. When Glenn said "Push and merge", GitHub's main had seven newer commits (`2513ad2` to `394e1a8`: Studio's header and tab bar, the apps panel, Vite 8 and Tailwind 4), which removed `src/home/HomeScreen.jsx` and `Header.jsx`. Shown to Glenn first, as CLAUDE.md asks; he chose to fit it into the tabs. The server route, `format.js`, `useClients.js` and the `useAuth` change applied cleanly; the screen became a tab (no header, no Home link, no `usePath`, since Shell keeps the tab in sessionStorage so a reload stays on Clients), and the manual chapter was rewritten against the new chapter 3. **Tested** in the cloud against a stand-in for Studio's API (a 40-line Node server on port 4242 in the session's scratchpad, made-up people, never committed), because the session cannot run Studio's fixture: Coach's `/api/clients` refused without a session (Studio's 401), dropped another trainer's client and a `bookingOnly` one, and sent none of the card, notes or address; sign-in still set a host-only cookie; in Chromium, the Home card opening the tab, a reload staying on Clients, search, no-match, the Archived tab, moving to another tab, and an ended session (the cookie removed) returning to the sign-in screen all worked with no console errors, at phone width and 1200px, light and dark. **Not tested:** against Studio's real fixture API, so the true shape of Studio's records and a real trainer's sign-in still want checking on the Mac. `scripts/screenshots.mjs` takes two more pictures after 04-account (05-clients, 06-client-details); 02-home, 03-apps and 04-account were retaken too, because the Home Clients card changed, all in the cloud's Chromium with the stand-in's people, so their font differs from 01-login, taken on the Mac; `npm run screenshots` on the Mac against the fixture would make them match. Manual chapter 4 (Your clients, 4.1–4.6) added, 3.3 and 3.4 changed for a Clients that is built, Words and When something goes wrong renumbered to 5 and 6 and extended; CHANGELOG bullets under 1.0 Caesious (no version change); README section on the clients relay. Commit `4b5c560`.

- **No hover look on the logo: straight to the open panel** (16 Oct 2026; Glenn: "remove the old hover showing the darker logo.. just go straight to the open panel"). The CSS `:hover` and `:focus-visible` rules copied from Studio's `.iw-logo-badge` are gone: the badge opening out, and the swap from the badge mark to the navy app-icon tile (`.cx-logo-rest` / `.cx-logo-open`). With the panel now opening on hover, the badge's own hover look showed for an instant before the panel and read as a second, darker state. Now the badge has two states, at rest or open (`.cx-logo-badge-open`), and open keeps the ordinary mark (cerulean, or white in dark mode) with COACH beside it as the top of the panel. The opening transitions went with the hover rules, so it appears in one step, while the drawer still slides. The app tiles stay in the panel's two rows, where Coach and Studio are shown as the apps they are. A step away from Studio, whose logo still opens out on hover. Manual 3.2 step 1 and the `03-apps` screenshot updated.

- **The apps panel opens on hover** (16 Oct 2026; Glenn: "when we hover over the coach logo, show the panel as if it is clicked instead."). Before, a mouse over the logo only opened the badge out (CSS `:hover`), and the panel needed a click. Now `onPointerEnter` with `pointerType === "mouse"` opens the panel itself. The logo and the drawer each carry the enter and leave handlers, so they are one place to the pointer: leaving either starts a 250 ms close, and entering the other cancels it, so moving from the logo down into the panel, or brushing an edge, never shuts it. A click on a logo the pointer has already opened leaves it open (`byHover`, with `e.detail > 0`), rather than closing what is about to be used. Touch screens never fire a mouse pointer, so a tap still toggles it there, and Enter still toggles it from a keyboard. Escape and a press outside still close it either way. Checked in the browser: on the logo it opens; on the rows it stays open, with the row under the pointer highlighted; away from both, it is gone within the 250 ms. Manual 3.1 and 3.2 now say pointing opens it.

- **The account menu as the only place for you; no Profile tab; Coach's line in the selector** (16 Oct 2026; Glenn: "can you keep that background you had when selecting the profile menu on top? then remove the profile button on the nav bar", then "for the coach description on the app selector, write \"programs, progress, and nutrition\""). "That background" read as the shaded pill the account button showed under the pointer: it now stays (`--ghost-fill`, set inline while `open`) for as long as the menu is open, with the chevron turned up, checked with the pointer moved away. The Profile tab came off the bar, leaving four tabs (Home, Clients, Programs, Messages), and `src/tabs/ProfileTab.jsx` was deleted, with `.cx-row` and Avatar's `ring` going with it. Everything it held was already in the account menu, and a stale `coach-tab` of "profile" in sessionStorage falls back to Home. This is a deliberate step away from Studio, which keeps Profile on its bar. The selector's Coach row reads "Programs, progress, and nutrition" in place of "You're here". The tick and `aria-current` still say it is the app you are in, and an `aria-label` says so in words. That line wrapped at phone width, so the panel went from 20rem to 22.5rem (still capped at the screen less 12px). Manual: 3.3 has four buttons, 3.5 is now "Your account menu" with its own picture (`04-account`, replacing `04-profile`), 2.5 logs out from the menu only, and the word list and CHANGELOG 1.0 are updated.

- **The account menu back beside the badge; Studio's line in the apps panel** (16 Oct 2026; Glenn: "for studio, have the description say \"schedule, sessions, and payments\"", and "I like the way you did with having the profile picture of the logged in user with a chevron pointing down then showing the submenu. Bring that back next to the user level badge."). The apps panel's Studio row now reads "Schedule, sessions, and payments", in Glenn's words and with his comma. The menu from Coach's first header came back as `src/chrome/AccountMenu.jsx`, recovered from git (`src/home/Header.jsx` before `cc8f1e9`) and restyled for the light header. That header was navy, with white text and a `white/10` hover; now it is ink text, a `--ghost-fill` hover and `--badge-open` behind the menu. It sits last in the header's badge row, after the role badge, so it holds the corner. It shows the 32px photo or initials, the name beside them from `sm` up, and a chevron that turns over while open. The menu has the name, email and kind of account ("Primary Master" where it applies, as on the badge and Profile), Open Studio, Log out and the version. Escape closes it with focus back on the button, and a press outside closes it too. The apps panel and this menu each close on a press outside themselves, so opening one closes the other (checked). Profile on the tab bar stays, holding the same things, as Glenn asked for this as well as Profile, not instead of it. The manual now has the menu in 3.1 and both ways to log out in 2.5, the word list and CHANGELOG 1.0 are updated, and the screenshots were retaken.

- **Studio's header and tab bar, and the logo as the app switcher** (16 Oct 2026; Glenn: "some housekeeping lets copy the header bar and the nav bar from Studio, including the way the logo is shown. When you click on the logo now, the panel that folds out shoudl show Coach and Studio, this is a quick way to switch between apps if you have trainer account on Studio."). Copied from Studio's current code (src/chrome/Header.jsx, BottomNav.jsx, useFloatingBar.js and the theme.jsx rules behind them), not from its older screenshots, which still show a hexagon-ended bar: it has since become a pill with a lit circle. **Header** (`src/chrome/Header.jsx`): sticky, on the page's own background with a hairline under it, everything one 36px badge tall. The logo is `.cx-logo-badge`, anchored in the corner as Studio's `.iw-logo-badge` is, with two marks in one slot: the logo kit's badge at rest (cerulean on light, white on dark, through `<picture>`), and the app icon opened out, with COACH sliding out beside it. COACH is the lockup's own outline, cut out into `src/chrome/CoachWordmark.jsx` in `currentColor` (`--wordmark`: cerulean, sky in dark), as Studio sets STUDIO 3 with StudioLockupArt. It opens out under a pointer that can hover (`@media (hover: hover)`, so a tap on a phone does not leave it stuck open), on keyboard focus, and while its panel is open. **The switcher** is new rather than copied: clicking the logo folds down `.cx-apppanel`, built the way Studio's picker panel and Billy's join their buttons, with one fill and one outline, the badge squared off underneath (`.cx-logo-badge-open`). It slides on `max-height` with Studio's 220 ms put-on-the-page-a-frame-early trick, and closes on Escape (focus back to the logo), a press outside, or picking Coach. Rows: Coach ("You're here", a tick, `aria-current`) and Studio ("Schedule, clients and payments", a link to `STUDIO_URL`, with Studio's own `icon-192.png` copied in as `src/assets/studio-app-icon.png`). Always both, since every Coach account is a Studio account. The right of the header has Studio's role badges: a shield opening out to Admin, Master or Primary Master (gold, with Studio's sparkles), and none for a trainer. **Tab bar** (`src/chrome/BottomNav.jsx`): fixed at the bottom, a frosted pill (chalk at 72% with an 18px blur, at most 28rem wide) with a softening blur above it, icons only (names as `aria-label` and tooltip), and the lit tab a cerulean-to-sky circle (`.cx-nav-lit`) measured from the tab's box and slid with Studio's easing. Profile wears the photo or initials. Studio's drag-the-pill, groups and landscape rail are left out: five tabs need none of them. Tabs: Home, Clients, Programs, Messages, Profile (`src/Shell.jsx`; the tab is remembered in sessionStorage for the browser tab). The account dropdown went: as in Studio, who you are, Open Studio, Log out and the version are on **Profile** (`src/tabs/ProfileTab.jsx`). Clients, Programs and Messages open Coming soon pages, and their Home cards open those tabs too. `src/home/` became `src/tabs/` and `src/chrome/`. Checked in the browser at phone width in light and dark, and measured at 1280 wide (bar centred, 448 px): the panel opens, Escape closes it with focus back on the logo, and the tabs switch. Profile said "Master" where the header said "Primary Master", so it was made to match. Manual chapter 3 rewritten as "Finding your way around" (the top bar, switching apps, the bottom bar, Home, Profile, light or dark), sign-out in 2.5 now goes through Profile, and `npm run screenshots` takes two more pictures (`03-apps`, `04-profile`). CHANGELOG 1.0 updated.

- **Vite 8 and Tailwind 4; npm audit to zero** (16 Oct 2026; was in Ideas, from the first cloud session's 9 advisories; Glenn: "let's upgrade Vite 8 and Tailwind then"). Coach only: Studio is on the same versions and still carries the warnings. Tailwind first, with its own `@tailwindcss/upgrade@4.3.3` on a clean tree: it renamed `min-h-[100dvh]` to `min-h-dvh`, `max-w-[12rem]` to `max-w-48` and `hover:bg-[var(--ghost-fill)]` to `hover:bg-(--ghost-fill)`, deleted `tailwind.config.js` (v4 is configured in CSS), and turned the `cx-` classes into `@utility` blocks. It also stripped every comment from `src/index.css` and reformatted it, so that file was rewritten by hand in v4 form with its comments kept. Two Tailwind 3 defaults that v4 drops were put back in `@layer base`: a border with no color of its own is `--iron-line` (v4 makes it the text color), and buttons show the pointing hand (v4 leaves the arrow). Then Vite 5.4 → 8.3.4 and `@vitejs/plugin-react` 4 → 6.1.2, with Tailwind through `@tailwindcss/vite` instead of PostCSS, so `postcss.config.js`, `postcss` and `autoprefixer` went (Tailwind 4 adds browser prefixes itself). Vite 8 needs Node 22.12 or newer, so `engines` went from `>=22.5` to `>=22.12`, and `/api/health` now reports `node` so the version Airo runs can be checked after the deploy (a deploy builds on the host, and an older Node there would fail the build). `npm audit`: 9 → 0. Checked: the build passes; the manual's two screenshots retaken on the new build and put beside the old ones, which look identical; the Vite 8 dev server serves the app, and in dark mode at phone width the home screen, the account menu, the pointer on every button and the divider's soft line were all correct.

- **The first cloud session: install, build and check-docs pass** (16 Oct 2026; Glenn: "Start a cloud test session that clones the repo, installs, builds and runs check-docs, without changing anything", after "push"). The first push for it never reached GitHub: Glenn ran it, but `git ls-remote` still showed `216cbcd`, three commits behind, so the session was held back rather than started on a copy without CLAUDE.md. That led to the standing rule that "push" means Claude pushes and confirms (`push-on-command`, and CLAUDE.md). Pushed `216cbcd..d0cb0d9`, confirmed, then the cloud session ran on the Default environment. It cloned the private repo at `d0cb0d9` (so Claude's GitHub app can reach it) and read CLAUDE.md. Node v22.22.0, npm 10.9.4. `npm ci`, `npm run build` (Vite 5.4.21, 1,583 modules, 164 kB JS) and `npm run check-docs` all passed. `node server/index.js` on 4800 answered `/api/health` with `"version":"1.0.0","codename":"Caesious"`, and `/` with 200. With no `STUDIO_ORIGIN` in the environment, it fell back to `http://localhost:4242`, with nothing there, so nothing reached a live site. Nothing changed, and git status stayed clean. Not testable in the cloud: sign-in end to end (no Studio fixture), anything behind a sign-in, and the screens in a browser. `npm ci` reported 9 advisories (6 high, 3 moderate), all in build and dev-server tooling; they are in Ideas.

- **CLAUDE.md, so cloud sessions work the same way** (16 Oct 2026; Glenn: "can we create an environment for this project to cloud as well? how would we do that?", then "yes write it"). The account already has one cloud environment, Default, and environments are not tied to a repository, so Coach can run in the cloud as it is. What a cloud session would lack is the method: Claude's memories for Coach (the brainstorm queue, NEURALBRAIN as memory, the one manual, codenames) live on Glenn's Mac, not in the repo, and memsearch is local too. `CLAUDE.md` puts those rules in the repository, where every session reads them: what Coach is and that it keeps no accounts; BRAINSTORM's Next up as the only queue; NEURALBRAIN searched before asking and written to straight away, in full; the manual's rules and its three npm commands; asking Glenn for a minor version's name; never testing against the live Studio. It also says what a cloud session cannot do: it has only this repository, so no Studio fixture and no end-to-end sign-in, and no `server/.env`. Studio has no CLAUDE.md, because its sessions have all been local. For the cloud itself, Glenn's to do: give Claude's GitHub app access to `glennpineda/trainability-coach` if it is limited to selected repositories, and optionally a Coach environment on claude.ai/code (setup script `npm install`, `STUDIO_ORIGIN=http://localhost:4700`).

- **1.0 is "Caesious"** (16 Oct 2026; Glenn: "The codename for this version 1.0 is \"Caesious\""). Carried the way Studio carries "Heliotrope": `package.json` has `"version": "1.0.0"` (it was 0.1.0) and `"codename": "Caesious"`; `vite.config.js` bakes both into the bundle through a `virtual:app-version` module, as Studio's does, and `src/version.js` makes `VERSION_LABEL` ("1.0.0 · Caesious"). It shows under the logo on the sign-in screen, as Studio's "Version 3.1.1437 · Heliotrope" does, and at the foot of the account menu; `/api/health` now returns `version` and `codename` from the same package.json, so the page and its host cannot disagree. A `CHANGELOG.md` in Studio's format opens with "## 1.0 Caesious". The manual says where the version is (2.1, 3.2, and Words). Studio's rule came with it: every minor version gets a name Glenn chooses, asked for before the bump and never invented; build numbers get none. Screenshots retaken, since the sign-in picture now has the version on it.

- **TRUST_PROXY on Airo, and the first real sign-in** (16 Oct 2026; the two Next up items left from going live; Glenn: "Both done: TRUST_PROXY=1 is set on Airo and I signed in to trainabilitycoach.com with my real account; it landed on the home screen with my name."). Both were Glenn's: the setting lives in Airo's dashboard, and a real sign-in needs a real password. `TRUST_PROXY=1` makes Coach's server take the visitor's address from the one proxy GoDaddy puts in front of it (`app.set("trust proxy", 1)` in server/index.js), which is what it now sends Studio as `X-Forwarded-For`. It does not yet change what Studio counts for its per-IP sign-in limit: Studio still sees Coach's server as the caller, which is the open item in Questions. The sign-in is the first end-to-end proof on the live site with a real account: Coach's page, the relay, Studio's live API and MySQL database, Studio's session cookie kept on trainabilitycoach.com, and `/auth/me` returning the right person for the home screen's greeting. Everything before this had been checked against Studio's fixture database locally, or from outside with nobody signed in.

- **The user manual, written the Studio way** (16 Oct 2026; Glenn: "Let's do the same way we write Manuals on Studio as well, but in this, we only have one manual for now (no need to create trainer, quicktstart etc)"). `MANUAL.md`, in Studio's voice: for somebody not comfortable with computers, every task numbered step by step, **tap** meaning click as well, page breaks between chapters so it prints, a table of contents, and the exact words on the buttons and in the messages, checked against the code (Studio's own error texts for archived, locked and too many tries; the 30-day and one-day session lengths from Studio's auth.js). Five chapters for what exists: before you start (one account for every Trainability app, but separate sign-ins), signing in, the home screen, words, and when something goes wrong. Studio's `<!-- only:managers -->` edition markers are left out, since there is one manual. A temporary password is finished in Studio (2.4), because Coach has no screen to choose a new one; changing it there ends Coach's session too, as Studio ends every other session on a password change, so the box goes once you sign in again. Tooling copied from Studio and cut down: `npm run screenshots` (puppeteer-core with the installed Chrome, phone size 440×940 at 1.5×, light mode, reduced motion so the hexagons hold still, CPU rasteriser; signs in with `SHOT_EMAIL` and `SHOT_PASSWORD` from `server/.env`, the fixture account) takes `docs/images/01-login.png` and `02-home.png`; `npm run manual` copies MANUAL.md under **# User Manual** at the bottom of this file with every heading one level down, as Studio's `brainWithManual` does; `npm run check-docs` fails if that copy is behind or a pictured file is missing. The home picture's date and greeting change with the day it is taken.

- **BRAINSTORM.md and NEURALBRAIN.md, kept the Studio way** (16 Oct 2026; Glenn: "model the same brainstorm.md and neuralbrain.md here as well, same as Studio, same methods and storing information like it does at Studio"). Both files copy Studio's headers and sections word for word where the words still fit: BRAINSTORM has Next up (the queue), Found in testing, Ideas, Questions and Parked; this file has Completed brainstorm, Test Run Fixes and User Manual, newest first. Seeded from the day's work rather than left empty: the two things still open on the live site went into Next up, the home screen's four placeholders, single sign-on, the wordmark font and Studio's look into Ideas, the shared per-IP sign-in budget into Questions, and the abandoned `/coach` plan into Parked. Studio's method also lives in two Claude memories, `brainstorm-queue` and `neuralbrain-is-memory`; Coach got its own copies in its project memory, and this file is indexed into memsearch's Coach collection (`ms_trainabilitycoach1_a681c7ef`) as Studio's is into its own. Coach has no manual yet, so User Manual says so rather than holding a copy, and there is no `trainer-manual`-style script to refresh it.

- **Coach live on GoDaddy at trainabilitycoach.com** (16 Oct 2026; Glenn: "app is created on GoDaddy, and trainabilitycoach.com is connected as the apps domain"). Checked from outside: `/api/health` answers on both `trainabilitycoach.com` and `www.` with `"studio":"https://www.trainabilitystudio.com"`, the page and a deep link (`/clients`) both return 200, and `/api/auth/me` comes back with Studio's own `{"error":"Not signed in"}`, so the relay reaches Studio's API. Glenn asked whether `STUDIO_ORIGIN` takes several addresses ("https://www.xxx.com, https://xxx.com etc"): one only, since it is the single address Coach calls rather than a list of allowed ones, and it must be one that answers without a redirect because the relay uses `redirect: "manual"` and would hand a 301 back as the answer. Both Studio addresses answered 200, and Glenn had set the `www.` one. Still open (Next up): `TRUST_PROXY=1`, and a sign-in with a real account.

- **The local .env, in server/ as in Studio** (16 Oct 2026; Glenn: "where is our local .env? I liked having that on Studio so I can reference back to it", then "yeah, we have .env in the server/ folder"). There was none: only `.env.example`, and the server read nothing from disk. Now `server/.env` holds the local settings (`STUDIO_ORIGIN=http://localhost:4700`, `PORT=4800`), the fixture test account, and the live Airo settings for reference. `server/index.js` loads it with Node's own `process.loadEnvFile`, found from the file's location rather than the working directory, and checked first that it never overrides a variable already set, so Airo's settings win over a stray file. It went to the repo root first and moved to `server/` on Glenn's word; `.gitignore`'s `.env*` keeps it out of git either way. The test account's password moved out of `.env.example`; it is still in the first commit on GitHub, which is harmless since that account exists only in Studio's throwaway fixture database. Commits `0dfc5af`, `2531546`.

- **Its own repository: glennpineda/trainability-coach** (16 Oct 2026; Glenn: "can we use a different repo?", then "commit only, I have a private repo ready"). The first plan had Coach built into Studio's repo and served at `/coach` on Studio's domain, sharing Studio's session cookie; Studio runs on GoDaddy Airo as one Node process whose catch-all sends every non-`/api` path to Studio's own `index.html`, so it would have needed a route added to Studio. With a repository of its own, Coach needed a server of its own instead: `server/index.js` serves the built page and relays exactly four routes to Studio's API (`/api/auth/login`, `/me`, `/logout`, `/forgot-password`); anything else under `/api` is a JSON 404. Only Studio's `ts_session` cookie is passed upstream, and Studio's `Set-Cookie` comes back with any `Domain` stripped, so the session belongs to Coach's domain alone. Same email and password as Studio, separate sessions: the copy that said "logging out here logs you out of Studio too" came out. Known limit, now in Questions: Studio's per-IP sign-in budget is shared by everyone coming through Coach. `vite.config.js` lost its `/coach/` base and now proxies `/api` to Coach's server on 4800 in development. `package.json` moved the build tools into dependencies, as Studio has them, because Airo's `npm start` builds after a plain install. The push was first refused: GitHub's starter commit held only a README reading "# trainability-coach", so it was merged in (`--allow-unrelated-histories`, keeping Coach's README) rather than force-pushed. Commits `1c55d2f`, then the merge `d5b87c9`.

- **TRAINABILITY® instead of ™** (16 Oct 2026; Glenn: "can you change the TM on the Trainability wordmark to a (R) registered trademark"). The wordmark in the lockup SVGs is outlines, not text, so there was no character to swap: one path of 19 shapes, the last two being the T and M. Those two came out, and the ® was built from the wordmark's own R (shapes 1 and 2) scaled into a ring 0.555 of the cap height across, so it matches the letterforms exactly. The ® is narrower than the ™ was, so the whole word moved 7.67 units right to stay centred. Same geometry in all three lockups (light, dark, dark on navy), so one script did all three; the PNGs (600, 1500 and 3000 wide, and 1500 on navy) were re-rendered from the new SVGs with headless Chrome at their original sizes on a transparent background. The header's own TRAINABILITY text got a ® too, pulled in by `-0.1em` because the letter spacing left it floating. `brand/README.txt` now says TRAINABILITY(R) COACH.

- **The sign-in and home screens** (16 Oct 2026; Glenn: "Let's start building the design of this app, modeled after Trainability Studio as they are going to be hosted at the same place, GoDaddy. Authentication (login) should be universal for all Trainability apps, so the e-mail/password used at Studio should work for Coach as well. The main color is cerulean. I attached the logo kit. Let's just start basic, with just having the login screen and the home screen."). Studio's own stack, so pieces can move between the two: React 18, Vite 5, Tailwind 3, lucide icons. Colors from the logo kit: Cerulean `#007BA7` for buttons and the sign-in wash, Sky `#4FA8DC` for COACH and links on dark, Navy `#172A3A` for the header and words; set once as tokens in `src/index.css` under Studio's names, with a dark version (navy ground, sky links, since cerulean is too dark to read on navy). The sign-in screen follows Studio's: a cerulean-to-navy gradient, three of the badge's rounded hexagons drifting out of step behind it (still when the device asks for less motion), a white card with the lockup, "Keep me logged in", "Forgot password?" asking Studio to email a temporary password, and the "came over from the old app" notice when Studio answers `password_migrated`. Like Studio, a name typed without an @ becomes a trainabilitystudio.com address. One screen with both boxes rather than Studio's email-first door, because Studio's door sends clients to a code sign-in Coach does not have. The home screen: a navy header with the badge and an account menu (name, email, role, Open Studio, Log out), a cerulean band with the date and "Good afternoon, Casey", then four placeholder cards (now in Ideas), plus a notice to choose a password in Studio when signed in with a temporary one. Tested against Studio's throwaway fixture API (`npm run fixture`, port 4700) because port 4242 was held by another Studio dev server on its own temp database, which was left alone: a wrong password showed Studio's own "That email and password don't match.", the right one landed on home, a reload stayed signed in, and Log out returned to sign-in. Checked at phone width and in dark mode.

---

# Test Run Fixes

Every full or scoped test run of the app, newest first: how it was tested,
what it found, and how each problem was fixed. A new run gets its own heading
at the top of this section when it starts, and each fix is written up under it
as soon as it is made. Problems not yet fixed wait in BRAINSTORM.md under
**Found in testing**. There are no separate test-run documents; this is the
one place they live.

## Run 1 — 19 October 2026

(Glenn: "Go with 3 first, then 2 (follow the Studio's way of doing a test
run)", 2 being Coach's first full test run.) Build 1.0.81, in a cloud session.
Recorded as build 1.0.82. Nothing was fixed in this run: every finding waits in
BRAINSTORM.md under **Found in testing**, Run 1, for Glenn to move into Next
up. Fixes will be written up here, under this run, as they are made.

### How the app was tested

Copied from Studio's way (its NEURALBRAIN, Runs 1, 22 and 24): several agents
at once, each on its own copy of the app and its own database, split between
feature testers that work through what a trainer does and audits that look at
the whole app from one side, each reporting back without changing either repo,
and one write-up that merges what they found.

1. **The stand-ins.** A cloud session has only Coach's repository, and the live
   Studio is never touched, so three small servers stood in for the outside
   world, written in the session's scratch folder:
   - **Studio** on port 4242 (`studio.mjs`): `/api/auth/door`, `login`, `me`,
     `logout`, the six look routes and `wide-screen`, `/api/clients` (Avery c1,
     Jordan c2, Sam c3 and others, plus Riley Hart x1 of another trainer and an
     archived Morgan Hart x2), `/api/appointments` (a week of sessions around
     today, one cancelled), `/api/locations`, `/api/photos/…` and the
     client-page routes. Two users: glenn@trainabilitystudio.com / pw (master,
     Primary) and, with `TESS_TEAM=1`, tess@studio.test / pw2 (trainer). Every
     client comes back with `trainerIds: [the signed-in user]`, so the "Also
     trains with" wording can't be tested with it.
   - **Claude** on 4243 (`claude.mjs`): answers Billy by echoing his prompt;
     a message "TOOL name {json}" makes it call that tool, so the tools could be
     tested without the real model.
   - **Push** on 4244 (`fakepush.mjs`): accepts web-push deliveries.
2. **Six copies of Coach**, on ports 4801–4806, each from the same build with
   its own sqlite file and files folder (`COACH_SQLITE_PATH`,
   `COACH_FILES_DIR`), seeded from one database that already held programs,
   messages, a Coach account (casey@coach.test / goodpassword) and its client.
   Started together by `start-all.sh` with `DB_HOST` empty, `STUDIO_ORIGIN`
   set to the stand-in Studio, `ASSISTANT_API_BASE` to the stand-in Claude,
   `PUSH_FAKE_ORIGIN` to the fake push, test VAPID keys and `APP_ORIGIN` per
   port; each checked healthy at version 1.0.81 before the agents began.
3. **Six agents**, started together in the background, each told its port,
   its area, the manual chapters that cover it, the accounts, that nothing in
   either repo may be changed, and to report every finding with an id, a
   severity (high, medium, low), where in the code, what was done, what
   happened and what should happen, and then what worked and what went
   untested:
   - **A, clients** (4801): the client list, adding and archiving, a client's
     page and its four tabs, measurements and charts, progress photos with the
     guided camera (a fake camera in Chromium), fitness tests and their
     ratings, attaching them to messages and the printed pages; by API and in
     the browser, as Glenn, Tess and Casey, including each one's access to the
     others' records.
   - **B, programs, sign-in, menus and Billy** (4802): sign-in and sign-up,
     forgotten and temporary passwords, linking a Coach account, the account
     menu and Primary-only pages, the program designer, Coach IQ's check and
     suggestions, loads from a 1RM, the body drawing, printing and sending a
     program, wide screen, and Billy's tools as each user.
   - **D, design** (4803): every screen at phone (390), tablet (820), desktop
     (1280) and wide (1600), light and dark, the four tones, high contrast,
     reduced colour and X Large text; a contrast sweep of every text against
     its real ground; checked against Studio's design rules (its
     CONTRIBUTING.md) and `npm run check-ui`.
   - **U, ease of use** (4804): whole tasks end to end as a trainer would do
     them, phone and desktop — a new client from first measurements to a
     printed and sent program — plus a session ending mid-task, a slow network
     and offline.
   - **M, the manual** (4805): MANUAL.md line by line against the code and
     the running app, with corrected text for each mismatch.
   - **O and I, speed and ideas** (4806): queries counted by wrapping sqlite's
     `prepare`, a copy of the database filled with 12,000 messages to time the
     slow ones, Studio calls counted from the code, page and payload sizes;
     and ideas for what a trainer would want next, built on what is there.
4. **The write-up.** The six reports were merged (the same problem found by
   two or three agents became one item with all their ids), sorted into high,
   medium and low, and written into BRAINSTORM.md, Found in testing, Run 1,
   with the questions for Glenn and the ideas at the end. Then the servers were
   stopped.

**What went untested in this run**: anything needing the real Studio (its
sign-in, forgotten and temporary passwords for Trainability accounts, the
email in the menu, shared clients' "Also trains with", "Last session" lines,
moving clients), the real Billy, a real phone's camera and level, real push
and email, MySQL, landscape phones, the Notifications dialog, waiting out a
photo link's expiry, and the client's /me page in Studio (not built).

### Running another one

Do it the same way, with the run's number in every heading and id. The
stand-ins were written in the session's scratch folder, so a later cloud
session writes them again from the description above (or Glenn asks for them
to be kept in the repo). On Glenn's Mac, run against Studio's throwaway fixture
(`npm run fixture` in Studio, port 4700) instead of the stand-in Studio, never
against trainabilitystudio.com. A smaller run (one area after a change) can use
one or two agents. Start from the items in Found in testing: a run should say
which earlier findings it saw fixed.

### Set-up notes for the next run

- The stand-in Studio gives every client to whoever is signed in, so shared
  clients and "Also trains with" need the fixture, or a stand-in that knows
  other trainers.
- The six copies share one stand-in Studio; a change to a user there (wide
  screen, the look) shows on every copy, so agents changing them should put
  them back.
- The seeded database had no measurements, tests or photos for Avery; each
  agent made its own. Seed some next time.
- The app switcher's Studio link is hard-coded to the live site (U-10), so no
  agent should follow it.
- Most of a report is in its own words in the agents' notes; the scripts and
  screenshots each agent made were kept only in the session's scratch folder.

### What was found, and how it was fixed

Found: 10 high (a temporary password opening the whole API,
a client's records sendable to another client, UTC dates, numbers changed by
editing a note, the exercise dialog under the tab bar, the camera's X, a lost
save when signed out, the unseen "added" message and same-email swap,
put-away programs with no way back, the body drawing's dark caption), about 35
medium, the manual's 40 points and the smaller ones, two questions and 14
ideas — all in BRAINSTORM.md, Found in testing, Run 1.

- **M-1, the manual's pictures, and U-22 / D-16, "No sessions yet" while Home shows them trained today** (both done 20 Oct 2026; Glenn: "do everything on found in testing"). Build 1.0.172. The last two of Run 1, both marked as needing the Mac and Studio's fixture; done in the cloud instead. **U-22 and D-16, from Studio's code** (read-only clone, main at 668dd9f): a client's `lastSessionOn` is Studio's (server/people.js, the client list): `MAX(CASE WHEN date <= today THEN date END)` over their appointments that are scheduled or completed, with any trainer, and `latestSessionOn` the latest of all. Home's Today reads the same appointments (/api/appointments). So a client booked or trained today reads *Last session* today on their page and the list while Today shows them; with the real Studio the two can't disagree. The run's stand-in Studio sent a fixed client list that ignored its own appointments, which is all the finding was. Nothing in Coach changed. **A stand-in Studio, kept**: `scripts/standin-studio.mjs` (new, port 4242): one trainer, fixture-style (*Alex Morgan*, alex@fixture.test / fixture-pass, role trainer, never a real person), six clients (*Avery Lane*, *Jordan Reyes*, *Sam Park*, *Priya Shah*, *Morgan Ellis*, *Casey Brooks*), a week of sessions around today (three today, one cancelled, two completed before), two places (*Trainability Downtown*, *Trainability Eastgate*) with rooms; the answers in Studio's shapes (auth.js `publicUser`, people.js's client row with `lastSessionOn` worked out from the sessions as Studio does, /api/appointments, /api/locations), and door, login, me, logout and the look routes. Checked against it: Avery, Jordan and Sam, booked today, read *Last session October 20* on Clients and on Avery's page, and are on Today; Morgan, with only a session to come, *First session booked for October 24*; Casey *No sessions yet*. **M-1**: `npm run screenshots` run against it (SHOT_URL the scratch Coach, CHROME_PATH the session's Chromium), all six pictures retaken in place of build 1.0.0's: the sign-in screen, Home with Today's three sessions and the Clients and Programs cards, the apps panel with Coach and Studio (the new icon), the account menu (*Trainer*, *Version 1.0.172*), Clients, and Avery's Details. A first take showed *Version 1.0.170*: the page had been built before the version was raised; built again after it. `npm run check-docs`: 6 images, all consistent. Both items left BRAINSTORM's Found in testing, which is now empty.
- **A-14, photos already sent when a client stops agreeing** (decided and built 19 Oct 2026; Glenn, asked whether photos already sent in messages should stay when a client stops agreeing: "it should be hidden"). Build 1.0.154. Before, **… no longer agrees** deleted every progress photo set but left the copies on sent messages readable by trainer and client. Now, while a client has no agreement to photos, the photos on their sent messages (a photos attachment, and a progress report's photos) are hidden from both: `messages.photosHidden(clientId)` (no row in `coach_photo_consent`); `shapeAttachment` takes `hidden` and then gives the sets with no angles and no links, marked `hidden: true`, so neither the trainer's page nor the client link (`forClient`, which signs a link for each angle) has any; `messagesOf` asks once per client in the conversation, and `attachmentShape` (now async) per attachment; the trainer's photo route and the client's signed photo route answer 404 while hidden. The files are kept, not deleted, so if the client agrees again the photos sent before show again (Glenn, asked after, 19 Oct 2026: "Keep them hidden, they come back if they agree again"). On screen (`MessagesTab.jsx`) a photos message shows *Progress photos hidden* / *Avery no longer agrees to progress photos.*, a report's card says *photos hidden*, and their printed pages (`PrintPhotos.jsx`, `PrintReport.jsx`) say the same instead of the photos. The question **… no longer agrees** asks now ends *Photos already sent in a message are hidden too, for you and for them.* (it said they stay). MANUAL 4.9 says so. Tested with the stand-in Studio: Avery's report photo answered 200 to Glenn and to the client's signed link; after **… no longer agrees** both answered 404 and both views of the report had `hidden: true` and no links; agreeing again brought the report's photo back (200); a photos message sent then and hidden again showed *Progress photos hidden* in Avery's conversation, iPhone 13.
- **I-14, logging what was done in a session** (built 19 Oct 2026; Glenn, offered the run's ideas, chose "Session log (I-14)"; asked how much to write, "I can see different trainer may want to do different things, I'm torn between the 'each set' and the 'done or not' here", then offered both in one screen: "Tick, open for sets (Recommended)"; for its uses, "Last time, in the designer", "Coach IQ suggests the next load", "Estimated 1RMs from sets" and "Billy can read them"; who sees one, "Every trainer of the client (Recommended)"; its id tag "wkl"). Build 1.0.153. Studio has no workout logging, only a written note per session (its ScheduleTab.jsx, `SessionNotes`), so this is Coach's own. **Data**: `coach_workout_logs` (`server/db.js`, ids `wkl`, `server/ids.js` `workoutLog`), one row per session: the client, the trainer, the program and day (ids and names kept), the day it was done, the units it was typed in, notes, and `entries` as JSON, one per exercise: `{ peId, exerciseId, name, planned: { sets, reps, load, weightKg }, done, sets: null (as planned) or [{ reps, weightKg }], note }`; client and trainer ids follow a client moved into Studio and a linked Coach account (`coach-clients.moved`, `accounts.link`). **Shared rules** (`src/lib/workout-log.js`): `plannedOf` (a load's weight from "135 lb", "60 kg" or a 1RM's share), `setsToFill` (as many sets as planned, the first number of "3–4", at the top of the reps and the planned weight), `entryText` (*3 × 8 at 135 lb*, *5, 5, 4 at 200 lb*, *As planned: 3 × 8–12 at 135 lb*, *Not done*), `setsDone` (an entry's sets as numbers: its own, or the plan's when ticked and the plan has one number of reps and a weight) and `nextLoadKg` (the load principle's straight-line progression: every planned set done at the planned weight to the top of its reps, about 2.5% more, at least 5 lb or 2.5 kg). **Server** (`server/workout-logs.js`, routes in `server/index.js`): `GET/POST /api/clients/:client/sessions`, `PUT/DELETE /api/sessions/:id`; a session is logged from one of the trainer's own programs for the client, its entries checked against that program's day (names and plans taken from the program, not the page; reps whole, weights 0–600 kg, at most 12 sets, a day that has been); only the trainer who logged one may change or delete it (403 *Only the trainer who logged a session can change it.* / *…delete it.*). **New best 1RMs**: each library lift's best set of 10 reps or fewer, worked out by Brzycki as Fitness tests does, is kept as an estimated 1RM when it beats every 1RM the client has for it (note *From the session on 2026-10-19*, `data.fromSession`), and removed if the session is changed or deleted. **The designer** (`Designer.jsx`): **Log this session** under a day with exercises (not for a frozen program) opens `src/programs/LogSession.jsx`: the day, each exercise ticked as done as planned with its plan, untick for *Not done*, tap to open set by set (reps and weight boxes filled from the plan, **Another set**, the X to take one off), a note per exercise and for the session, **Save the session**, then the toast *Day A logged.*; under each exercise, *Last time (Oct 19): 3 × 8 at 135 lb* (`programs.full`, `lastTime` from `workoutLogs.lastByExercise`, any trainer's) and, when every set was done, *Coach IQ: every set was done last time; try about 140 lb.* **The client's page** (`ClientPrograms.jsx`, `Sessions`): **Logged sessions** under the programs, newest first, *Next block, Day A · 3 of 3 done · logged by you*, opening to each exercise as it went and the notes, with **Change** and the bin (*Delete this session?*, which says a 1RM worked out from it goes too) for one's own. **Billy**: `client_progress` adds the latest 12 sessions, each exercise in `entryText`'s words with its note. MANUAL 4.3 and a new 5.7 say so. Tested with the stand-in Studio: a session with the back squat ticked as planned (3 × 8 at 135 lb) showed *Last time (Oct 17): As planned: 3 × 8 at 135 lb*; one with it opened at 5, 5, 4 at 200 lb added an estimated 1RM of 102.06 kg (beating 94.4) *From the session on 2026-10-19*, which went when that session was deleted; a day still to come was refused; Tess deleting Glenn's session was 403; on an iPhone 13, the Log Day A box with the squat opened set by set, the save and *Day A logged.*, the designer's *Last time (Oct 19): 3 × 8 at 135 lb* and *Coach IQ: every set was done last time; try about 140 lb.*, and Avery's Logged sessions with one opened.
- **I-13, a progress report to send** (built 19 Oct 2026; Glenn, offered the run's ideas: "Progress report (I-13)"). Build 1.0.152. Studio's client page doesn't show Coach's attachments yet (its inbox isn't built), so a new kind needed nothing of Studio. A new attachment, `report`: in a conversation, the paperclip's **Progress report** (*First to latest*) attaches at once (`attachReport`, `MessagesTab.jsx`). `POST /api/attachments/report` (`server/index.js`) gathers, for a client on the trainer's list: the latest set of measurements against the first (with the height carried, for BMI and the Navy estimate, and the client's sex from Studio's gender), each fitness test's latest result against its first (one per series, as Fitness tests groups them), and, if the client agreed to photos, their first and latest progress photos; with none of the three, 400 *There's nothing to report for Sam yet: no measurements, fitness tests or progress photos.* `messages.reportAttachment` keeps it as a copy, as the others are (the photos linked in as the photos attachment's are, `copyPhotos`, shared with it now); the trainer sees its photos by `/api/attachments/:id/photo/:n/:angle` (which now takes a report), the client by signed links (`forClient`). In a thread it is a card, *Progress report · Oct 19* with what it holds (*measurements, 2 tests, photos*), which opens `/print/sent/<id>` as `src/clients/PrintReport.jsx`: Measurements (now and since the first), Fitness tests (latest, and since the first, or *Only one so far*), Progress photos (first and latest, angle by angle), black on white. MANUAL 7.3 says so. Tested with the stand-in Studio: Avery's report held her measurements (Oct 19 against Oct 10, with BMI and the Navy estimate), two 1RMs and her Oct 10 and Oct 19 photos; sent, the client's copy carried signed photo links that answered 200 image/jpeg; Sam's answered the nothing-to-report message; the printed page and the menu at phone width.
- **I-11, using the room in wide screen** (built 19 Oct 2026; Glenn, offered the run's ideas: "Wide screen room (I-11)"). Build 1.0.151. Studio's wide screen gives a list one more column (its theme.jsx, `.iw-more-…`); Coach's now does two things with the room, at 1100px and up with Wide screen on (`src/index.css`, `.cx-split`, `.cx-beside`). **The client list beside an open client**: the Clients page's search, filter and list became one `finder` (`ClientsTab.jsx`), drawn as the page, and, with a client open, again in a left column (`nav` *Your clients*, 16–22rem, hidden below wide screen), the open client marked (`aria-current`, pale blue) and the filter in it not closing the client; tapping another opens them in place. **A chart beside its sets**: on the Measurements tab, with **Show progress** open, the sets and their buttons on the left and the chart on the right (`Measurements.jsx`), one under the other otherwise. MANUAL 3.1's Wide screen says so. Tested with the stand-in Studio at 1440 × 900, Wide screen on: Avery's page with Active (3) · Due (2) · Archived (0) and the three clients on the left, her measurements and the weight chart side by side; Wide screen off hid the list (display none).
- **I-10, tap a muscle to add an exercise for it** (built 19 Oct 2026; Glenn, offered the run's ideas: "Tap a muscle (I-10)"). Build 1.0.150. `BodyMap` (`src/programs/BodyMap.jsx`) takes `onPickMuscle`: each muscle on the drawing, front and back, worked that day or not, is a button (its whole shape takes the tap, `pointer-events: all`; *Add an exercise for the hamstrings* to a screen reader, a tooltip on a mouse; Enter or Space from the keyboard), and so is each line of the list beside it; a line under the list says *Tap a muscle, on the drawing or here, to add an exercise for it.* The designer passes it (not for a frozen program, nor on the printed page): it opens the exercise dialog with `muscle`, and the dialog's Coach IQ (`Pick`, `ExerciseDialog.jsx`) starts on that muscle's group with the muscle picked, instead of what was asked last time, so *Coach IQ suggests: hamstrings* and its list come up straight away. MANUAL 5.5 says so. Tested with the stand-in Studio, iPhone 13, Next block's Day A: tapping the back figure's hamstrings opened *Add an exercise to Day A* with Legs and hamstrings chosen and Romanian deadlift, Trap bar deadlift, Cable pull-through and Banded good morning suggested. (A first try threw *muscle is not defined*: the prop hadn't been passed on to `Pick`; fixed before committing.)
- **I-12, height, BMI and the Navy body-fat estimate** (built 19 Oct 2026; Glenn, offered the run's ideas: "Height, BMI, body fat (I-12)"; Studio has none of this, so it is Coach's own). Build 1.0.149. A new measurement, **Height** (`MEASURES`, first, a length, 100–250 cm, inches to the quarter in imperial; column `height` in `coach_measurements`, added by `COLUMNS` in `server/db.js`), checked and stored as the others are. Height is taken now and then: `heightBy` gives each set its own height or the last one taken before it. `rowsOf` (`src/lib/measures.js`) takes `{ heightCm, previousHeightCm, sex }` and adds two worked-out rows, never typed: **BMI** after the weight (`bmiOf`, kg over metres squared, to one place) and **Body fat, Navy estimate** after the body fat (`navyBodyFat`, the US Navy's formula, Hodgdon and Beckett 1984, metric: men from waist − neck and height, women from waist + hips − neck and height; null where the numbers make no sense), each with its change since the set before. The Navy estimate needs the client's sex, from Studio's gender (Female or Male), which the client's page passes to Measurements. Shown on the client's Measurements tab; a measurements card in Messages, the printed sheet and Billy's reading show the height but not the two worked-out rows yet. MANUAL 4.8 says so. Tested: `bmiOf` 80 kg at 180 cm gave 24.7; `navyBodyFat` a man at 180 cm, neck 38, waist 86 gave 16.9%, a woman at 165 cm, neck 33, waist 76, hips 100 gave 29.9% (as the published calculators); with the stand-in Studio, Avery (Female) measured at 66 in, 175 lb, neck 13, waist 33, hips 40 showed *BMI 28.2 (−0.9)* and *Body fat, Navy estimate 33.8%*.
- **I-5 and I-6, progress at a glance** (built 19 Oct 2026; Glenn, offered the run's ideas: "Progress at a glance (I-5, I-6)"). Build 1.0.148. **I-6** (`src/clients/Trend.jsx`, `sinceLine`): under every chart of one line (a measurement, waist to hip, a fitness test's results), the whole change in a sentence, *Since Oct 10: −3.5 lb over 9 days* (weeks from 14 days on, *no change* when there is none), in the chart's own format and to its own precision; none under blood pressure's two lines. **I-5** (`src/clients/ProgressPhotos.jsx`, `MeasuredBetween`): under Compare two days, the client's measurements between the two photo days: the latest set taken on or before each day, and each measurement that changed (`rowsOf`), headed *Measurements, Oct 10, 2026 to Oct 19, 2026*; nothing when either day has no measurements yet, or both come to the same set. MANUAL 4.8, 4.9 and 4.10 say so. Tested with the stand-in Studio, iPhone 13, Avery (measured Oct 10 at 180 lb and Oct 19 at 176.5, with progress photos both days): Compare two days showed *Weight −3.5 lb* under the photos; the weight chart read *Since Oct 10: −3.5 lb over 9 days*.
- **I-3 and I-4, easier measuring: the last numbers in the form, and photos after** (built 19 Oct 2026; Glenn, offered the run's ideas: "Easier measuring (I-3, I-4)"). Build 1.0.147. **I-3** (`src/clients/Measurements.jsx`, `Form`): a new set's form is given the latest set (`last`); each box shows its last number faintly (the placeholder, in the trainer's units), and once something is typed, the change under it, *−3.5 lb since Oct 10, 2026*, or *Same as last time*; the line under the boxes adds *The faint numbers are from Oct 10, 2026.* Changing an old set shows none of this. **I-4**: after a new set is saved, *Measurements saved. Take progress photos too?* with **Take progress photos** and **Not now**; the first switches the client's page to its Photos tab and opens the camera (`ProgressPhotos start`, a counter `ClientView` bumps, opening it once per offer, not again when the photos are read again), or the agreement first if there is none yet. MANUAL 4.8 says so. Tested with the stand-in Studio, iPhone 13, Avery (last measured Oct 10 at 180 lb, waist 34, hips 40, chest 42, body fat 20): the boxes showed those faintly; typing 176.5 showed *−3.5 lb since Oct 10, 2026*; saving showed the offer; **Take progress photos** opened the Photos tab with the camera.
- **I-1 and I-2, measurements due on Today, Home and as a filter** (built 19 Oct 2026; Glenn, offered the run's ideas: "Measurements due (I-1, I-2)"). Build 1.0.146. `measurementsDue` moved from ClientsTab to `src/lib/measures.js`, shared by four places, all by the trainer's **Measurements every**. **Today** (`TodayCard.jsx`): a session's row adds *Measurements due* in blue after its other flags, until the session is over or trained (`server/today.js` sends the client's `lastMeasuredOn` with the row). **Home**: the Clients card says *3 active clients · 2 due for measurements*. **Clients**: a third choice in the list's filter, *Active · Due · Archived*, each with its count, showing only the active clients who are due; *No one's measurements are due.* when none are; not there when Measurements every is Off; archiving or adding a client goes back to Active. MANUAL 3.4 and 4.2 say so. Tested with the stand-in Studio, iPhone 13 (Avery measured on Oct 10, Jordan and Sam never): Home's card read *3 active clients · 2 due for measurements*; Today's Sam Park at 12:00 PM read *New client · Measurements due* (Jordan's 9:30 session was over); Clients' **Due (2)** listed Jordan and Sam.
- **I-9, a Message button on the client's page** (built 19 Oct 2026; Glenn, offered the run's ideas, chose this with I-1 to I-6 and I-10 to I-14). Build 1.0.145. Studio's client page reaches a client from a speech bubble at the top (its `ReachOut`, MessageCircle, "a speech bubble, not a paper plane", Glenn, 5 Oct 2026); Coach's opens the conversation. `ClientView` (`ClientsTab.jsx`) has a speech-bubble button beside Archive, named *Message Avery*, which the Shell's new `messageClient` turns into the client's conversation in Messages (`coach-thread`, the tab started afresh, as sending a program does). Not shown for an archived client, a client kept only in Coach (`cli…`, whom messages can't reach yet), or a Coach account (no Messages). MANUAL 4.3 says so. Tested with the stand-in Studio, iPhone 13: the bubble beside Archive on Avery's page opened Messages on Avery's conversation.
- **M-2 to M-37, A-11 and A-12, the manual; and M-1's script** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.144. MANUAL.md brought up to date with every open point of the manual audit, each checked against the manual and the code as they now stand, and with this session's on-screen changes. **Run 1's points**: the opening lists records, programs, Billy and messages (M-2); chapter 1 says the shared Studio account is for Trainability's trainers, with a paragraph on a Coach account and an email in What you need (M-3, M-4); 2.1 puts *There's already a Coach account…* as the rare case it is, adds *Type your name.*, *Your password needs at least 8 characters.* and *Type your password.*, and says **Use a different email** goes back with the address chosen (M-5 to M-7); 2.3 says the email is already there and quotes the line, without its second sentence for a Coach account (M-8); 3.2 says a Coach account can't sign in to Studio and its logo button is **Trainability apps** (M-10); 3.4's Today line starts **Today**, cancelled sessions aren't counted, the load error and **Try again** are quoted, and a client not on the list is named, *Client* only when Studio doesn't send them (M-11, B-18); 3.5 in the screen's order, with *Imperial · measurements due off* (M-12); 3.6's printed program *stays in its own light colors* (M-13); 4.2's empty-list words, *Loading your clients…* and *You have no archived clients.* (M-16, A-11); 4.5's Active list back after **Put back on my list** (M-16a); 4.6's *Please fill out this field.* and *If they're already a client of ours…* (M-15, M-16b); **Which table** (M-16c); **Show progress** with two sets and its same-day message (M-16d); 5.4's Billy sentence apart from the gym's (M-17); 5.5's first exercise without the superset box (M-20); **Change the exercise** named (M-21); 6.3's **What should Billy look for?** (M-23); chapter 9's three Billy messages, the email message, the Coach-account lock-out, *A client is missing* and the offline line in full (M-24, M-33 to M-36); 7.2's *No client by that name.* and *Messages couldn't be loaded. Try again in a minute.* (M-25); 7.3 titled *Attaching a picture, a video, a program or a client's records* (A-12); the Words table corrected (Temporary password, Version, Archived client, Studio, Account menu; Coming soon gone) and Coach account, Primary Master, Place, Today, Superset, Settings and Wide screen added (M-26 to M-32). Already right, left alone: M-9, M-14, M-18, M-19, M-22. **M-37**: a new chapter 10, *What each kind of account can do*, one table, since in Coach a Trainer, Admin and Master do the same things: Trainer/Admin/Master, Primary Master and Coach account, each row checked against the routes (a Coach account has no Today, Messages, sending programs, notifications (`push.kindsFor`) or Studio, can suggest its own exercises (`suggestPrivate` has no check), and alone can link). **This session's changes**: phones as *(415) 299-5154*; a client's tabs kept once opened; measurements side by side on a wide screen; the photo agreement's *Tick the box once … has said yes.* and *… no longer agrees* below a line; 1RMs to the pound or half kilo, the set in the units typed, barbell lifts first in the picker, *Over 65*; My equipment's filled **No** and the note placeholder; the level line from 1RMs; *A step on from … which they have a 1RM for* and holds and carries at *30–45 s* (*20–30 s* for a beginner); the sets and reps messages and a three-number tempo saved as four; printing written for the client; Messages' empty-list words and a picture or video not printed; the known pieces suggested by any name (3.7). **M-1**: the pictures are still build 1.0.0's and are Glenn's to retake on his Mac against Studio's fixture; `scripts/screenshots.mjs` no longer worked (it typed the password on the email screen, and waited for a client dialog that is now a page): it now presses Continue and waits for the password box, and waits for the client's tab panel. Run here against the stand-in Studio (to `docs/images`, then put back) it took all six. `npm run manual` and `npm run check-docs` pass.
- **U-15, Coach IQ ignored the client's tests** (fixed 19 Oct 2026; Glenn, offered suggesting a level and counting tested lifts as done, the steps alone, or leaving it: "Suggest a level, and steps on (Recommended)"). Build 1.0.143. A client squatting 1.26 × body weight was still offered Bodyweight squat in a beginner program. Two parts, in `server/programs.js`. **Steps on**: `historyOf` takes `tested`, the library exercises the client has a 1RM for (`context` passes them, none for a frozen program, B-2), and counts each as done, as an exercise in an earlier program is: its harder steps are offered first and its easier ones marked as stepped past. Each step now says what it is a step from (`{ name, tested }`), so a suggestion reads *A step on from Goblet squat, which they have a 1RM for.* and the check *Sit to stand is a step back from Barbell back squat, which Avery Stone has a 1RM for.* (*…did in an earlier program* as before for a program). **A level**: `levelFromTests(clientId, sex)` reads the client's latest 1RM on each of the four barbell lifts (back squat, flat bench press, deadlift or trap bar deadlift, overhead press; `standardOf`) that has a body weight with it, divides, and compares with `STANDARDS`: the bands most strength-standard tables give, rounded, men and women apart (squat 1.0 / 1.5 × body weight for men, 0.75 / 1.25 for women; bench 0.75 / 1.25 and 0.5 / 0.85; deadlift 1.25 / 2.0 and 1.0 / 1.5; overhead press 0.5 / 0.8 and 0.35 / 0.6; below the first beginner, from it intermediate, from the second advanced). The lowest of the lifts is the level, to be safe. Coach IQ's principles don't have strength standards, so these numbers are a guide written in one place for Glenn to change; they are not yet a reviewed principle. Sex is Studio's gender for the client (Female or Male; anything else gives no level from tests). `GET /clients/:id/level` adds `fromTests`; the new program's form (`DetailsForm`, `Designer.jsx`) adds it to Coach IQ's line (*Their 1RM back squat 1.26 × body weight (advanced).*) and, with no programs to go by, starts the level there. Tested with the stand-in Studio: Avery (Female) with a back squat worked out from 185 lb × 5 at 165 lb body weight answered *advanced*, shown under the level on an iPhone 13 (her programs keep it at intermediate, which the trainer chooses between); `historyOf` with only a tested Goblet squat gave Dumbbell squat, Barbell front squat and Landmine squat as next steps, and Box squat, Bodyweight squat, Banded squat and Sit to stand as stepped past.
- **D-11, the accent under 4.5:1** (fixed 19 Oct 2026; Glenn, offered a deeper shade for words or leaving it: "A deeper shade for words (Recommended)"). Build 1.0.142. Coach's `--accent` (links, icons, the words on pale buttons, picking tabs' words) was Cerulean #007BA7: 4.44:1 on the page (#F3F7FA) and 4.15:1 on its pale blue (#E3F1F8), under the 4.5:1 small words need. It is now #00709A in the light look (`src/index.css`): 5.15:1 on the page, 4.81:1 on pale blue, 4.74:1 on the grey track. Cerulean stays where it fills or brands: the filled buttons (`--fill-cerulean`), the logo, the wordmark, the ground and hexagons, and the printed pages (on white, 4.78:1). The dark look (Sky on navy) and the other themes (look.css) set their own accent and are unchanged. Tested with the stand-in Studio: the computed `--accent` read #00709a; Avery's Details on an iPhone 13 (the picking tabs, email and phone links, icons, pale buttons) look as before, a shade deeper.
- **U-18, the printed program read as if for the trainer** (fixed 19 Oct 2026; Glenn, offered writing it for the client, putting the weight first only, or leaving it: "For the client (Recommended)"). Build 1.0.141. `src/programs/PrintProgram.jsx`, the page **Print for the client** opens (and a program sent in a message prints the same way): a load worked out from a 1RM is printed as the weight to lift, *150 lb*, not *75% (150 lb)* (`clientLoad`; a load written as a weight is printed as written, in the page's units); a day with no exercises is left out rather than printed *Nothing yet.*; the muscle drawing's words are plain (`BodyMap forClient`: *1 where it does most of the work, ½ where it helps. The stronger the color, the more it works.*, in place of primary and secondary; the designer keeps its own words); and *Your trainer: Glenn Pineda* is under the program's line, from the signed-in trainer (`/auth/me`). Tested with the stand-in Studio at 900px: Next block printed Day A only (Day B is empty), Farmer's carry at *150 lb*, *Your trainer: Glenn Pineda*, and the plain words under the drawing.
- **A-13, the step test's bands** (fixed 19 Oct 2026; Glenn, offered the YMCA's own Average for women 56–65, the article's as printed, or checking the article himself: "YMCA's 113–117 (Recommended)"). Build 1.0.140. In the article's table (`STEP_TABLE`, `src/lib/fitness-tests.js`), women aged 56–65 had Average 116–121 bpm, running into Below average's 119–127, so 119–121 was both. It is now the YMCA norms' 113–117, between Above average (106–111) and Below average (119–127). And the last band was labelled *65+* though 65 itself is rated in 56–65: it now reads *Over 65*. Results saved before keep the rating they were given (it is stored with them); new and changed ones use the new band. Tested: a woman of 60 at 115 bpm rated Average, at 118 and 121 Below average; a man of 70 at 100 bpm rated Above average, *Over 65*.
- **D-12 to D-16, design polish** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"; D-11, the accent's contrast, waits for Glenn). Build 1.0.139. **D-12**: about twenty plain *Loading…* lines and three kinds of empty list. Studio's `LoadingLine` and `EmptyState` (its src/components/primitives.jsx) are copied as `src/chrome/LoadingLine.jsx`: a small spinner and the words in iron, used for every loading line (Designer, the exercise dialog, Review, Books, the library editor, Programs, Messages and its attach menu, a client's Measurements, Photos, Tests, Limitations and Programs, the Clients list, Today), and one centred iron line for a whole empty list (Clients, Programs and Put away, Messages, a conversation, a client's programs; Today's own copy now imports it). **D-13**: each tab's main button sat somewhere else (Clients under the heading, Programs below its words, Messages beside the heading) at three sizes: now on the heading's line at the right, all `cx-btn-primary px-4 py-2 text-sm` (`ClientsTab.jsx`, `ProgramsTab.jsx`, `MessagesTab.jsx`); the count of active clients moved under the heading. The add buttons inside cards were already full width, as Studio's are. **D-14**: Fitness tests' group headings (Heart and lungs, Strength) are Studio's small capitals in iron, in the list and the form. **D-15**: the wide-screen button covers a few pixels of the panel's edge; Studio does exactly the same on purpose (its theme.jsx: "it sits partly on the panel (Glenn, 9 Oct 2026), so it is filled in to be read over whatever is under it"), so it stays. **D-16**: on My equipment a picked **No** was white on the grey track and barely showed; it is now filled in ink (`--ink-soft`, words in `--chalk`), as plain as a picked Yes, in light and dark. The note's placeholder was cut off on a phone: *A note, such as up to 50 lb*. `/print/sent/<picture or video>` printed a page *for .* dated *Invalid Date*: it now says *Only a program, measurements, a fitness test or progress photos can be printed. Open this one in Messages.* A set of measurements on a desktop had its labels 450px from their values (two columns across the card): as many columns as fit at about 13rem (`Measurements.jsx`), four on a desktop, one on a phone. The bar's tabs had the browser's square focus ring round their round pill: a ring round the circle now (`.cx-navbtn:focus-visible::after`, accent, ink in high contrast and reduced colour). Tested with the stand-in Studio: Clients, Programs and Messages at phone width with their buttons on the heading line; a picked No on Glenn's place; Avery's measurements at 1280 in four columns; Tab to the Clients tab showing the round ring.
- **O-11 to O-14, the smaller speed points** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.138. **O-11**: a sent picture's or video's link for the client (`messages.signedFileUrl`) ran an hour from the moment it was made, so it changed with every call and the browser never used its copy; it now ends on the hour, an hour or two ahead, as a progress photo's link does (`progress-photos.js`, `signedUrl`), and the file is sent with an hour's private cache as before. **O-12**: a client's page took each part away and read it again on every tap of its band; `ClientView` (`ClientsTab.jsx`) now keeps each part once opened (`seen`, behind the others with `hidden`), so Measurements, Photos, Tests and Programs are each read once per visit to the client, Fitness tests starting again after a measurement changes, for the weight it fills in (the chart measures itself again when shown). Fitness tests read every measurement only for the latest weight: the tests answer now carries `latestWeightKg` (`measurements.latestWeight`, one row). `photosAnswer` asked for the client's agreement twice; once now. A new program's *Where they train* (`GET /clients/:id/place`) made Studio read its places every time; it now uses them as last read (every 10 minutes, as everywhere) and reads again only when the client's gym isn't among them, so a gym renamed in Studio shows here within 10 minutes. **O-13**: the Shell asked for the client list and the unread count on every tap of the bar; now at most every 30 seconds each, and the unread count not on opening Messages, which reads the conversations itself and says the count (it was read twice). **O-14**: a video's still was kept in the database as a data URI of up to 400 KB and sent with every list of messages; it is now a file beside the video (`<id>.still`, its row saying `file:` and its type), shown to the trainer by `/api/attachments/:id/still` and to the client by a signed `/api/files/:id/still` link, and deleted with the video. Stills saved before this stay as they were and show as before. Tested with the stand-in Studio: on an iPhone 13, Measurements, Tests, Photos, Measurements, Tests, Details, Measurements on Avery's page read each part once (three requests), and Home, Clients, Programs, Home, Messages, Home read no client list and the conversations once; a 160 × 90 still sent with a video was saved as a file, served to Glenn (200, image/jpeg, 5,288 bytes) and to the client by its signed link (200), and a wrong signature was 404.
- **U-16 and U-17, the 1RM search and how a 1RM reads** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.137. **U-16**: picking the exercise for a 1RM (or a velocity-loss set) searched the library in its own order, easiest first, so *squat* offered Box, Suspension-assisted, Bodyweight and Banded squats before any barbell. `searchLibrary` (`server/library.js`) takes `lifted`, asked for by Fitness tests' picker (`LibraryPicker lifted`, `?for=lift`): within the exact and then the partial matches, a straight barbell first (`implement` Barbell), then other loads (a landmine or trap bar, dumbbells, kettlebells, machines, cables, a sled, a vest), then the rest, and those named so ahead of those found by another name. *squat* now starts Barbell back squat, Barbell front squat, Landmine squat, Goblet squat; *bench* Barbell bench press; *press* the barbell presses. Elsewhere (My exercises, sorting out names) the order is as it was. **U-17** (`src/lib/fitness-tests.js`, `src/lib/one-rm.js`, `server/fitness-tests.js`): a 1RM read *1RM 208.1 lb*, a tenth no estimate has; `oneRmText` now gives the nearest pound or half kilo (*208 lb*, *94.5 kg*), on Fitness tests, in the exercise dialog's *Or a share of …'s 1RM* and in what Billy is given. And the set a 1RM was worked out from was shown in the trainer's current units (*83.9 kg × 5* for 185 lb typed): a 1RM and a velocity-loss result now keep the units they were typed in (`data.units`) and show the set back that way, *Worked out from 185 lb × 5*, whatever the trainer works in now (results saved before this show in the current units, as before). Tested: `describe` of a 185 lb × 5 estimate gave *1RM 208 lb* / *Worked out from 185 lb × 5* in imperial and *1RM 94.5 kg* / *Worked out from 185 lb × 5* in metric; with the stand-in Studio, iPhone 13, Avery's 1RM picker for *squat* listed the barbell squats first, and her tested 1RM read *1RM 200 lb*, *Lifted once*.
- **U-20 and U-21, a Coach account's buttons, and the photo agreement** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.136. **U-20**: Casey's account button was named only *CD*; by now it already reads *Casey Day: account menu* (`AccountMenu.jsx`, checked in the accessibility tree), but the logo's button still said *Trainability apps: switch between Coach and Studio* to a Coach account, which has had no Studio in the panel since U-10. It now says *Trainability apps* for a Coach account (`Header.jsx`, its label and its tooltip), and the old words for a Trainability account. **U-21** (`src/clients/ProgressPhotos.jsx`): **Save their agreement** was greyed until the box was ticked, with nothing saying why. It is now always on; tapped with the box empty it says *Tick the box once Jordan has said yes.* in red (a new `askTick`, cleared by ticking), and saves once ticked. **Jordan no longer agrees**, which deletes every set, sat just under **Take progress photos**; it now sits apart, below a rule, with more room above it. Tested with the stand-in Studio, iPhone 13: Casey's buttons read *Trainability apps* and *Casey Day: account menu*; Jordan's Photos tab, Save tapped unticked, showed the line; Avery's, ticked and saved, showed *Avery agreed · recorded by you on Oct 19, 2026*, Take progress photos, and *Avery no longer agrees* below the rule.
- **B-21, the temporary password is written in the server log** (looked at 19 Oct 2026; Glenn: "Let's go through the lows next"; kept as it is). Build 1.0.135. When a Coach account's temporary password can't be emailed (no email set up, or the send failed), `resetPassword` (`server/accounts.js`) writes it to the server log. Studio does exactly the same, on purpose, and says why (its `server/account-emails.js`, `sendCredentials`): the password is stored only as a hash, so the logged copy is the only one, and dropping it would lock the account until another is asked for, which would fail the same way; on a server that can send mail nothing is logged. Coach copies Studio, so the behaviour stays and Studio's reason is now written beside it in Coach's code. On the live host, with email set up, nothing is logged unless a send fails.
- **B-18, Today said "Client" with no name** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.134. Home's Today named a session's client only from the trainer's own list (`myClients`), so somebody booked with them who isn't on it (a client of a trainer they book for, which Studio sends without contact details, or anyone, to an admin) showed as *Client*. Studio's Today (its TodayTab.jsx) names them from every client Studio shows the account, and says *Client* only when it has nobody by that id. Coach now does the same: `readClients` (`server/index.js`) keeps every client Studio sent, by id, as `req._names` (first and last name only), the Today route passes it to `today.todayOf` as `names`, and a row whose client isn't on the list carries `name` (`server/today.js`), which `TodayCard.jsx` shows. The row stays as it was otherwise: it doesn't open, and has no program, limitations or flags, as the client's record isn't the trainer's. *Next: … with Riley* uses it too. *Client* is left for somebody Studio doesn't send at all, as in Studio. Tested: `todayOf` with Avery on the list, Riley only in `names`, a private hold and an unknown id gave Avery's client, Riley's name, Private and Client; with a stand-in Studio sending Riley Hart as booking-only, Home's 7 days showed *Riley Hart* on Saturday at 7:00 AM, iPhone 13.
- **B-13 and B-14, Billy's programs: kilograms, and the wrong program by name** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.133. **B-13**: `programs.forBilly` gave a percentage load worked out and the client's 1RM in kilograms (`loadWorkedOutKg`, `clientsOneRm.kg`), while Billy is told to speak in the trainer's units, so a pounds trainer could be told kg. It now takes the trainer's units (the `units` the assistant route already reads) and gives them as the page shows them, `loadWorkedOut: "150 lb"` (`weightText`, rounded to what a gym has) and `clientsOneRm: { weight: "200 lb", takenOn }` (`oneRmText`, to a tenth). **B-14**: `my_programs` and `suggest_exercises` took the first program whose name was the one said *or contained it*, newest first, so "Block" could open "Next block" ahead of a program called Block. A new `programNamed` in `server/index.js`, used by both: the id; then the name exactly, with or without the client's name; only then a part of one, and only when just one program has it. Two programs called the same (*Foundations* for two clients) or a part that several share answer *More than one program goes by that name. Ask which, or use its id.* with those programs listed; nothing at all answers *No program of theirs by that name.* with the list, as before. Tested with the stand-in Studio and the stand-in Claude: a 200 lb tested 1RM for Avery's Farmer's carry and the carry at 75% on Next block; my_programs gave *150 lb* and *200 lb*; `programNamed` on a list with Next block, Block and two Foundations gave Block for "Block", Next block for "next", Riley's for "foundations riley hart", and asked which for "avery" and "Foundations".
- **B-16 and B-17, odd entries went through** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.132. Three things, all in `server/programs.js`. **Tempo "3-1-1"** was saved as typed, while the check asked for four numbers. Glenn had already ruled on it (coach-iq/principles/tempo.md, 17 Oct 2026: "Read both, write four"), so three numbers stay allowed and `doseFrom` now writes them as four: *3-1-1* is saved *3-1-1-0*. **Reps "-5"** (and "0", and sets the same) were saved silently: sets and reps stay free text (*8–12*, *12, 10, 8*, *AMRAP*, *30 s*), but one starting with a minus or a nought is refused with *Reps start at 1. Write a number, a range such as 8–12, or a list such as 12, 10, 8.* or *Sets start at 1. Write a number, or a range such as 3–4.*, which the exercise dialog shows as it shows the others. **A carry suggested at "1–3 × 8–12"**: `doseFor` gave every exercise a dose in reps. It now takes how the exercise is counted first (`firstMeasure`, from coach-iq's `measureOf`): held or carried exercises (time and distance: planks, wall sits, carries) get *20–30 s* for a beginner and *30–45 s* otherwise, by time so no units are needed; calories *8–10 cal* / *10–15 cal*; reps as before. Used by Coach IQ's suggestions for a day, the program's next exercises and the exercise preview (a trainer's own exercise keeps reps). The dose line in the designer shows such a dose as written (*2–3 × 30–45 s*, never *30–45 s reps*); the dialog's Reps box already said *Or a time*. Tested with the stand-in Studio: PATCH reps *-5* answered the message above; Farmer's carry previewed on Next block at *2–3 × 30–45 s*; `doseFrom` gave *3-1-1-0* and *2-0-X-0*.
- **B-15, B-19, U-19, M-7 and M-8, wording and the sign-in screen's two slips** (fixed 19 Oct 2026; Glenn: "Let's go through the lows next"). Build 1.0.131. A new `src/lib/words.js`, shared by the pages and the server, holds the small pieces of English: `aOrAn` ("an upper body day", "an 8 in box", "an 80-minute session", by the first letter's sound, 8, 11 and 18 taking "an"), `andList` ("a, b and c"), `plural` ("1 rep", "8–12 reps") and `lowerFirst` / `kindsWords`, which put equipment labels into a sentence with only their first letter lowered, so *A suspension trainer (TRX)* reads *a suspension trainer (TRX)* rather than *(trx)*, joined with "and". Used in the designer's *Could come next on a … day* and the dialog's *Coach IQ suggests for a … day* (`Designer.jsx`, `ExerciseDialog.jsx`), the drop-jump test's box (`src/lib/fitness-tests.js`), Coach IQ's check (`server/programs.js`: *fit in an 80-minute session*, *about 1 rep can be done* at 100% of 1RM, *1 rep is outside…*, and the three equipment lines *has … / needs …*), the exercise's dose line (*1 rep*), and the swaps' *Check “…” has …*. Dates were the browser's *10/19/2026* on the Programs list, the library's suggestions, Review and Books: a new `fmtDay` in `src/lib/date.js` writes *Oct 19, 2026*, as the rest of Coach does. Phone numbers on a client's Details showed as typed (*5550001111*): Studio's `formatPhone` (its src/lib/people.js) is copied as `src/lib/people.js`, so *(555) 000-1111*, anything not North American as typed. Sign-in (`LoginScreen.jsx`): **Use a different email** kept the old address and typing added to it (M-7); Studio keeps it too, so it is kept, but chosen when the box gets focus, so typing replaces it and a slip can still be edited. The forgotten-password screen said *It works in Studio and Coach.* to a Coach account too (M-8); it now says it only after a Studio account's email. Tested with the stand-in Studio, iPhone 13: Casey's email, **Use a different email**, then typing gave only the new address; Casey's **Forgot password?** read *Enter your account email and we'll send a temporary password to it.*; Programs read *Changed Oct 18, 2026*; Avery's phone read *(555) 000-1111*.
- **D-3, tab rows were built four ways, none Studio's** (fixed in part 19 Oct 2026; Glenn, offered Studio's SegRow, the two looks without the slide, or neither: "Copy Studio's SegRow (Recommended)"). Build 1.0.127. Studio's `SegRow` (its src/components/TabbedCard.jsx) copied as `src/chrome/SegRow.jsx`, with its CSS (its theme.jsx, `.iw-seg…`) as `.cx-seg…` in src/index.css and its high-contrast and reduced-motion rules in look.css: one chip under the picked tab that slides to the one tapped and can be dragged from the picked tab to another; the row one keyboard stop, Left and Right moving and picking (wrapping), Home and End to the ends; short names by a container query. Studio's two looks, by what the tabs do, in Coach's colours: `pick` (Studio's lilac: a pale cerulean track, the picked tab filled with the main button's gradient, white words) for tabs that switch between things, a client's record (`ClientsTab.jsx`, its phone names kept below 640 px at a smaller size, sized by their words), Home's Today · 7 days (`TodayCard.jsx`) and Review's six sections (`ReviewTab.jsx`, sized by their words and scrolling sideways when narrow, where they used to wrap); and the grey one (a grey track, a white chip with Studio's fine edge, which the old chip lacked: 1.2:1 against its track) for tabs that filter one list, Active · Archived on Clients and Active · Put away on Programs, each with its count. Left as they are: My equipment's places, a row of named chips with rename in place and any number of them, closer to Studio's own place chips than to a tab row. Tested on a copy: Avery's record on an iPhone 13 in light and dark (Details · Measurements · Photos · Tests · Programs, no sideways scroll) and at 1280 (the long names); Right moved to Measurements and End to Programs; Active (3) · Archived (0); Today · 7 days in light and dark.
- **U-13, Coach IQ's check was noisy on one exercise** (fixed 19 Oct 2026; Glenn, offered folding the extras, only rewording, or neither: "Fold extras (Recommended)"). Build 1.0.126. Under each exercise in the designer (`Designer.jsx`) a new `Points` shows its most serious point first (stop, then take care, then note) and folds the rest behind **1 more** / **N more**, with **Show fewer** to fold them again; the counts at the top still count them all. The suggestions' and swaps' *Ask first: Resistance bands* now say what the exercise dialog says, in its words: *Check “Trainability Downtown” has resistance bands.* (`checkWords`, given the program's place name; *the place* when none is chosen). MANUAL 5.4 says both. Tested on a copy, Next block on an iPhone 13: each exercise showed one point, one back squat with *1 more*, which opened to two and folded back; no *Ask first* left on the page (its place has every answer, so the new line wasn't on screen; it is the same words the dialog uses).
- **U-10, a Coach account saw doors to nowhere** (fixed 19 Oct 2026; Glenn, offered hiding them, labelling them, or hiding only Studio: "Hide them (Recommended)"). Build 1.0.125. A trainer with a Coach account has no schedule and no messages to clients (both come through Trainability) and no Studio sign-in, but saw Home's Today card (*Your sessions show here once your Coach account is linked…*, for good), the Messages tab and Home card (which only said clients read messages in Trainability), and Studio in the apps panel (the live trainabilitystudio.com, where they have no account). For a Coach account now: no Today card and no Messages card on Home (`HomeTab.jsx`); no Messages tab in the bar (`tabsFor`, `Shell.jsx`), nor a stored one reopened, and the red number isn't asked for; and only Coach in the apps panel (`Header.jsx`). All come back once the account is linked, when it is a Trainability account. MANUAL 3.2, 3.4 and 7 say so. Tested on a copy, each in its own browser: Casey (a Coach account) had Home, Clients and Programs in the bar, no Today or Messages on Home, and only Coach in the apps panel; Glenn had all four tabs and Coach and Studio.
- **U-9 and I-8, a client's page had no programs** (fixed 19 Oct 2026; Glenn, offered a fifth tab, a section on Details, or neither: "Fifth tab: Programs (Recommended)"). Build 1.0.124. A client's page (`ClientsTab.jsx`) has a fifth tab, **Programs** (the same word on a phone), drawn by a new `src/clients/ClientPrograms.jsx`: the trainer's programs for them (put-away ones stay on the Programs page), each opening in the designer through the Shell's `openProgram`, the way Today's sessions do; and **New program for Avery** (not for an archived client), which opens Programs with the new-program steps started (`coach-new-program`, read once by `ProgramsTab.jsx`) and, after the kind, the client chosen and the name *Avery's program* filled in, as choosing them by hand does. MANUAL 4.3 lists the tab (and now says Archive is the box button, D-7). Tested on a copy, iPhone 13, Avery: five tabs and no sideways scroll; Programs listed Next block and Foundations; New program for Avery, then a kind and Next, showed Avery Stone chosen and *Avery's program*; tapping Next block opened it in the designer.
- **U-8, sending a program took six taps and wasn't checked first** (fixed 19 Oct 2026; Glenn, offered a send button with a check, the button alone, or neither: "Send button + check (Recommended)"). Build 1.0.123. A program's page (`Designer.jsx`) has **Send to Avery** beside Print for the client. It opens the client's conversation in Messages with the program waiting in the composer: the Shell (`sendProgram`) keeps the client and the program for the tab (`coach-thread`, `coach-attach-program`) and opens Messages afresh, and the composer (`MessagesTab.jsx`) attaches it once, if it is that client's, the way the paperclip's Program does. Before that it asks when there is something to see to (`sendIssues`): days with no exercises and Coach IQ's stop points, in a `ConfirmDialog` with the primary button (a new `danger={false}`, `src/chrome/ConfirmDialog.jsx`): *Send “Next block” as it is? Day B has no exercises.*, **Not yet** and **Send it**. Not offered for a frozen program (B-2), a client kept only in Coach (ids `cli…`, whom messages can't reach yet), or a Coach account (no messages). MANUAL 5.5 says so. Tested on a copy, iPhone 13, Next block (its Day B empty): the question showed in those words; Send it opened Avery's conversation with *Next block, Program* in the composer (taken off again after).
- **B-6, linking a Coach account doubled "Where I usually train"** (fixed 19 Oct 2026; Glenn, offered merging, renaming or asking: "Ask at linking"). Build 1.0.122. Every account starts with a place called *Where I usually train*, and linking moved the Coach account's places across as they were, so the trainer could have two (tester B's Tess had three), each with its own answers and indistinguishable in a program's Where they train. Now `accounts.link` (server/accounts.js) notes each of the Coach account's own places (not one of Studio's) whose name, ignoring case, is one the Trainability account already has, and returns the pairs; both linking routes (sign-in with the same email, and Link your Trainability account) send them back with each place's number of equipment answers (`placesToAsk`, server/index.js). The page keeps them for the tab (`cx-same-places`, from `useAuth.js` and `LinkDialog.jsx`) and Home asks about each in turn (`src/chrome/SamePlaces.jsx`): *Two places called “Where I usually train”*, *Your Coach account had one (1 answer about its equipment) and your Trainability account had one (2 answers). What should happen to them?*, with **Merge them into one**, **Keep both (the Coach one as “Where I usually train (Coach)”)** and **Keep only the Trainability one**. A new POST /api/places/same runs `equipment.settleSame`: merge moves the Coach place's answers the other hasn't got and puts it away; both renames it; theirs puts it away; either way its programs use the one kept. Places are put away, never deleted, as everywhere. MANUAL 2.1 says so. Tested on a copy: a new Coach account linked to Tess returned the pair; merging kept Tess's *dumbbells: yes*, added the Coach place's *barbells: no*, and put the Coach place away; on an iPhone 13 the question showed on Home in those words and Keep both renamed the other to *Where I usually train (Coach)* and didn't ask again; keeping only one left one; asking again after was 404.
- **B-2, a program kept reading a client after they left** (fixed 19 Oct 2026; Glenn, asked what should happen to a trainer's programs for a client no longer on their list: "Freeze them (Recommended)", the choice put as "still listed, opened and printed, but read-only: no edits, no new 1RMs or limitations read, marked 'No longer your client'… Billy doesn't offer them"). Build 1.0.121. "On their list" is the client list Coach already reads (Archived counts as on it, since they can be put back). Server (`server/index.js`): `stillTheirs` asks it; a program whose client isn't on it is opened with `frozen` (`programs.full` and `context` in `server/programs.js` then read no limitations and no 1RMs of the client, so percentage loads show bare and the check doesn't use them) and listed with `frozen: true`; every route that changes a program, a day or an exercise, and the ones that read the client's limitations for suggestions, previews and swaps, answer 403 `not_your_client`, *This client is no longer on your list, so the program can be read and printed but not changed.*; Billy's my_programs and suggest_exercises only see programs for clients still on the list (`liveProgramsOf`). Page: the designer (`Designer.jsx`) shows *Avery Stone is no longer on your list, so this program can be read and printed but not changed. Their newest 1RMs and limitations aren't read into it.*, leaves out Edit the details, Use the gym, Ask Billy, Add an exercise, Coach IQ's suggestions and Add a day, and turns every other control off (a disabled fieldset); Print for the client still works. The Programs list says *… is no longer on your list · read only* in place of the date. Putting it away and back still works. MANUAL 5.1 says so. Tested on a copy, Glenn's Foundations pointed at a client of another trainer (put back after): listed frozen; opened with no 1RMs; renaming it and asking for a day's suggestions were 403; Billy's my_programs listed only Next block; on an iPhone 13 the note showed, none of the adding or editing buttons, and the day's arrows, pencil and bin were off.
- **O-8, progress photo thumbnails loaded the full-size pictures** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.120. The list's four small pictures a set (about 80 px across) each loaded the 1200 × 1600 picture, up to 3 MB, and Earlier photos several sets of them. The photo session (`PhotoSession.jsx`) now also draws each picture at 300 × 400 when **Save** is tapped and sends those with them (`thumbs`); the server (`server/progress-photos.js`) keeps each as `<id>-<angle>.t.jpg` (200 KB at most; one that can't be read is left out, not refused), notes which angles have one (a new column, `coach_progress_photos.thumbs`), gives a signed link for each (`thumbs` beside `photos`), and deletes them with the set. The photo route (server/index.js) serves `<id>-<angle>.t` as well. The list (`ProgressPhotos.jsx`) shows the small copy where there is one and the picture itself where there isn't (sets saved before this build); tapping one still opens the full size. The body limit for a set went from 18 to 20 MB to fit the small copies. Not done: the same for the compare view and photos sent in a message, which show one picture large. Tested on a copy with Chromium's fake camera, Avery: a set of four saved; its thumbnails' links were the `.t` ones and came 5,598 bytes each against 29,563 for the full picture (a real phone's photo is far bigger); the older sets still showed their pictures; deleting the set took its eight files.
- **O-10, the program check was worked out again for every call** (fixed in part 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.119. In `server/programs.js`: `list` counted each program's days and exercises with two questions a program; it now counts them all in two grouped questions. `historyOf` asked for each earlier program's exercises one program at a time; it now asks once, joined to the programs. And `forBilly` (Billy's my_programs) read the program's world (places, limitations, history, 1RMs) once for the program and again for each day's suggestions; it now reads it once and hands it to `full` and to `suggestNext`, which both take it (`ctx`) and read it themselves as before when not given it. Not done: the designer asking for every day's suggestions again after each edit (a page change, for when it feels slow). Tested on a copy: the programs list, Next block in full, and Billy's my_programs answer for it came back byte for byte the same before and after.
- **O-9, Billy re-sent his whole prompt and tools on every round, uncached** (fixed in part 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.118. Studio's Billy has no prompt caching to copy, so done from the Claude API's own guide (prompt caching is a prefix match, tools then system then messages). In `server/billy.js` each request now marks three places to be kept: the last of his tools (`CACHED_TOOLS`; the tools are the same for every trainer, so they are shared across all of them), his prompt, sent as one text block (the same for one person all day; it carries their name, role, units and the date, so it can't be shared further without moving those later, which would change his prompt), and the conversation, by the request's own automatic marker, which moves forward as it grows. A question that takes three rounds of tools, and every follow-up, then reads back what it has already sent at about a tenth of the price instead of paying for all of it again. Not done: trimming old tool results and files out of the history the browser sends back (that would change what he remembers; worth it only if questions grow costly). Tested on a copy with the stand-in Claude, which logs what it is sent: a question with one tool made two rounds, both carrying the top-level marker, a marked system block and one marked tool, and Billy answered. Untested against the real API (cache hits show only there, as `cache_read_input_tokens`).
- **O-7, nothing was compressed and the built files weren't cached** (fixed in part 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.117. Studio's `server/json-gzip.js` copied as it is (`server/json-gzip.js`): every JSON answer under /api of 32 KB or more goes gzipped to a browser that says it reads gzip, squeezed off the main loop; mounted in `server/index.js` as Studio mounts it. And the built files under `dist/assets/`, whose names carry their content's hash, are now sent with `Cache-Control: public, max-age=31536000, immutable`, so a browser keeps them instead of asking about each one on every load; index.html, which names them, is still asked for each time. Studio has no such cache line (its files go out as Express sends them); a new hash on every build makes it safe. Not done: splitting the Primary Master's screens and the photo session out of the main script (React.lazy), a bigger change for a smaller gain once the script is cached; and gzipping the script itself, which GoDaddy's front may already do (to check on the host). Tested on a copy: the library export came 28,606 bytes gzipped against 167,959 plain; a built script's answer carried the year-long cache and index.html `max-age=0`; Home, Clients, Programs and Messages loaded with no errors.
- **O-6, attachments never sent were never cleaned up** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.116. The composer's X only dropped an attachment from the page; its row stayed, with its file (a video up to 100 MB, pictures up to 15 MB, or a photos attachment's copies), and only half-uploaded files were ever swept. Now, in `server/messages.js`: `removeUnsent` deletes one of the trainer's own unsent attachments and its files, behind a new DELETE /api/attachments/:id (404 for one that isn't theirs or is sent), which the composer's X calls (`MessagesTab.jsx`); `sweepUnsent` deletes any still unsent a day after it was made (a page closed with it in the composer), on start and every six hours with the sessions' sweep. And a photos attachment's pictures are a second name for the same files (`fs.link`), falling back to a copy where the disk won't, instead of up to eight copies of 3 MB each per attach; deleting the photo set still leaves the message's. Tested on a copy: Avery's latest photo set attached gave four files each with two names; DELETE removed the row and the four, and a second DELETE was 404; an unsent measurements attachment dated two days back was gone after a restart, today's were left.
- **O-5, Today asks Studio for the whole calendar** (checked 19 Oct 2026). Build 1.0.116. No change. Asking Studio for the week alone (its `?from=&before=`) would break two things Today works out from the whole schedule: *First session* and *New client*, from how many earlier sessions each client has had (`server/today.js`, `before`), and the next booking past the week shown on Home. Doing it needs a count of earlier sessions from Studio, which is Studio's change to make; say so to Glenn if Today is slow on the host.
- **O-3, Studio was asked again on every request, often twice or more** (fixed in part 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.115. Within one request Coach now asks Studio once who is signed in and once for the client list (server/index.js): `signedIn` and `clientsFromStudio` keep their answer on the request (`req._who`, `req._clients`), and any change sent to Studio in that request (`studio()` with a method other than GET), or to a client kept in Coach (adding, editing, archiving, moving), forgets the list, so what comes back after a change is the new one. Adding a client went from six Studio calls (who, the list before, the match, the add, the list after, the list again for the answer) to five; a check that the client is yours followed by the route's own use of the list is one call, not two; Billy's tools within one question share one list. Not done, on purpose: remembering Studio's answers across requests for 30 to 60 seconds, as the audit suggested. A session ended or a client archived in Studio would then still count in Coach for that long, and Studio's own ETag answers still cost a round trip; worth it only if Glenn sees Coach slow on the host. Also left: asking Studio for only this trainer's clients (Studio's route would need a change, which is Studio's to decide). Tested on a copy with the stand-in Studio logging each call: GET /api/clients/c1/tests made 2 (who, the list); adding a new client made 5 (who, match, list, add, list).
- **O-4, message polling was heavy** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.114. Three parts of the audit's four. A new `usePoll` (`src/hooks/usePoll.js`) asks on its interval only while the page is in sight, and once on coming back to it; the open conversation (every 15 s), the Messages list (every 30 s) and the tab bar's red number (`Shell.jsx`, every minute) use it, so a Coach left open behind other tabs or in a pocket stops asking. Each reading of the open conversation also asked for the whole list (to refresh the red number), and wrote the trainer's read time: now `trainerThread` (`server/messages.js`) writes it only when the client has written since, and says so (`wasUnread`), and the page asks for the list only then. Studio calls per open conversation drop from about 18 a minute to about 8 (each reading still asks Studio who is signed in and for the client list; O-3). Left as they were: only new messages since the last (`?after=`), and video stills as files rather than inline (O-14). Tested on a copy, Avery's conversation open: 16.5 s in sight made one reading of the conversation and none of the list (before, every reading made one of each); 16.5 s hidden made none; coming back made one of each. Untested: a client's reply arriving while open (the branch is the same read-time comparison the list's unread count uses).
- **O-1 and O-2, the message list scanned whole tables; the schema had no indexes** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.113. Every table had only its primary key and UNIQUEs, so each client's measurements, each program's days and exercises, and each conversation's last message and unread count were found by reading the whole table; the Messages list, asked every 15 to 60 seconds, makes two such lookups per conversation. A new `INDEXES` list in `server/db.js`, added where missing on start the way `COLUMNS` is (`PRAGMA index_list` on sqlite, `information_schema.STATISTICS` on MySQL), named `ix_<table>_<columns>`: messages by conversation and time; attachments by message; conversations by trainer and client, and by client; measurements, fitness tests, progress photos and limitations by client; programs by trainer and client; program days by program; program exercises by program and by day; Coach-kept clients, places, place equipment, own exercises and own names by trainer; sessions by account; push subscriptions by user. The per-conversation loop in `withLast` stays: indexed, it is a few milliseconds. Measured on a copy of the audit's database (31 conversations, 12,012 messages): the Messages list's queries for all 31 conversations took 1,527 ms before and 2.6 ms after, the plan going from `SCAN m; USE TEMP B-TREE FOR ORDER BY` to `SEARCH m USING INDEX ix_messages_conversation_id_created_at`; the test copy started with all 20 indexes made. Untested on MySQL (its branch only reads information_schema and runs CREATE INDEX).
- **D-9, chart text grew with the window** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.112. The progress charts (`src/clients/Trend.jsx`, for measurements and fitness tests) were drawn 360 units wide and stretched to the card, so their numbers came out about 9.5 px on a phone (8 px for blood pressure's line names) and 16 px on a desktop, and a 520 px cap left half a wide card empty. Now the chart measures its own width (`ResizeObserver`, at least 240) and is drawn at it, one unit to a pixel, so the lettering is 12 px everywhere and the chart fills the card; its height stays 180. The gridline numbers, dates and the second line's name are all 12. The body drawing's *Front* and *Back* (`BodyMap.jsx`), drawn smaller than they were written, are now about 11 px. The ten measure chips above the chart still wrap on a phone; left as they are, since every one stays in sight. Tested on a copy, Avery's weight chart: 302 px wide on an iPhone 13 and 926 px at 1280, its text 12 px in both.
- **D-10, touch targets under 44 px** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.111. Copied from Studio (its theme.jsx, `.iw-hit` and `.iw-tap`, from its own Run 13): on a touch screen (`pointer: coarse`) a small target gets an invisible pad at least 44 px each way, so the place a finger can land grows and nothing drawn moves. In src/index.css every `cx-link` (All programs, Print for the client, Ask Billy about it, Swap, Start with the first not done, Export the library and the rest) carries the pad as `::after`; every tab (`[role="tab"]`: a client's record tabs, Active · Archived, Active · Put away, Today · 7 days, Review's sections, Equipment's places) and anything marked `.cx-hit` carries it as `::before`; Equipment's Yes and No and *… no longer agrees* are marked. Icon buttons stay 32 px, as Studio's are. On a mouse nothing changes. Tested on a copy in Chromium's iPhone 13 (coarse pointer): a tap 6 px above a 28 px client tab and 8 px below the 16 px *no longer agrees* landed on them.
- **U-7, taking an exercise out had no confirm, and a day out used the browser's** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.110. In the designer (`Designer.jsx`) an exercise's bin took it out at once, with its sets, reps, load and note, and a day's bin asked with the browser's own box (*… with its 1 exercises?*), while measurements, photos and limitations ask in Coach's own words. Both now open the `ConfirmDialog` made for D-7 (Studio's confirm): *Take Rear-foot-elevated split squat out of Day A? Its sets, reps, load and note go with it.* and *Take Day A out of the program? Its 5 exercises go with it.* (*Its one exercise goes with it.* for one), with **Keep it** and **Take it out**. An empty day still goes at once. MANUAL 5.5 says so. Tested on a copy, iPhone 13, Next block: an exercise added from Coach IQ's suggestions was asked about in those words, kept with Keep it and gone with Take it out; Day A's bin asked about its 5 exercises and Keep it left it; no browser box opened.
- **D-7, Archive was a link and acted at once** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.109. Copied from Studio's rule (its CONTRIBUTING, "Archive is the offer" and "Quiet on the row, weighty in the dialog"): an archive icon in iron at the top right, named for screen readers, that only opens the question, with the red button in the question. On a client's page (`ClientsTab.jsx`) the accent **Archive** link at the foot of Details, which archived on the first tap, is gone; a quiet box icon at the top right of the page's header (*Archive Jamie Ortiz*) opens a new `src/chrome/ConfirmDialog.jsx` (Studio's confirm in Coach's colors: title, words, the safe answer first and focused, Escape keeps): *Archive Eve? They go under Archived, with everything kept, and you can put them back on your list from there.*, **Keep them** and **Archive**. **Put back on my list** stays where it was and acts at once, since it takes nothing away. On Photos, *… no longer agrees*, which leads to deleting every photo, was a small accent link; it is now quiet iron words, a little further from **Take progress photos** (it still asks before deleting). MANUAL 4.5 has the steps. Tested on a copy as Casey, iPhone 13: the old link was gone; the icon asked in those words; Keep them left Eve's page open; Archive gave *Eve Ortiz archived. They're under Archived.* with Archived (1); under Archived, Put back on my list gave *Eve Ortiz is back on your list.*
- **D-8, a cancelled session's words failed contrast** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.108. On Home's Today (`TodayCard.jsx`) a cancelled session's whole row was faded to 0.6, which took its place line, length and *Cancelled* to 2.5:1 (3.3 in dark) and even the name to 4.1. Studio greys a cancelled item with its iron words rather than fading it; the row is now at full strength, with the time and the struck-through name in iron, like the place, length and *Cancelled* already were: 5.5:1 on the card in light, more in dark. Tested on a copy: the stand-in's cancelled 6:00 PM session for Avery at full opacity, its name #5B6B78 in light and #9DB0BF in dark, still struck through.
- **D-6, Programs and Messages were narrower than the other pages** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.107. Programs (`ProgramsTab.jsx`) and Messages (`MessagesTab.jsx`, its list and its conversation) were `max-w-3xl` where every other page is `max-w-5xl`, so on a desktop their headings began about 110 px further in and the left edge jumped from tab to tab, and wide screen, which lifts only `.max-w-5xl`, left them a narrow column. Both are `max-w-5xl` now, so wide screen widens them too. Installation's card (`InstallationTab.jsx`) was `max-w-2xl` under a full-width heading; it now fills the column like the other pages' cards. The Programs page's Active · Put away row (build 1.0.91) sat beside New program on a desktop; it is now on its own line under it. Tested on a copy at 1280 × 900: the heading of Clients, Programs, Messages, My equipment and Installation all start 145 px in.
- **D-5, the lit tab's white icon was faint at the sky end** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.106. `.cx-nav-lit` (src/index.css), the round light under the open tab, ran from `--cerulean` out to `--sky`, and the white icon on its sky end measured 2.64:1 in the default look and 1.75 to 2.34 in the dark tones, under the 3:1 an icon needs. It now runs between the two fills made for white, `--fill-deep` to `--fill-cerulean`, as the primary button does: 4.8:1 at its lightest in the default look and more in every tone, high contrast and reduced colour unchanged (they already set their own). Its glow stays. Tested on a copy: the tab bar in light and dark on a phone, the Clients light deep blue to cerulean with the white icon clear.
- **D-4, white on the cerulean failed in dark purple, orange and green** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.105. The dark tones lighten `--cerulean` for words and lines on a dark ground, which made it too light to carry white words (3.88 to 4.22:1). `--fill-cerulean`, the token index.css keeps for "fills with white words on them" (Studio's way, its fill tokens), already stays dark enough in every look; twelve places that put white on `--cerulean` now use it: the client initials (list row and page header) and the header's `Avatar`, the Equipment place chips and **Yes**, Review's section chips, the designer's and the exercise dialog's choice chips, the library editor's, My exercises' and Limitations' chips. An archived client's initials sat white on `--iron`, which in dark is a light grey (2.2:1); they now sit on the light theme's iron, #5B6B78 (5.5:1). White against the fills: default 4.8, purple 6.5, blue 8.3, orange 5.9, green 5.9, high contrast 8.7. Tested on a copy in dark green: the picked place chip on My equipment was #5F6A2A under white.
- **U-14, nothing showed where an added exercise went** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.104. The dialog closed and the page stayed where it was, so the new exercise was usually out of sight below the body drawing. `Designer.jsx` now finds the exercise on that day that wasn't there before, scrolls it to the middle of the screen (at once rather than smoothly when the device asks for less motion) and gives its row the pale accent for about two and a half seconds, fading in and out. A change to an existing exercise stays put, as before. MANUAL 5.2 step 6 says so. Studio has no list to copy this from. Tested on a copy, iPhone 13, Next block: Coach IQ's suggested Rear-foot-elevated split squat added from Day A went in as its sixth exercise, which was then on screen and lit, and no longer lit after 2.6 seconds (taken out again after).
- **U-11 and M-22, Billy still said clients are Studio's** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.103. Since clients are added and changed in Coach (Add a client, Edit details; Coach accounts keep theirs in Coach), three places were out of date. Billy's rule (`server/billy.js`) said *Coach does not keep clients: they are added and changed in Studio. Say so and point them there.*; it now says he can't add or change a client because the trainer does that on Coach's Clients page (Add a client, Edit details), and to point them there. His panel's opening line (`src/billy/Billy.jsx`) said *I can't change anything; that is Studio's job.*, which was also wrong since he notes equipment and exercise names; it now says *I don't change your clients or their programs: you do that on their pages.* MANUAL 6.5 says *You add and change clients yourself, on the Clients page (4.6).* Untested with the real Billy (the stand-in only echoes his prompt); the prompt's new words were read back from the stand-in.
- **U-12 and B-11, a percentage load that can't come to a weight is said where it is typed and before printing** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.102. **U-12:** the Load box's line (`ExerciseDialog.jsx`) stayed grey whatever was typed (*120% of their 1RM is about 250 lb.*, or *In your units.* with no 1RM), and the warning only came later in Coach IQ's check. It now turns to the check's orange triangle and ink words, as it is typed, for: no 1RM for the exercise (*Avery has no 1RM for this exercise. Add one in their Fitness tests, or write the weight.*), one of the trainer's own exercises (*A 1RM is only kept for exercises from the library. Write the weight.*), over 100% (*More than their 1RM, the most they can lift once: about 280 lb.*), under 10%, and a % it can't read (*Write one share of their 1RM, such as 75%, or the weight.*), the same cases as the check (B-8 to B-10). **B-11:** a percentage with no 1RM prints and is sent as just "75%"; under **Print for the client** (`Designer.jsx`) the program now says, with the same triangle, *One load is a share of a 1RM Avery Stone hasn't got, so it prints as a bare percentage. Write the weight, or add the 1RM in their Fitness tests.* (*N loads are…* for more). The printed page itself is unchanged. MANUAL 5.3 says both. Also in this build: B-9's and B-10's items taken out of Next up (done in build 1.0.101), and B-12's entry given its build. Tested on a copy, iPhone 13, Next block: the note under Print for the client showed for its Goblet squat at 70%; that exercise's box said Avery has no 1RM; on the back squat (1RM 253.1 lb) "110%", "75-80%" and "0.5%" each gave their orange line, "75%" *75% of their 1RM is about 190 lb.* and "45 lb" the grey offer of a share.
- **B-8, B-9 and B-10, Coach IQ's checks on a load from a 1RM** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.101. Three gaps in the check on a percentage load (server/programs.js), all in Coach's own design since Studio has no programs. **B-8:** the reps were read only as "N" or the bottom of "N–M", so at 75% (about 10 reps) "12" warned but "10-12", "8–12", "12 each side" and "12 reps" didn't; a new `topReps` (`src/lib/one-rm.js`) reads the top of a range and the words after it, and AMRAP or a time is left alone, since a share of 1RM doesn't limit those; the one rep of slack stays (11 at 75% passes). **B-9:** a load with a % that `percentOf` can't read ("0%", "1000%", "3x75%", "75-80%", "~75%", "75%+", "75% e1RM") went by with no weight and no word; now `unreadPercent` makes it an orange point, *“75-80%” can't be worked out from a 1RM. Write one share of it, such as 75%, or the weight.*; and under 10% (0.5% read as "about 1 lb") is *… is next to nothing. Check the load.* **B-10:** one of the trainer's own exercises with a % was told to *Add one in their Fitness tests*, which can't be done (a 1RM is only kept for the library's exercises); it is now told *… but a 1RM is only kept for exercises from the library. Write the weight.* MANUAL 5.4's table says all of it. Tested on a copy against Next block's back squat (1RM kept): "10-12" and "12 each side" at 75% warned, AMRAP didn't; "75-80%", "~75%" and "1000%" got the new point, "0.5%" the next-to-nothing one (put back to 5 at 75% after). Untested: B-10's words on a live own exercise (the branch reads the program's `own` flag, as the designer does).
- **B-7, a metric trainer saw "20 kg" on the day but "45 lb" in its box** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.100. A load is kept as written and shown in the reader's units (`convertText`, src/lib/units.js), but the exercise dialog filled its Load box with the words as written, under the hint *In your units.* The box now starts with the load in the trainer's units (`ExerciseDialog.jsx`), as the day shows it; saved without a change it goes back as it was written, the way A-3's boxes do, so "45 lb" isn't rounded to "20 kg" (44.1 lb) by opening and saving. A load the trainer changes is kept as they typed it. Also in this build, B-12 checked (below). Tested on a copy: Next block's Sit to stand given "45 lb", Glenn switched to Metric: the day read *20 kg* and the Load box *20 kg*; Save with nothing changed left it "45 lb" (put back to empty, and Glenn to Imperial, after).
- **B-12, "Start designing" seemed to do nothing with no level chosen** (checked 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.100. No change. The level box is `required`, as Studio's forms mark theirs (Studio relies on the browser's own check in over a hundred places and turns it off in two), so in a real browser tapping **Start designing** with no level focuses the box and the browser says *Please select an item in the list.* The tester's headless Chromium draws no bubble in a screenshot, which read as nothing happening. Checked on a copy: after choosing Sam (no programs yet, so no level is guessed) and Start designing, the form was not sent, the level box had the focus and its message was that one. The browser's bubble against the sticky header is in Found in testing (U-19).
- **A-9, progress photo links died while the page stayed open** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.99. Each picture's link is signed to run out at the end of the next hour but one (`signedUrl`, server/progress-photos.js), between one and two hours, and the list was only asked for when the Photos tab opened, so a client's page left open on a phone and tapped later got the JSON *Not found* for a full-size picture. `ProgressPhotos.jsx` now asks again when the list is more than 45 minutes old, checked every five minutes while the page is seen and on coming back to it (the tab shown again, the window focused). Studio has no signed pictures to copy from. Tested on a copy, Avery's Photos tab: one request on opening; with the page's clock moved on 46 minutes and the tab shown again, a second request and new links; shown again at once, no third.
- **A-6 and U-6, save errors appeared off screen** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.98. In Measurements and Fitness tests the one error line sat at the top of the section and the Save button at the foot of a long form, so on a phone a refused save (*Fill in at least one measurement.*, *Weight of 1800 doesn't look right…*) showed 800 to 1200 px above the screen and nothing seemed to happen. Each `Form` (`src/clients/Measurements.jsx`, `src/clients/FitnessTests.jsx`) now takes the error and shows it just above its Save and Cancel; the line at the top is only for when no form is open (a list that didn't load, a delete refused); opening or closing a form clears the last one's words. The photo session already showed its error by its Save. The box isn't marked: the server's words name it. Tested on a copy, iPhone 13, Sam: Save on an empty Add measurements showed *Fill in at least one measurement.* 663 px down, on screen; Save on an empty step test showed *Fill in their age on the day, in whole years.* on screen too.
- **A-8, a long note with no spaces widened the page** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.97. A run of letters with no space (or a long link) can't break on its own, so a 1000-character note pushed a phone's page to 5996 px with sideways scroll. A new `.cx-wrap` (`overflow-wrap: anywhere`, src/index.css), as Billy's and the messages' bubbles already had, on everything a person types that is shown back: notes on measurements, test results and photo sets, limitations, an exercise's note in the designer and the trainer's own exercises, a program's and a day's notes, and the same on the printed pages. Tested on a copy, iPhone 13, Sam's page with a 1000-character note on a set of measurements and a 270-character link as a limitation: no sideways scroll on Details or Measurements (both deleted after).
- **A-7, impossible dates were accepted through the API** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.96. The checks in server/measurements.js, fitness-tests.js and progress-photos.js asked only whether `Date.parse` could read the day, and it reads 2026-02-30 as 2 March, so the record kept "Feb 30" and showed "Mar 2". A new `isRealDay` (`src/lib/date.js`, beside Studio's `isoDate`) writes the day back out and compares; all three use it, with their own words as before (*Choose the day they were taken.*, *Choose the day of the test.*, *Choose the day the photos were taken.*). The page's date boxes never offered such a day; this is for a call to the API. Tested on a copy: measurements dated 2026-02-30 and 2026-13-01 and a hold dated 2026-02-30 were refused; 2026-02-28 saved (deleted after).
- **A-5, "45.5" as a time was read as 45:05** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.95. `secondsOf` (`src/lib/fitness-tests.js`) took a point as well as a colon between minutes and seconds, so a hold of 45.5 seconds became 45:05 and a 14.5-minute walk 14:05 (VO2 40.2 instead of 38.9). Now only a colon divides them. A hold (`server/fitness-tests.js`) takes a bare number of seconds with a decimal too, kept to the nearest second; a walk's time with a point is refused with the usual *Fill in the time for the mile as minutes and seconds, such as 14:30.* MANUAL 4.10 says both. Tested: "14:30" 870 s, "1:30" 90 s, "14.5" and "45.5" not read as clock times; on a copy a plank of "45.5" saved 46 seconds (deleted after) and a walk of "14.5" was refused.
- **A-4, the Rockport walk could save a negative VO2 max** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.94. The Rockport formula is a straight line, so a slow mile, a high heart rate and a heavy weight take it below zero (60, women, 25:00, 150 bpm, 220 lb gave −12.4, and the next result then read "+52.6 since"). `server/fitness-tests.js` now refuses a worked-out VO2 max under 10, the same floor as one typed in: *The walk's formula doesn't fit these numbers: it gives a VO2 max below 10. Check the time, the heart rate and the weight.* MANUAL 4.10 has it. Tested on a copy: tester A's numbers were refused with that message; 40, women, 14:30, 140 bpm, 150 lb saved 36.6 (deleted after).
- **B-3, log out on a Primary page and the next trainer got a blank page** (fixed 19 Oct 2026; Glenn: "Let's go through the mediums next"). Build 1.0.93. The tab is kept in the browser tab's session (`coach-tab`, with `coach-program`, `coach-client` and `coach-thread`), so a reload stays where it was; Shell accepted any of the four menu pages from it whoever was signed in, and Log out left it there, so Tess signing in after Glenn had been on Review Coach IQ got the header and nothing under it. Now `Shell.jsx` opens a stored page only if this person may (Review and Installation only for the Primary Master, `PRIMARY_PAGES`), else Home; and Log out (`useAuth.js`) clears the four, so the next person starts at Home. Tested on a copy: Tess's tab with Review stored opened on Home ("Good morning, Tess"); Glenn's opened Review; after Glenn's Log out through the account menu all four were gone.
- **B-5 and D-2, the body drawing's caption was backwards in dark** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.92. The shading is the accent at a strength that grows with the number, so on a light ground the busiest muscle is the darkest and on a dark one the brightest, while the line under the list said *Darker means a higher number.* Rather than a second scale for dark, the words now fit both: *The stronger the color, the higher the number.* (`src/programs/BodyMap.jsx`; MANUAL 5.5 says the same, and that the strongest is the darkest in light mode and the brightest in dark). The body's outline and the unworked muscles were drawn in the line grey, which all but vanished on a dark card; they are now the iron grey, half and a third seen, which holds the figure on both grounds and in print. Light green's ½ and 1 stay close together (one accent, one ramp); not changed. Also in this build: MANUAL 5.1's question quoted with the curly quotes the screen uses. Tested on a copy as Glenn, Next block's Day A at 1280 wide in light and dark: the figure's outline shows on both, Quads and Glutes 5 strongest, Upper back 0.5 faintest, and the new line under the list.
- **U-5, a put-away program couldn't be got back** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.91. Copied from Clients' own Archived, which is Studio's "Archive, don't delete": the server already kept a put-away program (`archived = 1`), but nothing listed it or turned it back. `programs.list` (server/programs.js) takes `{ putAway }` for the put-away ones and `programs.putBack` turns one of the trainer's back; GET /api/programs and putting away now also answer `putAway`, and a new POST /api/programs/:id/back puts one back (404 for anybody else's). On the Programs page (`src/tabs/ProgramsTab.jsx`) a row like the Clients page's switches between **Active (n)** and **Put away (n)**; a put-away program is listed with **Put back**. The browser's own confirm is gone: the box button opens Coach's pale red question under the card, as measurements and photos do (*Put "…" away? It goes under Put away, where you can put it back.*, **Put away** and **Keep it**), and each outcome is a toast (`src/chrome/Toast.jsx`): *… put away.* and *… is back on your list.* A put-away program isn't opened, as before. MANUAL 5.1 has the steps. Tested on a copy as Glenn, on an iPhone 13: the question showed; Keep it left Next block listed; Put away gave the toast and Active (1) · Put away (1); under Put away it was listed and Put back gave the toast and Active (2) · Put away (0). No browser dialog opened and no errors on the page.
- **U-4, A-10 and M-14, "added" and "saved" were never seen, and a same-email add swapped the person** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.90. After **Add client** or **Save**, the client's page opens in place of the list, and the message was drawn on the list, so it was only there after tapping back; adding "Riley Novak" with an email already ours opened Riley Hart with nothing said. Copied from Studio's two ways of answering (its hooks/useToast.js and App.jsx's toast, and primitives.jsx's NoticeDialog; CONTRIBUTING, "Toasts are for short confirmations"), neither of which Coach had: `src/chrome/Toast.jsx`, a card with Billy happy that rises off the tab bar inside the app's card, closes on a tap and goes by itself after Studio's `showFor` (about 18 characters a second, 2.4 to 7 seconds); and `src/chrome/NoticeDialog.jsx`, a title, the words and OK. In `ClientsTab.jsx` both are drawn over whichever is on screen, the list or the client's page: *Jamie Ortiz added.*, *… is back on your list.* and *…'s details saved.* are toasts; somebody already ours is a notice, **Already a client of ours** (*… was already a client of ours, with that email, so they're on your list now.*) or **Already on your list** (*… is already on your list, with that email.*), and when the name typed isn't theirs it adds *The name you typed, Riley Novak, wasn't used: that email is Riley Hart's.* Archiving keeps its line on the list, which is what is on screen then. MANUAL 4.6 says what happens now. Tested on a copy as Casey (a Coach account), on an iPhone 13: Eve Ortiz added opened her page with the toast *Eve Ortiz added.*, gone after five seconds; "Zed Novak" with Eve's email opened Eve with the notice and both sentences; OK closed it with Eve's page underneath. No errors on the page. Untested: the same for a Trainability trainer against the real Studio (same code; Studio decides added, linked, back or already).
- **U-3, signed out during a save lost the work** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.89. Studio has nothing to copy: it goes back to its sign-in screen ("You have been signed out.", its App.jsx), so done fresh, in the words and steps of Coach's own sign-in screen and Link dialog. A 401 from any request used to set the user to nobody, which took the whole app off the screen and everything typed with it, and the sign-in after it started on Home or the last tab. Now `signedOut` (`src/hooks/useAuth.js`) only marks the session `expired`; the app stays as it is and a new box, `src/auth/SignInAgain.jsx`, opens over it (sent to the body, above even the photo session): **Sign in again**, *You've been signed out. Sign in again to carry on: what you were doing is still here, so you can save it.*, the email as text (a box for it when the account doesn't say), Password, Keep me logged in, **Log in** and **Log out**, with the sign-in screen's error words. Signed in again, the box goes and the screen is untouched; the trainer taps Save again. `Shell` is keyed by the user's id (`src/App.jsx`), so somebody else signing in starts afresh rather than seeing the last person's screen. MANUAL chapter 9 has the message and the steps. Tested on a copy, as Glenn, on an iPhone 13: Jordan's Add measurements with 181.5 lb and a note typed, the session cookie deleted, Save: the box opened over the kept form (both values still in it); a wrong password said *That email and password don't match.*; the right one closed the box with the form unchanged; Save then saved 181.5 lb and the note. Untested: the real Studio (whose /auth/me gives the email, so the box shows it rather than asking; the stand-in gives none).
- **U-2, the camera's X threw away the photos taken** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.88. Copied from Studio's `DiscardDialog` (its `src/components/primitives.jsx`: a small sheet over the dialog, the safe answer first and focused, Escape keeping what was done, the other answer in ember), in Coach's colors and in the photos' words. In `src/clients/PhotoSession.jsx`, the X (and now Escape) closes at once while nothing is taken; once a photo is kept, or one just taken is on screen, it asks *Discard the photos taken?* — *The 2 photos taken haven't been saved, so closing now loses them.* (*The photo taken hasn't…* for one) — with **Keep taking** and **Discard**; Escape on the question keeps them. While any are taken, leaving or reloading the page asks the browser's own question (`beforeunload`), which Studio has nowhere, for the phone's back gesture. MANUAL 4.9 says so after the steps. Tested with Chromium's fake camera on a copy, as Glenn on Avery: with none taken the X closed; with two taken it asked in those words and stayed open; Keep taking went back to the third angle; Escape asked again; Discard closed it. No errors on the page.
- **U-1 and D-1, the tab bar covered the exercise dialog's buttons** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.87. The add-exercise and Details dialog (`src/programs/ExerciseDialog.jsx`) was the one dialog drawn inside the page rather than sent to the body: from 640 px the app's card has `transform: translateZ(0)`, so the dialog's `fixed` layer was held to the page area under the header and tab bar, and on a phone the tab bar (z 30, a later layer) sat over **Save** and **Add to …**. It is now sent to `document.body` with `createPortal`, as Settings, Accessibility, Notifications, Link and the photo session already were, the way Studio does all of its dialogs. Checked that no other full-screen layer is left inside the page (the install sheet is only on the sign-in screen, which has no tab bar). Tested on a copy, Glenn's Next block, an exercise's Details scrolled to its foot: on an iPhone 13 and at 1280 × 900 the dialog's parent is the body, and the point in the middle of **Save** is Save itself (it was the tab bar's Clients icon before); the header and tab bar are dimmed behind it.
- **A-3, changing only a note changed the numbers** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.86. Studio keeps no measurements, so done fresh. The edit forms fill each box with the kept value as the trainer reads it, rounded (lb to 0.1, inches to the nearest quarter), and Save sent every box back to be read as typed, so an untouched 80.3 kg came back 80.29. A new `exactIfSame` (`src/lib/measures.js`): a box whose words are still exactly the kept value as shown sends that value unrounded in the trainer's units, which the server turns back into the same metric number; anything typed goes as typed, and is checked and refused in the trainer's own words as before. Used for every box of the measurement form (`Measurements.jsx`) and for the weights, heights and box of the fitness test form (`FitnessTests.jsx`), including a body weight or walk weight filled in from the latest measurements. No server change. Tested: every measure, kept as metric with two places, shown in imperial and metric and sent back unchanged, came back the same; typed "90" still went as 90. In the browser on a copy, as Glenn (imperial), only the note of Avery's latest measurements and of nine of her test results was changed and saved: every value and result was the same before and after, where a jump of 42.54 cm (16.75 in) would have become 42.55.
- **A-2, dates started on the UTC day** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.85. Copied from Studio's `src/lib/date.js`, which met the same thing ("at 5pm in San Francisco it is already tomorrow in UTC"): a new `src/lib/date.js` with Studio's `isoDate` and `todayIso`, reading the device's own clock. The date boxes in Measurements, Fitness tests and the photo session (`Measurements.jsx`, `FitnessTests.jsx`, `PhotoSession.jsx`) start on and are capped at `todayIso()` instead of `toISOString()`; the photo agreement's "recorded … on" is the device's day of its time (`ProgressPhotos.jsx`); Today's own helper (`TodayCard.jsx`) now uses the shared one. The server can't know the trainer's clock, so its check (`latestDay` in server/measurements.js, fitness-tests.js and progress-photos.js) allows up to tomorrow by UTC, enough for anywhere on Earth (UTC+14), instead of refusing a trainer east of UTC their own today. Billy's client_progress tool says today as Pacific time, like the rest of his prompt (server/index.js). Tested on a copy at 07:48 UTC: in Honolulu (Sun 18 Oct, 21:48) the box said 2026-10-18 with that as its latest, in Kiritimati and UTC 2026-10-19; the server took a set dated 2026-10-20 (deleted after) and refused 2026-10-21 with *Choose a day that has been, not one still to come.*
- **A-1 and B-4, a client's records could be sent to another client** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.84. Studio has nothing like it, so done fresh. An attachment now knows whose it is: a new column `coach_attachments.client_id` (server/db.js COLUMNS), filled by the four kinds that are a client's own, from the program's client or the client the measurements, test or photos belong to (`programAttachment`, `measurementsAttachment`, `testAttachment`, `photosAttachment` in server/messages.js, with `clientId` passed from their routes in server/index.js). `sendFromTrainer` refuses one of those kinds whose client isn't the conversation's: 400 `other_client`, *That attachment is another client's. Attach it again from this conversation.* A picture or a video has no client and goes to anybody, as before. One kept before this build has an empty client, so it is refused the same way and attached again: an unsent attachment is only ever a moment old. Tested on a copy against the stand-in Studio, as Glenn: Avery's program attached and sent to Jordan was refused with that message, the same attachment sent to Avery went through, and Avery's measurements sent to Sam were refused. The composer only ever offered the open client's own, so nothing changed on screen.
- **B-1, a temporary password opened everything** (fixed 19 Oct 2026; Glenn: "Let's go through all the highs first"). Build 1.0.83. Copied from Studio's gate (its `server/index.js`, `PASSWORD_CHANGE_OPEN`): while `mustChangePassword` is set, everything but who am I, choosing the password and signing out answers 403 *Choose a new password before doing anything else.* (`password_change_required`). Studio does it as one middleware reading `req.user`; Coach has no `req.user`, since every route asks `signedIn` itself, so the check sits in `signedIn` (`server/index.js`): whichever account it finds, a Coach account or Studio's answer, it throws a refusal when the flag is on, and every route already passes a refusal on as it is. /auth/me, /auth/password and /auth/logout never call `signedIn`, so the Set a new password screen still works. The Coach-account routes that read the account without `signedIn` (Accessibility's six, wide screen, link) check it themselves (`mustChoose`); a Trainability trainer's go on to Studio, which refuses them itself. Tested on a copy against the stand-in Studio: a Coach account with the flag set got 200 from /auth/me and 403 from clients, programs, settings, Billy, theme, wide screen and link, then 200 again after choosing a password; Glenn's stand-in account with `mustChangePassword` got the same 403s through Studio's /auth/me. The page needed nothing: it shows the Set a new password screen before anything that would ask. Untested: a real Studio account with a temporary password (the fixture, on Glenn's Mac).


---

# User Manual

## Trainability Coach
### User manual

Everything you need to use the app, one task at a time.

You do not need to know anything about computers to use this manual. Every task
is written out step by step. Where a step says **tap**, you can also click with a
mouse — they mean the same thing here.

Coach is new, and so is this manual. It covers what the app does today:
signing in, finding your way around, your clients and their records,
designing programs, Billy, and messages. Each new part of the app gets its
own chapter here as it arrives.

---

#### Contents

1. [Before you start](#1-before-you-start)
2. [Signing in](#2-signing-in)
   - [2.1 Signing in](#21-signing-in)
   - [2.2 Staying signed in](#22-staying-signed-in)
   - [2.3 If you have forgotten your password](#23-if-you-have-forgotten-your-password)
   - [2.4 Signed in with a temporary password](#24-signed-in-with-a-temporary-password)
   - [2.5 Signing out](#25-signing-out)
   - [2.6 Putting Coach on your Home Screen](#26-putting-coach-on-your-home-screen)
3. [Finding your way around](#3-finding-your-way-around)
   - [3.1 The bar at the top](#31-the-bar-at-the-top)
   - [3.2 Switching between Coach and Studio](#32-switching-between-coach-and-studio)
   - [3.3 The bar at the bottom](#33-the-bar-at-the-bottom)
   - [3.4 At a glance](#34-at-a-glance)
   - [3.5 Your account menu and Settings](#35-your-account-menu-and-settings)
   - [3.6 Accessibility — light or dark, theme, contrast, color, motion and text size](#36-accessibility--light-or-dark-theme-contrast-color-motion-and-text-size)
   - [3.7 My equipment](#37-my-equipment)
   - [3.8 My exercises](#38-my-exercises)
   - [3.9 Reviewing and editing Coach IQ (Primary Master only)](#39-reviewing-and-editing-coach-iq-primary-master-only)
   - [3.10 Installation (Primary Master only)](#310-installation-primary-master-only)
   - [3.11 Reading a book into Coach IQ (Primary Master only)](#311-reading-a-book-into-coach-iq-primary-master-only)
4. [Your clients](#4-your-clients)
   - [4.1 Opening your clients](#41-opening-your-clients)
   - [4.2 Reading the list](#42-reading-the-list)
   - [4.3 Seeing a client's details](#43-seeing-a-clients-details)
   - [4.4 Finding a client](#44-finding-a-client)
   - [4.5 Archived clients](#45-archived-clients)
   - [4.6 Adding or changing a client](#46-adding-or-changing-a-client)
   - [4.7 A client's limitations](#47-a-clients-limitations)
   - [4.8 A client's measurements](#48-a-clients-measurements)
   - [4.9 A client's progress photos](#49-a-clients-progress-photos)
   - [4.10 A client's fitness tests](#410-a-clients-fitness-tests)
   - [4.11 A client's Oura ring](#411-a-clients-oura-ring)
5. [Designing programs](#5-designing-programs)
   - [5.1 Starting a program](#51-starting-a-program)
   - [5.2 Adding exercises](#52-adding-exercises)
   - [5.3 Sets, reps and the rest](#53-sets-reps-and-the-rest)
   - [5.4 What Coach IQ says](#54-what-coach-iq-says)
   - [5.5 Days, order and supersets](#55-days-order-and-supersets)
   - [5.6 Printing it for the client](#56-printing-it-for-the-client)
   - [5.7 Logging a session](#57-logging-a-session)
   - [5.8 Your client's own page](#58-your-clients-own-page)
6. [Asking Billy](#6-asking-billy)
   - [6.1 Opening Billy](#61-opening-billy)
   - [6.2 Asking a question](#62-asking-a-question)
   - [6.3 Giving Billy a photo or a PDF](#63-giving-billy-a-photo-or-a-pdf)
   - [6.4 Checking a lift from a video](#64-checking-a-lift-from-a-video)
   - [6.5 Starting again](#65-starting-again)
   - [6.6 What Billy can't do](#66-what-billy-cant-do)
7. [Messages](#7-messages)
   - [7.1 Your messages](#71-your-messages)
   - [7.2 Writing to a client](#72-writing-to-a-client)
   - [7.3 Attaching a picture, a video, a program or a client's records](#73-attaching-a-picture-a-video-a-program-or-a-clients-records)
   - [7.4 How your client reads it](#74-how-your-client-reads-it)
8. [Words this app uses](#8-words-this-app-uses)
9. [When something goes wrong](#9-when-something-goes-wrong)
10. [What each kind of account can do](#10-what-each-kind-of-account-can-do)

<div style="page-break-after: always;"></div>

---

### 1. Before you start

#### What this app is for

Trainability Coach is the coaching app in the Trainability family, alongside
**Trainability Studio**, the app the business runs its schedule and billing
in. Coach is where your coaching will live: your day, your clients, the
programs you build for them, and your messages with them. Your day (3.4), your
list of clients (chapter 4), your programs (chapter 5) and your messages
with clients (chapter 7) are all here.

#### Your Coach account, linked to Trainability

Everyone who uses Coach has a **Coach account**, with its own email and
password. You don't have to work at Trainability, or have a Trainability
Studio account, to have one (2.1).

If you train clients at Trainability, **link** your Coach account to your
Trainability account once (2.1). Coach then shows your clients and your
sessions from Studio, and keeps them up to date. The first time you sign in,
your Trainability password makes your Coach password, so you start with the
same one. After that the two are separate: changing one doesn't change the
other.

> **Signed in to one is not signed in to the other.** Each app has its own
> sign-in. Signing in to Coach does not sign you in to Studio in another tab,
> and signing out of one leaves the other as it was.

Chapter 10 sets out what each kind of account can do.

#### What you need

- Your Coach account's email and password. The first time, if you train at
  Trainability, your Trainability email and password; if you don't, an email
  address to make a Coach account with (2.1).
- A web browser on your phone, tablet or computer. Coach is at
  **trainabilitycoach.com**.

<div style="page-break-after: always;"></div>

---

### 2. Signing in

#### 2.1 Signing in

![The sign-in screen](docs/images/01-login.png)

*The sign-in screen*

1. Open **trainabilitycoach.com** in your web browser.
2. You will see one box in the middle of a pale screen (on a phone, the box
   fills the screen). At its top is the Coach logo: a hexagon with a **C** in
   it, and **TRAINABILITY® COACH** in one line beside it. Under the logo a
   small picture of a client's program draws itself, then stays still. Under
   that, large words change every few seconds (*Your clients.*, *Your
   programs.*, *Your progress.*) and stop on **Your training. All in one
   place.** If you have chosen less motion under Accessibility (3.6), nothing
   moves and the words simply read *Your training. All in one place.* The
   version the app is on is in your account menu once you are signed in (3.5).
3. Tap the **Email** box and type your email address. Under the box it says
   *Anyone can have a Coach account. If you train at Trainability, use the
   email you use there.* If you are a trainer at Trainability, use the same
   one you use for Studio. With a @trainabilitystudio.com address you can type
   just the part before the @: the app adds the rest.
4. Tap **Continue**. It says **One moment…** while the app checks which way
   in your email takes.
5. The box now shows your **Email** (greyed) and an empty **Password** box.
   Type your Coach password. If the email is wrong, tap
   **Use a different email**: you are back at step 3 with the address chosen,
   so whatever you type replaces it.
   With no password typed, tapping **Log in** says *Type your password.*
   If your email is also a member's or a client's at Trainability, **Open my
   member page instead** is under **Forgot password?**: it opens your own
   page in Trainability Studio, where you sign in with a code.
6. If this is your own phone or computer, tick **Keep me logged in**. Leave it
   unticked on a shared machine — see 2.2.
7. Tap the blue **Log in** button. It says **Signing in…** for a moment while
   the app checks.

You are now signed in. A short animation plays: the Coach badge, then blue
hexagons that open out and drift apart. It lasts three seconds; tap anywhere,
or **Skip**, to end it sooner. With **Motion** set to **Reduced** in
**Accessibility** (or on your phone or computer), it doesn't play. Then you
land on At a glance (3.4).

**The first time, if you train clients at Trainability.** Coach has its own
accounts now, for everyone. If you are a trainer at Trainability and haven't
signed in to Coach since, the password step says *First time in the new
Coach? Log in with your Trainability password. It becomes your Coach password
too, and everything you made in Coach stays yours.* Type your Trainability
password and tap **Log in**. From then on it is your Coach password. Changing
it in one app later doesn't change it in the other. At a glance then asks you to
link your Trainability account, so your clients and sessions show (see
*Linking Coach to Trainability*, below).

**A code, the first time.** If you are an admin or master in Studio and have
set up Face ID or a fingerprint there, that first sign-in may take one more
step:

1. After **Log in**, the box says **One more step**: *You haven't signed in on
   this browser before. We've emailed a 6-digit code to …* (or *texted*).
2. Type the code from the email or text in the **Code** box. You are signed in
   as soon as you type the sixth number. (Or tap **Log in**.)
3. A wrong code says *That code doesn't match. Check it and try again.*
4. No code came? Tap **Send another code**. It says *Another one is on its
   way. Only the newest works.*
5. A code lasts ten minutes. When it has run out, the box says *That code has
   run out. Type your password again for a new one.* Tap **Type your password
   again**.

**Back** returns to the password. It is only asked for that first time.

**Training at Trainability, not coaching?** Under **Continue** and the word
*or*, tap **Training with Trainability?** It opens your
own page in Trainability Studio, where you sign in with a code.

**A Coach account.** A trainer who isn't on Trainability's team can make a
Coach account of their own. If the email has no trainer account, the box
says *There's no trainer account for … yet.* and *If you're a trainer, make
your Coach account now. It's free.*

1. Tap **Create a Coach account**. The box shows *Create your Coach account*.
2. Type **Your name**. Your **Email** is there already (tap **Use a different
   email** to change it).
3. Type a password in **Choose a password**: at least 8 characters.
4. Choose your **Country of residence**: where you live and pay tax. It may
   already show the country your phone or computer is set to; change it if
   that isn't where you live. It decides how you are paid (see *Payouts*,
   in 3.5).
5. Tick **Keep me logged in** if this is your own phone or computer.
6. Tap **Create account**. It says **One moment…**, then you are signed in,
   and a box opens: **Set up payouts**. Set them up now, or tap **Set up
   later** (see *Payouts*, in 3.5).

With no name it says *Type your name.*; with a password shorter than 8
characters, *Your password needs at least 8 characters.*; with no country,
*Choose your country of residence.*

Next time, type your email, tap **Continue**, and the password step opens as
in steps 5–7 above. (If someone made a Coach account with the same email in
the moment before you tapped **Create account**, it says *There's already a
Coach account for that email. Log in instead.*; if it is a Trainability team
account, *That email already has a Trainability account. Log in with it
instead.*)

With a Coach account, everything works the same: clients (chapter 4),
programs, equipment, exercises, Messages and Billy. A Coach account's clients are its
own; no one else sees them.

**Linking Coach to Trainability.** If you train clients at Trainability, link
your Coach account to your Trainability account once. Coach then shows your
clients from Trainability Studio, and keeps them up to date.
Coach can read your clients and their numbers, and add and change your
clients. It never sees payments, or other trainers' clients.

1. On At a glance, under **Follow up**, tap **Link your Trainability account
   to see your clients and sessions here**. Or open **Settings** (3.5)
   and tap **Trainability account**.
2. A box says what linking does. Tap **Continue to Trainability**. (**Not
   now** closes it.)
3. Trainability Studio opens. Sign in there if it asks, with your
   Trainability email and password.
4. Studio asks *Link Coach to your account?* Tap **Link Coach**. (**Dismiss**
   goes back to Coach without linking.)
5. You are back in Coach. It says *Linking your Trainability account…*, then
   At a glance says *Coach is now linked to your Trainability account.* Your
   programs, equipment, exercises and settings are all still there. Clients
   you kept in Coach stay private until you move them (4.6).

To unlink, open **Settings**, tap **Trainability account**, then
**Unlink**. (**Keep it** closes the box.) You can
also unlink from your Profile in Trainability Studio. Either way your clients
and sessions from Studio stop showing, and At a glance asks you to link again.
Everything you made in Coach stays yours.

If something goes wrong, the screen says *Not linked*, with the reason and
**Back to Coach**:
- *That link took too long, or was started on another device. Start again
  from Coach.*
- *That Trainability account is linked to another Coach account already.*
- *This Coach account belongs with another Trainability account. Sign in to
  Trainability as that one to link it.*

If both accounts had a place of the same name (each starts with *Where I
usually train*), At a glance asks about each one: *Two places called “Where I
usually train”*, with how many equipment answers each has. Tap **Merge them
into one** (the Trainability one's answers are kept where both answered, and
the rest added), **Keep both** (the Coach one is renamed *Where I usually
train (Coach)*), or **Keep only the Trainability one**. A place not kept is
put away with its answers, and programs that used it use the one kept.

**A client.** Clients don't sign in here; they have a page of their own.
Under the Coach account button the box says *Training as a client? Your
trainer keeps you in Coach or in Studio.*, with two buttons: **My page in
Coach**, which opens the client's page here with their email filled in
(5.8), and **My page in Studio**, which opens Studio's.

If the email and password do not match, the box says *That email and password
don't match.* in red under **Keep me logged in**, and nothing else happens.
Check both and try again. The message is the same whether the email or the
password is wrong — it will not tell a stranger which addresses have an
account.

**Face ID or a fingerprint.** On a phone or computer with Face ID, a
fingerprint reader or its own PIN, you can sign in without typing your
password. Your phone or computer checks your face or finger; Coach never sees
either. It is Coach's own: Face ID set up in Trainability Studio doesn't work
here, and Coach's doesn't work there.

1. The first time you log in with your password on such a device, a box asks
   **Skip the password next time?** Tap **Set it up**, and do what your phone
   or computer asks (look at it, or touch the sensor).
2. The box says **You're set up**. Tap **OK**.
3. Next time, on the sign-in screen, tap **Use Face ID or fingerprint** under
   **Continue**. You are signed in as soon as your phone or computer has
   checked you. On another device where your account has Face ID set up
   somewhere, the button is on the password step, under **Log in**.

Tap **Not now** in the box, and it says **You can set it up any time**: it's
in **Settings**, under **Account**. Your password always
still works. Closing your phone's own Face ID box changes nothing.

#### 2.2 Staying signed in

**Keep me logged in** decides what happens the next time you open the app.

| | What happens |
|---|---|
| **Ticked** | You stay signed in for up to 30 days, even after closing the browser. |
| **Not ticked** | You stay signed in until you close the browser, or for a day at most. |

> **On a shared computer, leave it unticked.** Unticked, closing the browser
> signs you out, so the next person to use it cannot open Coach as you.

When you are still signed in, opening Coach goes straight to At a glance.

#### 2.3 If you have forgotten your password

1. On the sign-in screen, type your email and tap **Continue**, then tap
   **Forgot password?** underneath the Log in button.
2. Your email address is in the **Email** box already; change it if you need
   to. The line above it says *Enter your account email and we'll send a
   temporary password to it. It works in Studio and Coach.* (With a Coach
   account, the second sentence isn't there.)
3. Tap **Send temporary password**. The screen says the same thing whether or
   not that address has an account — it will not tell a stranger who has one —
   and the password itself only ever arrives by email.
4. Check your email. It may take a minute to arrive; look in the junk folder
   before trying again, because each try replaces the last password sent.
5. Tap **Back to login** and sign in with the temporary password.

The temporary password works in Coach and in Studio. See 2.4 for what to do
next.

It works the same for a Coach account (2.1): the temporary password comes
from Coach, by email, and works in Coach only. The screen says *If that email
belongs to an account, a temporary password is on its way to it.* Asking more
than three times in a quarter of an hour says *Too many attempts. Try again in
a few minutes.*

#### 2.4 Signed in with a temporary password

A temporary password is meant to be used once and then replaced with your own.
When you sign in with one, before anything else Coach shows **Set a new
password**: *Hi …, you logged in with a temporary password. Choose your own
to continue.*

1. Type your own password into **New password**: at least 8 characters.
2. Type it again into **Confirm new password**.
3. Tap **Set password & continue**. You are on At a glance.

If the two don't match, it says *Passwords don't match.*; if it is too short,
*New password must be at least 8 characters.*; and it can't be the temporary
one again (*Choose a password different from the one you have now.*).
**Log out instead** leaves without choosing.

Your new password is Coach's: your password in Trainability Studio stays as
it was.

> **An account that came over from the old app.** If your account was moved
> across from the old Trainability app and has not been given a password yet,
> trying to sign in shows **Check your email.** instead of an error, and a
> temporary password is sent to that address. Sign in with it, then follow the
> steps above.

#### 2.5 Signing out

1. Tap your photo or initials in the top right corner.
2. Tap **Log out**.

Or open **Settings** and tap **Log out** on your profile card; it asks *Log
out?* first.

You are back on the sign-in screen. Signing out of Coach does not sign you out
of Studio.

#### 2.6 Putting Coach on your Home Screen

On a phone or tablet, the sign-in screen has a strip along the bottom. Coach
then has its own icon, named **Coach**, and opens full screen from it.

**On an iPhone or iPad** the strip says **Add Coach to your Home Screen**.

1. Tap it. A box shows three steps.
2. Tap **OK**, then tap the **Share** button: at the bottom of Safari on an
   iPhone, at the top on an iPad.
3. Scroll down and tap **Add to Home Screen**.
4. Tap **Add**.

**On an Android phone** the strip says **Install the app**. Tap it, then
**Install** in the box your phone shows.

Not now? Tap the **×** at the end of the strip. It stays away on that phone
for a month. The strip does not show once Coach is on your Home Screen, or on
a computer.

<div style="page-break-after: always;"></div>

---

### 3. Finding your way around

On a phone, Coach fills the screen. On a tablet or a computer, it sits in one
panel with rounded corners, in the middle of the blue field you see when
signing in: the bar at the top, the page, and the bar at the bottom all
inside it. The page scrolls inside the panel, and the two bars stay where
they are. A phone turned on its side fills the screen too.

**Wide screen.** On a computer screen wider than the panel, a round button
sits just outside the panel's right side, half way down (two arrows pointing
apart; its name is **Wide screen**). Tap it and the panel spreads across the
whole window, with the blue field showing only round its edges, and the
pages inside use the room: an open client keeps your client list beside it
on the left, to go from one client to the next with a tap (4.3), and a
measurements chart sits beside the measurements rather than under them
(4.8). The
button is white with a blue ring; once tapped, it sits on the panel's edge, filled
in blue (**Leave wide screen**, two arrows pointing together); tap it to go
back. Your choice is kept with your account, so it is the same on every
computer you sign in on.
On a narrower window the button isn't there.

#### 3.1 The bar at the top

![At a glance, with the bar at the top and the bar at the bottom](docs/images/02-home.png)

*At a glance, with the bar at the top and the bar at the bottom*

Across the top of every screen:

- **On the left**, the Coach logo — a hexagon with a **C** in it — and the word
  **COACH** beside it. Tapping the logo, or pointing at it on a computer, opens the apps panel (3.2).
- **In the corner**, your photo from Studio (or your initials) with a small
  arrow pointing down — your account menu (3.5). On a wider screen your first
  name is beside it. A blue number on the corner of your photo says how many
  notifications you haven't seen (3.5).

Billy isn't in the bar any more: he is the first row in **Messages**
(chapter 6).

Only one thing opens from the bar at a time: opening the apps panel closes
your account menu, and the other way round.

The bar stays at the top as you scroll.

#### 3.2 Switching between Coach and Studio

![The apps panel, open from the logo](docs/images/03-apps.png)

*The apps panel, open from the logo*

Coach and Studio are two apps, and the logo is the quick way between them.

1. Tap the Coach logo in the top left corner — or, on a computer, just point
   at it with the mouse. A panel folds down from the logo with the heading
   **TRAINABILITY APPS**.
2. The panel lists both apps:
   - **Coach** — *Programs, progress, and nutrition*. The tick beside it
     means it is the app you are in.
   - **Studio** — *Schedule, sessions, and payments*.
3. Tap **Studio** to go to Studio. If you are not signed in there, sign in with
   the same email and password (with a Trainability account; a Coach account
   can't sign in to Studio).

To close the panel without going anywhere, tap the logo again, tap anywhere
else on the screen, or press Esc on a keyboard. On a computer it also folds
back up by itself when you move the mouse away from the logo and the panel.

With a Coach account (2.1) the panel lists only Coach, since you have no Studio
sign-in, and the logo's name is just **Trainability apps**; Studio is there
once your account is linked (3.5).

#### 3.3 The bar at the bottom

The rounded bar floating at the bottom of the screen moves you between the
parts of Coach. It has four buttons, as pictures with no words:

| Button | Picture | Goes to |
|---|---|---|
| **At a glance** | A house | Where Coach opens (3.4). |
| **Clients** | Two people | Your clients (chapter 4). |
| **Programs** | A clipboard with a list | Your programs (chapter 5). |
| **Messages** | A speech bubble | Your messages with clients (chapter 7). |

The one you are on sits in a filled blue circle, which slides across when you
tap another. You can also drag the circle: press it, slide your finger along
the bar, and let go on the button you want. On a computer, pointing at a
button shows its name.

**On a phone turned on its side**, the bar stands up in the bottom right
corner instead, the buttons one above the other.

When a client has written to you and you haven't read it yet, a small red
number on the corner of **Messages** says how many messages are waiting.

#### 3.4 At a glance

Coach opens on **At a glance**. From the top:

- **At a glance · Friday, Dec 25**: the page's name and today's date in blue.
  This line stays at the top as you scroll down.
- A greeting with your first name: **Good morning** until noon, **Good
  afternoon** until 5 PM, and **Good evening** after that.
- **Needs you now** (see below).
- **Your training**: your own program and measurements, and **My training
  page** (see below).
- **Your clients**: who needs a new program, and who needs measuring (see
  below).
- **Follow up** (see below).

Coach is about coaching, not the schedule, so your sessions are not on this
page. They are still in Trainability Studio.

##### Needs you now

A soft yellow box with what needs you today, one line each. Tap a line to go
to it:

- **New messages from clients**, such as *2 new messages from clients*. It
  opens Messages (chapter 7).
- **Payouts**: *Stripe needs something from you before it can pay you*. It
  opens Payouts (3.5).

With nothing in it, a green line says **Nothing needs you right now**.

##### Your training

Coach keeps your own training too, the way it keeps a client's, without
putting you on your Clients list. The card shows:

- Your newest program and how long it runs, such as *My winter block · runs
  8 weeks, to Feb 22*, or *No program yet: give yourself one, as for a
  client*.
- When you were last measured, such as *Measured 3 weeks ago*, in red with
  *: due* once your **Measurements every** (3.5) says so, or *Never
  measured*.
- **My training page**: opens your own page, the one your clients see (/me),
  with no code, as you are signed in already. There you see your program a
  day at a time and tap **Log this session** when you train, exactly as a
  client does. It says *Your own training: the page your clients see.* and
  has **Back to Coach** at the top instead of Messages.
- **Programs and measurements**: opens your own record, like a client's, with
  its Programs, Measurements, Photos and other tabs. Under your name it says
  *Your own training. Only you see it; your details come from Settings.* It
  has no Archive and no Message, and your name, email and phone are changed
  in Settings (3.5).

To give yourself a program, tap **New program** on the Programs page and
choose **You** at the top of the list. It says *For you* on the Programs
page. You count in **Your clients** below like anybody else, as **You**,
when your program ends or your measurements are due.

##### Your clients

Three lines (four with **Retest every** on), each with how many clients it is
about in a blue circle (or **None**):

- **New program**: clients with no program yet, and clients whose newest
  program has ended or ends within the week. How long a program runs is its
  own **Runs for** (5.1), or your **New program every** (3.5; it starts at 6
  weeks).
- **Measurements**: clients whose measurements are due, or who have none, and
  those due in the next seven days. When they are due is the client's own
  **Measurements every** (4.8), or yours (3.5).
- **Fitness tests**: only when your **Retest every** (3.5) is on. Clients
  whose last fitness test (4.10) is that many weeks old, or who have none.
- **Gone quiet**: clients with a program and no session for 2 weeks: none
  logged in Coach, by you or them, and none in Trainability Studio. The 2
  weeks count from the latest of their last session, the day their newest
  program was made and the day they became your client, so a new program or
  a new client has 2 weeks before they show here.

1. Tap a line to open it. It lists the clients, one each, with why on the
   right: *No program yet*, *Ended 1 week ago* or *Ends this week*; *Never measured*, *Last
   measured 6 weeks ago* or *Due this week*; *Never tested* or *Last tested
   10 weeks ago*. What is overdue is in red, and comes first. Under **Gone
   quiet**, the words are under the name: how long, and their last session,
   such as *3 weeks · last Dec 8*, or *2 weeks · nothing logged yet*; red from
   4 weeks, longest first. Its rows also have a **speech bubble**, which
   opens your conversation with them in Messages (7).
2. Tap a client to open their details on the Clients page.
3. To stop being reminded about one client, tap the **bell with a line
   through it** at the end of their line. That reminder is muted for them
   only: they leave this list (and the Clients list says nothing about it)
   until you turn it back on in their **Details**, under **Reminders**
   (4.3).
4. Tap the line again to close it. Opening one line closes the other.

##### Follow up

Good to know, with no deadline, one line each. Tap a line to go to it. The
number beside **Follow up** says how many lines there are.

- **Set up Payouts, to be paid for your work in Coach**: while Payouts isn't
  started. It opens Payouts (3.5).
- **Link your Trainability account to see your clients and sessions here**:
  for a Trainability trainer whose Coach account isn't linked (2.1).

With nothing in it, it says **Nothing to follow up.**

Clients, Programs and Messages are on the bar at the bottom (3.3).

#### 3.5 Your account menu and Settings

![Your account menu, open](docs/images/04-account.png)

*Your account menu, open*

1. Tap your photo or initials in the top right corner. The button stays
   shaded, and its arrow turns to point up, while the menu is open.
2. The menu shows, one line each:
   - **Your name**, and what kind of account you have:
     **Trainer**, **Admin**, **Master**, **Primary Master** or **Front desk** —
     the same as in Studio. An Admin, Master or Primary Master account says
     so on a small shield badge: gold with a sparkle for the Primary Master,
     paler gold for a Master, blue for an Admin.
   - **Notifications** — the notifications Coach sent you lately (see
     *Notifications*, below), with a blue number when some are new. It isn't
     there while Coach's server isn't set up for them.
   - **My training page** — your own page, the one your clients see, for
     logging your own workouts (3.4, *Your training*).
   - **Settings** — your profile and everything you set for yourself (see
     *Settings*, below).
   - **Review Coach IQ** — only for the Primary Master: passing and editing
     the library (3.9).
   - **Installation** — only for the Primary Master: settings for this copy of
     Coach on its server (3.10).
   - **Log out** — signs you out (2.5).
   - **The last line** is the version the app is on, such as
     *Version 1.0.1 · Caesious*. If you ever report a problem, say which
     version it was.

To close it without choosing anything, tap the photo again, tap anywhere else,
or press Esc on a keyboard.

##### Settings

Tap your photo or initials, then **Settings**. The Settings page opens.

**Your profile** is the card at the top: your photo (or initials), your name,
what kind of account you have, and your email and phone. Under them:

- **Edit** opens **Profile**, with your **Name**, **Email** and **Phone**.
  Change what you need and tap **Save changes** (**Cancel** leaves it as it
  was). It says *Profile saved.* If you change your email, it says under the
  box *You'll sign in with the new one. Your old address is told it changed.*:
  from then on you sign in with the new one, and your old address gets an
  email, *Your email address was changed*, in case it wasn't you. An email
  another Coach account has is refused (*Another Coach account has that
  email.*), and so is one you sign in to Trainability with. A phone number has
  to be one that can take texts.
- **Log out** asks *Log out?* — *You'll need to sign in again to use the app
  on this device.* Tap **Log out**, or **Dismiss** to stay.

Under a line, the rest are in groups. Each line says what it is set to; tap it
to open it.

| Group | Line | What it opens |
|---|---|---|
| **Money** | **Payouts** | Where you are paid for paid work in Coach (see *Payouts*, below). The line says where they stand: **Not started**, **Needs info** (in red), **Verified** or **Payouts on**. |
| **Sign in** | **Account** | **Password** and **Face ID or fingerprint** (see *Account*, below). |
| | **Trainability account** | Linking Coach to your Trainability account (2.1), and unlinking it. The line says **Linked to Trainability Studio** or **Not linked**. |
| **Coaching** | **Units and measurements** | Your units, how often measurements are due and how often clients need a new program (see below). The line says which, such as *Imperial · measurements every 5 wk · new program every 6 wk*. |
| | **My equipment** | What you have to train with (3.7). |
| | **My exercises** | What you call your exercises, and exercises of your own (3.8). |
| **Messages** | **Notifications** | Notifications on this phone or computer (see *Notifications*, below): **On on this device** or **Off on this device**. Not there while Coach's server isn't set up for them. |
| **App** | **Accessibility** | Light or dark, the app's colors, contrast, motion and text size (3.6). The line says what you have chosen, such as *Light · Purple*. |

On a computer the lines are two across.

**Account.** Tap **Account**, and a box opens:

- **Password** — type your **Current password**, a **New password** (at least
  8 characters) and the new one again in **Confirm new password**, then tap
  **Update password**. It says *Password updated.* If something is missing it
  says what: *Type your current password.*, *New password must be at least 8
  characters.* or *Passwords don't match.* Your other devices are signed out;
  this one stays signed in.
- **Face ID or fingerprint** — sign in without your password. It lists the
  phones and computers you sign in with this way, each with when it was added
  and last used. **Add this device** adds the one you are on (if you typed
  your password more than ten minutes ago, it asks for it first: **Your
  password, to add this device**). **Remove** asks *Remove …? It can't sign
  in to your account with Face ID or a fingerprint any more, nor can a device
  it shares that with.*; tap **Remove it**, or **Keep it**. Lost a phone?
  Remove it here, and change your password. On a browser that can't do it,
  it says *This browser can't do it.*

**Units and measurements.** Tap **Units and measurements**, and a box opens
with:
     - **Units** — **Imperial** (pounds, inches, feet, yards, miles) or
       **Metric** (kilograms, centimetres, metres, kilometres). Tap one to
       choose it. It starts on **Imperial**. Weights and distances in Coach
       IQ, and in Billy's answers, are then shown in your units only,
       rounded to what a gym has: loads to 5 lb or 2.5 kg.
     - **Measurements every** — how many weeks apart you measure your
       clients. Tap the box and choose from the list: **1 week** to
       **12 weeks**, or **Off**. It starts at **5
       weeks**. When a client's last measurements are that old, or they have
       none, their line on the Clients list says **Measurements due** (4.2).
       **Off** never says it.
     - **New program every** — how old a client's newest program can be before
       they need a new one: **1 week** to **12 weeks**, or **Off**. It starts
       at **6 weeks**. At a glance lists who needs one under **Your clients**
       (3.4). **Off** lists only clients with no program at all. A program can
       have its own length, **Runs for** (5.1), and a client their own
       Measurements every (4.8).
     - **Retest every** — how many weeks apart you retest your clients'
       fitness tests (4.10): **Off**, or **4**, **6**, **8**, **10**, **12**,
       **16** or **26 weeks**. It starts **Off**. When a client's last fitness
       test is that old, or they have none, their line on the Clients list
       says **Tests due** (4.2), At a glance lists them (3.4), and their
       **Tests** tab says *Tests due* at the top. Coach IQ also notes a load
       written as a share of a 1RM (5.3) when that 1RM was tested longer ago:
       *Barbell back squat: 75% of a 1RM tested 10 weeks ago, longer than
       your 8-week retest. Retest it so the load is still right.*

     Each is saved as soon as you choose it, and is your own; other trainers
     keep theirs. Tap **X**, or anywhere outside the box, to close it.

##### Notifications

Coach can tell you when a client writes to you in Messages (chapter 7), or
logs pain on their own page (5.8), with a notification on your phone or
computer, even when Coach isn't open.

**The list.** Open your account menu and tap **Notifications**. A panel slides
down from the top with today's date and **Notifications**, and the ones Coach
sent you in the last 30 days (the latest 20), each with what it was about,
when, and its words. The ones you hadn't seen are under **New**, with a blue
dot, and the rest under **Earlier**. Tap one to go to it. Opening the list
counts them all as seen, on every device. With none, it says *No
notifications yet.* To put it away, tap the bar at its foot (or push it up),
tap the app behind it, or press Esc.

**Turning them on.** They are turned on for one device at a time: do it on
each one you want told.

1. Open your account menu, tap **Notifications**, then **Settings for this
   device** at the foot of the list. (Or open **Settings** and tap
   **Notifications**.)
2. Tap **On**. Your phone or computer asks whether Coach may show
   notifications; tap **Allow**. (If you tap **Don't Allow** there, it can only
   be changed in the browser's own settings, so the box says so.)
3. It says what you will be told about, with a tick beside each; tap one
   to take it off or put it back:
   - **Messages from clients**: *When a client writes to you in Messages:
     who, and the start of what they wrote.*
   - **Pain in a client's own log**: *When a client logs pain of 4 or more
     out of 10 themselves, or pain on the same exercise twice running.*

   If you turned notifications on before 1.0.181, only messages are
   ticked: open **Settings for this device** and tick the pain one.
4. Tap **Send a test** to see one arrive: *Sent. It should arrive in a few
   seconds.*

Tapping a message's notification opens Coach on that client's
conversation; a pain one opens Coach.

To stop them on this device, open **Settings for this device** again and tap **Off**.

**On an iPhone or iPad**, notifications only work once Coach is on your Home
Screen (2.6). In Safari the box says *On an iPhone or iPad, notifications
work once Coach is on your Home Screen*, with the steps. Add it, open Coach
from its icon, and turn them on there.

##### Payouts

To be paid for paid work in Coach, such as programs written for members who
ask for them, you connect where you are paid. Stripe, the company that moves
the money, asks for your details and your bank on its own secure form; Coach
never sees them. This is Coach's own: if you also train in Studio, your
Studio payouts stay exactly as they are, and your Studio clients are in Coach
as always.

You can set payouts up when you join, or later; but paid work can't be taken
until they are **Verified**.

1. Tap your photo, then **Settings**, then **Payouts**. (Right after you make
   a Coach account, Settings opens with this box, headed **Set up payouts**.)
2. If Coach doesn't know where you live yet, choose your **Country of
   residence**.
3. Tap **Set up payouts**. It says **Opening Stripe…**, and Stripe's form
   opens. Fill it in. What it asks depends on your country.
4. When you finish, or leave the form, you come back to Coach and the box
   opens again, saying where things stand. If the link has run out (Stripe's
   links last a few minutes), it says *That Stripe link had run out. Tap
   Finish setup to carry on where you were.*

Where your payouts stand, at the top of the box and under **Payouts** on
Settings:

| It says | What it means |
|---|---|
| **Not started** | Nothing connected yet. |
| **Needs info** | Stripe needs something more from you, such as *Stripe needs 2 more details from you before payouts can start.* Tap **Finish setup** to go back to Stripe's form. |
| **Verified** | Stripe has your details and is checking them. This usually takes a few minutes. You can take paid work now. |
| **Payouts on** | You can be paid. With **Open Stripe dashboard** you see your payouts on Stripe's own page. |

Coach hears from Stripe when anything changes, and asks Stripe again each
time you open the box. **Refresh status** asks again now. **Set up later**
closes the box; nothing is lost.

**If you live where Stripe can't make you an account,** you are set up as a
contractor paid by Trainability: the box says **Contractor · paid by
Trainability**, Trainability pays you by bank transfer, and Stripe's form
asks only what it needs for that. Before your first payout you also sign a
**Form W-8BEN**, the U.S. tax form that says you aren't a U.S. person:

1. Tap **Sign your W-8BEN**. The form opens, with the lines numbered as on
   the IRS's own form.
2. Fill in Part I: **1** your name, **2** your country of citizenship, **3**
   your permanent residence address (not a P.O. box), **4** a mailing address
   if it is different, **5** a U.S. tax number only if you have to, **6a**
   your foreign tax number (or tick **6b** if one isn't legally required),
   **7** a reference number if you have one, and **8** your date of birth.
3. Part II, a tax treaty claim, is optional: tick **I claim treaty benefits**
   to fill it in.
4. Read Part III, tick **I certify all of the above.** and **I certify that
   I have the capacity to sign…**, and sign by typing your name exactly as on
   line 1.
5. Tap **Sign the form**. The box says when you signed it and until when it
   is good: the end of the third year after (a form signed in November 2026
   is good until December 31, 2029). Kept encrypted.

If something is missing it says what, such as *Line 3: write your permanent
residence address: street, city and country.* If Stripe can't pay out to your
country at all, it says so: *Stripe can't pay out to … yet, so payouts can't
be set up there.*

#### 3.6 Accessibility — light or dark, theme, contrast, color, motion and text size

Open **Settings** (3.5) and tap **Accessibility**. It holds six
settings, each a row of choices. The screen changes as soon as you tap, so
there is nothing to save. Tap **X**, or anywhere outside the box, to close it.

**Appearance** — light or dark.

| | What you get |
|---|---|
| **Same as device** | Light or dark to match your phone or computer, changing when it does. This is where everybody starts. |
| **Light** | Light, whatever the device is set to. |
| **Dark** | Dark, whatever the device is set to: a navy background with white and light blue words. |

**Theme** — the app's color. Each one but Black comes in light and in dark,
and follows whatever **Appearance** says.

| | What you get |
|---|---|
| **Default** | Coach's usual cerulean and sky. This is where everybody starts. |
| **Purple** | Violet and periwinkle, an homage to Trainability. |
| **Blue** | A deep navy, a shade darker and calmer than Coach's usual blue. |
| **Orange** | International Orange, the Golden Gate's own. Errors show in rose, so they aren't mistaken for the orange. |
| **Green** | Olive, moss and sage. Something done, like a trained session's tick, shows in teal, so it stands apart from the green. |
| **Black** | Black and very dark grey, with Coach's blue. Always dark: **Appearance** is greyed out while it is on, and your choice there comes back when you pick another theme. It has its own silver logo at the top of the screen. |

The Coach logo keeps its own blue in every theme but Black. High contrast and reduced
color still apply over any of them.

**Contrast** — for when the usual colors are hard to make out.

| | What you get |
|---|---|
| **Same as device** | High contrast only when your phone or computer is set to increase contrast in its own accessibility settings. This is where everybody starts. |
| **Standard** | The usual colors, even on a device set to increase contrast. |
| **High** | Black and white with strong outlines, and a bold ring around whatever you are on with the keyboard. It works with light or dark: high contrast in the dark is light text on black. The drifting hexagons in the background are left out. |

**Color** — for when a screen full of color is too much.

| | What you get |
|---|---|
| **Full** | The app's usual colors. This is where everybody starts. |
| **Reduced** | Greys throughout, with one color kept for buttons, links and whatever is selected: Coach's blue, or your theme's own. Buttons and boxes you can type in get a darker outline. Photos keep their colors. The drifting hexagons are left out. |

Nothing in Coach depends on color alone, so reduced color loses no
information: a trained session has its tick, a cancelled one is crossed out,
and what to know about a client is in words.

**Motion** — for when things moving on the screen are distracting or make you
feel unwell. Coach's quiet movement is mostly its background: blue hexagons
drifting slowly behind every screen.

| | What you get |
|---|---|
| **Same as device** | Less movement only when your phone or computer is set to reduce motion in its own accessibility settings. This is where everybody starts. |
| **Reduced** | Nothing slides, sways or drifts. Panels open at once, Billy's face holds still, the hexagons hold still, and the sign-in screen's picture and words stand still. |
| **Full** | All the app's movement, even on a device set to reduce motion. |

**Text size** — **Small**, **Medium**, **Large** or **X Large**. Medium is the
app's usual size and where everybody starts; **Small** is a step down, for
fitting more on the screen, **Large** a step up and **X Large** one more.
Everything grows with the words, buttons and spacing included, so nothing
gets cramped.

**It follows you.** All six are kept with your account rather than on the
device, so picking **Dark** or **Large** on your phone changes your computer
too the next time you sign in there. They are Coach's own: Studio keeps its
settings separately. Signed out, the sign-in screen goes
back to the device's own size and colors.

The pictures in this manual were all taken with these settings left where
everybody starts, so a screen in a color theme, in dark or at a larger text
size will not look like its picture. A program printed for a client (5.6)
stays in its own light colors whatever you choose.

#### 3.7 My equipment

Coach keeps a list of the equipment you have, place by place, so Billy suggests
exercises you can actually do where you are training. It is yours alone:
nobody else sees it.

1. Tap your photo or initials in the top right corner, then **Settings**, then
   **My equipment**.
2. Across the top are your places. Every place in Studio is one of them,
   under the name Studio gives it: your own place in Studio (your default
   place there) first, saying *Your place in Studio. Its name comes from
   Studio, so it's changed there.*, then Studio's others (*One of Studio's
   places.*), then places of your own, such as **Where I usually train**.
   Studio's places can't be renamed or removed here; they follow Studio, and
   one Studio closes goes away, its answers kept. Tap a place to see its
   equipment.
   Studio's places have a small building beside the name; your own have a
   pin.
   - To add one, such as a client's home or the park, tap **+ Add a place**,
     type its name under **Name of the place** (*Such as Maria's home*) and
     tap the tick.
   - To change a place's name, choose it and tap **Rename**.
   - To stop using a place, choose it and tap **Archive this place**. It asks
     first: *Archive Maria's home?*, with *It goes from your places, and a
     new program can't be made there.* and which programs were made there,
     such as *1 program uses it: Home strength (Jordan Reyes). It keeps the
     place's equipment.* Tap **Archive it**, or **Keep it**. The programs
     made there go on checking its equipment. You always keep at least one
     place.
3. Under **The basics**, answer each line for the place you chose —
   **Dumbbells**, **Barbells and a rack**, **A flat bench**, **An adjustable
   bench (incline and decline)**, **Room to move** and so on — by tapping
   **Yes** or **No**. The one you picked is filled in: **Yes** in blue,
   **No** in dark grey. Your answer is saved as you tap. To take an answer
   back, tap it again. An adjustable bench counts as a flat bench too.
4. Under **Particular pieces** are machines and other pieces a program has
   asked about, such as a low row machine. Each says what kind it is, and your
   note if you wrote one. Tap **Yes** or **No** to change whether you have it,
   or the bin to remove it.
5. To add a piece yourself, fill in **Add a piece** at the bottom: its
   **Name**, **What kind is it?**, a **Note (optional)** such as *up to 50
   lb*, and **Do you have it?** Then tap
   **Add**. As you type, Coach suggests the pieces it knows, from a leg press
   to a punching bag. It knows them by name, whatever you call them — a
   "gravitron" is the assisted pull-up machine, a "butt blaster" the glute
   kickback machine — and then shows the piece and its kind under the name
   instead of asking **What kind is it?**

**From photos.** Coach can find the equipment in photos of the place for
you, to save answering line by line.

1. Choose the place, then tap **From photos** beside **The basics**.
2. Tap **Take or choose a photo**. Take photos, or choose ones you have, up to
   6, from different corners so nothing hides behind a rack. Tap **Add a
   photo** for more, or the **×** on one to take it out.
3. Tap **Find the equipment**. It says *Looking at the photos…* for a few
   seconds.
4. Coach lists what it found, under **The basics** and **Particular pieces**,
   each with a tick. Those marked **Check this** it wasn't sure of, such as a
   Smith machine that might be a squat rack: they start without a tick, so
   tick them if they're there. Untick anything that isn't. Anything you've
   already answered **Yes** says *Already yes*, and anything the Primary
   Master set says *Set for everyone*: those stay as they are.
5. Tap **Add 11 to Where I usually train** (the number and the place are
   yours). Each one ticked becomes a **Yes**, just as if you had tapped it.
   **Back to the photos** goes back a step; **Cancel** adds nothing.

Only **Yes** is added. Something not found stays as it was, as it may just
be out of the photos. Coach can't tell weights, such as how heavy the
dumbbells go, so add those as a note yourself (step 5 above). If it finds
nothing, it says *No equipment was found in these photos. Try photos taken
closer, or in better light.* The photos are only looked at, never kept.

At your place in Studio, answers marked **Set for everyone** were given by
the Primary Master for every trainer there. They can't be changed here, by
you or by Billy; ask the Primary Master. Anything they left unanswered you
can answer yourself.

**The Primary Master** sees each place in Studio once, among their places,
and answers it for everybody: it says *A place in Studio. What you answer here
is set for every trainer whose place this is: they see it, and can't change
it.* Answer **The basics** and **Particular pieces** as above (*At
Trainability Downtown, for every trainer, is there…*, and **Is it there?**
for a piece). Each answer is set at once for every trainer whose place in
Studio it is.

A piece Billy wrote down from something you told him says **Noted by Billy**.
Change or remove it here like any other. If Billy is told something different
from an answer you gave yourself, he asks you before changing it.

#### 3.8 My exercises

Coach has its own library of exercises, each with a full name that says
exactly what it is, such as *Squat — Dumbbell, Goblet*. You can keep your own
names for them, and add exercises the library doesn't have. Billy uses your
names when he talks to you. Like your equipment, it is yours alone.

1. Tap your photo or initials in the top right corner, then **Settings**, then
   **My exercises**.
2. **My names** lists what you call an exercise, with the library's full name
   under it. To add one, type what you call it under **Add a name**, such as
   *Bulgarians*, under **What you call it**, and tap **Find what it is**. Type
   in the search box, such as *rear foot elevated split squat*, and tap the
   right one. The **×** in the box clears it. If the search can't be done,
   it says why, such as *Couldn't search the library. Check your connection
   and try again.*
   - To change what one of your names means, tap the **link** beside it and
     choose again.
   - To remove a name, tap the **bin**. It asks first: *Remove Bulgarians?*
     with *Billy stops knowing it by this name. The exercise itself stays,
     and your programs are not changed.* Tap **Remove it**, or **Keep it**.
3. **Names to sort out** appears only when Coach has a name of yours it didn't
   recognise. For each, tap **Find it in the library** and choose it, or
   **Keep it as my own** to make it an exercise of your own.
4. **My own exercises** are exercises the library doesn't have. Tap **+ Add
   an exercise of my own**, then fill in **Its name**, **The movement it is
   closest to (optional)**, **What it needs**, **What it mainly works** and
   **How it's done (optional)**. Tap **Save**. To change one, tap its name.
   - To stop using one, tap the **archive** box at its top right. It asks
     first: *Archive Landmine rotation?*, with *It goes from your list and
     can't be put in a new program.* and which programs have it, such as *1
     program uses it: Sam's rotation work (Sam Park). It stays in it as it
     is.* Tap **Archive it**, or **Keep it**. The programs that have it go on
     showing it, by its name.
   - To let Billy do the rest, write the name and tap **Ask Billy to fill it
     in**. While he looks, the button says **Billy is looking…**. When he is
     done, it says **Billy filled in what he found. Check it, then Save.**
     Nothing is saved until you tap **Save**, so change anything he got wrong
     first. If the library already has an exercise by that name, he says so:
     you could find it there instead. If he can't tell what the exercise is,
     he says so, and you can check the name or fill it in yourself. The button
     is there only when Billy is set up, and also when you tap **Keep it as my
     own**.
5. If one of your own exercises belongs in everybody's library, tap **Suggest
   for the library**, say why if you like (**Why it belongs in the library
   (optional)**), and tap **Suggest it**. It then says **Suggested for the
   library on** the day. To change your mind, tap **Take back**. If the
   Primary Master adds it to the library, your names and your programs move
   to the library's exercise, and yours leaves your list.

A name Billy wrote down from something you told him says **Noted by Billy**.
If you had tied that name to a different exercise yourself, he asks you
before changing it.

#### 3.9 Reviewing and editing Coach IQ (Primary Master only)

Coach IQ's library of exercises, its conditions table and its principles (how
Trainability designs a program) live in Coach itself. Every exercise, condition
and principle starts as a draft. The Primary Master passes each one here, and
keeps Coach IQ right: changing, adding and retiring exercises, adding trainers'
suggestions, and reading books into the principles. Nobody else sees this
page.

1. Tap your photo or initials in the top right corner, then **Review Coach
   IQ**.
2. At the top are three counts with bars: how many exercises, conditions and
   principles are approved so far, and how many are flagged. On a phone they
   are one line, such as *0/301 exercises · 0/14 conditions · 11/13
   principles*, with **Export** beside it. Under them are the six parts,
   **Exercises**, **Conditions**, **Principles**, **Suggestions**,
   **Changes** and **Books**: in one row, or two rows of three on a phone.
3. Under **Exercises**, tap **Start with the first not done**, or choose a
   family from the list. Each family's line in the list says how many of its
   exercises are approved, such as *Squat — 3 of 12*.
4. Each exercise is a card: its everyday name, its full name, what else it is
   called, its level, what it works, what it needs, how it is counted, what it
   involves, the joints it loads, and its easier and harder steps.
   - If it is right, tap **Approve**. A comment is optional.
   - If something is wrong, write what in the comment box, then tap **Flag**.
     A flag needs a comment, so it can be fixed.
   - The card then says **Approved** or **Flagged**, with the day. To change
     your mind, tap **Take back**.
5. When the family is done, tap **Next family**. It goes to the next family
   with anything still to pass.

**How to do it.** Above a family's exercises is its **How to do it** card:
three or four plain steps and *What they should feel*, written by Coach IQ for
every exercise in the family. Clients see it on their own page (5.8) under each
of those exercises, but only once it is approved here; until then they don't
see the link at all.

- If the words are right, tap **Approve**, as for an exercise. To hide them
  again, tap **Take back**; **Flag** with a comment keeps them hidden and
  notes what is wrong.
- To change them, tap **Edit**: a step a line (2 to 5 of them) and **What they
  should feel**, then **Save**. Changed words are hidden from clients again
  until you tap **Approve**.

**Changing an exercise.** Tap **Edit** on its card. Change what needs
changing: its everyday name, other names, family, its details (equipment,
position and so on; **Usual** leaves one out of its full name), level, what it
works, what it involves, the joints it loads, a particular piece it needs, how
it is counted, and its easier and harder steps (search to add one, tap **×**
to take one off). Tap **Save**. A renamed exercise keeps its old name as
something it is also called, so programs that use the old name are still
understood.

If the change would break the library (two exercises with the same name, a
harder step that is easier, an exercise above beginner with no easier step
leading to it), nothing is saved and a pale red box says why. Change it and
tap **Save** again, or tap **Cancel**.

**Other things you can do:**

| To do this | Tap this |
|---|---|
| Add an exercise to a family | **+ Add a version of** the family, at the foot of its cards |
| Add a family | **+ Add a family** beside the family list. Fill in the family, tap **Next: its first version**, then fill in that and tap **Add the family**. A family can't be empty |
| Change a family | **Edit the family**, under its name |
| Stop offering an exercise | **Retire** on its card. It stays in the library, so programs that use it are still understood, but nobody is offered it. **Bring back** undoes it |
| See what has changed on one card | **History** on the card |

6. **Conditions** works the same way, one card for each condition: what to
   avoid, what to make easier or supported, whether a doctor's go-ahead comes
   first, and when to send them on. Tap **Edit** to change one, or **+ Add a
   condition** at the foot of the list.
7. **Principles** lists the topics down the side (Terms, Reps, Rest …). Tap
   one to read it. Weights and distances are shown in your units (3.5),
   whatever unit was written; **Edit** shows the text as written. Under its
   title it says when it was reviewed and which books it comes from; a topic not yet approved is marked **Draft**, and
   Billy doesn't use it until you approve it. **Approve** and **Flag** work
   as for an exercise. Tap **Edit** to change its title, the line saying what
   it covers, or its text, then **Save**. In the text, "## " starts a
   heading, "- " a point and "1. " a numbered step, and words between two
   stars on each side are bold. **+ Add a topic**, at the foot of the list,
   starts a new one.
8. **Suggestions** shows exercises trainers have suggested for everybody's
   library, who suggested each, and why. Tap **Add to the library**, choose
   its family and fill in its details, then tap **Add to the library** again.
   The trainer's names for it now mean the library's exercise.
9. **Changes** lists every change to the library, newest first, with who made
   it and when. **Undo** puts back what a change touched. If something it
   touched has changed since, undo the later change first.
10. **Books** is where a book is read into the principles (3.11).

Every change and every approval counts straight away: Billy uses the library
as it now stands. **Export the library**, at the top, downloads all of it as
one file, a snapshot to keep; Claude can write it into Coach's own copy of the
library when you ask.

#### 3.10 Installation (Primary Master only)

Settings for this copy of Coach on its server, as in Studio's Installation.
Nobody else sees this page.

**System health.** At the top: everything Coach depends on, and whether it
is working. It is judged from the last time each was used, so nothing is
sent or charged to check it.

1. Tap your photo or initials in the top right corner, then **Installation**.
2. The first line says *Everything is working*, or in red *Needs a look:* and
   what (amber *Worth a look:* is for something to keep an eye on).
3. Under it, one box each, with a green, amber or red dot and a line saying
   when it last worked, and why not if it didn't: **Hosting**, **Database**,
   **Files folder**, **Email**, **Texts**, **Stripe**, **Billy**,
   **Notifications**, **Trainability Studio** and **Watched from outside**.
   A service this copy of Coach isn't set up for says *Not used here*, and
   has no dot.
4. To check again, tap the round arrow at the top right of the box.

**Watched from outside** is a monitor on another server that asks Coach every
so often whether all is well, and tells you if not. It turns amber when
nothing has asked in 3 hours. **Make a key** asks *Make a watcher key?*; tap
**Make the key**, and **The watcher key** shows the key and **Your monitor's
address**, each with **Copy**. Copy them now: the key isn't shown again.
From then on only the monitor's own calls count. **Make a new key** replaces
it, and **Take it away** goes back to every visit counting.

**Where files are saved.** Files Coach keeps are written to one folder on the
server. The app chooses one by itself: on the host, its Private Storage,
`/private`, which is kept when the app is deployed again. Coach keeps its
files in a `trainability-coach` folder inside it. **Saved in now** shows the
folder in use.

1. Tap your photo or initials in the top right corner, then **Installation**.
2. To name another folder, type its full path under **Folder on the
   server**, starting with a slash, and tap **Save folder**.
3. The app tries the folder first: it makes it, writes a file there and takes
   the file away. If it cannot, it says why and changes nothing. A folder
   inside the app's own folder is refused, because that folder is rebuilt on
   every deploy and part of it is public.
4. **Let the app choose** goes back to the app's own choice.

**Files already saved are not moved.** The grey box says how many files are
in the folder now, such as *2 files are in it.* Copy the
`trainability-coach` folder across before changing it, or pictures and
videos in Messages and progress photos won't be found. A book being read
carries on where its PDF was put. If a folder you named can no longer be
written to, the app goes back to its own choice and says so in red. If the
host's own settings name the folder, the page says so and it can't be changed
from here.

#### 3.11 Reading a book into Coach IQ (Primary Master only)

Coach can read a book about training and suggest what it adds to the
principles. It reads the book in your own words, not the book's, and asks you
about anything it shouldn't decide alone. Nothing changes until you accept it.

1. Open **Review Coach IQ** (3.9) and tap **Books**.
2. Under **Read a book**, tap the file button and choose the book's PDF (up to
   100 MB). Its name and size appear under the button.
3. Tap **Read the book**. A bar shows the PDF going up.
4. The book appears below as a card, saying **Waiting to be read**, then
   **Reading**, with a bar and the part it is on, such as *Reading part 2 of
   5 (pages 41–80)*. A long book takes a while. You can leave the page; the
   reading carries on.
5. When it says **Ready for you**, tap **Go through it**. At the top is what
   the book is and what it adds. Below, one card for each topic it adds to,
   marked **Changes** or **New topic**, with a list of what changed.
6. Where the book is out of date, is one coach's view, or disagrees with what
   is there, the card asks you, one point at a time: the question, what the
   book and the text say, and two to four answers. The one Coach recommends is
   chosen already and marked **(recommended)**, with why. Choose another, or
   write your own answer in **Or in your own words**. Tap **Next point**, and
   after the last one, **Write it up**.
7. The card says **Writing your answers in. This takes a minute or two.**
   Then it shows the text as it would go in, with each answer written in
   with your name and the day.
8. Read it. To change something first, tap **Change the text first**, change
   it, and tap **Keep these changes**.
9. Tap **Accept** to put it into the principles, approved, with the book named
   as a source. Tap **Reject** to leave the topic as it is. A topic with
   nothing to ask you goes straight to step 8.
10. When every topic is accepted or rejected, the book says **Done**.

Under each card, **Read the proposed text** shows the whole topic as the book
would have it, and **Read the topic as it was** shows it as it stands now.
An accepted topic can be undone under **Changes**, like any other change.

If the topic was changed after the book was read, **Accept** says so and
saves nothing: copy what you want into the topic under **Principles**, and
reject the book's version.

If reading stops, the card says **Stopped** and why; tap **Try again** to
carry on from where it stopped. **Archive** stops using a book, even one
being read. It asks first: *Archive Strength Training Anatomy?*, with *Its
PDF is thrown away, and nothing more is read or accepted from it. What you
accepted from it stays.* (and *Reading stops.* for a book being read). Tap
**Archive it**, or **Keep it**. The card then says **Archived**. The PDF is
thrown away anyway once the book has been read. Reading a book uses Billy's
key and costs his time, a few dollars for a long book (*Up to 100 MB. A long
book costs a few dollars of Billy's time.*); the card shows how much it read
and wrote.

<div style="page-break-after: always;"></div>

---

### 4. Your clients

Coach shows everyone on your own client list. You add, change and archive
them here; if you also use Studio, it's the same list, and a change made in
either shows in the other the next time you open it.

#### 4.1 Opening your clients

1. Tap **Clients** on the bar at the bottom (the two people).
2. The **Clients** page opens. Under its name it says how many active clients
   you have, and how many inactive, such as *4 active clients · 6 inactive*.
   The name, this line and **Add client** stay at the top as you scroll down
   the list.

To leave it, tap another button on the bottom bar.

#### 4.2 Reading the list

![Your clients](docs/images/05-clients.png)

*Your clients*

The list is in a card with tabs along its top. Each tab says how many people
are in it, such as **Active 4**. A tab with nobody in it isn't there.

| Tab | Who is in it |
|---|---|
| **Active** | Clients you have trained in the last 10 weeks, or added in the last two. |
| **Inactive** | Clients you haven't trained in 10 weeks or more. |
| **Due** | Clients whose measurements or fitness tests are due (below). It isn't there when nobody is. |
| **Archived** | Clients you no longer train (4.5). On a phone it says **Arch**. |

Tap **What this list is**, under the tabs, to read what the open tab is.

A client kept only in Coach (with a Coach account, or not yet moved to
Trainability) is always under **Active**: Coach has no sessions to tell by.

On a tablet or a computer the clients are two to a row. Each client shows:

- **Their photo**, the one in Studio, or a circle with their initials when
  Studio has no photo of them. To add or change a client's photo, do it in
  Studio; Coach shows it the next time the list is loaded.
- **Their name.** If they have told Studio their pronouns, those are next to
  the name in brackets, such as *(they/them)*.
- **What is next for them**, read from Trainability's schedule:

| It says | What it means |
|---|---|
| **Next today 7 AM**, **Next tomorrow 9 AM**, **Next Tue 6 PM**, **Next Jan 8 10 AM** | Their next session with you. |
| **Nothing booked · last trained Dec 2** (in amber) | Nothing is booked with you, and when they last trained. |
| **Nothing booked** (in amber) | Nothing is booked, and they haven't trained yet. |

  With a Coach account there is no schedule, so it says instead **Last
  session October 14**, **First session booked for October 18** or **No
  sessions yet**.
- **Measurements due**, in blue after it, when it is time to measure them
  again: their last measurements (4.8) were taken at least as many weeks ago
  as you have chosen, or none have been taken yet. How many weeks is yours
  to choose in **Settings**, **Units and measurements**, **Measurements every** (3.5); it starts at
  5 weeks. Once you add their measurements, it goes. At a glance lists them
  too, under **Needs you now** (3.4).
- **Tests due**, in blue, the same way for their fitness tests (4.10), when
  your **Retest every** (3.5) is on. Once you add a test result, it goes.
- A reminder muted for a client (3.4) never shows here until it is back on.
- **A paper plane** on the right, to reach them (see *Reaching a client*,
  below).

**The order.** On **Active**, two buttons choose the order:

- **A to Z**: by first name.
- **Needs doing first**: those with nothing booked first, then those whose
  measurements are due, then everyone else.

Your choice is kept on this phone or computer.

**Clients you haven't trained in months.** When some are inactive, a pale
blue box above the list says, for example, *6 clients you have not trained in
months. Archive the ones who have stopped: they come off your list and keep
everything they ever had, and you can put any of them back at any time.*

- Tap **Review them** to open **Inactive** with all of them picked, ready to
  archive (see *Picking several*, below).
- Or tap **Not now**: the box doesn't show again on this phone or computer
  for 30 days.

If you have no clients yet, the list says *No clients yet. Add the first one
above.* While the list is being read it says *Loading your clients…* beside a
small turning circle.

##### Reaching a client

Tap the paper plane on a client's line, or on their card (4.3). A short menu
opens:

- **Message**: your conversation with them in Messages (chapter 7). A
  client kept only in Coach reads it on their own page in Coach (5.8).
- **Email**: writes to them in your own email app.
- **Text message**: writes to them in your phone's messages app.
- **Phone call**: rings them from your phone.

To close it, tap anywhere else.

##### Picking several

To archive several clients at once, or put several back:

1. Tap **Pick several**, at the top of the list on the right.
2. A tick box shows on each line. Tap the clients you want. The strip at the
   top says how many are picked, such as *2 of 4 picked*. **All** picks
   everyone in the list; **None** unpicks them.
3. Tap **Archive** (or, under **Archived**, **Put back**).
4. A box asks *Archive these clients?* with their names. Tap **Archive 2**, or
   **Cancel**. Under **Archived** it asks *Put these back?* with **Put 2 back**.
5. A note says, for example, *2 clients archived.*

**Cancel**, in the strip, stops picking.

#### 4.3 Seeing a client's details

![A client's details](docs/images/06-client-details.png)

*A client's page*

1. Tap the client's line. Their own page opens in place of the list.
2. At the top, a card with who they are: their photo (or initials), their
   name, and their email and phone number. When no emergency contact is
   written for them, it says so in amber: *No emergency contact on file*.
   - Tap the card to change their details (4.6).
   - Tap their photo to see it big. (Tap **×** to close it.)
   - Tap the paper plane to reach them (4.2).
3. Under it, a card with six tabs along its top, each with a picture:
   - **Details**: who they are (below), their limitations (4.7), their
     **Reminders**, and **Archive** at the foot (4.5).
   - **Programs**: your programs for them, each opening in the designer (5),
     and **New program for Avery**, which starts a new program (5.1) with
     them already chosen; then their **Logged sessions** (5.7).
   - **Measurements** (4.8).
   - **Photos**: their progress photos (4.9).
   - **Tests**: their fitness tests (4.10).
   - **Timeline**: everything that happened with them (below).

   On a phone there isn't room for every name, so the tabs show their
   pictures, and only the open one has its name. Tap one to see it. A tab
   you have opened stays as it was while you look at the others, so going
   back to it is quick.

   The page opens on **Details**, which shows:

| Detail | What it shows |
|---|---|
| **Email** | Their email address. Tap it to write to them. |
| **Phone** | Their phone number, written the usual way, such as *(415) 299-5154*. Tap it to call them from a phone. |
| **Emergency contact** | Who to call in an emergency, such as *Ray Quinn (dad) · 415-555-0199*. **None on file** (in amber) when nobody is written. |
| **Birthday** | The day, and how old they are now, such as *March 12 (age 36)*. |
| **Your client since** | The day they joined your list. |
| **Last session** | The last session they had. |
| **Next booked** | The next session booked for them, with its time. |
| **Shared** | Only for a client who also trains with somebody else: *Also trains with 1 other trainer*. |

   Anything Studio does not have says **Not given**, **Not known**,
   **None yet** or **Nothing booked**.
4. To go back to the list, tap the arrow pointing left, at the top (beside
   **Clients**).

##### Timeline

The **Timeline** tab lists everything that happened with the client, newest
first, under the month it happened in. Each line says what it was, the day,
and who did it when it wasn't you:

- **Session trained**, **Session today**, **Session booked** or **Session
  cancelled** (crossed through), with the time: their sessions with you, from
  Trainability's schedule. An assessment says **Assessment**.
- **Program started:** and the program's name (and **Archived** if it is).
- **Session logged**, with the program and the day (5.7); **They logged a
  session** when they did it on their own page (5.8).
- **Measurements taken**, with their weight (4.8).
- **Progress photos taken**, with how many (4.9).
- A fitness test's name, such as **3-minute step test** (4.10).
- **Limitation written**, with what it says (4.7).
- **Lift checked by Billy:** and the exercise, with how many things to fix.
  Tap the line to open Billy's check (6.4).
- **Became your client**: the day they joined your list.

With nothing yet it says *Nothing yet. Sessions, programs, measurements and
tests show here as they happen.* If the schedule can't be read, it says
*Sessions from Trainability's schedule couldn't be read just now, so they
aren't here.* under the rest.

**Reminders.** On the **Details** tab, four tick boxes: **New program**,
**Measurements**, **Fitness tests** and **Gone quiet**. Ticked, Coach reminds you about them
for this client (At a glance, 3.4, and the Clients list, 4.2). Unticked, that
reminder is muted for them only, and it says *· muted*. Tap one to change it;
it is saved at once. A reminder muted with the bell on At a glance shows
here unticked: tick it to turn it back on.

#### 4.4 Finding a client

1. Tap the box that says **Search by name, email or phone**.
2. Type part of their name, their email, or at least three digits of their
   phone number. The list shrinks to the people who match as you type.
3. To see everybody again, tap the **×** at the right end of the box.

If nobody matches, the list says *No one matches* and what you typed.

#### 4.5 Archived clients

Clients you have archived — people you no longer train — are kept apart from
the rest. To archive one:

1. Open them (4.3). At the foot of **Details**, tap **Archive**.
2. They are archived at once, with nothing lost. The list comes back, and a
   note rises above the tab bar for a few seconds: *Jamie archived.*

To archive several at once, see *Picking several* (4.2).

To see them:

1. Tap **Archived** at the top of the list (**Arch** on a phone). When you
   have archived nobody, there is no **Archived** tab.
2. The list now shows only your archived clients, with grey circles. Tapping
   one shows the same details as in 4.3.
3. To bring one back, open them and tap **Put back on my client list**, at
   the foot of **Details**. The list of the people you are training comes
   back, and a note says *Jamie is back on your list.*
4. Otherwise, tap **Active** to go back to the people you are training.

#### 4.6 Adding or changing a client

1. On the Clients page, tap **Add client** (top right).
2. A box opens, headed **Add client**: *Their email first, so we can see
   whether they're already here.* Type their **Email** and tap **Continue**.
   (If it isn't a whole address, it says *That email address is not
   complete.*)
3. If nobody has that email, the form opens, with the email filled in:
   - Under **Who they are**: **First name**, **Last name**, **Email** and
     **Phone**. All four are needed.
   - Under **For their training**: **Emergency contact**, written as *Name
     (relation) · phone*, and **Birthday**. Both can be left empty.
   - **More about them** is folded; its line says what is in it, or *Gender,
     Pronouns: not given*. Tap it to open **Gender** and **Pronouns**. Type
     what the client uses, or tap the small arrow in the box and pick from
     the list (such as **Woman**, **Non-binary**, **she/her**,
     **they/them**). Pronouns are kept in small letters.
4. Tap **Save client**. The new client's page opens (4.3), and a note rises
   above the tab bar for a few seconds: *Jamie Ortiz added.* (Tap it to close
   it sooner.)

**Somebody already here.** If someone has that email, a box headed
**Already here** shows their name, and under it:

- *Already on your client list*: tap **Open their record**.
- *Archived from your client list*: tap **Put back on my client list**. Their
  page opens and a note says *Morgan Hart is back on your list.*
- *Already a client of Trainability's* (someone on another trainer's list):
  *Link them to your client list instead of adding them again: one record,
  with their history and details as they are.* Tap **Link to your client
  list**. Their page opens, and a box says so (**Already a client of
  ours**): *Riley Hart was already a client of ours, with that email, so
  they're on your list now.* Tap **OK**.

Or tap **Use a different email** to type another.

If only the phone number matches another client, nobody is added, since
families and twins often share a phone. It says, for example, *Riley Hart
already has that phone number. If this is them, use the email they gave us;
if it's someone else, use a different phone number.*

If one of the four is empty, tapping **Save client** points to it, with your
browser's own words, such as *Please fill out this field.* Fill it in and tap
**Save client** again.

**Closing without saving.** **Cancel**, or the **×** at the top, closes the
box. If you have typed something, it asks first: *Discard what you've
changed? None of it has been saved, so closing now loses it.* Tap
**Discard**, or **Keep editing** to go back to the form.

**To change a client's details**, open them (4.3) and tap the card at the
top with their name. The same form opens, headed **Edit client**, with what
is there now. Change what you need and tap **Save changes**. Their page opens
again, and a note says *Jamie Ortiz's details saved.*

**Clients from a Coach account.** If you have just connected a Coach account
to your Trainability account (2.1), the Clients page shows its clients with
the rest, and above them: *2 clients from your Coach account aren't in
Trainability yet. Move them there? Trainability (the business) will be able
to see them, as it sees all its clients. Until then, only you can.* It is in
a pale blue box.

1. Tap **Move them to Trainability** to move them. A box opens, headed for
   example **2 clients moved**, and says *2 clients moved to Trainability.*
   Tap **OK**. Their programs, limitations and emergency contact go with
   them. Anyone Trainability already has, by the same email, is put on your
   list instead of being added twice.
2. Or tap **Not now**: they stay as they are, private to you, and you're
   asked again next time you open Clients.

If one can't be moved (for example, their phone number is another client's),
it stays as it is and is named, with why. Tap **OK**.

#### 4.7 A client's limitations

A limitation is something a client should not do, or should do with care: a
new knee, a sore shoulder, a pregnancy. Billy reads them before he suggests
anything for that client.

1. Open the client (4.3). Under their details, on **Details**,
   is **Limitations**.
2. Tap **+ Add a limitation**.
3. Write it in plain words, such as *No kneeling, new knee in March*.
4. If you like, tap what it means under **What it means**, such as **A knee
   replacement**, and anything to stay away from under **Keep away from**,
   such as **arms overhead**. Tap a choice again to take it off.
5. Tap **Save**.

Every trainer who trains this client sees their limitations, with who wrote
each one. Write what it means for training, not a diagnosis. Only the
trainer who wrote a limitation can delete it: tap the bin beside it. A pale
red box asks *Delete this limitation?*; tap **Delete**, or **Keep it** to
leave it.

#### 4.8 A client's measurements

A client's **Measurements** tab (4.3) shows their measurements: one set
for each day they were taken. Every trainer of the client sees them, with who
took each set.

**How often, for this client.** At the top, **Measurements every** starts on
*Your setting (5 weeks)*, your own (3.5). Choose **1 week** to **12 weeks**
for this client, or **Off for this client**. Beside a choice of your own it
says *Yours is 5 weeks.* (or, for Off, *Never shown as due.*). It is saved
as soon as you choose it, and it is yours: another trainer of the client
keeps their own. The Clients list (**Measurements due**) and At a glance
(3.4) go by it.

**Reading them.** The newest set comes first, headed **Latest:** and its date.
Each measurement shows its value and, under it, how it has changed since the
set before, such as *−3.1 lb* or *+0.25 in*. **Waist to hip** is worked out
for you, from the waist divided by the hips, whenever both were taken. So
are two more, once a **Height** has been taken (it is carried on to later
sets, so you needn't take it each time): **BMI**, under the weight, and
**Body fat, Navy estimate**, the US Navy's body-fat estimate from the
height, neck and waist (and hips for a woman), under the body fat. The Navy
estimate needs the client's gender in Studio to be Female or Male. Both go wherever the measurements go: in a message and its printed page
(7.3), in a progress report, and to Billy.
**Blood pressure** shows as one line, such as *121/79 mmHg*. The set before
is the latest one taken on an earlier day, so two sets on one day aren't
compared with each other. Up or down is shown as it is,
neither good nor bad. Tap **Earlier measurements** to see the older sets, and
**Show only the latest** to fold them away. With none yet, it says *None
taken yet.*

**Seeing progress.** With two sets or more, tap **Show progress** for a
chart. (If both were taken on the same day, it says *A chart needs
measurements taken on two days or more.*) Tap a measurement above it (**Weight**, **Waist**, **Waist to
hip**, **Blood pressure** and so on) to chart that one; only those taken on
two days or more are there. The line runs from the first day to the last,
spaced by the time between them. It opens on the latest, written above the
chart, such as *Oct 18, 2026: 183.2 lb*; tap any point to read its day and
number instead. **Blood pressure** draws both numbers: the top as a solid
line and the bottom as a dashed one, each named at its end. Where two sets
were taken on one day, the later one counts. Under the chart, one line says
the whole change, such as *Since Jul 20: −4.2 lb over 13 weeks* (not for
blood pressure). Tap **Hide progress** to put the chart away.

On a phone each measurement has a line of its own; on a wider screen they sit
side by side in as many columns as fit.

They are shown in your own units (3.5, **Settings**, **Units**): pounds and inches on
**Imperial**, kilograms and centimetres on **Metric**. Inches are shown to the
nearest quarter, as a tape reads them.

**Adding a set:**

1. Open the client (4.3), tap the **Measurements** tab, and tap **Add
   measurements**.
2. **Taken on** starts on today; change it if they were taken on another day.
3. Fill in what you took, and leave the rest empty: **Height**, **Weight**, **Body fat**
   (%), **Neck**, **Shoulders**, **Chest**, **Waist**, **Hips**; **Arm**,
   **Thigh** and **Calf**, each **Left** and **Right**; **Resting heart rate**
   (bpm); and **Blood pressure**, its **Top (systolic)** and **Bottom
   (diastolic)** numbers (mmHg). Each box shows its unit. If they have been
   measured before, each box shows the last number faintly, and once you
   type, the change shows under it, such as *−3.5 lb since Oct 10, 2026*
   (or *Same as last time*).
4. Add a **Note** if it helps, such as where the tape went.
5. Tap **Save**. **Cancel** leaves without saving.
6. It says *Measurements saved. Take progress photos too?* Tap **Take
   progress photos** to go to their **Photos** tab with the camera open
   (4.9; if they haven't agreed to photos yet, it asks for that first), or
   **Not now**.

If nothing is filled in it says *Fill in at least one measurement.* Blood
pressure needs both its numbers (*Fill in both blood pressure numbers, or
neither.*), the top the higher. A number no
person could have, which is usually a slip of the finger, is caught, such as
*Weight of 1800 doesn't look right. Check it and try again.* A day still to
come can't be chosen.

**Changing or deleting a set.** Only the trainer who took a set can change it
(the pencil) or delete it (the bin). Deleting asks *Delete these measurements?
Its trainers will no longer see them.*; tap **Delete**, or **Keep it** to leave
them.

To send a set to the client, attach it to a message (7.3).

#### 4.9 A client's progress photos

A client's **Photos** tab (4.3) shows them:
the front, the left side, the right side and the back, one set for each day
they were taken. Coach guides each photo so that one day's can be put beside
the next.

**Their agreement first.** Before the first photos, ask the client if they
agree. The section says *Before taking any, ask … if they agree. The photos
are kept in Coach, and every trainer of … can see them.* Tick **… agrees to
progress photos being taken and kept.** and tap **Save their agreement**.
(Tapped before the box is ticked, it says *Tick the box once … has said
yes.*) This is done once, by any of their trainers; the section then says who
recorded it and when, such as *Avery agreed · recorded by you on Oct 19,
2026*.

**Taking a set:**

1. Open the client (4.3), tap the **Photos** tab, and tap **Take
   progress photos**. The screen turns
   dark and fills the whole phone.
2. A short list says how to take them the same way every time: the same spot
   with a plain wall behind and even light, the camera about 3 m (10 ft)
   away at hip height, the same fitted clothes, standing tall with arms a
   little away from the sides, and the same time of day. Tap **Start**. On
   an iPhone, it may ask to use the phone's motion; allow it for the level.
3. The camera opens for the **Front** (*Front · 1 of 4*, *Facing the
   camera*). Over the camera are:
   - two dashed lines, **Top of the head** and **Feet**: stand back until
     the client fits between them, and a figure to stand them in;
   - from the second set on, last time's front photo, faint: line the
     client up with it. Tap **Last time** to hide it or show it again;
   - on a phone, a level at the top: it says what to do, such as *Tilt the
     top of the phone toward you*, until it says **Level**.
4. Tap the round camera button. To take it from a distance, tap **10 s
   timer** first, and the photo is taken after a count from 10. **Switch
   camera** changes between the back and the front camera, and **Choose a
   photo** uses one already on the phone.
5. Look at the photo. Tap **Use it, next**, or **Take it again**.
6. The same for the **Left side**, the **Right side** and the **Back**. Tap
   **Skip** to leave one out, or **Back** to go to the one before.
7. All four are shown together (**Look them over**). Tap **Take again** on
   any of them. Check **Day taken**, add a **Note** if you like, and tap
   **Save**.

To stop, tap **X** at the top left. Once a photo is taken, it asks first:
*Discard the photos taken?* Tap **Keep taking** to go on, or **Discard** to
close without them.

If Coach can't use the camera, it says *Coach couldn't use the camera here.
Choose a photo instead.* Photos are kept upright, 3 by 4, and not mirrored.

**Reading them.** The newest set comes first, headed **Latest:** and its
date, with who took it. Tap a photo to open it full size. Tap **Earlier
photos** to see the older sets.

**Comparing two days.** Tap **Compare two days**. Choose the **Earlier** and
the **Later** day; they start as the first and the latest. Tap an angle
(**Front**, **Left side**, **Right side** or **Back**), then **Side by side**
to see them next to each other, or **Slider** to see one over the other and
slide between them. Under the photos, if they were measured by then, is how
their measurements changed between the two days, such as *Measurements, Oct
10, 2026 to Oct 19, 2026* and *Weight −3.5 lb*: from the latest measurements
taken on or before each photo day (4.8).

**Deleting.** Only the trainer who took a set can delete it (the bin): *Delete
these photos? Its trainers will no longer see them.*; tap **Delete**, or
**Keep them**.

**If the client stops agreeing**, tap **… no longer agrees**, set apart at
the bottom of the section, below a line. It asks *Delete all of …'s progress photos, taken by any of their
trainers? Photos already sent in a message are hidden too, for you and for
them.* Tap **Delete them
all**, or **Keep them**. In a conversation, a message's photos then show as
**Progress photos hidden** (and a progress report's photos as hidden). To take
photos again later, record their agreement again; photos sent before then
show again in messages too.

To send photos to the client, attach them to a message (7.3).

#### 4.10 A client's fitness tests

A client's **Tests** tab (4.3) shows them, in
two groups: **Heart and lungs** and **Strength**. Every trainer of the client
sees the results, with who recorded each one.

**Heart and lungs:**

- **3-minute step test**: they step up and down a 12-inch step in time to a
  metronome for three minutes, then sit down while you count their heart rate
  for one full minute. Coach rates it, from **Excellent** to **Very poor**,
  against the tables for their age and for women or men.
- **Rockport 1-mile walk**: they walk one mile as fast as they can. From the
  time, the heart rate at the end, their age, weight and the table for women
  or men, Coach works out their **VO2 max** (ml/kg/min), with the formula from
  the original Rockport study. For a very slow walk with a high heart rate
  the formula stops making sense; then it says *The walk's formula doesn't
  fit these numbers: it gives a VO2 max below 10. Check the time, the heart
  rate and the weight.*
- **VO2 max from a lab or watch**: a VO2 max from a gym or lab treadmill test,
  or reported by a watch such as a Garmin.

**Strength:**

- **1RM (one-repetition maximum)**: the heaviest weight lifted once in one
  exercise, chosen from the library. Either the weight **Lifted once**, or
  **From a lighter set**: the weight and the reps done to failure, 10 or
  fewer, and Coach works out the 1RM with Brzycki's formula. A 1RM is shown
  to the nearest pound (or half kilo), such as *1RM 208 lb*, and the set it
  was worked out from in the units it was typed in, such as *Worked out from
  185 lb × 5*, even if you change your units later. With their body weight,
  it also shows the 1RM against it, such as *1.38 × body weight*.
- **Vertical jump**: the height jumped from standing, **Hands on hips** or
  with an **Arm swing**.
- **Drop jump (Reactive Strength Index)**: they step off a box and jump
  straight back up. The height jumped divided by the time on the ground gives
  the RSI, such as *RSI 1.27*.
- **Hold: wall sit or plank**: how long they held a **Wall sit**, a
  **Plank**, or a **Side plank, left** or **right**.
- **Velocity loss in a set**: for trainers with a bar-speed sensor, how far
  the bar's speed fell over one set at a fixed weight.

None of the strength tests is rated: each is a number to follow over time.

**Reading them.** The latest result of each test is shown (of a 1RM, for each
exercise; of a jump or a hold, for each kind): its name, the day
and who recorded it, the result (such as *97 bpm* or *VO2 max 32.7
ml/kg/min*) and, for the step test, the rating, such as **Above average**,
with *Rated for women aged 26–35* (the oldest group is *Over 65*). Under it is how it changed since the same
test on an earlier day, such as *−11 bpm since Sep 20, 2026*. For the step
test a lower heart rate is fitter, as is less velocity loss; for the rest a
higher number is. Tap
**Earlier results** to see the older ones, with a chart of them all above
them (tap a point to read its day and result, and read the whole change
under it, such as *Since Aug 3: +20 lb over 11 weeks*), and **Show only the latest**
to fold them away. With none yet, it says *None done yet.* Someone under 18 isn't
rated: the tables start at 18.

**Adding a result:**

1. Open the client (4.3), tap the **Tests** tab, and tap **Add a test
   result**.
2. Under **Which test?**, tap the test. Each says how it is done.
3. The form shows again how it is done. **Day of the test** starts on today.
4. For the step test and the walk, **Age on the day** is filled in from their
   birthday, and **Which table** (**Women** or **Men**) from their gender, where
   their details have them. Otherwise fill them in.
   The strength tests don't ask for these.
5. Fill in the result:
   - Step test: **Heart rate in the minute after** (bpm).
   - Rockport walk: **Time for the mile** (minutes and seconds, such as
     14:30), **Heart rate at the end** (bpm) and **Weight**. The weight is
     filled in from their latest measurements (4.8); change it if it is
     different today.
   - VO2 max: the **VO2 max** (ml/kg/min), and **Where it came from**:
     **Lab or gym test**, **Garmin**, **Apple Watch**, **Fitbit** or **Other
     watch or app**.
   - 1RM: under **Exercise**, search the library and tap the exercise (tap
     **Change** to choose another). The barbell lifts come first, such as
     **Barbell back squat** for *squat*, then the other loaded ones. Under **How it was found**, tap **From a
     lighter set** and fill in **Weight of the set** and **Reps to
     failure**, and Coach shows *1RM about …* as you type; or tap **Lifted
     once** and fill in **Weight lifted**. **Body weight (optional)** is
     filled in from their latest measurements.
   - Vertical jump: **How they jumped** (**Hands on hips** or **Arm swing**),
     **Height jumped**, and if you like what it was **Measured with**:
     **Wall reach**, **Jump mat**, **Phone app** or **Sensor**.
   - Drop jump: **Height jumped**, **Time on the ground** (milliseconds), and
     the **Box** height if you like.
   - Hold: **Which hold**, and the **Time held**, such as 1:30 (or just the
     seconds, such as 45 or 45.5, kept to the nearest second). Minutes and
     seconds always have a colon between them: 14.5 is not read as 14:05.
   - Velocity loss: the **Exercise**, **Weight, % of 1RM**, **Reps in the
     set**, the **Velocity loss** the sensor showed (%), and the weight if
     you like.
6. Add a **Note** if it helps, such as how they felt.
7. Tap **Save**. **Cancel** leaves without saving.

Under the form is a reminder. For heart and lungs: feeling agitated or
moody, sleeping badly, off their food, low or stressed can be signs of
overtraining; back off for at least a week before testing again. For
strength: only good form counts; if the technique breaks down, the test
isn't measuring what they can do, and they could be hurt.

Something missing or a number no person could have is caught, such as
*Choose which table to use: women's or men's.*, *Fill in the time for the
mile as minutes and seconds, such as 14:30.* or *A heart rate of 400 doesn't
look right. Check it and try again.* A 1RM from a set of more than 10 reps
is refused: *Over 10 reps the estimate gets loose: test with a heavier
weight, for 10 reps or fewer.* A day still to come can't be chosen.

**Changing or deleting a result.** Only the trainer who recorded a result can
change it (the pencil) or delete it (the bin). Deleting asks *Delete this
result? Its trainers will no longer see it.*; tap **Delete**, or **Keep it**
to leave it.

To send a result to the client, attach it to a message (7.3).

**Session numbers · from Studio.** Under the fitness tests, for a client of
your Trainability account, are the numbers their trainers wrote on their
Trainability Studio sessions: what they lifted, held or covered. It is only
there when they have some. Coach can't change them: they are written in
Studio, on the session.

- One row an exercise, the one done most recently first. Each shows its
  best set, such as *145 lb × 8*, the day, and how far it has come since
  the first time, such as *▲ 25 lb since Oct 1*. *the first time* means
  there is nothing yet to compare it with. Beside it, a little line of
  each day's best.
- **New best**: an exercise that beat every earlier day in the last 30
  days is in Studio's magenta (pink), with the tag, the best it beat (*was
  135 lb × 8 on Nov 26*), and a ring on its point on the line. Studio decides what a
  best is (with a weight, heavier for at least as many reps, or the same
  weight for more reps; without one, more reps, further, longer or more
  calories; the first time is never one), so Coach and Studio always agree.
- Four are shown. **All 6 exercises** opens the rest.
- Weights and distances are in your units (3.5), times as *1:45*, and *a
  side* where it was each side.

If Trainability can't be reached, it says *Session numbers from
Trainability Studio couldn't be read just now. Try again in a minute.*;
the rest of the client is still there. Billy can read the same rows when
you ask how a client is doing (chapter 6).

#### 4.11 A client's Oura ring

When a client wears an Oura ring, Coach can read it, once they agree. You
then see how ready they are before a session, how hard they worked in it,
and the workouts they do on their own. It is at the bottom of their
**Tests** tab, under **Oura ring**. Every trainer who trains them sees it,
in Coach and, once Studio shows it, on their sessions in Trainability
Studio: how ready they were that morning, and afterwards their heart rate
in the session and how fast it came down.

![A client's Oura ring, on their Tests tab](docs/images/07-oura.png)

**Connecting it.** The client does this, never you: Oura asks them to sign
in and agree.

- A client kept in Coach connects it on their own page (5.8): **Connect
  Oura**.
- Or send them a link, which works for any client, and is the only way for
  a client of your Trainability account:
  1. Open the client, then tap **Tests**.
  2. Under **Oura ring**, tap **Link for Kate to connect Oura**.
  3. Tap **Copy the link** (or **Share**), and send it to them by text,
     email or message. It works once, for 7 days.
  4. They open it on their phone, read what Coach will read, and tap
     **Connect Oura**. Oura asks them to sign in and agree. Back from Oura
     it says *Connected*.
  5. Tap **Done**. Their ring shows here once they have agreed.

They need an Oura membership. If it ends, it says *Oura won't share the
data: their Oura membership has ended.*

**What it shows.**

- **Readiness**: this morning's score, with Oura's word for it
  (*Optimal* 85 and up, *Good* 70 and up, *Fair* 60 and up, *Pay
  attention* under 60), what pulled it down (*last night's sleep, HRV
  balance*), and how long they slept. Under it, the days before; **All 14
  days** shows the rest.
- **Heart rate in their sessions**: for each session in the last 30 days,
  the average, the peak and the minutes spent hard, with a little line of
  it, and their readiness that morning. Hard is 80% of 220 less their age,
  so it needs a birthday on their details (4.6). For a client of your
  Trainability account, the sessions are their sessions on the schedule;
  for a client kept in Coach, a session logged on a day the ring recorded
  a workout. Oura keeps a heart rate about every five minutes.
- **Their own workouts, by the ring**: each workout the ring recorded in
  the last 30 days, with how long, how hard, how far and the calories.
  **All 9 in the last 30 days** shows the rest.

On the Clients list (4.2), a client who connected a ring shows
*Readiness 58* under their name, in Oura's colour for it. Billy doesn't
read it: Oura's terms don't allow its data to be sent to an assistant.

**Stopping it.** Tap **Stop reading Oura**, then **Stop reading it**.
Coach deletes the key Oura gave it, for every trainer of theirs. They can
also disconnect on their own page, or remove Trainability Coach in the Oura
app.

<div style="page-break-after: always;"></div>

---

### 5. Designing programs

A program is a plan of training days for one of your clients: on each day,
the exercises, and for each exercise as much or as little as you want to say
about it. As you build it, Coach IQ checks it and suggests what could come
next, and Billy can talk it over with you. Only you see your programs.

#### 5.1 Starting a program

**New program** asks its questions one at a time, and from your answers Coach
IQ makes the whole program for you: every day filled with exercises, a
warm-up and a cool-down. You can then change, add or take out anything, as in
any program. If you would rather start with an empty program, tap **Skip the
questions and start with an empty program** under any question (see
*Skipping the questions*, below).

Along the top, a row of numbered dots shows how far you are: **Who**,
**Focus**, **Days**, **Warm-up**, **Level** and **Make it**. The dots you have
done get a tick. Under each question, **Back** goes to the question before
and **Next**, beside it, goes on (on the first question there is no Back).
Under them, **Cancel** stops without making anything, on any question. Once
you have answered something, it asks first: *Discard what you've changed?
None of it has been saved, so closing now loses it.* Tap **Discard**, or
**Keep editing** to go on.

1. Tap **Programs** on the bar at the bottom (the clipboard).
2. Tap **New program**. It asks *Who is this program for?* Tap **Choose a
   client…** and tap the client in the list, then **Next**. With 8 clients or
   more, the list has a box at the top: type part of a name to find them. (Started from a client's page (4.4), they are already
   chosen.)
3. *Where does Avery train?* Coach IQ only chooses exercises that can be done
   there. Tap one of your places (3.7). If the client has a gym in Studio, it
   is already chosen and says *Avery's gym in Studio.* **Not chosen** leaves
   the equipment unchecked. Tap **Next**.
4. *What should this program focus on?* Tap one: **Strength**, **Muscle
   size**, **Power**, **Cardio and fat loss**, **Strength endurance**,
   **Balance and stability**, **Mobility** or **General fitness**. It sets the
   sets, reps and rest. Tap **Next**.
5. *Anything else to work on?* This is optional. Tap any of **Legs and
   glutes**, **Upper body**, **Core**, **Balance and stability**, **Posture**
   and **Conditioning**, or none. Each day gives them a place where they fit.
   Tap **Next**.
6. *How many days a week?* The usual number for the focus is already chosen,
   such as *Muscle size: 4 days a week is the usual start.* Tap another if you
   like, then **Next**.
7. Then two questions for each day:
   - *Day 1: what should it work?* Coach IQ has already chosen one to suit
     the number of days (with 4 days: upper body, lower body, upper body,
     lower body). Tap another if you like: **Full body**, **Upper body**,
     **Lower body**, **Push**, **Pull**, **Legs**, **Circuit** or
     **Mobility**. Under **More work for (optional)**, tap any of **Chest**,
     **Shoulders**, **Back**, **Arms**, **Core** and **Legs** to give that
     day extra exercises for them. Tap **Next**.
   - *Day 1: how long is the session?* Tap **30 min**, **45 min**, **60
     min**, **75 min** or **90 min**. The line above says *Coach IQ fills it
     to about 60 minutes, warm-up and cool-down included, timing every set
     and rest.* Tap **Next**.
8. *Add a warm-up, cool-down or stretching?* All three are ticked. Tap one to
   take its tick off:
   - **Warm-up**: a few easy minutes, then moving drills for what the day
     works.
   - **Cool-down**: an easy walk or breathing, to finish.
   - **Stretching**: held stretches for the muscles the day worked.

   Tap **Next**.
9. *How hard should it be?* Coach IQ has already chosen a level from the
   programs you have made for the client before, or from their 1RMs, with its
   reason above (see step 8 of *Skipping the questions*). Tap **Beginner**,
   **Intermediate** or **Advanced**, then **Next**.
10. *Ready to make it?* Your answers are listed, each with **Change** to go
    back to that question. The **Name** fills in as *Avery's program*; change
    it if you like.
11. Tap **Make the program**. It says *Making it…* for a moment, then the
    program opens, ready to change.

**What Coach IQ puts in.** For each day, the exercises it would suggest next
(5.4), one after another, until the session's time is full: the day's main
lifts first, then more for the muscle groups you chose for that day, then
more of what that kind of day works. The session's length is all of it,
warm-up and cool-down included. Coach IQ times every exercise: each set is
its reps at about 3 seconds a rep (or the tempo, if one is written), plus 5
seconds to get set, so 8 reps take about 29 seconds and 12 about 41; then
the rest after it. A set held for a time takes that time. Where no rest is
written it counts 60 seconds. A strength program rests 2 minutes between
sets, the low end of the principle's 2 to 5, and its notes tell the client
*Rest about 2 minutes between sets. Take longer if you need it.*; a
60-minute strength day holds about four main lifts, and one for muscle size,
with 75 seconds' rest, about six. Every exercise passes the place's equipment, the
client's level and their limitations. It takes the next step on from
exercises in your earlier programs for them, never one they have moved past,
and prefers lifts they have a 1RM for, writing the load as a share of it
(such as *60%* for 6 to 12 reps). It keeps a session to the sets it holds: 25 for an hour or less, as the
principles give, and more for a longer one at the same rate (about 38 in 90
minutes). If that comes well short of the session's length, the day says so
(*Upper: about 40 minutes planned for a 60-minute session, with 25 sets
already, about what it holds. Longer rests, or a slower tempo, would fill
it.*). A loaded compound lift (a squat, a deadlift, a
press, a row or a pull with a barbell, dumbbells, kettlebells or a machine,
above beginner level, and not in a circuit or on a mobility day) gets a warm-up set in its note, such as *Warm-up set
first: 8–10 easy reps at about half the working weight.*, with a second at
about 70% for heavy sets, and its time is counted. A
circuit day is dosed for conditioning and a mobility day for mobility,
whatever the program's focus. Each day's warm-up and cool-down come from the
exercises Coach IQ's library marks for them, aimed at what the day works.

**Skipping the questions.** **Skip the questions and start with an empty
program** opens the shorter way, with no exercises filled in:

1. Tap **Programs**, then **New program**, then **Skip the questions and start
   with an empty program**.
2. It asks: *What kind of program are you thinking of?* Coach IQ uses your
   answers to suggest exercises for each day.
3. Tap one:
   - **Full body**: every day works the whole body.
   - **Upper and lower**: days take turns, upper body, then lower body.
   - **Push, pull, legs**: days take turns, pushing, pulling, then legs.
   - **A circuit**: exercises one after another with little rest, for
     conditioning.
   - **Mobility and flexibility**: moving better, with mobility, balance and
     breathing.
4. Under **Days a week**, the usual number for that kind is chosen; tap
   another if you like.
5. Under **Anything to focus on?**, tap any of **Legs and glutes**, **Upper
   body**, **Core**, **Balance and stability**, **Posture** and
   **Conditioning**, or none. Tap one again to take it off.
6. Under **How long is a session?**, tap **30 min**, **45 min**, **60 min**,
   **75 min** or **90 min**. Then tap **Next**.
7. Under **Client**, tap **Choose a client…** and tap the client (type part
   of a name to find them). The **Name** fills in as *Avery's program*;
   change it if you like. Saved with no client chosen, it says *Choose a
   client.*
8. **What it's for** is chosen to suit the kind (**Muscle size** for upper and
   lower, say); change it if you like (**Strength**, **Power**, **Muscle
   size**, **Strength endurance**, **Fat loss and conditioning**, **General
   fitness** or **Mobility**). **The client's level** (**Beginner**,
   **Intermediate** or **Advanced**) is filled in from the programs you have
   made for them before, with Coach IQ's reason underneath: the level of the
   last one, or the next level up once they have been on programs at one
   level for 12 weeks without stepping back (*Coach IQ: 1 program with you,
   on beginner programs for 15 weeks without stepping back: time for
   intermediate.*). Change it if you know better. When the client has a 1RM
   (4.10) on a barbell back squat, flat bench press, deadlift or overhead
   press, with their body weight, the line also says what their lifts
   suggest, such as *Their 1RM back squat 1.26 × body weight (advanced).*
   (by the usual strength tables for women or men, from the gender in their
   details; with more than one lift, the lowest level counts). With no
   programs for them yet, the level starts there. For a client with no
   programs and no such 1RM it says *No programs for Jordan yet. What's their
   fitness level?*: choose one, as the program can't start without it. Then
   choose
   **Where they train**: one of your places from My equipment (3.7),
   starting on your place in Studio if you have one. If the client has a gym
   in Studio (their home gym, or a membership), it starts there instead and
   says *Jordan's gym in Studio.*, with anything the Primary Master set
   there. It is read from Studio each time, so a change there shows at once.
   **Runs for** is how many weeks the program is meant to last: it starts on
   *Your setting (6 weeks)*, your **New program every** (3.5); choose **1
   week** to **16 weeks** for this one. At a glance says the client needs a
   new program from the week before it ends (3.4). Add
   **Notes** if you want. **Back to the kind of program** goes back a step.
9. Tap **Start designing**. The program opens with its days already made, as
   many as you chose: **Upper A**, **Lower A**, **Upper B**, **Lower B** for
   upper and lower; **Push**, **Pull**, **Legs** for push, pull, legs;
   **Day A**, **Day B** … for full body and mobility; **Circuit A** … for a
   circuit.

Your programs are listed on the Programs page, newest change first, with who
each is for and when it was last changed. On a computer they sit two across.
Tap one to open it; the arrow **‹** at the top left, beside *Programs*, takes
you back. The page's heading, with
**New program**, stays at the top as you scroll. To change the client, name,
goal, level, place, focus, session length, how long it runs or notes later,
tap **Edit the details**: they open in a box. Under the program's name, the
second line says how long it runs and to when, such as *runs 6 weeks (your
setting), to Feb 7*, or once it is over *ran 8 weeks, ended Dec 20*. Tap **Save changes**, or **Cancel**. Closing it
with something changed asks *Discard what you've changed?* first.

**Using a program for another client.** A program that works for one client
can be the start of another's. Coach IQ copies it into their world, and the
first client's program stays as it is.

1. Open the program and tap **Use for another client**, at the top beside
   **Print for the client**.
2. A box opens, *Use Avery's strength for another client*. Choose the client
   in **Client**. The name follows them: *Avery's strength* becomes *Jordan's
   strength*. Change it if you like.
3. **The client's level** and **Where they train** start as a new program's
   would (from their earlier programs or lifts, and their gym in Studio), with
   Coach IQ's reason under them. Change either if you know better.
4. Tap **Next**. *What changes for Jordan* lists every change before anything
   is made: an exercise their level, place or limitations rule out becomes
   the nearest one in the library that suits them, such as *Push-up → Wall
   push-up*, with its day and why (*Day A · intermediate, above Jordan's level
   (beginner)*). A weight written for the first client is worked out again
   from the new client's own 1RM at the same reps, such as *Barbell back
   squat: 100 kg → 65 kg, 80% of Jordan's 1RM (80 kg) for 5 reps*. A
   percentage of the 1RM stays as it is.
5. What it couldn't do is in an amber note under the list, such as *Coach IQ:
   Box squat (Day A): Jordan has no 1RM for it, so Avery's 135 lb is left out.
   Test it, or set it after their first session.*
6. Tap **Make it for Jordan**. The new program opens, and a note says
   *Jordan's strength made for Jordan.* **Back** goes back to the first step;
   **Cancel** or the **×** leaves everything as it was.

**Finding a program.** Type in **Search by program or client** above the
list: part of the program's name or the client's. The **×** in the box clears
it. With nothing found it says *No program matches “…”.*

**Archiving a program.** Programs you no longer use can be archived. They
are kept, not deleted.

1. Tap the box with a lid at the top right of the program in the list
   (**Archive**).
2. A box asks *Archive “Next block”? It goes under Archived, where you can put
   it back.* Tap **Archive**, or **Keep it** to leave it.
3. A note says *Next block archived.*

**Several at once.** Tap **Pick several** above the list, then tick the
programs (or **All**). Tap **Archive** in the bar. It asks *Archive these
programs?*, with their names; tap **Archive 2** (with how many), or
**Cancel**. **Cancel** in the bar stops picking. Under **Archived**, the bar
puts them back the same way (**Put back**).

**When a client leaves your list.** A program for someone no longer on your
list (they moved to another trainer, say; an archived client still counts as
yours) stays in the list, marked *… is no longer on your list · read only*.
Open it to read or print it: it says *… is no longer on your list, so this
program can be read and printed but not changed.*, and nothing new of
theirs (their latest 1RMs or limitations) is read into it. Billy doesn't
offer it.

Once you have archived one, **Active** and **Archived** above the list switch
between your programs and the archived ones, with how many of each. To bring one back, tap **Archived**,
then **Put back** beside it; a note says *Next block is back on your list.*

**Deleting a program for good.** Only a program already archived can be
deleted, and only when nothing would be lost.

1. Tap **Archived** above the list.
2. Tap the bin beside the program (**Delete for good**).
3. It asks *Delete “Next block” for good?* Its days and exercises go with it,
   and it can't be put back; a copy already sent to the client in Messages
   stays with them. Tap **Delete for good**, or **Keep it** to leave it.
4. A note says *Next block deleted.*

A program a logged session uses (5.7) has no bin: it says *Kept: a logged
session uses it.*, because a logged session is changed against its program. It
stays archived.

#### 5.2 Adding exercises

**Edit and Done.** A day with exercises opens as a clean view: each
exercise with its sets, *Last time* and Coach IQ's next step, the drawing
folded under **What Day A works** (tap it to open), and **Log this
session** at the foot. To change the day, tap **Edit** at its top right.
**Details**, **Swap** and the bin come back under each exercise, the
buttons below (**Add an exercise**, **Add a warm-up**, **Add a
cool-down**), Coach IQ's **Could come next**, the day's pencil and bin, and
**Add a day** under it. Tap **Done** to go back to the clean view. A day
with no exercises yet opens ready to edit.

1. Under a day (in **Edit**), tap **Add an exercise**. A box opens: *Add an exercise to
   Day A*.
2. At the top is a yellow card headed **Coach IQ**, with two questions you
   can answer or leave. **What are we working on?** Tap the kind of training:
   **Strength** (lifts and resistance work), **Power** (jumps, throws,
   swings), **Cardio** (running, rowing, intervals), **Balance** or
   **Mobility** (stretches and breathing); tap it again to clear it. Under **Muscle groups**, tap any of **Chest**,
   **Shoulders**, **Back**, **Arms**, **Core** and **Legs**: that means the
   whole group, and its own muscles open underneath (*Legs: all of them, or
   tap to narrow*); tap some of them to narrow further, such as **glutes**.
   Tap the group again to close it. Coach IQ's suggestions below narrow to
   match (*Coach IQ suggests: Strength · hamstrings*, or *legs*), different movements
   first, each saying what it works, such as *Works the biceps.* The next
   step of something the client did in an earlier program comes first, and
   says so (*A step on from Goblet squat, from an earlier program.*), and so
   does the next step of a lift they have a 1RM for (4.10; *A step on from
   Goblet squat, which they have a 1RM for.*); the easier ones they have
   moved past come last. Stretches
   only come up when you choose **Mobility**. If
   nothing fits the place, the client's level and limitations, it says so:
   choose fewer muscles, or another kind of movement. **Ask Billy for
   ideas** closes the box and asks Billy, with what you chose. The next
   time you add an exercise to the same program, the card opens with the
   same answers (on this phone or computer), so you only change what's
   different.
3. **Which exercise?** Type any name you use for it: your own name, one of
   your own exercises, or the library's name, and tap it in the list. Before
   you type, the box lists what **Coach IQ suggests** for that day, with why;
   tap one of those instead if you like.
4. The box now shows the exercise: its name, its full name in the library,
   its **Level**, what it **Works** and what it **Needs**, and anything Coach
   IQ has to say about it for this client and place, with the same marks as
   in 5.4 (a red octagon to stop, an orange triangle to take care). To pick a
   different one, tap **Change exercise**.
5. Under **How it's done (all optional)**, Coach IQ's starting point is
   filled in, such as **1–3** sets of **8–12** with **3 min** rest. For an
   exercise that is held or carried, such as a plank or a farmer's carry, the
   reps are a time instead, such as **30–45 s** (**20–30 s** for a beginner). Change
   anything, or fill in more (5.3). **Coach IQ's starting point** puts its
   numbers back.
6. Tap **Add to Day A**. The page moves to the exercise on the day, with what
   you filled in, and lights it pale blue for a moment. If something can't be saved (a rest written oddly, say), the box stays
   open and says why in red.

**From a suggestion.** Under each day, **Could come next** lists exercises
Coach IQ suggests for what that day trains (*Could come next on an upper body
day*), one for each kind of movement the day doesn't have yet (a squat, a
hinge, a push, a row …), taking turns with what you chose to focus on (*A
focus of this program: core.*). Every one already fits the place's
equipment, the client's level and their limitations, and says where to
start, such as *Start with 1–3 × 8–12 · rest 90 s*. A line in orange says
what to make easier for the client. Tap **Add**: the same box opens at step
4, with that exercise and its starting point. When the day holds about as
much as your session length allows, it says so. To change what a day trains,
tap its pencil (**Edit Day A**) and choose under **What this day trains**,
then **Save changes**.

#### 5.3 Sets, reps and the rest

Only the exercise is needed. In the box, under **How it's done**, fill in
what you want:

| Box | For example | |
|---|---|---|
| **Sets** | 3 | Or a range, such as 1–3. |
| **Reps** | 8–12 | Or a time (30 s), or each side. |
| **Load** | 45 lb, or 75% | In your units (3.5), or a share of the client's 1RM. |
| **Rest** | 90 s, or 2 min | Between sets. |
| **Note** | A cue to remember | |

The rarer ones are folded under **More**: tap it to open it. Its line says
what is filled in, or *Effort, tempo, how the sets go: not given*.

| Box | For example | |
|---|---|---|
| **Effort** | 2 in reserve | Or RPE 7. |
| **Tempo** | 3-1-1-0 | Down, pause, up, pause. |

Closing the box with something changed (the **×**, **Cancel**, or Escape on a
keyboard) asks *Discard what you've changed?* first.

What you filled in shows under the exercise on the day, such as *3 × 10 · 45
lb · tempo 3-1-1-0 · rest 2 min*; an exercise with nothing filled in says *No
sets or reps yet.*

Sets and reps start at 1: a number below that is refused, with *Sets start
at 1. Write a number, or a range such as 3–4.* or *Reps start at 1. Write a
number, a range such as 8–12, or a list such as 12, 10, 8.* A tempo written
with three numbers, such as *3-1-1*, is read as having no pause at the top
and saved as four: *3-1-1-0*.

**A load from their 1RM.** When the client has a 1RM for the exercise in
their Fitness tests (4.10), the Load box says so under it, such as *Or a
share of Avery's 1RM, 253 lb (Oct 18, 2026), such as 75%.* Write the load
as a percentage, such as **75%** (or *75% 1RM*), and the box works out the
weight as you type: *75% of their 1RM is about 190 lb.* On the day it shows
as *4 × 5 · 75% (190 lb)*, rounded to what a gym has (5 lb or 2.5 kg), and
in a program sent in a message; the printed program (5.6) shows the client
just the weight, *190 lb*. When
the client's 1RM changes, the weight changes with it; a copy already sent
stays as it was. The latest 1RM for that exercise is the one used.

If a percentage can't come to a weight, the box says so in orange as you
type, with a triangle: when the client has no 1RM for the exercise (*Avery
has no 1RM for this exercise. Add one in their Fitness tests, or write the
weight.*), for one of your own exercises (*A 1RM is only kept for exercises
from the library. Write the weight.*), for more than 100% (*More than their
1RM, the most they can lift once: about 280 lb.*), for next to nothing, or
for one it can't read, such as *75-80%* (*Write one share of their 1RM, such
as 75%, or the weight.*). A percentage with no weight prints as just the
percentage, which a client can't use, so under **Print for the client** the
program says how many loads are like that.

**To change an exercise already on a day**, tap its name or **Details** under
it. The same box opens, headed **Change the exercise**, with what it has; change anything, or tap **Change
exercise** to put another in its place, then tap **Save**.

#### 5.4 What Coach IQ says

Coach IQ checks the whole program every time you change it. At the top,
**Coach IQ's check** counts what it found; each point then shows where it
applies, under the exercise or the day, with where it comes from in
brackets. Under an exercise with more than one, the most serious shows and
**1 more** (or **2 more**…) opens the rest; **Show fewer** folds them again.
A suggestion that needs equipment nobody has said the place has says so,
such as *Check “Trainability Downtown” has resistance bands.*

| Mark | Means | For example |
|---|---|---|
| Red octagon | Stop: swap it | An exercise needing equipment the place doesn't have, or one the client's limitations say to avoid |
| Orange triangle | Take care | Something to make easier for the client, or above their level; a load from a 1RM they haven't got for that exercise (or one of your own exercises, which has no 1RM), more than 100% of it or next to nothing, a percentage it can't work out (such as *75-80%* or *~75%*: write one, such as 75%), or more reps than can be done at it (the top of a range counts, and *12 each side* is 12) |
| Grey circle | A note | Reps or rest outside the usual range for the goal, too many sets for one session (over 25 in an hour or less, more in a longer one: 38 in 90 minutes), a day that takes more than 5 minutes over its session's length (*Upper A: about 72 minutes planned, over its 60-minute session.*), a tempo written oddly, a step back from something the client did in an earlier program or has a 1RM for, a loaded compound lift with no warm-up set in its note (*Bent-over barbell row: a loaded compound lift. Start it with a warm-up set: 8–10 easy reps at about half the working weight.*) |

They are guidance: your word wins. If one is wrong, it shows where Coach IQ
needs fixing; tell the Primary Master.

**Coach IQ learns your way.** It notices what you do with exercises, and
leans its suggestions, and the programs it makes (5.1), towards the ones you
use:

- An exercise in more of your programs, recent ones most, comes up sooner,
  and so do other ways of doing it (another deadlift, say). Its reason then
  ends *You often use it (in 4 of your programs).*
- One you add yourself, or swap in, comes up sooner: *You have chosen it
  before.*
- One you take out, or swap away, comes up later; above all one Coach IQ put
  in a program it made and you took out.
- Your usual rest between sets, from the rests you write yourself, is used
  in the programs it makes, once you have written five for that kind of
  program (strength, muscle size and so on). Until then it uses the rest the
  principles give.

It works only from your own programs: each trainer's way is their own.

**Keeping it fresh.** For a client with programs or logged sessions behind
them, Coach IQ also leans towards what they haven't done: a new way to do an
exercise they know (*New for Avery: another way to do a squat they know.*),
one they haven't done in eight weeks or more (*Avery hasn't done it in 10
weeks.*), and, a little, something new altogether (*New for Avery.*); and a
little away from what was in their last program.

**Swap**, under an exercise, lists exercises that could stand in for it,
already fitting the place, the level and the limitations. Tap **Use it**.

**Ask Billy about it**, at the top, and **Ask Billy about** a day, open
Billy's panel with the question asked. He reads the program, its check and
the suggestions, and talks it through; he changes nothing himself.

If a client's gym in Studio has changed since their program was made for
one of Studio's places, opening the program says so (*Jordan's gym in Studio
is Trainability Eastgate; this program is for Trainability Northside.*). Tap
**Use Trainability Eastgate** to move it there, or leave it as it is. A place
of your own, such as a client's home, is never questioned.

#### 5.5 Days, order and supersets

- **One day at a time.** A program with more than one day shows its days as
  tabs in a band above them (**Upper A**, **Lower A**, **Upper B** …); tap one
  to see that day. On a phone, slide the band sideways to reach the rest. A
  tab with a number has that many points to stop at or take care with (5.4).
  The day you were on stays picked while you go to other pages.
- **Add a day**, at the bottom, adds the next day in the program's turn:
  Upper C after Lower B, Day D after Day C, and shows it.
- Beside a day's name: the two arrows (**Change the order of the days**) open
  **Order of the days**, where you drag a day by its grip (the dots on its
  left) to move it, then tap **Done**; each change is saved as you make it.
  The pencil (**Edit Day A**) opens a box for its **Name**, what it trains,
  **How long is this session?**, **More work for (optional)** and **A note
  for the day (optional)**; tap **Save changes**. The bin takes it out with
  its exercises. A day
  with exercises asks first: *Take Day A out of the program? Its 5 exercises
  go with it.* Tap **Take it out**, or **Keep it**.
- To move an exercise, drag it by its grip (the dots on its left) up or
  down the day and let go. On a keyboard, tap the grip and press the up or
  down arrow. The bin takes it out, after asking: *Take Goblet squat out of Day A? Its sets,
  reps, load and note go with it.*
- **A superset or a giant set**: in its box (**Details**), tick **Done
  together with the exercise above (a superset; three or more together are a
  giant set)**. (A day's first exercise has nothing above it, so it has no
  tick box.) They then share a number, such as **2a** and **2b**, and the
  first is headed *Superset · 2 together, little rest between* (or *Giant set*
  for three or more).
- **A drop set or a pyramid**: in its box, open **More** and choose **How the sets go**:
  **Straight sets** (the same each set), **Drop set** (to failure, then about
  20–30% lighter at once and on to failure again; choose how many **Drops**,
  1 to 3), **Pyramid, going up** (heavier each set with fewer reps),
  **Pyramid, coming down** (lighter, more reps) or **Double pyramid** (up,
  then down). For a pyramid, write each set's reps in **Reps**, in order, such
  as *12, 10, 8, 6*. The day shows it after the rest, such as *3 × 10 · drop
  set, 2 drops*, and the printed program in a **How** column, with a line
  under the day saying what a drop set and a pyramid are.
- Coach IQ says when a drop set or a giant set is in a beginner's program
  (they suit intermediate to advanced lifters: a pyramid or a superset
  first), when a muscle gets more than two drop sets or giant-set exercises a
  week, and when a pyramid's reps aren't written set by set or run the wrong
  way.

**Warm-up and cool-down.** A program made from the questions (5.1) has a
**Warm-up** box above each day's exercises and a **Cool-down** box below
them, apart from the numbered exercises, such as *Marching in place, 1 × 5
min*. Tap an exercise in them to change its sets, reps or note; **Swap**, the
grip and the bin work as for any exercise. **Add to the warm-up** (or **Add
to the cool-down**) opens the **Add an exercise** box, where Coach IQ suggests
what fits that part of the day, such as *Open book (thoracic rotation): Moves
the upper back and chest, which the day works.*, with a dose of its own (a
few minutes, 8–10 moves, or a 30-second hold). On a day without them, **Add a
warm-up** and **Add a cool-down** sit beside **Add an exercise**. They count
towards the session's length, as everything does: under the day's name,
*60-minute session · about 55 min planned* is the whole day, timed as in 5.1.
Coach IQ checks them only for the place, the client's level and their
limitations.

**What a day works.** Under a day's name, a drawing of a body, from the
front and from the back, colors the muscles that day's exercises work, from
faint to strong (the muscles it doesn't work are only outlined): the stronger
the color, the more exercises work it. In light mode the strongest is the
darkest; in dark mode, the brightest. Beside it,
**Exercises this day, by muscle** lists each one with its count, the most
first. Each number is how many of the day's exercises work that muscle: 1
for each where it is a primary muscle (what the exercise is chosen for and
mostly works) and ½ for each where it is a secondary one (what helps or
steadies the movement), as Coach IQ's library has them, whatever its sets.
So *Glutes 2.5* is two exercises with the glutes as a primary muscle and one
with them as a secondary one. The same words are
under the list on screen. The shades are on one scale across the whole
program, so a lighter day looks fainter. The pelvic floor is in the list but
not drawn. A day with no exercises has no
drawing.

**Adding an exercise from the drawing.** In **Edit**, tap a muscle on the drawing, or a
line in the list beside it, to add an exercise for it: the **Add an
exercise** box opens with Coach IQ already narrowed to that muscle (its
group chosen and the muscle picked), such as *Coach IQ suggests: hamstrings*,
and its suggestions below. Any muscle on the drawing can be tapped, worked
that day or not, which helps when one is missing.

**Sending it to the client.** Tap **Send to Avery** at the top of the
program. Their conversation in Messages opens with the program already
attached (7.3); write a few words if you like and tap send. If a day has no
exercises, or Coach IQ has a point to stop at, it asks first, such as *Send
“Next block” as it is? Day B has no exercises.*: tap **Send it** to go on, or
**Not yet** to stay on the program. A client kept only in Coach reads it on
their own page in Coach (5.8), where they also see the program itself.

#### 5.6 Printing it for the client

1. Tap **Print for the client**, at the top of the program. It opens in a
   box over the program, as it will print.
2. The page is written for the client. It shows the program's name, who it
   is for and the date, *Your trainer:* and your name, then each day's
   exercises in your names for them, with whatever you filled in, in your
   units. A load from their 1RM is just the weight to lift, such as *190 lb*.
   A day with no exercises is left out. A day's warm-up is one line above
   its exercises and its cool-down one line below, such as *Warm-up:
   Marching in place, 1 × 5 min; Cat-cow, 1 × 8–10*. Under each day is its body drawing
   and muscle list (5.5), in color, with plainer words under it: *1 where
   it does most of the work, ½ where it helps. The stronger the color, the
   more it works.* Coach IQ's check is not on it.
3. Tap **Save as PDF or print**, and print it or save it as a PDF. Only the
   program prints, not the box around it. **Send to Avery** beside it sends
   it in a message instead (7.3).

A program sent in a message (7.3) opens the same way, with the drawing; one
sent before the drawing came to Coach (version 1.0.81) has none, since its
copy didn't keep the muscles.

#### 5.7 Logging a session

After a session, write down how it went: what was done, and, where you
like, each set as it went, what was changed, any pain, how the client came
in and how hard the session was. Only the ticks are needed; everything else
is optional. Every trainer of the client sees it, with
who logged it. Only the trainer who logged a session can change or delete
it.

1. Open the program (5.1) and find the day you trained.
2. At the foot of the day, tap **Log this session**. The **Log Day A** box
   opens. (From the **Programs** list it is quicker: tap **Log a session**
   on the program's row. A program with one day opens that day's box
   straight away; with more, **Which day was it?** asks first: tap the day.
   Each row also says when the program was last logged, such as *Last
   logged Dec 22 · Day A*, or *Not logged yet*; when it was last changed is
   on the program itself, under its details.) **Day of the session** starts on today; change it if it was
   another day. Under it, **Started** and **Finished** are the times of the
   session. With both, it says how long it took beside the plan, such as *Took 64 min ·
   the plan is about 60 min*.
3. **How Avery came in** is folded: tap it to open it, then tap 1 to 5 for
   **Sleep** (1 poor, 5 great), **Energy** (1 low, 5 high), **Soreness** (1
   none, 5 very sore) and **Stress** (1 low, 5 high). Tap a number again to
   take it off. Folded, its line shows what you tapped.
4. Each exercise starts ticked, done as planned, with its number from the
   program before its name and the plan under it, such as *As planned: 3 × 8
   at 135 lb*. Where it was logged before, the line under that says what
   was done last time, such as *Last time, Dec 22: 3 × 10 at 45 lb*. For an
   exercise that wasn't done, tap the tick to take it off; it shows *Not
   done*.
   - Exercises done together have a blue line down their side and share a
     number (**3a**, **3b**), with a line above them such as *3a and 3b:
     done together, one after the other, then 90 s rest*.
5. To write what was actually done, tap the exercise's name. It opens set
   by set, each filled in from the plan: change any set's **reps** or
   weight, tap **Another set** for one more, or the **X** to take one off.
   An exercise written as a time (such as *30–45 s*) asks for each set's
   seconds, and one written as a distance (such as *500 m*) its distance.
   A box left empty shows last time's number for that set in grey; it is
   only a reminder, and isn't saved unless you type it.
   - **A warm-up set** adds a light set at the top, marked *Warm-up*, at
     about half the weight; it is kept but never counted.
   - The warning sign beside a set marks that the **form broke down** on
     it. Tap it again to take it off.
   - On a lift with a bar that takes plates (a barbell, a trap bar, a Smith
     machine or a landmine), the **lb** (or **kg**) in a set's weight box is a
     button with a small plate on it. Tap it for **Plates**, below.
6. Under each exercise:
   - **Something was changed**: tap what (**Swapped for another**, **Made
     easier**, **Made harder**, **Less range**, **Different tempo** or
     **Different equipment**) and **Why?** (**Pain**, **Too hard**, **Too
     easy**, **Equipment busy**, **Not at this place** or **Short on
     time**). For a swap, an easier or a harder version, choose the
     exercise that was done: the library's easier or harder versions are
     offered, or write its name in the box and tap it. *Done instead:* shows
     it, with **Choose another**. **Nothing was changed** takes it all off.
   - **Pain**: tap **Where did it hurt?** (one or more, such as **Knees**)
     and **How bad, 1 to 10?**. **No pain** takes it off.
   - **Add a note** for anything worth remembering, such as how a knee felt.
   - **Check with Billy** films a set and has Billy check the form (6.4).
7. **How it went**: **How hard was the whole session?** from 1 (very easy)
   to 10 (as hard as it gets), and **For Avery, the session was** **Too
   easy**, **About right** or **Too hard**. Add a **Note on the session** if
   you like.
8. Tap **Save the session**. It says *Saving…*, then *Day A logged.*
   **Cancel** (or the **×**, or Escape) leaves without saving; with
   something changed it asks *Discard what you've changed?* first.

**Plates.** Works out the plates for a weight, or the weight of the plates
you load:

1. Tap the **lb** in a set's weight box. **Plates** opens with the
   exercise and the set at the top, such as *Back squat · set 3*.
2. Under **The bar**, tap the bar you're using: **45 lb**, **35 lb**,
   **15 lb** or **No bar** (in kg, **20 kg**, **15 kg**, **7 kg**). The phone
   remembers it.
3. Either type the weight in **Or type the weight you want**, and it shows
   the plates for each side, such as *Each side: 45 + 25*; or tap the
   plates under **Plates on each side** and the total adds up. Each tap
   puts one plate on each side, and a small number shows how many are on.
   Hold a plate to take one off; **Clear** takes them all off.
   - The plates are 55, 45, 35, 25, 15, 10, 5, 2.5 and 1 lb, each with the kg
     plate gyms have under it (25, 20, 15, 10, 7.5, 5, 2.5, 1.25 and 0.5 kg).
   - Typed, it uses the fewest plates, and the usual ones (45, 25, 10, 5,
     2.5, 1) where it can. A weight the plates can't make says so, such as
     *46 lb can't be made with these plates: 45 lb is the nearest under
     it.*, and shows the nearest.
4. The total is at the top, such as **185 lb**, with the kg under it and how
   much is on each side. Tap **lb** or **kg** at the top right to work in
   the other.
5. Tap **Use 185 lb for set 3** to put it in the set, or **Cancel**.

**Resting between sets.** At the foot of the box, above **Save the session**,
is the rest bar (not when changing a session already saved):

1. Tap **0:30**, **1:00**, **1:30**, **2:00** or **3:00** to start a rest.
   The one with a ring around it is the program's rest for the exercise you
   last wrote in (or the nearest of the five to it).
2. The bar turns blue and counts down, with what comes next, such as
   *Rest · next: 3a, set 3*. **+15 s** adds 15 seconds; **Skip** stops it.
   While it counts, the screen stays on.
3. At 0:00 it chimes, and goes back to the five. The **bell** at the start
   of the bar turns the chime on (blue) or off (crossed out); the phone
   remembers it. Some phones don't sound it with the ring switch on silent.

**If the phone closes before you save.** What you type is kept on the
phone as you type it (it says *Kept on this phone as you type, until you
save it. Not saved within a day, it's forgotten.*), so a reload, a call or
a closed app loses nothing:

1. Open the same day's log again (**Log this session**).
2. At the top it says *You were logging Avery's Day A*, when you started
   and what you had written, such as *Started at 9:42 AM on this phone and
   not saved: 3 of 6 exercises written, and a note about pain.*
3. Tap **Carry on with Day A** to have it all back, or **Start again** to
   forget it.

It is kept only on that phone, for a day. Saving, **Discard** and logging
out forget it, since it can hold pain and notes on a shared phone.

**What it is used for.**

- In the program, under each exercise, the last time it was logged, such
  as *Last time (Oct 19): 3 × 8 at 135 lb*. What was changed and any pain
  show beside it.
- **Next time.** Under *Last time*, Coach IQ says what it would do next,
  with why. It never changes the program by itself; you choose:
  1. Read the line, such as *Next time: 140 lb. Every set reached 12 at
     135 lb: go up to 140 lb, starting again at 6 reps.*
  2. Tap **Use it** to put it in the program. It says *Smith machine squat:
     changed for next time.* and the line goes, since the plan has moved on.
  3. Or tap **Not now** to leave it. It stays hidden while Coach is open,
     and the next session logged brings a fresh one.

  What it says, and when:
  - **Going up**: every working set reached the top of the reps at the
    planned weight. About 2.5% more (at least 5 lb or 2.5 kg). For strength
    and power it works it out from the client's estimated 1RM, never more
    than about 10% at once.
  - **More reps or seconds**, then **the harder version**: for an exercise
    without a weight, 2 more reps a set or about 5 s more, until a harder
    version is ready (*try the harder version, Decline push-up*). **Use it**
    swaps it in.
  - **The same again**: reps were missed, the form broke down, or something
    was changed last time.
  - **Dropping back**: reps missed 3 sessions running at the same weight
    (about 5% lighter), or more than two weeks away (about 10% lighter, *Last
    done 4 weeks ago*).
  - **A stall**: the same weight and reps 3 sessions running. It suggests
    another rep scheme, or **Swap** for a variation.
  - It says nothing for a distance, or once you have changed the exercise
    since that session.
- **Pain.** Any pain holds the exercise where it is. Pain of 4 or more, or
  pain two sessions running, shows a red box: *Avery rated the pain 5 out
  of 10. Check with them before the next session, and refer them on if it
  keeps coming.* To keep it in their limitations:
  1. Tap **Add to limitations**.
  2. The box *Add to Avery's limitations?* shows what will be added, such as
     *Pain in the knees during Single-leg glute bridge, 5 out of 10 (Dec 2)*.
  3. Tap **Add it** (or **Cancel**). It says *Limitation added.* Coach IQ
     then points out exercises that load those joints, and the red box says
     *It is in their limitations.* Delete it from the client's **Limitations**
     (4.7) once it has settled.
- **The same swap.** When an exercise was swapped for the same other one
  the last 2 or 3 times, it says *Swapped for Goblet squat the last 2 times.
  Put it in the program?* Tap **Use Goblet squat** to make the swap for good.
- **A lighter week.** When the last three sessions each felt harder than
  the one before, the client came in tired or sore, and no lift went up, a
  note above the days says so: *A lighter week could help: about 40% fewer
  sets at the same weights.* Change the sets yourself if you agree.
- **The next block.** When two or more of the program's main lifts (the
  ones the client has lifted a weight on), and more than half of them, have
  stalled (the same weight for three sessions), a yellow note above the days
  says so, such as *Coach IQ: Back squat, Bench press and Row have stalled:
  the same for three sessions. Time for the next block.*
  1. Tap **Start the next block**.
  2. Read what it will make, such as *A new program, Avery's strength,
     block 2, made from this one: the main lifts (…) at 3–5 reps, heavier,
     their weights worked out from Avery's estimated 1RMs.* It changes only
     the reps and the weights. A block of 6–8 is followed by a heavier one
     of 3–5, and the other way round.
  3. Tap **Make it**. The new program opens, and *Avery's strength, block 2
     made.* shows at the foot of the screen. Check it before sending it.
  4. The old program stays on your list until you archive it.
  Tap **Not now** to leave the note until something new is logged.
- **How long a day takes.** When a day ran 10 minutes or more longer (or
  shorter) than planned the last 3 times it was logged with a start and an
  end, a line under the day's name says so, such as *Coach IQ: Day A has
  taken Avery about 80 minutes the last 3 times, not the 60 planned. Or make
  it fit: take an exercise out, or shorten the rests.* Tap **Use 75 min** to
  make it a 75-minute session, or **Not now**.
- An exercise swapped for another counts for the one that was done: its
  last time, its chart and any new 1RM are under that exercise.
- A set of 10 reps or fewer (never a warm-up set) that beats the client's best 1RM for a lift
  from the library becomes a new estimated 1RM in their **Fitness tests**
  (4.10), with the note *From the session on* and its date. If the session
  is changed or deleted, that 1RM goes with it.
- Billy can read the client's sessions when you ask him how they are doing
  (chapter 6).

**Seeing them.** On the client's page, the **Programs** tab (4.3) lists
**Logged sessions** under the programs, newest first: the day, the program
and day, how many exercises were done (such as *3 of 3 done*), how hard it
was (such as *effort 8/10*), *pain* if anything hurt, and who logged it.
Tap one to see each exercise as it went, what was changed, any pain, the
notes, and **Came in**, **Effort**, **For them** and **Took**. Yours
have **Change** (the same box) and the bin: *Delete this session?*, then
**Delete** or **Keep it**. With none it says *None logged yet. Open a
program and tap Log this session under a day.*

**From Studio sessions.** For a client you train in Studio, the numbers
you write down on their Studio sessions come into Coach too. They are
Studio's: Coach shows them but never changes them or keeps a copy.

- In **Logged sessions**, each Studio session is listed by its day, such
  as *2 exercises · from sessions*. Tap it to see each exercise, set by
  set, in your units, and *Written down on their Studio session. Read only
  here.* It has no **Change** or bin: change it in Studio.
- In the program, *Last time* says so, such as *Last time (Dec 1, from
  sessions): 3 × 8 at 135 lb*, and Coach IQ's **Next time** goes on those
  sets. A Studio session has no pain, effort or changes, so it goes on the
  reps and the weight only, and only when it was done at the weight the
  program has now.
- A set of 10 reps or fewer that beats the client's best 1RM for a lift
  is used for a load written as a share of the 1RM. The exercise box then
  says so, such as *Or a share of Avery's 1RM, 170 lb (from sessions, Dec
  1, 2026), such as 75%.* It isn't added to their **Fitness tests**.
- An exercise typed by name in Studio is matched to the library when the
  name is the library's (or one of your own names for it). One that can't
  be matched shows in the list, but not in the charts or *Last time*.
- If the session was logged in Coach too, Coach's own log counts for *Last
  time* and **Next time**.
- If Studio can't be reached, the list says *The numbers from their Studio
  sessions couldn't be read just now.*

**Progress.** At the top of the client's **Programs** tab, the
**Progress** card shows how they are getting on towards the goal of their
newest program. What it shows depends on the goal:

- **Strength and power**: **Estimated 1RM**. Tap a lift to see its chart
  and how far it has come, such as *219 lb → 253 lb: up 15% in 5 weeks.*
- **Muscle size**: **Hard sets a week** for each muscle over the last 4
  weeks, with a bar. 10 to 20 a week is in blue; fewer or more is in
  yellow, such as *6 sets a week, under 10*. The lifts' estimated 1RMs
  follow.
- **Fat loss and conditioning**: **Session load** (each session's effort
  times its minutes, added up for the week), then **Weight** and **Waist**
  from **Measurements**, such as *198 lb → 189.5 lb: down 8.5 lb over 8
  weeks.*
- **General fitness, strength endurance and mobility**: **Sessions**, such
  as *2 sessions a week over the last 4 weeks (8 logged).*, then the lifts.

The same in one line is under the program's name in the designer. The
client sees the same card, **Your progress**, on their own page (5.8).

**Seeing a lift's heaviest sets.** With two sessions or more, tap **Show
each lift's heaviest set** above the list. Tap a lift (such as **Barbell back squat**) to
chart its heaviest set in each session it was logged in, in your units,
with the whole change under it, such as *Since Oct 17: +10 lb over 2
weeks*. Only lifts logged with a weight on two days or more are there; with
none it says *A chart needs a lift logged with a weight on two days or
more.* Tap **Hide the heaviest sets** to put it away.

#### 5.8 Your client's own page

A client kept in Coach (a Coach account's clients) has a page of their own
at **trainabilitycoach.com/me**. On it they see the programs you have
designed for them and log the sessions they train on their own, in the
same box you use (5.7). A client a Trainability trainer keeps in Studio
uses Studio's own page instead.

**What they see.** *Hi Avery*, then *Your program from Casey Lane. Log a
session when you train on your own, and Casey sees how it went.* Then
**Your progress**, the same card you see on their **Programs** tab (5.7),
once there is something to show. Then each program, a day at a time (a button for each day), with its exercises as
you wrote them, the warm-up and cool-down, and *Last time* under each
exercise. Coach IQ's notes, *Next time* and your own workings are never on
it, nor the notes you write on a session you log for them: those stay
yours. A program with no exercises in it yet isn't shown. With no program
yet it says *Casey Lane hasn't given you a program here yet.* Under the
programs, **Your sessions** lists every session logged, yours and theirs,
with who logged it: the newest 30, then **Show all** for the rest.

**How to do it.** Under an exercise there may be a link, **How to do it**.
Tapping it opens a box with the exercise's name and today's sets and reps, your
note on it first (*From Casey: Use the grey chair by the window.*), then *How
to do it* in three or four numbered steps, *What you should feel*, and *Stop
and tell Casey if*, such as *Your knees hurt (a sharp pain, not just effort).*
At the foot: *Coach IQ's words, checked by Trainability. Not sure? Ask Casey
before you try it.* **Got it** closes it. The link is there only once the
Primary Master has approved the words for that kind of exercise (3.9), so some
exercises have none yet.

**Their Oura ring.** Under that, **Your Oura ring**: what Coach will read
and who sees it, then **Connect Oura**, which takes them to Oura to sign in
and agree, and back. Once it is connected they see their own readiness and
workouts, and **Disconnect Oura**. See 4.11.

**The first time.** The first time they open it, a box says *Welcome to
your page*: what each part is for (**Your program**, **Log this session**,
**Messages**, **Your sessions**). **Got it** closes it, and it isn't shown
again.

**At the top of their page** are **Messages** (7.4), with a number when you
have written something they haven't read, and their initials. Tapping
their initials opens their menu: their name and email, then
**Notifications** (where this server sends them), **Face ID or
fingerprint** (where their device can), **Add to Home Screen** (where their
phone offers it), **Switch to …** for anybody else using the same email, and
**Log out**.

If their phone loses its connection, a yellow bar says *No connection. A
session logged or a message sent won't go through until it's back.* It goes
by itself when the connection is back. If Coach can't be reached when they
open the page, it says *Can't reach Coach* with **Try again**, rather than
asking them to sign in again.

**How a client signs in.** No password: a six-digit code.

1. They open **trainabilitycoach.com/me** (or tap **My page in Coach** on
   the sign-in screen, 2.1). It says *Your programs and sessions with your
   trainer.* and *Clients sign in with a six-digit code, not a password.*
2. They type the email address you have for them (4.6) in **Your email**
   and tap **Email me a code** or **Text me a code**. A text goes to the phone you have for
   them, or by email if there isn't one.
3. It says *Enter your code* and *If avery@example.com belongs to a client
   here, a six-digit code is on its way … It lasts ten minutes.* The words
   are the same for an address nobody has, so a stranger can't find out who
   is a client.
4. They type the code and tap **Sign in**. **Send another code** sends a
   fresh one, and says *Another code is on its way. Only the newest one
   works.* **Use a different email** goes back. Already have a code? **I
   have a code** on the first screen.

They stay signed in on that device for 90 days from their last visit.
**Log out** is in their menu. If two of your clients (or a client of yours
and of another trainer) share an email address, it says *Which one are
you?* and *More than one of our clients uses this email.*, with each name
and its trainer (*With Casey Lane*). Once in, **Switch to …** in their menu
changes to the other.

**Face ID or a fingerprint.** After signing in with a code, a phone or
computer that can check a face or finger asks once: *Skip the code next
time?* **Set it up** asks the device to check them; then it says *You're
set up*. **Not now** leaves it for their menu. Next time, the sign-in page
has **Use Face ID or fingerprint** above the email. To add or remove a
device later, they tap **Face ID or fingerprint** in their menu: it lists
their devices, with a bin to remove each, and **Set up this device**. More
than ten minutes after their code, it sends a new code first (**Send me a
code**).

**Notifications.** In their menu, **Notifications** turns them on or off
for that phone or computer: **Messages from your trainer** and **A new
program**. On an iPhone, their page must be on the Home Screen first;
**Add to Home Screen** in their menu shows how.

If a code is wrong, it says so: *That code doesn't match. Check it and try
again.* After five wrong tries, *Too many wrong codes. Ask for another.*
An old code says *That code is no longer valid. Ask for another.* Asking
for too many codes says *Too many codes asked for. Wait a few minutes and
try again.*

Archiving a client (4.5) signs them out of their page.

If their session ends while they are on the page (they signed out on
another device, or you archived them), the next thing they tap takes them
back to signing in.

**When they log a session.**

1. They tap **Log this session** under a day. The box is the one you use
   (5.7), with their words: *How you came in* and *For you, the session
   was*.
2. They tap **Save the session**. It says *Day A logged.*
   What they type is kept on their phone until they save, for a day; if
   the page closes first, opening the day again offers **Carry on with Day
   A** (5.7).
3. On their page it shows under **Your sessions**, *logged by you*, with a
   bin to delete it (*Delete this session?*, then **Delete** or **Keep
   it**). They can't change or delete one you logged.

On your side:

- On the client's **Programs** tab (4.3), it is in **Logged sessions**,
  *logged by Avery on their page*. You can open it but not change or
  delete it: *Avery Stone logged this one, so only they can change it.*
- In the program, *Last time* says who logged it, such as *Last time (Dec
  3, logged by Avery): 3 × 10 at 30 lb*. Coach IQ's *Next time* uses it
  like any other session.
- **Pain.** If they log pain of 4 or more out of 10, or pain on the same
  exercise two sessions running, you get a notification (3.5): *Avery
  Stone: pain during Arnold press*, with how bad and where, and *Check
  with them before the next session.* The program shows the same red box
  as for a session you log (5.7).

<div style="page-break-after: always;"></div>

### 6. Asking Billy

Billy is the assistant you may know from Studio. In Coach he can tell you
about the clients on your list, how they are progressing, and he can read a photo or a PDF you give him
— a client's food log, a form they filled in, a program — and answer
questions about it.

If he isn't the first row in Messages, Billy has not been set up for your
business yet.

#### 6.1 Opening Billy

1. Tap **Messages** on the bar at the bottom (the speech bubble).
2. Billy is the first row, with his face: **Billy**, *Automated assistant ·
   24/7*. Tap it.
3. His conversation opens. At the top, beside his face, it says *Billy is an
   automated assistant. He can tell you about your clients, read a photo or a
   PDF you send him, and check a lift from a video, 24 hours a day, 7 days a
   week.* At the bottom is a box that says **Ask Billy…**, with the film
   button, the paperclip and **Send** under it.

On a computer, his conversation opens beside your messages, and his row
stays shaded while it is open. On a phone, tap the arrow **‹** at the top
left to go back to your messages. Going back keeps the conversation: open
him again and it is all still there. While he is looking, his row says
*Looking…*; once he has answered, it says *His answer is still here*, with a
small blue dot on his face.

When you ask him from a program (**Ask Billy about it** in Coach IQ, 5.4), his panel
opens under the bar at the top instead, over the page, with everything else
grey and blurred behind him. Tap **X** in its corner, anywhere on the grey
screen, or press Esc, to put it away; the conversation is the same one as in
Messages.

#### 6.2 Asking a question

1. Tap the **Ask Billy…** box and type your question, such as *When did
   Avery last train?* or *Which of my clients have nothing booked?*
2. Tap **Send**, or press Enter. (Shift and Enter starts a new line.)
3. While he works it out, the button says *Asking…* and the panel says
   **Billy is looking…** His answer then appears under your question.

You can carry on asking: the box now says **Ask something else…**, and he
remembers what was said earlier in the same conversation, so *What about
Jordan?* works after a question about Avery. Leave the box empty for a while
and his face turns puzzled, wondering what you will ask.

**When an answer didn't help.** Under each answer, tap **This didn't help**.
It says *Noted — thank you*. Your question is kept, so whoever looks after
Billy can see where he fell short; nothing else is changed.

#### 6.3 Giving Billy a photo or a PDF

1. Tap the **paper clip** beside **Send**, under the **Ask Billy…** box.
2. Choose a photo or a PDF. On a phone you can take a photo there and then.
3. It appears above the box with its name. To take it off again, tap the
   **×** beside it.
4. The box now says **What should Billy look for?** Type what you want to
   know about it, such as *How much protein is in this day?*, and tap
   **Send**. If you type nothing, Billy is asked to have a
   look at it.

Billy reads JPEG, PNG, GIF and WebP photos, and PDFs up to 15 MB. A large
photo is made smaller before it is sent, which does not stop him reading it.

#### 6.4 Checking a lift from a video

Film one set and Billy checks the form. The phone watches the video and
measures each rep: how long down and up, how deep, how far the trunk leans,
and whether the knees or hips go sideways. It makes stills of the turning
points with the body's lines drawn on them, and Billy reads those and the
numbers. He says what was good and what to fix, with the rep and a cue to
say.

**The video never leaves the phone.** Only the stills, the numbers and
Billy's notes are kept, on the client's Timeline (4.3).

Billy checks squats, lunges, hinges (deadlift, RDL, swing), push-ups and
bench presses, overhead presses, rows, and pull-ups or pulldowns.

**How to film it.** Tapping the film button (or **Check with Billy**) first
opens **How to film it**. A moving picture shows the phone on a stand at
hip height, about 3 m (10 ft) from someone squatting, and beside it what
the phone's screen should show: the whole body, *Head to feet*. Tap **Side
on** or **Front on** to see each. Under it are the tips:

- **Keep the phone still, at hip height.** Lean it on something or use a
  stand. Don't zoom, pan or follow them.
- **About 3 m (10 ft) away, the whole body in the frame.** Head to feet in
  every rep, with a little room above and below. For a lunge, the whole
  stride.
- **Film one set, start to finish.** Start before the first rep and stop
  after the last. 3 to 8 reps is plenty; up to a minute and a half.
- **Normal speed.** Not slow motion or time-lapse: Billy times each rep.
- **Light on them.** Not a bright window behind them: a dark outline hides
  the joints.
- **Fitted clothes, if they can.** Baggy clothes hide the knees and hips.
- **Only them in the frame.** Nobody walking behind, and a plain background
  helps.
- **Ask them first.**

**Side on** shows depth, lean and the bar's path; a hinge, a row or a
push-up needs side on. **Front on** shows the knees caving in and the hips
shifting sideways; film it straight on, not from an angle.

Tap **Got it** to go on. Tick **Don't show this again** first to skip it
next time on this phone; **How to film it**, beside the filming tip in the
box, opens it again.

1. In Billy's conversation, tap the **film** button beside the paperclip
   (*Check a lift from a video*). **How to film it** opens; tap **Got it**.
   The **Check a lift** box opens.
2. **Who**: choose the client, or **You**.
3. **The exercise**: type its name in the box, such as *goblet squat*, and
   tap it. **Choose another** changes it.
4. **Checked as**: Coach picks the kind of lift from the exercise. Change
   it if it is wrong.
5. **Filmed**: tap **Side on** or **Front on**, as you filmed it. The tip
   for it shows under the buttons.
6. **Anything to look for? (optional)**: such as *her left knee*.
7. Tick the box *Jordan agreed to this set being filmed, and to its stills
   being kept with their record.* Ask them first.
8. Tap **Film or choose the set**. On a phone you can film there and then,
   or choose a video you already have.
9. The button says *Watching the set… 40%*, then *Making the stills…*,
   then *Billy is looking…*. A long set takes a minute or so.
10. Billy's check opens:
    - A line on the whole set.
    - **Good**: what went well.
    - **To fix, most important first**: up to three, each with the reps it
      happened on and a **Cue:** to say.
    - **Easier for now**, when he would make it easier.
    - *The form broke down on rep 5.*, when it did.
    - The stills. Tap one to see it big.
    - **The numbers**, folded: each rep's measures. They are measured by
      the phone from the video, so a guide rather than exact.
11. Tap **Done**. The check stays in Billy's conversation, so you can ask
    him more about it.

**From a session log.** In **Log Day A** (5.7), an exercise ticked as done
has **Check with Billy**. It knows the client and the exercise, and asks
**Which set (optional)**. With a set chosen, Billy's check has two more
buttons:

- **Mark: the form broke down on set 2** marks that set, as the warning
  sign does.
- **Add Billy's main point to the note** puts his first fix and its cue in
  the exercise's note.

Then tap **Done** and **Save the session** as usual.

**Seeing it again.** On the client's **Timeline** it says **Lift checked by
Billy:** and the exercise, with *2 things to fix* or *Nothing to fix*. Tap
that line to open the check. **Delete this check** asks *Delete this
check?*: *Billy's notes and the stills go for good.* Only the trainer who
made a check sees it.

**If it doesn't work.**

- *That video is too short. Film the whole set.* or *That video is longer
  than a minute and a half. Film one set, or trim it on the phone first.*
- *Billy couldn't find a body in most of that clip. Film the whole body,
  head to feet, in good light, with nobody else in the frame.*
- *Billy couldn't find any reps in that clip. Film the whole set, the whole
  body in the frame, from the side or the front as chosen.*
- When the clip doesn't show enough, his check starts *Billy couldn't
  judge this one properly.* and says how to film it next time.

Billy coaches; he never diagnoses. For pain, or a movement that looks wrong
for a reason he can't see, he says to have it looked at.

#### 6.5 Starting again

Tap the **round arrow** at the right of the bar at the top of his
conversation (**New conversation**).
The conversation is cleared and Billy starts fresh. Leaving or reloading the
page clears it too: Coach does not keep your conversations with Billy.

#### 6.6 What Billy can't do

- **He changes nothing, apart from noting your equipment and your names for
  exercises.** When you tell him what you have — "there's no low row
  machine" — he writes it down on your equipment list (3.7), marked **Noted by
  Billy**; when you tell him what you call an exercise, it goes on My
  exercises (3.8). If you have more than one
  place, he asks which. If you had given a different answer yourself, he
  tells you what you had said and changes it only if you say so. Otherwise he cannot add or
  change a client, book or cancel a session, send a message or charge anybody.
  You add and change clients yourself, on the Clients page (4.6).
- **He only knows your own clients**, the same people as on your Clients page,
  and only what designing training needs: not their email, phone number or
  birthday. He reads their limitations (4.7) before suggesting anything, and
  says when something needs a doctor's go-ahead first.
- **He works from Coach IQ's principles** (3.9) when he talks about reps,
  sets, load, tempo, rest, how often to train or planning over weeks: only
  the topics you have approved, never a draft. They are guidance; your word
  wins.
- **He reads your programs** (chapter 5), with Coach IQ's check and what
  could come next, and suggests from those; he never changes a program
  himself.
- **He knows how your clients are doing**: their measurements, fitness tests
  and the days their progress photos were taken (4.8 to 4.10), with how each
  changed, and whether their measurements are due. Ask "how is Avery's squat
  coming along?" or "how has Sam's waist changed?". He can't see the photos
  themselves. He also knows a program's loads from a 1RM, and what they
  come to.
- **He talks in your units** (3.5): every weight and distance in pounds and
  feet, or kilograms and metres, rounded to what a gym has.
- **His suggestions come from the library, already checked.** Ask him for
  something instead of an exercise and he only offers ones that fit the
  equipment at the place, the client's level and their limitations. If one
  needs a piece of equipment you haven't answered about, he asks first.
- **He reads what you send him, but never takes orders from it.** Nothing in a
  photo or a PDF is saved to your equipment list or your names; tell him in
  your own words.
- **He is not a doctor or a dietitian.** About pain, an injury or illness, he
  will say a professional should see it.
- He can get things wrong, like any assistant. Check anything important.

<div style="page-break-after: always;"></div>

---

### 7. Messages

Messages is where you and your clients write to each other. Besides words, a
message can carry pictures, videos, the programs you design for them,
their measurements (4.8), their progress photos (4.9) and their fitness
test results (4.10).

#### 7.1 Your messages

1. Tap **Messages** on the bottom bar (the speech bubble).
2. Billy is first, when he is set up (chapter 6). Your conversations are
   listed under him, the latest first. Each shows the client's
   photo (or initials) and name, when the last message was sent, and its
   first words. **You:** in front means you wrote it.
3. A conversation with messages you haven't read has a blue number at its
   end: how many are waiting.
4. Tap a conversation to open it. On a computer it opens beside the list,
   and its row is shaded; on a phone it takes the list's place, with the
   arrow **‹** at the top left to go back.

A conversation with messages you haven't read has the client's name in
bold; the number at its end stops at **9+**. The list holds your newest 50
conversations; with more, **Show older** at its foot shows the rest.

With no conversations yet, the page says *No messages yet. Tap New message
to write to a client.*

**Being told when a client writes.** At the foot of the list, **Messages
from clients** says how this phone or computer tells you: *Notification*, or
*Count only: off on this device* when it shows only the number on the
bottom bar. Tap **Change** to turn notifications on or off here, the same
box as **Notifications** on Settings (3.5).

#### 7.2 Writing to a client

1. On **Messages**, tap **New message**.
2. A box opens, headed **New message**, with your clients listed. Type in
   **Write to…** to find one by name, then tap their name. If nobody
   matches, it says *No client by that name.* (Tap the **×** at the top to
   close the box.)
3. Their conversation opens. Before the first message it says *No messages
   with … yet. Write the first one below; … is emailed to say it's there.*
4. Type your message in the box at the bottom (**Message …**).
5. Tap **Send** under the box, or press **Enter**, on a phone too. **Shift**
   and **Enter** starts a new line. While it goes, the button says
   *Sending…*

Your messages are on the right, in pale blue; your client's are on the left,
in grey. Above them is who wrote them and when, such as *You · 2:14 PM*:
messages from the same person within 5 minutes share one line. The day is
above the first message of each day (**Today**, **Yesterday**, or the date).
Under the newest of yours that your client has read, it says when they first
read it, such as *Read 2:20 PM*.

If your client won't be told of the message (they have no email address
that works, or this server sends no email), it says so under the box:
*Avery won't be told. It waits on Avery's page.* Send it all the same; they
see it next time they look.

Tap the arrow at the top left to go back to all your messages.

A conversation opened on screen checks for new messages every few seconds,
so a reply appears without you doing anything. If you have scrolled up to
read older messages, a new one doesn't pull you down. If a conversation can't be
read, it says *Messages couldn't be loaded. Try again in a minute.*

#### 7.3 Attaching a picture, a video, a program or a client's records

1. In a conversation, tap the paperclip beside **Send**, under the box. (Tap
   it again, anywhere else, or press Esc to close the list.)
2. Choose what to attach:
   - **Picture or video**: pick one or more from your phone or computer.
     Each is shown above the box with **Uploading …%** until it is ready.
     Pictures are made smaller before they are sent, so they send quickly.
     A video can be up to 100 MB.
   - **Program**: your programs for this client are listed (**…'s
     programs**). Tap one. If there are none it says *No programs for … yet.*
   - **Measurements**: this client's sets are listed by date (**…'s
     measurements**), with who took each. Tap one. If there are none it says
     *No measurements for … yet. Add them on the Clients page.*
   - **Fitness test**: this client's results are listed (**…'s fitness
     tests**), newest first. Tap one. If there are none it says *No fitness
     tests for … yet. Add them on the Clients page.*
   - **Progress photos**: this client's sets are listed by date (**…'s
     progress photos**). Tap one. With more than one, it then asks *Compare
     … with…*: tap **Just this day** to send it on its own, or another day
     to send the two side by side. If there are none it says *No progress
     photos of … yet. Take them on the Clients page.*
   - **Progress report** (*First to latest*): everything at once, attached
     straight away: their measurements (the latest against the first),
     each fitness test (the latest result against the first), and their
     first and latest progress photos, if they have agreed to photos. With
     nothing to report it says *There's nothing to report for … yet: no
     measurements, fitness tests or progress photos.*
3. Add words if you like, then tap **Send**. You can send attachments
   with no words.

To take one off before sending, tap the **X** beside it.

A program, a set of measurements, a test result or progress photos are sent as they are at that moment. If you change it afterwards, the
copy in the message stays as it was, so your client always has what you
sent. Tap a program in a conversation to open it laid out like the printed
program (5.6), in its own tab, ready to print.

Tap a set of measurements to open it as a page of its own, ready to print:
each measurement, and how it changed since the set before. A fitness test
result opens the same way: the result, its rating, how it changed since the
same test before, and how the test is done.

Progress photos open the same way. One day shows its four photos; two days
show the comparison (**Side by side** or **Slider**, as in 4.9), and under it
**Every angle**, each angle's two photos next to each other, which is what
prints.

A progress report opens as one page: **Measurements**, with each one now
and how it changed since the first set; **Fitness tests**, each test's
latest result and how it changed since the first (*Only one so far* when
there has been one); and **Progress photos**, the first and the latest day
side by side, angle by angle.

Tap a picture to open it full size in its own tab. A video plays where it is.
A picture or a video has no printed page: only a program, measurements, a
fitness test, progress photos or a progress report can be printed.

If something can't be sent, it says why beside it, for example *That video
is too large. Keep it under 100 MB.* or *That file is not a video Coach can
send. Send an MP4 or a video from your phone's camera.*

#### 7.4 How your client reads it

Your client reads your messages, and answers them, on their own page: a
client kept in Trainability on their page in Trainability Studio, a client
kept in Coach on their page in Coach (5.8). When you send a message, they
are emailed **… sent you a message**, with a button to open their messages.
The email doesn't contain the message itself. However many messages you
send in a few minutes, they get one email. A client kept in Coach who has
turned on notifications on their phone gets one there too.

**On their page in Coach**, they tap **Messages** at the top. Your
messages are on the left with your name and the time; theirs are on the
right. They write in the box at the bottom (*Message Casey*) and tap
**Send**, or press Enter. Under the newest of theirs you have read, it says
when, such as *Read 2:20 PM*. Pictures and videos you send open there;
programs, measurements and reports show as a card. They answer in words
only. The arrow **‹** goes back to their program.

<div style="page-break-after: always;"></div>

---

### 8. Words this app uses

| Word | What it means |
|---|---|
| **Coach** | This app, Trainability Coach, at trainabilitycoach.com. |
| **Studio** | Trainability Studio, the business's scheduling and billing app, at trainabilitystudio.com. A Trainability account lives there; a Coach account lives in Coach (2.1). |
| **Coach account** | An account kept in Coach, made by a trainer who isn't on Trainability's team. It works in Coach only, and can be linked to a Trainability account later (2.1, chapter 10). |
| **Primary Master** | The one Master account who looks after Coach IQ, the equipment set for everyone at a place in Studio, and the server's settings (3.7, 3.9–3.11, chapter 10). |
| **Temporary password** | A password emailed to you when yours is reset or forgotten. Use it once; Coach then asks you to choose your own (2.4). |
| **Keep me logged in** | The tick box that keeps you signed in for up to 30 days on this device (2.2). |
| **Accessibility** | Light or dark, the app's colors, contrast, motion and text size, chosen in Settings (3.6). |
| **Active client** | A client on your list who you are still training. |
| **Program** | A plan of training days for one client, designed in Coach (chapter 5). Only the trainer who wrote it sees it. |
| **Conversation** | All the messages between you and one client, in Messages (chapter 7). |
| **Billy** | The assistant in Coach and in Studio. In Coach he knows your clients and reads photos and PDFs (chapter 6). |
| **Library** | Coach's own list of exercises, each with a full name that says exactly what it is (3.8). |
| **Coach IQ** | Trainability's own know-how for designing training: the library, the conditions table, and the principles read from books. The Primary Master reviews and edits it (3.9). |
| **Measurements due** | On the Clients list: it is time to measure this client again, by your **Measurements every** (3.5, 4.2). |
| **Measurements** | A client's weight, body fat, tape measurements, resting heart rate and blood pressure, one set for each day taken (4.8). |
| **Progress photos** | Photos of a client from the front, both sides and the back, taken the same way each time to see change; kept only once the client has agreed (4.9). |
| **Fitness test** | A test of how fit a client's heart and lungs are (the 3-minute step test, the Rockport 1-mile walk, a VO2 max) or how strong they are (a 1RM, a jump, a hold, velocity loss) (4.10). |
| **1RM** | One-repetition maximum: the heaviest weight a client can lift once in an exercise (4.10). |
| **RSI** | Reactive Strength Index: from a drop jump, the height jumped divided by the time on the ground (4.10). |
| **VO2 max** | The most oxygen the body can use in exercise, in ml for each kg of weight each minute. The higher, the fitter (4.10). |
| **Waist to hip** | A client's waist measurement divided by their hips, worked out from a set of measurements (4.8). |
| **Limitation** | Something a client should not do, or should do with care, written down by one of their trainers (4.7). |
| **Inactive client** | A client you haven't trained in 10 weeks or more; under **Inactive** on the Clients page (4.2). |
| **Timeline** | The tab on a client's page listing everything that happened with them (4.3). |
| **Emergency contact** | Who to call in an emergency, written on a client's details as *Name (relation) · phone* (4.3, 4.6). |
| **Archived client** | A client you have archived (4.5) because you no longer train them. They are under **Archived** on the Clients page. |
| **Place** | Somewhere you train, with its own list of equipment: one of Studio's places, or one of your own, such as a client's home (3.7). |
| **At a glance** | Where Coach opens: Needs you now, Your clients and Follow up (3.4). |
| **Your clients** | The card on At a glance with who needs a new program and who needs measuring (3.4). |
| **Needs you now** | The yellow box at the top of At a glance: what needs you today (3.4). |
| **Follow up** | The card at the foot of At a glance: good to know, with no deadline (3.4). |
| **Superset** | Two exercises done one after the other, before resting; three or more are a giant set (5.5). |
| **Settings** | The page with your profile and everything you set for yourself: payouts, your password and Face ID, linking to Trainability, units and measurements, your equipment and exercises, notifications and Accessibility. From the account menu (3.5). |
| **Wide screen** | On a computer, the button beside the panel that spreads Coach across the whole window (chapter 3). |
| **Apps panel** | The panel that folds down from the Coach logo, for switching between Coach and Studio (3.2). |
| **Account menu** | The menu under your photo in the top right corner: who is signed in, Notifications, Settings, Review Coach IQ and Installation (Primary Master), Log out and the version (3.5). To go to Studio, use the apps panel under the logo (3.2). |
| **Version** | Which release of Coach you are using: a number such as 1.0.1, and the release's name, such as Caesious. Shown at the foot of your account menu (3.5). |

<div style="page-break-after: always;"></div>

---

### 9. When something goes wrong

**"Type your email address first."**
**Continue** was tapped with no email, or one missing the part after the @
(such as *name@gmail*). Type the whole address, or just the part before the
@ of a @trainabilitystudio.com one: a name with no @ has
@trainabilitystudio.com added for you.

**"That email and password don't match."**
One of them is wrong. Check the email for a typing mistake, and that Caps Lock
is off for the password. It is your Coach password. If you haven't signed in
to the new Coach yet, it is your Trainability password that first time (2.1).
If you cannot remember it, use **Forgot password?** (2.3).

**"Too many failed sign-in attempts. Try again in … minutes."**
After several wrong passwords in a row, signing in is paused for a few
minutes to stop anybody guessing. Wait the number of minutes it says, then try
again — or use **Forgot password?** (2.3) instead of guessing.

**"Too many tries. Wait a few minutes and try again."**
The same, for a Coach account (2.1): wait a few minutes, or use **Forgot
password?**.

**"This account has been archived. Ask a manager to restore it."**
Your account was archived in Studio, usually because you no longer work there.
A manager can restore it in Studio; until then it cannot sign in to either app.

**"This account is locked. Ask a manager to unlock it."**
A manager has locked the account in Studio. Ask them to unlock it.

**"Trainability isn't answering right now, so signing in may not work. Try again in a minute."**
This appears at the top of the sign-in box when Coach cannot reach Studio,
where accounts are kept. It is not something you did. Wait a minute and reload
the page.

**"Couldn't reach Trainability. Check your connection and try again."**
The sign-in, or your list of clients, did not get through. Check that your
phone or computer is connected to the internet, then tap **Log in** again —
or, on the Clients page, **Try again**.

**"You've been signed out. Sign in again to carry on…"**
Your sign-in ended while Coach was open, for example after a long time
away. The screen you were on is still there behind the box, with whatever you
had typed.

1. Type your password (and your email, if it asks for it).
2. Tap **Log in**. The box goes, and the screen is as you left it.
3. If you were saving something, tap **Save** again.

Tap **Log out** instead to go back to the sign-in screen.

**"Your clients couldn't be loaded. Try again in a minute."**
Studio answered, but not with your list. Wait a minute and tap **Try again**.
If it keeps happening, tell whoever looks after the app.

**"Your messages couldn't be loaded. Try again in a minute."**
Messages couldn't read your conversations. Wait a minute and tap **Try
again**. If it keeps happening, tell whoever looks after the app.

**My client says they didn't get the email about my message.**
The email goes to the address on their client record, at most once every
few minutes for one conversation. Ask them to look in their junk mail, and
check their email on the Clients page (4.3). Their messages are on their
page in Trainability whether or not the email arrives.

**A client is missing from your list.**
Check under **Archived** (4.5): an archived client is kept there. If they
aren't there either, add them with **Add client** (4.6); if they are
already a client of the business, with that email, they are simply added to
your list.

**"Billy reads JPEG, PNG, GIF and WebP photos. On an iPhone, a photo shared from Photos is sent as a JPEG."**
The photo is in a format Billy cannot read, such as an iPhone's HEIC. Choose
it again from Photos, or take a screenshot of it and send that.

**"That PDF is too big for Billy. Try one under 15 MB."**
Send fewer pages: save just the pages you need as a new PDF, or take photos
of them instead.

**"Billy couldn't answer just now. Try again in a minute."**
Your question is still in the box. Wait a minute and tap **Send** again.

**"Billy is getting a lot of questions just now. Try again in a minute."**
Billy is busy. Wait a minute and tap **Send** again.

**"That file is too big for Billy. Try a smaller photo or a shorter PDF."**
Send a smaller photo, or just the pages of the PDF you need.

**"That photo couldn't be opened."**
The photo is damaged or in a format the browser can't read. Take a
screenshot of it and send that instead.

**"Billy isn't working right now: this server's key for him was refused. Tell whoever runs the app."**
Billy's setup on the server needs fixing. It is not something you did; pass
the message on.

**"Reading a book needs Billy's key on this server (ANTHROPIC_API_KEY). Ask whoever runs the app."**
Books (3.11) uses Billy's key, and it isn't set up on this server. Pass the
message on.

**"That file couldn't be opened as a PDF. Check it opens on your computer, then try again."**
The file isn't a PDF, or it is damaged. Open it on your computer; if it opens,
save it again as a PDF and upload that.

**"That PDF is over 100 MB. Split it into two and upload the parts as two books."**
Save the first half and the second half of the book as two PDFs, and upload
each as its own book.

**"… has changed since this book was read. Copy what you want from this text into it on Principles, and reject this one."**
Somebody changed the topic after the book was read, so accepting would undo
their change. Open the topic under **Principles**, add what you want from the
book's text, then reject the book's version.

**You are back on the sign-in screen.**
Your sign-in ran out while the app was open. Sign in again (2.1).

**The temporary password email never came.**
Look in the junk or spam folder first. Each request replaces the last password
sent, so use only the newest email. If nothing arrives after a few minutes,
make sure the address is the one you use for Studio.

<div style="page-break-after: always;"></div>

---

### 10. What each kind of account can do

The short version: **in Coach, a Trainer, an Admin and a Master can do the
same things; the Primary Master also looks after Coach IQ and the places;
and a Coach account not linked to Trainability has everything that doesn't
come through Trainability.** The first two columns are for a Coach account
linked to Trainability (2.1), by the role you have in Studio.

What you see in Coach is your own: your clients, your programs, your
equipment, your exercises and your settings. Being an Admin or a Master in
Studio doesn't show you another trainer's clients or programs here. A
client's limitations, measurements, progress photos and fitness tests are
seen by every trainer of that client (4.7 to 4.10).

✅ means yes, ❌ means no.

| | Trainer, Admin or Master | Primary Master | Not linked |
|---|:-:|:-:|:-:|
| Your clients and sessions from Trainability Studio, once linked (2.1) | ✅ | ✅ | ❌ |
| Today: your sessions from Trainability's schedule (3.4) | ✅ | ✅ | ❌ |
| Add, change and archive clients (4.5, 4.6) | ✅ | ✅ | ✅ kept in Coach |
| A client's limitations, measurements, photos and tests (4.7–4.10) | ✅ | ✅ | ✅ |
| Design and print programs (chapter 5) | ✅ | ✅ | ✅ |
| Send a program to a client (5.5) and Messages (chapter 7) | ✅ | ✅ | ❌ |
| Notifications (3.5) | ✅ | ✅ | ✅ pain only |
| My equipment and My exercises (3.7, 3.8) | ✅ | ✅ | ✅ |
| Set the equipment at a place in Studio for every trainer (3.7) | ❌ | ✅ | ❌ |
| Suggest one of your own exercises for the library (3.8) | ✅ | ✅ | ✅ |
| Review and edit Coach IQ, and read books into it (3.9, 3.11) | ❌ | ✅ | ❌ |
| Installation: settings for this copy of Coach (3.10) | ❌ | ✅ | ❌ |
| Ask Billy (chapter 6), when he is set up | ✅ | ✅ | ✅ |
| Switch to Studio from the apps panel (3.2) | ✅ | ✅ | ❌ |
| Link to a Trainability account (3.5) | ❌ | ❌ | ✅ |

The Primary Master is the one Master account Studio names as such. Once a
Coach account is linked to a Trainability account (2.1), it is that
account, with what that account can do.
