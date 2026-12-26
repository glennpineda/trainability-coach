import { test } from "node:test";
import assert from "node:assert/strict";
import { progressOf, liftTrends, setsPerMuscle, weeklyLoad, changeText, spanText, nextScheme, nextBlockName, namesText, minutesOf } from "../src/lib/progress.js";

/* Progress towards the goal, the next block and session times (workout logging, phase 2's rest). */

const LB = 2.20462262;
const TODAY = "2026-12-26";
const set = (kg, reps, n = 3) => Array.from({ length: n }, () => ({ reps, weightKg: kg }));
const entry = (exerciseId, name, sets, more = {}) => ({ peId: `pe-${exerciseId}`, exerciseId, name, planned: { sets: "3", reps: "5" }, done: true, sets, ...more });
const log = (doneOn, entries, details = {}) => ({ doneOn, entries, details });
const muscles = { sq: ["quads", "glutes"], bp: ["chest", "triceps"], row: ["upper back", "lats"] };
const primaryOf = (id) => muscles[id] || [];

test("an estimated 1RM per lift per day, lifts with two days or more, by Brzycki", () => {
  const logs = [
    log("2026-12-20", [entry("sq", "Back squat", set(110, 5))]),
    log("2026-11-08", [entry("sq", "Back squat", set(100, 5)), entry("bp", "Bench press", set(70, 5))]),
  ];
  const t = liftTrends(logs);
  assert.equal(t.length, 1);
  assert.equal(t[0].name, "Back squat");
  assert.deepEqual(t[0].points.map(p => p.date), ["2026-11-08", "2026-12-20"]);
  assert.equal(t[0].points[0].value, 112.5);   // 100 × 36 / 32
});

test("sets of more than 10 reps don't make a 1RM; a swapped lift counts for what was done", () => {
  const logs = [
    log("2026-12-20", [entry("sq", "Back squat", set(60, 15)), entry("sq", "Back squat", set(90, 5), { change: { kind: "swapped", exerciseId: "fs", exerciseName: "Front squat" } })]),
    log("2026-12-10", [entry("fs", "Front squat", set(85, 5))]),
  ];
  const t = liftTrends(logs);
  assert.deepEqual(t.map(l => l.id), ["fs"]);
});

test("strength: the lifts' card and line say how far each has come", () => {
  const logs = [
    log("2026-12-20", [entry("sq", "Back squat", set(110, 5))]),
    log("2026-11-08", [entry("sq", "Back squat", set(100, 5))]),
  ];
  const p = progressOf({ goal: "strength", logs, primaryOf, units: "metric", today: TODAY });
  assert.equal(p.cards[0].kind, "lifts");
  assert.equal(p.cards[0].lifts[0].verdict, "112.5 kg → 124 kg: up 10% in 6 weeks");
  assert.equal(p.line, "Back squat 112.5 kg → 124 kg in 6 weeks");
  const lb = progressOf({ goal: "power", logs, primaryOf, units: "imperial", today: TODAY });
  assert.match(lb.line, /^Back squat 248 lb → 273 lb in 6 weeks$/);
});

test("muscle size: hard sets for each muscle a week against 10 to 20", () => {
  const logs = [
    log("2026-12-24", [entry("sq", "Back squat", set(100, 8, 4)), entry("bp", "Bench press", set(70, 8, 3))]),
    log("2026-12-17", [entry("sq", "Back squat", set(100, 8, 4)), entry("row", "Row", set(60, 10, 3))]),
    /* Older than four weeks: left out. */
    log("2026-11-01", [entry("bp", "Bench press", set(70, 8, 20))]),
  ];
  const s = setsPerMuscle(logs, primaryOf, TODAY);
  /* The first session in the window was 10 days ago: two weeks. */
  assert.equal(s.weeks, 2);
  const quads = s.rows.find(r => r.muscle === "quads");
  assert.equal(quads.sets, 4);
  assert.equal(quads.verdict, "under");
  const p = progressOf({ goal: "muscle", logs, primaryOf, today: TODAY });
  assert.equal(p.cards[0].kind, "muscles");
  assert.equal(p.cards[0].rows[0].text, "4 sets a week, under 10");
  assert.match(p.line, /^Hard sets a week: Quads 4, Glutes 4, /);
  assert.match(p.line, /\(6 muscles under 10\)$/);
});

