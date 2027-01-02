import fs from "node:fs/promises";
import path from "node:path";
import { all, get, run } from "./db.js";
import { insertWithNewId, isId } from "./ids.js";
import { filePath } from "./durable-home.js";
import { signedUrl } from "./progress-photos.js";
import * as billy from "./billy.js";
import { LIFTS, LIFT_KEYS, VIEWS, MAX_STILLS } from "../src/lib/lift-measure.js";

/**
 * Billy checks a lift (Glenn, 10 Dec 2026: "It's about using Claude in particular to analyze an exercise movement
 * that the person uploaded", "This should be trainer only at first yes, I like the order you suggested"; built
 * 28 Dec 2026: "Only stills and numbers", "Billy, and the session log"; ids `frm`, Glenn's tag). Studio has nothing
 * like it.
 *
 * The phone measured the set (src/lib/lift-measure.js) and sends the numbers and up to twelve stills with the body's
 * lines drawn on; the video itself never leaves it. Here Claude (Billy's key and model) is given those, the exercise
 * as Coach IQ knows it and the client's limitations, and answers through one tool, so the answer always has the same
 * parts: what was good, one to three fixes most important first with the rep each showed on and a cue, an easier
 * version if needed, the reps where the form broke down, and how to film better when it couldn't tell. It judges;
 * it doesn't count or measure, since its positions in a picture are approximate.
 *
 * Kept with the client: the numbers, the notes and the stills (files: lift-checks/<id>-<n>.jpg), seen by the
 * trainer who made it; only they delete it.
 */

/* A still as the phone makes it: a JPEG about 1,000 px on its long side. */
const MAX_STILL_BYTES = 450 * 1024;
const now = () => new Date().toISOString();
const dir = () => filePath("lift-checks");
const fileOf = (id, n) => {
  if (!isId("formCheck", id) || !Number.isInteger(n) || n < 0 || n >= MAX_STILLS) throw new Error("Bad lift still");
  return path.join(dir(), `${id}-${n}.jpg`);
};
export const pathOf = fileOf;

const num = (v, lo, hi) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : undefined);
const REP_NUMBERS = {
  down: [0, 60], up: [0, 60], pull: [0, 60], lower: [0, 60],
  kneeAngle: [0, 180], hipAngle: [0, 180], trunkLean: [0, 90], depth: [-3, 3], heelLift: [0, 3],
  handsAheadOfMidfoot: [-5, 5], handsDrift: [0, 5], elbowAngle: [0, 180], bodyLine: [-90, 90],
  kneesIn: [0, 1], hipShift: [-5, 5], handsUneven: [-5, 5], elbowLeft: [0, 180], elbowRight: [0, 180],
  kneeLeft: [0, 180], kneeRight: [0, 180],
};
/** The phone's numbers, only what lift-measure.js makes, each in range: what is stored and what Claude reads. */
export function tidyNumbers(x = {}) {
  const reps = (Array.isArray(x.reps) ? x.reps : []).slice(0, 60).map((r, i) => {
    const out = { n: i + 1 };
    for (const [k, [lo, hi]] of Object.entries(REP_NUMBERS)) { const v = num(r?.[k], lo, hi); if (v !== undefined) out[k] = v; }
    if (r?.kneesInWhen === "on the way down" || r?.kneesInWhen === "on the way up") out.kneesInWhen = r.kneesInWhen;
    if (r?.short === true) out.short = true;
    const at = r?.at || {};
    const a = { start: num(at.start, 0, 120), turn: num(at.turn, 0, 120), end: num(at.end, 0, 120) };
    if (a.start !== undefined && a.turn !== undefined && a.end !== undefined) out.at = a;
    return out;
  });
  const worst = Number.isInteger(x.worst) && x.worst >= 1 && x.worst <= reps.length ? x.worst : null;
  return {
    reps, worst,
    ...(x.side === "left" || x.side === "right" ? { side: x.side } : {}),
    ...(["side", "front", "angled"].includes(x.seen) ? { seen: x.seen } : {}),
    seconds: num(x.seconds, 0, 120) ?? null, tracked: num(x.tracked, 0, 1) ?? null,
    notes: (Array.isArray(x.notes) ? x.notes : []).filter(s => typeof s === "string").slice(0, 6).map(s => s.slice(0, 240)),
  };
}

