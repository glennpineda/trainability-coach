/**
 * Billy checks a lift (Glenn, 10 Dec 2026: "It's about using Claude in particular to analyze an exercise movement
 * that the person uploaded", "This should be trainer only at first yes"; built 28 Dec 2026, "Only stills and
 * numbers", "Billy, and the session log"). Studio has nothing like it.
 *
 * This is the measuring half, plain code with no browser in it so the tests can run it: the body tracker
 * (lift-video.js, Google's MediaPipe Pose on the phone) gives 33 points a frame, and this turns them into the reps,
 * each one's time, depth, the knee, hip and elbow angles, the trunk's lean, left against right and the path of the
 * knees and hands. Claude is given these numbers and the stills; it judges, but never counts or measures, since its
 * positions in a picture are approximate.
 *
 * Points are as MediaPipe gives them: x and y from 0 to 1 across the frame (y downward), and a visibility. Angles are
 * worked out in pixels (the frame's width and height), so a tall phone video doesn't squash them.
 */

/* MediaPipe Pose's points (its pose_landmarker model card). */
export const P = {
  nose: 0, lShoulder: 11, rShoulder: 12, lElbow: 13, rElbow: 14, lWrist: 15, rWrist: 16,
  lHip: 23, rHip: 24, lKnee: 25, rKnee: 26, lAnkle: 27, rAnkle: 28, lHeel: 29, rHeel: 30, lToe: 31, rToe: 32,
};
/* The lines drawn on a still. */
export const BONES = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31], [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
];

/**
 * The lifts Billy checks, and how a rep is found in each: `signal` is what grows towards the rep's turning point
 * (the bottom of a squat, the top of a row's pull, a press's lockout). `views` are the ways to film it, the first
 * the better. The order is the menu's.
 */
export const LIFTS = {
  squat: { label: "Squat", signal: "hipDrop", views: ["side", "front"], turn: "bottom", first: "Down", second: "Up" },
  lunge: { label: "Lunge or split squat", signal: "hipDrop", views: ["side", "front"], turn: "bottom", first: "Down", second: "Up" },
  hinge: { label: "Hinge: deadlift, RDL, swing", signal: "hipBend", views: ["side"], turn: "bottom", first: "Down", second: "Up" },
  push: { label: "Push-up or bench press", signal: "elbowBend", views: ["side", "front"], turn: "bottom", first: "Down", second: "Up" },
  press: { label: "Overhead press", signal: "elbowStraight", views: ["front", "side"], turn: "lockout", first: "Up", second: "Down" },
  row: { label: "Row", signal: "elbowBend", views: ["side"], turn: "top", first: "Pull", second: "Lower" },
  pullup: { label: "Pull-up or pulldown", signal: "elbowBend", views: ["front", "side"], turn: "top", first: "Pull", second: "Lower" },
};
export const LIFT_KEYS = Object.keys(LIFTS);
/* Coach IQ's movement patterns (server/coach-iq.js PATTERNS) and the lift each is checked as. */
export const LIFT_OF_PATTERN = {
  squat: "squat", lunge: "lunge", hinge: "hinge", "push-horizontal": "push", "push-vertical": "press",
  "pull-horizontal": "row", "pull-vertical": "pullup",
};
export const VIEWS = { side: "Side on", front: "Front on" };
/* How to film each, said before the video is picked (BRAINSTORM: "side on for a squat or hinge, front on for knees
   caving in"). */
export const FILMING = {
  side: "Side on, the phone at hip height and still, about 3 m (10 ft) away, the whole body in the frame from head to feet.",
  front: "Straight on from the front, the phone at hip height and still, the whole body in the frame from head to feet.",
};

/* Longest clip: one set. */
export const MAX_SECONDS = 90;
export const MAX_STILLS = 12;

const VIS = 0.5;
const deg = (r) => (r * 180) / Math.PI;
const median = (xs) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return null; const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const quantile = (xs, q) => { const s = xs.filter(Number.isFinite).sort((a, b) => a - b); if (!s.length) return null; return s[Math.min(s.length - 1, Math.max(0, Math.round(q * (s.length - 1))))]; };
const round = (v, d = 0) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);

