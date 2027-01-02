/*
 * Share my workout (Glenn, 2 Jan 2027: "on the end workout dialog (and also available on the workout session summary),
 * are we able to have a button that can share a picture to their social media (square and story size). a sharing
 * picture "frame" where we list what we did, workout summary facts etc, then we take a selfie and this frame goes on
 * top of it"). The picture is drawn here on a canvas, as Studio draws its year review and Momentum card
 * (src/public/YearReview.jsx, MomentumCard.jsx): its shapes (a Story 1080 × 1920, a Square 1080 × 1080), a Story's top
 * and bottom kept clear for the app's own buttons, and Share through the phone's share sheet or Save picture. The
 * layout is the mock Glenn passed: the brand and the day across the top, the face left clear in the middle, the facts
 * at the foot over a dark fade.
 *
 * `factsOf` is plain (tested in test/share-picture.test.mjs); the drawing needs a canvas.
 */

export const SHAPES = [
  { key: "story", label: "Story", w: 1080, h: 1920 },
  { key: "square", label: "Square", w: 1080, h: 1080 },
];
export const shapeOf = (key) => SHAPES.find(s => s.key === key) || SHAPES[0];

const LB = 2.20462;
const weightNum = (kg, units) => (units === "metric" ? Math.round(kg * 2) / 2 : Math.round(kg * LB));
const unitWord = (units) => (units === "metric" ? "kg" : "lb");
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
const n = (v) => Number(v) || 0;

/** The set that tells an exercise best, in a few characters: the heaviest, "175 × 1"; without a weight, how many
    sets of the most reps, "3 × 8"; a time, "3 × 0:45"; a distance, "5 km". `kg` is the heaviest, for New best. */
export function topOf(sets, units = "imperial") {
  const work = (sets || []).filter(x => !x.warmup);
  if (!work.length) return null;
  const heavy = work.filter(x => !x.bodyweight && n(x.weightKg) > 0 && n(x.reps) > 0)
    .sort((a, b) => n(b.weightKg) - n(a.weightKg) || n(b.reps) - n(a.reps))[0];
  if (heavy) return { kg: n(heavy.weightKg), reps: n(heavy.reps), text: `${weightNum(n(heavy.weightKg), units)} × ${n(heavy.reps)}` };
  const reps = Math.max(0, ...work.map(x => n(x.reps)));
  if (reps) return { kg: 0, text: `${work.length} × ${reps}` };
  const secs = Math.max(0, ...work.map(x => n(x.seconds)));
  if (secs) return { kg: 0, text: `${work.length} × ${clock(secs)}` };
  const dist = Math.max(0, ...work.map(x => n(x.distance)));
  if (dist) return { kg: 0, text: `${dist}${work[0].unit ? ` ${work[0].unit}` : ""}` };
  return null;
}

/**
 * What the picture says, from the workout's summary (LogSession's WorkoutSummary `s`, whose items carry `ex`, the
 * exercise done, and `work`, its sets). `bests`: the heaviest kg of each exercise before it (GET /me/bests); a set
 * heavier than that is a New best, the one most above it shown. A first time at an exercise is no best. `goal`: the
 * client's goal as GET /me/goal gives it, on the Story only, when it has a target.
 */
export function factsOf(s, { bests = {}, goal = null } = {}) {
  const units = s.units === "metric" ? "metric" : "imperial";
  const at = new Date(s.startMs || `${s.doneOn}T12:00:00`);
  const mins = s.startMs && s.endMs ? Math.max(1, Math.round((s.endMs - s.startMs) / 60000)) : null;
  const vol = Math.round(units === "metric" ? n(s.volumeKg) : n(s.volumeKg) * LB);
  const stats = [
    ...(mins ? [{ big: String(mins), small: mins === 1 ? "minute" : "minutes" }] : []),
    ...(s.sets ? [{ big: String(s.sets), small: s.sets === 1 ? "set" : "sets" }] : []),
    ...(vol > 0 ? [{ big: vol.toLocaleString("en-US"), small: `${unitWord(units)} lifted` }]
      : s.reps ? [{ big: s.reps.toLocaleString("en-US"), small: "reps" }] : []),
  ];
  const items = (s.items || []).map(x => ({ name: x.name, ex: x.ex || "", top: topOf(x.work, units) })).filter(x => x.top);
  let best = null;
  for (const x of items) {
    const was = n(bests[x.ex]);
    if (!x.ex || !was || !x.top.kg || x.top.kg <= was + 0.01) continue;
    const gain = x.top.kg / was;
    if (!best || gain > best.gain) best = { gain, text: `${x.name} ${weightNum(x.top.kg, units)} ${unitWord(units)} × ${x.top.reps}` };
  }
  const g = goal && goal.text?.target && goal.kind !== "words" ? {
    line: `Towards ${goal.text.target.charAt(0).toLowerCase()}${goal.text.target.slice(1)} by ${goal.text.by}`,
    share: Math.max(0, Math.min(1, n(goal.share))),
  } : null;
  return {
    day: s.dayName || "Workout",
    date: at.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
    doneOn: s.doneOn || at.toISOString().slice(0, 10),
    stats, best: best ? best.text : "", items: items.map(x => ({ name: x.name, text: x.top.text })), goal: g,
  };
}