/* A still as sent: a JPEG data URI, small enough, and a JPEG inside. */
function stillOf(dataUri) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUri || ""));
  if (!m) return null;
  const bytes = Buffer.from(m[1], "base64");
  if (bytes.length < 100 || bytes.length > MAX_STILL_BYTES || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return null;
  return bytes;
}

/** What the page sent, checked: the fields, or `{ error }`. */
export function check(body = {}) {
  const lift = String(body.lift || "");
  if (!LIFT_KEYS.includes(lift)) return { error: "Choose the kind of lift." };
  const view = String(body.view || "");
  if (!VIEWS[view] || !LIFTS[lift].views.includes(view)) return { error: "Say how it was filmed: side on or front on." };
  const exerciseName = String(body.exerciseName || "").trim().slice(0, 160);
  if (!exerciseName) return { error: "Choose the exercise." };
  const exerciseId = typeof body.exerciseId === "string" && /^[a-z]{3}\d{3}[a-z]{3}\d{3}$/.test(body.exerciseId) ? body.exerciseId : "";
  if (body.agreed !== true) return { error: "Tick the box to say they agreed to be filmed." };
  const stills = Array.isArray(body.stills) ? body.stills : [];
  if (!stills.length) return { error: "No stills came with the check. Try again." };
  if (stills.length > MAX_STILLS) return { error: `Up to ${MAX_STILLS} stills.` };
  const pictures = [];
  for (const s of stills) {
    const bytes = stillOf(s?.dataUrl);
    if (!bytes) return { error: "One of the stills couldn't be read. Try again." };
    pictures.push({ bytes, label: String(s.label || "").slice(0, 60), data: bytes.toString("base64") });
  }
  const numbers = tidyNumbers(body.numbers);
  if (!numbers.reps.length) return { error: "No reps were found in that clip, so there's nothing for Billy to check. Film the whole set, the whole body in the frame." };
  return {
    lift, view, exerciseId, exerciseName, numbers, pictures,
    setLabel: typeof body.setLabel === "string" ? body.setLabel.trim().slice(0, 40) : "",
    question: typeof body.question === "string" ? body.question.trim().slice(0, 1000) : "",
  };
}

/* The one tool Claude answers with. */
const TOOL = {
  name: "report_lift_check",
  description: "Report your check of the filmed set to the trainer.",
  input_schema: {
    type: "object",
    properties: {
      canTell: { type: "boolean", description: "False when the clip, the angle, the light or the tracking was too poor to judge the form at all." },
      summary: { type: "string", description: "One short sentence: how the set looked overall." },
      good: { type: "array", maxItems: 3, items: { type: "string" }, description: "What was good, one short line each, most worth saying first." },
      fixes: {
        type: "array", maxItems: 3,
        description: "One to three things to fix, most important first; none when there is nothing worth fixing.",
        items: {
          type: "object",
          properties: {
            what: { type: "string", description: "What happened, plainly: \"Knees drift in on the way up\"." },
            reps: { type: "array", items: { type: "integer" }, description: "The reps it showed on, by number." },
            cue: { type: "string", description: "One short cue the trainer can say to the client: \"Push the floor apart\"." },
          },
          required: ["what", "reps", "cue"],
        },
      },
      easier: { type: "string", description: "An easier or supported version to use until the fix is in, only when it is needed. Empty otherwise." },
      formBroke: { type: "array", items: { type: "integer" }, description: "The reps where the form broke down enough that they shouldn't count towards a heavier weight next time. Empty when none did." },
      filming: { type: "string", description: "How to film it better next time, only when the clip made it hard to judge. Empty otherwise." },
    },
    required: ["canTell", "summary", "good", "fixes", "easier", "formBroke", "filming"],
  },
};