test("a ticked exercise with no sets to count counts its planned sets", () => {
  const logs = [log("2026-12-24", [{ peId: "x", exerciseId: "bp", name: "Bench press", planned: { sets: "3", reps: "8–12" }, done: true, sets: null }])];
  assert.equal(setsPerMuscle(logs, primaryOf, TODAY).rows.find(r => r.muscle === "chest").sets, 3);
});

test("fat loss: the session load a week, and weight and waist from Measurements", () => {
  const logs = [
    log("2026-12-23", [], { effort: 7, start: "07:00", end: "08:00" }),
    log("2026-12-16", [], { effort: 6, plannedMinutes: 50 }),
    log("2026-11-18", [], { effort: 5, start: "07:00", end: "07:40" }),
    log("2026-11-25", [], { effort: 5, start: "07:00", end: "07:40" }),
  ];
  assert.equal(minutesOf(logs[0]), 60);
  assert.equal(minutesOf(logs[1]), 50);
  const w = weeklyLoad(logs, TODAY);
  assert.deepEqual(w.map(p => p.value), [200, 200, 300, 420]);
  const measurements = [
    { takenOn: "2026-12-20", values: { weight: 80, waist: 90 } },
    { takenOn: "2026-11-08", values: { weight: 82.5, waist: 93 } },
  ];
  const p = progressOf({ goal: "fat-loss", logs, measurements, units: "metric", today: TODAY });
  assert.deepEqual(p.cards.map(c => c.kind), ["load", "measure", "measure"]);
  /* 720 in the last four weeks' Mondays (Nov 30 on), 400 in the four before. */
  assert.equal(p.cards[0].verdict, "About 180 a week over the last 4 weeks, up 80% on the 4 weeks before.");
  assert.equal(p.cards[1].verdict, "82.5 kg → 80 kg: down 2.5 kg over 6 weeks.");
  assert.equal(p.line, "Session load about 180 a week, up 80% · Weight down 2.5 kg over 6 weeks");
});

test("general fitness: sessions a week, then the lifts", () => {
  const logs = [log("2026-12-24", []), log("2026-12-20", []), log("2026-12-10", []), log("2026-12-01", []), log("2026-11-20", [])];
  const p = progressOf({ goal: "general", logs, today: TODAY });
  assert.equal(p.cards[0].verdict, "1 session a week over the last 4 weeks (4 logged).");
  assert.equal(p.line, "1 session a week");
  assert.equal(progressOf({ goal: "general", logs: [], today: TODAY }), null);
});

test("the words for a change and a span", () => {
  assert.equal(changeText(100, 108, 42), "Up 8% in 6 weeks");
  assert.equal(changeText(100, 99, 30), "About the same for 4 weeks");
  assert.equal(changeText(100, 96, 9), "Down 4% in a week");
  assert.equal(spanText(3), "3 days");
  assert.equal(spanText(12), "12 days");
});

test("the next block: heavier after volume, more volume after heavy, by goal", () => {
  assert.deepEqual(nextScheme("strength", "6–8"), { reps: "3–5", heavier: true });
  assert.deepEqual(nextScheme("strength", "3–5"), { reps: "6–8", heavier: false });
  assert.deepEqual(nextScheme("muscle", "8–12"), { reps: "6–8", heavier: true });
  assert.deepEqual(nextScheme("muscle", "6–8"), { reps: "10–12", heavier: false });
  assert.deepEqual(nextScheme("fat-loss", "12–15"), { reps: "8–10", heavier: true });
  assert.equal(nextBlockName("Avery's strength"), "Avery's strength, block 2");
  assert.equal(nextBlockName("Avery's strength, block 2"), "Avery's strength, block 3");
  assert.equal(namesText(["Back squat", "Bench press", "Row"]), "Back squat, Bench press and Row");
  assert.equal(Math.round(248 / LB), 112);
});