/* ------------------------------------------------------------ drawing */

const NAVY = "14, 28, 40";
const SKY = "#8FCCF0";

/* Words cut to a width, with an ellipsis. */
function fit(ctx, text, w) {
  if (ctx.measureText(text).width <= w) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > w) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}
/* Words broken to a width, at most `lines` lines, the last cut. */
function wrap(ctx, text, w, lines) {
  const out = []; let line = "";
  for (const word of text.split(" ")) {
    const t = line ? `${line} ${word}` : word;
    if (ctx.measureText(t).width <= w || !line) line = t;
    else { out.push(line); line = word; }
  }
  if (line) out.push(line);
  if (out.length > lines) { out.length = lines; out[lines - 1] = fit(ctx, `${out[lines - 1]}…`, w); }
  return out;
}
const font = (px, weight = 400, face = "Roboto") => `${weight} ${Math.round(px)}px ${face}, system-ui, sans-serif`;
function spaced(ctx, px) { if ("letterSpacing" in ctx) ctx.letterSpacing = `${px}px`; }
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

/**
 * The photo layer: `photo` (a video, an image or a canvas, with its size as `pw` × `ph`) filling the shape, the
 * Square showing more of the top of a tall photo (where a face is); `mirror` for the front camera, as the person saw
 * it. With no photo, Coach's blue to navy.
 */
export function drawPhoto(ctx, shape, photo = null, { pw = 0, ph = 0, mirror = false } = {}) {
  const { w: W, h: H } = shapeOf(shape);
  if (!photo || !pw || !ph) {
    const g = ctx.createLinearGradient(0, 0, W * 0.55, H);
    g.addColorStop(0, "#007BA7"); g.addColorStop(0.7, "#172A3A"); g.addColorStop(1, "#172A3A");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return;
  }
  const k = Math.max(W / pw, H / ph), dw = pw * k, dh = ph * k;
  const dx = (W - dw) / 2, dy = (H - dh) * (shape === "square" ? 0.3 : 0.5);
  ctx.save();
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(photo, mirror ? W - dx - dw : dx, dy, dw, dh);
  ctx.restore();
}