/* What each number means, for Claude. */
const LEGEND = [
  "down / up (or pull / lower, for a row or a pull): seconds of each half of the rep.",
  "kneeAngle, hipAngle, elbowAngle: the joint's angle at the rep's turning point, in degrees, 180 straight (from the side nearer the camera).",
  "trunkLean: the trunk's lean from upright at the turning point, degrees.",
  "depth (squat, lunge, side on): the hip's height against the knee's at the bottom, in thigh lengths; above 0 the hip is below the knee (below parallel), 0 about parallel, below 0 above parallel.",
  "heelLift: how far the heel rose from where it started, in foot lengths (0 flat).",
  "handsAheadOfMidfoot: the hands (and a bar in them) ahead of the middle of the foot at the turning point, in torso lengths (+ ahead, - behind).",
  "handsDrift: how far the hands moved forward and back through the rep, in torso lengths.",
  "bodyLine (push-up, side on): degrees off a straight shoulder-hip-ankle line; below 0 the hips sag, above 0 they are high.",
  "kneesIn (front on): how much narrower the knees got against the ankles than at the start of the rep, 0 to 1 (0.15 is 15% narrower), and when.",
  "hipShift (front on): the hips' sideways shift over the feet at the turning point, in hip widths; + towards the client's left.",
  "handsUneven (front on): one hand lower than the other, in shoulder widths; + the left lower.",
  "elbowLeft / elbowRight, kneeLeft / kneeRight (front on): each side's angle at the turning point; front-on angles are rough.",
  "short: the rep's range was well short of the set's usual.",
  "worst: the rep that strayed most from the set's best on these numbers.",
];

function prompt(c, about) {
  const L = LIFTS[c.lift];
  return [
    `A personal trainer filmed one set of ${about.exercise.name} (checked as: ${L.label}), ${c.view === "side" ? "side on" : "front on"}, and asks you, Billy, to check the form. The video stayed on their phone: you have the stills it made (each labelled in its corner, with the body's lines as the tracker saw them) and the tracker's numbers for every rep.`,
    "",
    `The exercise, as Coach IQ knows it: ${JSON.stringify(about.exercise)}`,
    `The client's limitations, as their trainers wrote them, and what they mean: ${JSON.stringify(about.limitations)}`,
    c.setLabel ? `It was ${c.setLabel} of the session.` : "",
    c.question ? `The trainer asks: ${c.question}` : "",
    "",
    "The numbers (the tracker measured them; trust them over what you'd judge from a still, but say if a still plainly disagrees):",
    JSON.stringify(c.numbers),
    "",
    "What the numbers mean:",
    ...LEGEND.map(s => `- ${s}`),
    "",
    "The stills, in order: " + c.pictures.map((p, i) => `${i + 1}. ${p.label}`).join("; ") + ".",
    "",
    "How to answer (with the report_lift_check tool):",
    "- Coach, never diagnose. Say what you see in movement terms. Never name a condition or an injury. If the trainer mentions pain, or a movement looks wrong for a reason you can't see, say to have it looked at by a professional.",
    "- If a limitation is relevant (a knee, the lower back), keep the fixes within it, and say if the exercise itself is one their limitations say to avoid or modify.",
    "- Fixes: one to three, the most important first, each with the reps it showed on and a short cue the trainer can say. Only what matters for this lift; small variation between reps is normal.",
    "- Don't invent problems: a clean set gets no fixes, and says so.",
    "- An easier or supported version only when a fix needs one.",
    "- formBroke: only reps where the form broke down enough that they shouldn't count towards a heavier weight next time.",
    "- If the angle, light, clothes or tracking make part of it impossible to judge, say which part in filming, and don't guess at it.",
    "- Never mention anyone else in the frame, or the client's looks, body shape or clothes beyond what affects the tracking.",
    "- Short, plain words: the trainer reads this on a phone between sets.",
  ].filter((s, i, a) => s !== "" || a[i - 1] !== "").join("\n");
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Claude's answer, kept to its shape. Exported for the tests. */
export function tidyAnswer(x = {}, repCount = 0) {
  const repsIn = (a) => [...new Set((Array.isArray(a) ? a : []).filter(n => Number.isInteger(n) && n >= 1 && n <= repCount))].sort((p, q) => p - q);
  return {
    canTell: x.canTell !== false,
    summary: str(x.summary, 300),
    good: (Array.isArray(x.good) ? x.good : []).map(s => str(s, 200)).filter(Boolean).slice(0, 3),
    fixes: (Array.isArray(x.fixes) ? x.fixes : []).map(f => ({ what: str(f?.what, 200), reps: repsIn(f?.reps), cue: str(f?.cue, 160) })).filter(f => f.what).slice(0, 3),
    easier: str(x.easier, 300),
    formBroke: repsIn(x.formBroke),
    filming: str(x.filming, 300),
  };
}

/** Billy's check: `{ answer, model }`. */
export async function ask(c, about, { client = billy.anthropic(), model = billy.model() } = {}) {
  const reply = await billy.withTool(client, {
    model,
    max_tokens: 3000,
    tools: [TOOL],
    tool_choice: { type: "tool", name: TOOL.name },
    messages: [{
      role: "user",
      content: [
        ...c.pictures.flatMap((p, i) => [{ type: "text", text: `Still ${i + 1}: ${p.label}` }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.data } }]),
        { type: "text", text: prompt(c, about) },
      ],
    }],
  });
  const used = reply.content?.find(b => b.type === "tool_use" && b.name === TOOL.name)?.input;
  if (!used) throw new Error("Billy didn't answer with a check");
  return { answer: tidyAnswer(used, c.numbers.reps.length), model: reply.model || model };
}