/* A point in pixels, or null when the tracker isn't sure of it. */
function pt(lm, i, w, h) {
  const p = lm?.[i];
  if (!p || (p.visibility != null && p.visibility < VIS)) return null;
  return { x: p.x * w, y: p.y * h };
}
const dist = (a, b) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null);
const mid = (a, b) => (a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a || b || null);
/** The angle at b, between a and c, in degrees (180 straight). */
export function angle(a, b, c) {
  if (!a || !b || !c) return null;
  const v1 = { x: a.x - b.x, y: a.y - b.y }, v2 = { x: c.x - b.x, y: c.y - b.y };
  const n = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y);
  if (!n) return null;
  return deg(Math.acos(Math.max(-1, Math.min(1, (v1.x * v2.x + v1.y * v2.y) / n))));
}
/* How far a line leans from upright, in degrees, 0 upright. */
const fromUpright = (low, high) => (low && high ? deg(Math.atan2(Math.abs(high.x - low.x), Math.abs(low.y - high.y))) : null);

/* The side nearer the camera, for side-on clips: the one the tracker sees better. */
function nearSide(frames) {
  let l = 0, r = 0;
  for (const f of frames) {
    if (!f.lm) continue;
    for (const [a, b] of [[11, 12], [13, 14], [15, 16], [23, 24], [25, 26], [27, 28]]) { l += f.lm[a]?.visibility ?? 0; r += f.lm[b]?.visibility ?? 0; }
  }
  return l >= r ? "left" : "right";
}
const sidePts = (side) => (side === "left"
  ? { sh: P.lShoulder, el: P.lElbow, wr: P.lWrist, hip: P.lHip, kn: P.lKnee, an: P.lAnkle, heel: P.lHeel, toe: P.lToe }
  : { sh: P.rShoulder, el: P.rElbow, wr: P.rWrist, hip: P.rHip, kn: P.rKnee, an: P.rAnkle, heel: P.rHeel, toe: P.rToe });

/** Each frame's joints, as the lift and the view need them. Exported for the tests. */
export function jointsOf(lm, w, h, side) {
  if (!lm) return null;
  const s = sidePts(side);
  const g = (i) => pt(lm, i, w, h);
  const sh = g(s.sh), el = g(s.el), wr = g(s.wr), hip = g(s.hip), kn = g(s.kn), an = g(s.an), heel = g(s.heel), toe = g(s.toe);
  const L = { sh: g(P.lShoulder), el: g(P.lElbow), wr: g(P.lWrist), hip: g(P.lHip), kn: g(P.lKnee), an: g(P.lAnkle) };
  const R = { sh: g(P.rShoulder), el: g(P.rElbow), wr: g(P.rWrist), hip: g(P.rHip), kn: g(P.rKnee), an: g(P.rAnkle) };
  return {
    sh, el, wr, hip, kn, an, heel, toe, L, R,
    knee: angle(hip, kn, an), hipA: angle(sh, hip, kn), elbow: angle(sh, el, wr),
    kneeL: angle(L.hip, L.kn, L.an), kneeR: angle(R.hip, R.kn, R.an),
    elbowL: angle(L.sh, L.el, L.wr), elbowR: angle(R.sh, R.el, R.wr),
    thigh: dist(hip, kn), shin: dist(kn, an), torso: dist(mid(L.sh, R.sh) || sh, mid(L.hip, R.hip) || hip),
    shoulderW: dist(L.sh, R.sh), hipW: dist(L.hip, R.hip), ankleW: L.an && R.an ? Math.abs(L.an.x - R.an.x) : null,
    kneeW: L.kn && R.kn ? Math.abs(L.kn.x - R.kn.x) : null,
    midHip: mid(L.hip, R.hip), midAnkle: mid(L.an, R.an), midWrist: mid(L.wr, R.wr),
    lean: fromUpright(hip, sh),
  };
}