/** The frame over the photo: the fade, the brand and the day, and the facts. `logo`: Coach's mark, loaded. */
export function drawFrame(ctx, shape, f, logo = null) {
  const { w: W, h: H } = shapeOf(shape);
  const story = shape === "story";
  const pad = story ? 80 : 64;
  const inner = W - pad * 2;
  ctx.save();
  ctx.textBaseline = "alphabetic";

  /* The fade at the foot, for the words to read on any photo. */
  const fadeH = story ? 940 : 600;
  const g = ctx.createLinearGradient(0, H - fadeH, 0, H);
  g.addColorStop(0, `rgba(${NAVY}, 0)`); g.addColorStop(0.3, `rgba(${NAVY}, 0.55)`); g.addColorStop(0.7, `rgba(${NAVY}, 0.93)`); g.addColorStop(1, `rgba(${NAVY}, 0.95)`);
  ctx.fillStyle = g; ctx.fillRect(0, H - fadeH, W, fadeH);
  /* A light one at the top, for the brand. */
  const topH = story ? 520 : 260;
  const t = ctx.createLinearGradient(0, 0, 0, topH);
  t.addColorStop(0, `rgba(${NAVY}, 0.45)`); t.addColorStop(1, `rgba(${NAVY}, 0)`);
  ctx.fillStyle = t; ctx.fillRect(0, 0, W, topH);

  /* The brand, top left: the mark, TRAINABILITY® and COACH. A Story's top 250 is the app's. */
  const top = story ? 250 : 60;
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 12;
  if (logo) ctx.drawImage(logo, pad, top, 68, 68);
  ctx.fillStyle = "#fff";
  ctx.font = font(40, 700, "Quicksand"); spaced(ctx, 2.4);
  ctx.fillText("TRAINABILITY", pad + 86, top + 36);
  const tw = ctx.measureText("TRAINABILITY").width;
  ctx.font = font(18, 700, "Quicksand"); ctx.fillText("®", pad + 86 + tw + 2, top + 18);
  ctx.font = font(30, 500); spaced(ctx, 6); ctx.globalAlpha = 0.85;
  ctx.fillText("COACH", pad + 86, top + 74);
  ctx.globalAlpha = 1;

  /* The day and the date, top right. */
  ctx.textAlign = "right";
  ctx.font = font(30, 600); spaced(ctx, 3.6); ctx.fillStyle = SKY;
  ctx.fillText(fit(ctx, f.day.toUpperCase(), 380), W - pad, top + 30);
  ctx.font = font(28); spaced(ctx, 0); ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillText(f.date, W - pad, top + 68);
  ctx.textAlign = "left"; ctx.shadowBlur = 0; ctx.shadowColor = "transparent";

  /* The facts, from the foot up: how much room each part takes, then drawn top down. */
  const big = story ? 96 : 80, small = story ? 28 : 26;
  const pillH = story ? 64 : 56, pillFont = story ? 32 : 28;
  const rowH = 58, rowFont = 34;
  const items = story ? f.items.slice(0, 3) : f.items.slice(0, 5);
  ctx.font = font(28);
  const listLines = story ? [] : wrap(ctx, items.map(x => x.name).join(" · "), inner, 2);
  const parts = [];
  if (f.stats.length) parts.push(["stats", big + 10 + small + 6]);
  if (f.best) parts.push(["best", (story ? 30 : 20) + pillH]);
  if (story && items.length) parts.push(["rows", 28 + items.length * rowH]);
  if (!story && listLines.length) parts.push(["list", 16 + listLines.length * 40]);
  if (story && f.goal) parts.push(["goal", 26 + 36 + 16 + 14]);
  parts.push(["url", (story ? 24 : 14) + 30]);
  const bottom = story ? H - 270 : H - 56;
  let y = bottom - parts.reduce((t2, [, h]) => t2 + h, 0);

  for (const [kind, h] of parts) {
    if (kind === "stats") {
      let x = pad;
      for (const s of f.stats) {
        ctx.fillStyle = "#fff"; ctx.font = font(big, 700); spaced(ctx, -1);
        ctx.fillText(s.big, x, y + big * 0.86);
        const bw = ctx.measureText(s.big).width;
        ctx.font = font(small); spaced(ctx, 0); ctx.fillStyle = "rgba(255,255,255,0.8)";
        ctx.fillText(s.small, x, y + big + 10 + small * 0.8);
        x += Math.max(bw, ctx.measureText(s.small).width) + (story ? 56 : 48);
      }
    } else if (kind === "best") {
      const py = y + (story ? 30 : 20);
      ctx.font = font(pillFont, 500);
      const text = fit(ctx, `★ New best · ${f.best}`, inner - 60);
      const pw = ctx.measureText(text).width + 60;
      roundRect(ctx, pad, py, pw, pillH, pillH / 2);
      ctx.fillStyle = "rgba(79,168,220,0.22)"; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = "rgba(143,204,240,0.7)"; ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.fillText(text, pad + 30, py + pillH / 2 + pillFont * 0.36);
    } else if (kind === "rows") {
      let ry = y + 28;
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(pad, ry, inner, 2);
      for (const it of items) {
        ctx.font = font(rowFont, 600); const vw = ctx.measureText(it.text).width;
        ctx.fillStyle = "#fff"; ctx.textAlign = "right"; ctx.fillText(it.text, W - pad, ry + rowH / 2 + rowFont * 0.36);
        ctx.textAlign = "left"; ctx.font = font(rowFont);
        ctx.fillText(fit(ctx, it.name, inner - vw - 40), pad, ry + rowH / 2 + rowFont * 0.36);
        ry += rowH;
        ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.fillRect(pad, ry - 2, inner, 2);
      }
    } else if (kind === "list") {
      ctx.font = font(28); ctx.fillStyle = "rgba(255,255,255,0.92)";
      listLines.forEach((l, k) => ctx.fillText(l, pad, y + 16 + 30 + k * 40));
    } else if (kind === "goal") {
      ctx.font = font(30); ctx.fillStyle = "#fff";
      ctx.fillText(fit(ctx, f.goal.line, inner), pad, y + 26 + 28);
      const by = y + 26 + 36 + 16;
      roundRect(ctx, pad, by, inner, 14, 7); ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.fill();
      if (f.goal.share > 0) { roundRect(ctx, pad, by, Math.max(14, inner * f.goal.share), 14, 7); ctx.fillStyle = "#4FA8DC"; ctx.fill(); }
    } else if (kind === "url") {
      ctx.font = font(story ? 28 : 24); spaced(ctx, 1); ctx.fillStyle = "rgba(255,255,255,0.7)";
      ctx.fillText("trainabilitycoach.com", pad, y + (story ? 24 : 14) + 24);
      spaced(ctx, 0);
    }
    y += h;
  }
  ctx.restore();
}

/** The fonts the picture is drawn in, loaded (they are on the page already; a canvas doesn't ask for them). */
export async function fontsReady() {
  if (typeof document === "undefined" || !document.fonts) return;
  try { await Promise.all([font(96, 700), font(34), font(30, 600), font(30, 500), font(40, 700, "Quicksand")].map(x => document.fonts.load(x))); } catch { /* drawn in the fallback */ }
}

/** Coach's mark, for the brand. */
export function loadLogo(src = "/coach-mark.png") {
  return new Promise((resolve) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => resolve(null); i.src = src; });
}