function shape(r, trainerId) {
  const labels = (() => { try { return JSON.parse(r.stills || "[]"); } catch { return []; } })();
  const parse = (s, d) => { try { return JSON.parse(s); } catch { return d; } };
  return {
    id: r.id, clientId: r.client_id, by: r.trainer_name, mine: r.trainer_id === trainerId,
    exerciseId: r.exercise_id || null, exerciseName: r.exercise_name, lift: r.lift, view: r.view,
    setLabel: r.set_label || "", question: r.question || "",
    numbers: parse(r.numbers, { reps: [] }), answer: parse(r.answer, {}),
    stills: labels.map((label, n) => ({ label, url: signedUrl("/api/lift-still", `${r.id}.${n}`) })),
    createdAt: r.created_at,
  };
}

/** Kept: the stills as files, the rest as a row. Its id. */
export async function save(clientId, trainer, c, { answer, model }) {
  await fs.mkdir(dir(), { recursive: true });
  return insertWithNewId("formCheck", async (id) => {
    try {
      for (let n = 0; n < c.pictures.length; n++) await fs.writeFile(fileOf(id, n), c.pictures[n].bytes);
    } catch (err) {
      for (let n = 0; n < c.pictures.length; n++) await fs.rm(fileOf(id, n), { force: true });
      throw err;
    }
    await run(`INSERT INTO coach_lift_checks (id, client_id, trainer_id, trainer_name, exercise_id, exercise_name, lift, view, set_label, question, numbers, answer, stills, model, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id, clientId, trainer.id, String(trainer.name || "").slice(0, 120), c.exerciseId, c.exerciseName, c.lift, c.view, c.setLabel, c.question,
      JSON.stringify(c.numbers), JSON.stringify(answer), JSON.stringify(c.pictures.map(p => p.label)), String(model || "").slice(0, 64), now()]);
  });
}

export const rowById = (id) => (isId("formCheck", id) ? get(`SELECT * FROM coach_lift_checks WHERE id = ?`, [id]) : null);
export async function byId(id, trainerId) { const r = await rowById(id); return r ? shape(r, trainerId) : null; }

/** A client's checks, newest first: only the ones this trainer made (their stills are theirs to show). */
export async function checksOf(clientId, trainerId) {
  return (await all(`SELECT * FROM coach_lift_checks WHERE client_id = ? AND trainer_id = ? ORDER BY created_at DESC`, [clientId, trainerId])).map(r => shape(r, trainerId));
}

/** Gone, stills and all; only the trainer who made it. */
export async function remove(id, trainerId) {
  const r = await rowById(id);
  if (!r) return "not_found";
  if (r.trainer_id !== trainerId) return "not_yours";
  const count = (() => { try { return JSON.parse(r.stills || "[]").length; } catch { return MAX_STILLS; } })();
  for (let n = 0; n < Math.min(count, MAX_STILLS); n++) await fs.rm(fileOf(r.id, n), { force: true });
  await run(`DELETE FROM coach_lift_checks WHERE id = ?`, [r.id]);
  return "done";
}