/* The number that grows towards each rep's turning point. */
function signalOf(j, kind, legLen) {
  if (!j) return null;
  switch (kind) {
    case "hipDrop": { const y = j.midHip?.y ?? j.hip?.y; return y == null || !legLen ? null : y / legLen; }
    case "hipBend": return j.hipA == null ? null : 180 - j.hipA;
    case "elbowBend": { const e = j.elbow ?? median([j.elbowL, j.elbowR]); return e == null ? null : 180 - e; }
    case "elbowStraight": return j.elbow ?? median([j.elbowL, j.elbowR]);
    default: return null;
  }
}

/* Short gaps filled in a straight line; long ones left empty. */
function fillGaps(xs, maxGap) {
  const out = xs.slice();
  let i = 0;
  while (i < out.length) {
    if (out[i] != null) { i++; continue; }
    let j = i;
    while (j < out.length && out[j] == null) j++;
    if (i > 0 && j < out.length && j - i <= maxGap) {
      for (let k = i; k < j; k++) out[k] = out[i - 1] + ((out[j] - out[i - 1]) * (k - i + 1)) / (j - i + 1);
    }
    i = j;
  }
  return out;
}
function smooth(xs, half) {
  return xs.map((_, i) => {
    let s = 0, n = 0;
    for (let k = i - half; k <= i + half; k++) if (xs[k] != null) { s += xs[k]; n++; }
    return xs[i] == null ? null : s / n;
  });
}

/* The smallest swing that counts as a rep, in the signal's own units. */
const MIN_SWING = { hipDrop: 0.08, hipBend: 20, elbowBend: 25, elbowStraight: 25 };

/**
 * The reps in a signal: each `{ start, turn, end }` as frame indexes, from rest to the turning point and back. A
 * swing smaller than the lift's smallest, or than half the clip's biggest, is not a rep. Exported for the tests.
 */
export function findReps(sig, kind) {
  const ok = sig.filter(v => v != null);
  if (ok.length < 5) return [];
  const lo = quantile(ok, 0.05), hi = quantile(ok, 0.95);
  const range = hi - lo;
  if (!(range >= MIN_SWING[kind])) return [];
  const high = lo + 0.6 * range, low = lo + 0.3 * range;
  const turns = [];
  let state = sig.find(v => v != null) < low ? "low" : "wait";
  let best = -1;
  for (let i = 0; i < sig.length; i++) {
    const v = sig[i];
    if (v == null) continue;
    if (state === "wait") { if (v < low) state = "low"; continue; }
    if (state === "low") { if (v > high) { state = "up"; best = i; } continue; }
    /* up */
    if (v > sig[best]) best = i;
    if (v < low) { turns.push(best); state = "low"; }
  }
  /* A clip that ends at a rep's turning point, or on the way back: the rep is counted when it got most of the way back. */
  if (state === "up" && best >= 0) {
    const tail = sig.slice(best).filter(v => v != null);
    if (tail.length && Math.min(...tail) < lo + 0.45 * range) turns.push(best);
  }
  const reps = [];
  for (let n = 0; n < turns.length; n++) {
    const t = turns[n];
    const from = n === 0 ? 0 : turns[n - 1], to = n === turns.length - 1 ? sig.length - 1 : turns[n + 1];
    /* Rest before and after: the lowest point between this turn and its neighbours. */
    let a = t, b = t;
    for (let k = from; k < t; k++) if (sig[k] != null && (sig[a] == null || sig[k] <= sig[a])) a = k;
    for (let k = t + 1; k <= to; k++) if (sig[k] != null && sig[k] < sig[b]) b = k;
    /* The movement itself starts and ends where the signal leaves and comes back within a tenth of the swing. */
    const near = range * 0.1;
    let s = a; while (s < t && sig[s + 1] != null && sig[s + 1] <= sig[a] + near) s++;
    let e = b; while (e > t && sig[e - 1] != null && sig[e - 1] <= sig[b] + near) e--;
    reps.push({ start: s, turn: t, end: e });
  }
  return reps;
}

/* Which way the client faces in a side-on clip: +1 towards the right of the frame. */
function facingOf(js) {
  const d = median(js.map(j => (j?.toe && j?.heel ? Math.sign(j.toe.x - j.heel.x) : null)));
  if (d) return d;
  return median(js.map(j => (j?.kn && j?.hip ? Math.sign(j.kn.x - j.hip.x) : null))) || 1;
}
/* Whether the clip looks side on or front on: shoulders wide against the torso means front on. */
function viewSeen(js) {
  const r = median(js.map(j => (j?.shoulderW && j?.torso ? j.shoulderW / j.torso : null)));
  if (r == null) return null;
  return r > 0.55 ? "front" : r < 0.35 ? "side" : "angled";
}

/* The median of a measure over a few frames around one, so one frame's wobble doesn't decide it. */
const around = (js, i, f, r = 1) => median(js.slice(Math.max(0, i - r), i + r + 1).map(j => (j ? f(j) : null)));
const over = (js, a, b, f) => js.slice(a, b + 1).map(j => (j ? f(j) : null)).filter(v => v != null);

/**
 * The whole set, measured: `{ lift, view, side, seen, seconds, tracked, reps: [...], worst, stills: [...], notes }`,
 * or `{ error }` when there is nothing to measure. `frames` are `[{ t, lm }]`, `lm` null where no body was found.
 */
export function measureSet({ frames, width, height, lift, view }) {
  const L = LIFTS[lift];
  if (!L) return { error: "Choose the kind of lift." };
  if (!Array.isArray(frames) || frames.length < 5) return { error: "That clip is too short to measure." };
  const w = width || 1, h = height || 1;
  const found = frames.filter(f => f.lm).length;
  const tracked = found / frames.length;
  if (tracked < 0.4) return { error: "Billy couldn't find a body in most of that clip. Film the whole body, head to feet, in good light, with nobody else in the frame." };
  const side = view === "side" ? nearSide(frames) : null;
  const js = frames.map(f => jointsOf(f.lm, w, h, side || "left"));
  const legLen = median(js.map(j => (j?.thigh && j?.shin ? j.thigh + j.shin : null))) || h / 2;
  const fps = frames.length > 1 ? (frames.length - 1) / Math.max(0.01, frames[frames.length - 1].t - frames[0].t) : 10;
  const raw = js.map(j => signalOf(j, L.signal, legLen));
  const sig = smooth(fillGaps(raw, Math.round(fps * 0.5)), Math.max(1, Math.round(fps * 0.12)));
  const found_ = findReps(sig, L.signal);
  const facing = side ? facingOf(js) : 1;
  const t = (i) => frames[i].t;

  const reps = found_.map((r, n) => {
    const at = (f) => around(js, r.turn, f);
    const rep = {
      n: n + 1,
      [L.first.toLowerCase()]: round(t(r.turn) - t(r.start), 1),
      [L.second.toLowerCase()]: round(t(r.end) - t(r.turn), 1),
      at: { start: round(t(r.start), 2), turn: round(t(r.turn), 2), end: round(t(r.end), 2) },
      swing: sig[r.turn] - Math.min(sig[r.start] ?? sig[r.turn], sig[r.end] ?? sig[r.turn]),
    };
    if (view === "side") {
      if (["squat", "lunge", "hinge"].includes(lift)) {
        rep.kneeAngle = round(at(j => j.knee));
        rep.hipAngle = round(at(j => j.hipA));
        rep.trunkLean = round(at(j => j.lean));
      }
      if (["squat", "lunge"].includes(lift)) {
        /* Hip against knee height, in thigh lengths: above 0 the hip is below the knee (below parallel). */
        rep.depth = round(at(j => (j.hip && j.kn && j.thigh ? (j.hip.y - j.kn.y) / j.thigh : null)), 2);
        /* Heels: how far the heel rose from where it started, in foot lengths. */
        const heel0 = around(js, r.start, j => j.heel?.y);
        const foot = median(js.map(j => dist(j?.heel, j?.toe)));
        const heel = at(j => j.heel?.y);
        if (heel0 != null && heel != null && foot) rep.heelLift = round(Math.max(0, (heel0 - heel) / foot), 2);
      }
      if (["squat", "hinge", "press"].includes(lift)) {
        /* Hands (and the bar in them) over the middle of the foot: + ahead of it, in torso lengths. */
        rep.handsAheadOfMidfoot = round(at(j => (j.wr && j.heel && j.toe && j.torso ? ((j.wr.x - (j.heel.x + j.toe.x) / 2) * facing) / j.torso : null)), 2);
        const xs = over(js, r.start, r.end, j => j.wr?.x);
        const torso = median(over(js, r.start, r.end, j => j.torso));
        if (xs.length > 2 && torso) rep.handsDrift = round((Math.max(...xs) - Math.min(...xs)) / torso, 2);
      }
      if (["push", "row", "pullup"].includes(lift)) rep.elbowAngle = round(at(j => j.elbow));
      if (lift === "press") { rep.elbowAngle = round(at(j => j.elbow)); rep.trunkLean = round(at(j => j.lean)); }
      if (lift === "row") rep.trunkLean = round(at(j => j.lean));
      if (lift === "push") {
        /* The body's line, shoulder to hip to ankle: below 0 the hips sag, above 0 they are high, in degrees off straight. */
        rep.bodyLine = round(at(j => {
          if (!j.sh || !j.hip || !j.an) return null;
          const a = angle(j.sh, j.hip, j.an);
          const y = j.sh.y + ((j.an.y - j.sh.y) * (j.hip.x - j.sh.x)) / ((j.an.x - j.sh.x) || 1e-6);
          return a == null ? null : (j.hip.y > y ? -1 : 1) * (180 - a);
        }));
      }
    } else {
      if (["squat", "lunge"].includes(lift)) {
        /* Knees in: the narrowest the knees got against the ankles, through the rep, from how wide they started. */
        const ratio = (j) => (j.kneeW && j.ankleW ? j.kneeW / j.ankleW : null);
        const startR = around(js, r.start, ratio, 2);
        const rs = js.slice(r.start, r.end + 1).map((j, k) => [j ? ratio(j) : null, r.start + k]).filter(([v]) => v != null);
        if (startR && rs.length) {
          const [minR, at_] = rs.reduce((m, x) => (x[0] < m[0] ? x : m));
          rep.kneesIn = round(Math.max(0, 1 - minR / startR), 2);
          if (rep.kneesIn >= 0.05) rep.kneesInWhen = at_ <= r.turn ? "on the way down" : "on the way up";
          rep._kneeFrame = at_;
        }
      }
      if (["squat", "lunge", "hinge", "push"].includes(lift) || lift === "press") {
        /* The hips shifting sideways over the feet, + to the client's left, in hip widths. */
        rep.hipShift = round(at(j => {
          if (!j.midHip || !j.midAnkle || !j.L.hip || !j.R.hip || !j.hipW) return null;
          const ux = (j.L.hip.x - j.R.hip.x) / j.hipW;
          return ((j.midHip.x - j.midAnkle.x) * ux) / j.hipW;
        }), 2);
      }
      if (["press", "push", "pullup"].includes(lift)) {
        /* One hand lower than the other, in shoulder widths: + the left hand lower. */
        rep.handsUneven = round(at(j => (j.L.wr && j.R.wr && j.shoulderW ? (j.L.wr.y - j.R.wr.y) / j.shoulderW : null)), 2);
        rep.elbowLeft = round(at(j => j.elbowL));
        rep.elbowRight = round(at(j => j.elbowR));
      }
      if (["squat", "lunge"].includes(lift)) {
        rep.kneeLeft = round(at(j => j.kneeL));
        rep.kneeRight = round(at(j => j.kneeR));
      }
    }
    return rep;
  });

  /* Partial reps: a swing well short of the set's usual. */
  const usual = median(reps.map(r => r.swing));
  for (const r of reps) { if (usual && r.swing < usual * 0.6) r.short = true; }

  const worst = worstRep(reps);
  const seen = viewSeen(js);
  const notes = [];
  if (seen && view && seen !== view && seen !== "angled") notes.push(`The clip looks ${seen} on, though it was given as ${view} on.`);
  if (seen === "angled") notes.push("The clip looks filmed at an angle, neither side on nor front on: angles are less exact.");
  if (tracked < 0.8) notes.push(`The body was found in ${Math.round(tracked * 100)}% of the frames.`);
  if (!reps.length) notes.push("No reps were found: the movement was too small, or the body wasn't seen well enough.");

  const stills = stillsOf(reps, worst, frames.length);
  const out = {
    lift, view, ...(side ? { side } : {}), ...(seen ? { seen } : {}),
    seconds: round(frames[frames.length - 1].t - frames[0].t, 1), tracked: round(tracked, 2),
    reps: reps.map(({ swing, _kneeFrame, ...r }) => r), worst, notes,
  };
  /* Each still's frame and what it shows, for the page to draw. */
  out.stills = stills.map(s => {
    const r = s.rep ? found_[s.rep - 1] : null;
    const kneeFrame = s.what === "knees" ? reps[s.rep - 1]?._kneeFrame : null;
    const i = s.what === "start" ? found_[0]?.start ?? 0 : s.what === "knees" ? kneeFrame : s.what === "midway" ? Math.round((r.turn + r.end) / 2) : r.turn;
    return { ...s, t: frames[i].t, frame: i };
  });
  return out;
}

/* How far each rep strays from the set's best on what matters, to pick the worst; null when all are alike. */
const SCALE = { depth: 0.1, trunkLean: 5, heelLift: 0.1, handsAheadOfMidfoot: 0.08, handsDrift: 0.08, bodyLine: 5, kneesIn: 0.05, hipShift: 0.06, handsUneven: 0.06 };
const BETTER_HIGH = new Set(["depth"]);
function worstRep(reps) {
  if (reps.length < 2) return null;
  const keys = Object.keys(SCALE).filter(k => reps.filter(r => r[k] != null).length >= 2);
  let worst = null, most = 0;
  for (const r of reps) {
    let s = 0;
    for (const k of keys) {
      if (r[k] == null) continue;
      const vals = reps.map(x => x[k]).filter(v => v != null);
      const best = BETTER_HIGH.has(k) ? Math.max(...vals) : k === "bodyLine" ? vals.reduce((m, v) => (Math.abs(v) < Math.abs(m) ? v : m)) : Math.min(...vals.map(Math.abs));
      s += Math.abs((BETTER_HIGH.has(k) || k === "bodyLine" ? r[k] : Math.abs(r[k])) - best) / SCALE[k];
    }
    if (r.short) s += 2;
    if (s > most) { most = s; worst = r.n; }
  }
  return most >= 1 ? worst : null;
}

/* The stills: the start, each rep's turning point (eight at most: the first, the last, the worst and evenly between),
   and the worst rep's moment (the knees at their narrowest, or half-way back). Twelve at most. */
function stillsOf(reps, worst, frameCount) {
  if (!frameCount) return [];
  const out = [];
  if (reps.length) out.push({ what: "start", rep: null });
  let pick = reps.map(r => r.n);
  if (pick.length > 8) {
    const keep = new Set([1, reps.length, ...(worst ? [worst] : [])]);
    for (let k = 1; keep.size < 8; k++) keep.add(Math.round(1 + ((reps.length - 1) * k) / 7));
    pick = [...keep].sort((a, b) => a - b).slice(0, 8);
  }
  for (const n of pick) out.push({ what: "turn", rep: n });
  if (worst) {
    const r = reps[worst - 1];
    out.push({ what: r._kneeFrame != null ? "knees" : "midway", rep: worst });
  }
  return out.slice(0, MAX_STILLS);
}

/** A still's label, drawn on it and said to Claude. */
export function stillLabel(s, lift) {
  const L = LIFTS[lift];
  if (s.what === "start") return "Start";
  if (s.what === "knees") return `Rep ${s.rep}: knees narrowest`;
  if (s.what === "midway") return `Rep ${s.rep}: half-way ${L.second.toLowerCase()}`;
  return `Rep ${s.rep}: ${L.turn}`;
}
