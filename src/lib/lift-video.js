import { BONES, MAX_SECONDS, stillLabel } from "./lift-measure";

/**
 * The phone's half of Billy checking a lift (lift-measure.js says what and why): the clip is played through Google's
 * MediaPipe Pose here, in the browser, a frame at a time, and never leaves the phone (Glenn, 28 Dec 2026: "Only stills
 * and numbers"). The tracker's files are Coach's own (server/index.js serves its WebAssembly from the npm package;
 * the model is in public/models), so nothing is fetched from Google.
 */

const WASM = "/mediapipe/wasm";
const MODEL = "/models/pose_landmarker_full.task";

let made = null;
/* One tracker for the page, made the first time it is needed: the phone's graphics chip where it can, else its
   processor. */
async function tracker() {
  if (made) return made;
  made = (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const files = await FilesetResolver.forVisionTasks(WASM);
    const options = (delegate) => ({
      baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "VIDEO", numPoses: 1,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    try { return await PoseLandmarker.createFromOptions(files, options("GPU")); } catch { return PoseLandmarker.createFromOptions(files, options("CPU")); }
  })();
  try { return await made; } catch (err) { made = null; throw err; }
}

const once = (el, ok, bad = "error") => new Promise((resolve, reject) => {
  const done = () => { el.removeEventListener(ok, done); el.removeEventListener(bad, fail); resolve(); };
  const fail = () => { el.removeEventListener(ok, done); el.removeEventListener(bad, fail); reject(new Error("That video couldn't be played here. Try another, or film it again.")); };
  el.addEventListener(ok, done); el.addEventListener(bad, fail);
});
async function seek(video, t) {
  if (Math.abs(video.currentTime - t) < 0.001) return;
  const p = once(video, "seeked");
  video.currentTime = t;
  await p;
}

/** The clip, opened: `{ video, url, width, height, seconds }`. Throws with words for the screen. */
export async function openClip(file) {
  if (!file || !/^video\//.test(file.type || "video/")) throw new Error("Choose a video of the set.");
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.preload = "auto";
  video.setAttribute("playsinline", ""); video.setAttribute("muted", "");
  const ready = once(video, "loadeddata");
  video.src = url;
  try { await ready; } catch (err) { URL.revokeObjectURL(url); throw err; }
  /* Safari draws a frame only once a video has played: a moment of it, muted, then back to the start. */
  try { await video.play(); video.pause(); } catch { /* seeking still works where play is refused */ }
  const seconds = video.duration;
  if (!Number.isFinite(seconds) || seconds < 1) { URL.revokeObjectURL(url); throw new Error("That video is too short. Film the whole set."); }
  if (seconds > MAX_SECONDS + 1) { URL.revokeObjectURL(url); throw new Error("That video is longer than a minute and a half. Film one set, or trim it on the phone first."); }
  return { video, url, width: video.videoWidth, height: video.videoHeight, seconds };
}

/**
 * Every frame's body, `[{ t, lm }]`: 15 frames a second for a clip up to half a minute, 10 for a longer one.
 * `onProgress(0..1)`; `isStopped()` ends it early (Cancel).
 */
export async function trackClip(clip, { onProgress = () => {}, isStopped = () => false } = {}) {
  const pose = await tracker();
  const fps = clip.seconds <= 30 ? 15 : 10;
  /* Each frame drawn on a small canvas first and that given to the tracker: it reads a picture this size as well as a
     big one, and faster. */
  const scale = Math.min(1, 640 / Math.max(clip.width, clip.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(clip.width * scale)); canvas.height = Math.max(1, Math.round(clip.height * scale));
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const frames = [];
  let last = -1;
  for (let t = 0; t < clip.seconds - 0.02; t += 1 / fps) {
    if (isStopped()) return null;
    await seek(clip.video, t);
    let ms = Math.round(t * 1000);
    if (ms <= last) ms = last + 1;
    last = ms;
    g.drawImage(clip.video, 0, 0, canvas.width, canvas.height);
    const out = pose.detectForVideo(canvas, ms);
    const lm = out?.landmarks?.[0];
    frames.push({ t, lm: lm ? lm.map(p => ({ x: p.x, y: p.y, visibility: p.visibility ?? 1 })) : null });
    onProgress(Math.min(1, t / clip.seconds));
    /* A breath for the page, so the bar moves. */
    if (frames.length % 5 === 0) await new Promise(r => setTimeout(r, 0));
  }
  onProgress(1);
  return frames;
}

const LONG_SIDE = 1000;
/**
 * The stills, each a JPEG data URI with the skeleton drawn on and its label in the corner: `[{ label, rep, what,
 * dataUrl }]`, the same order as `measured.stills`.
 */
export async function drawStills(clip, frames, measured) {
  const scale = Math.min(1, LONG_SIDE / Math.max(clip.width, clip.height));
  const cw = Math.round(clip.width * scale), ch = Math.round(clip.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = cw; canvas.height = ch;
  const g = canvas.getContext("2d");
  const out = [];
  for (const s of measured.stills) {
    await seek(clip.video, s.t);
    g.drawImage(clip.video, 0, 0, cw, ch);
    const lm = frames[s.frame]?.lm;
    if (lm) drawSkeleton(g, lm, cw, ch);
    const label = stillLabel(s, measured.lift);
    drawLabel(g, label, cw);
    out.push({ label, rep: s.rep, what: s.what, dataUrl: canvas.toDataURL("image/jpeg", 0.8) });
  }
  return out;
}

function drawSkeleton(g, lm, w, h) {
  const seen = (p) => p && (p.visibility == null || p.visibility >= 0.5);
  const lw = Math.max(3, Math.round(Math.min(w, h) / 160));
  g.lineCap = "round";
  for (const [color, width] of [["rgba(255,255,255,0.9)", lw + 3], ["#007BA7", lw]]) {
    g.strokeStyle = color; g.lineWidth = width;
    for (const [a, b] of BONES) {
      if (!seen(lm[a]) || !seen(lm[b])) continue;
      g.beginPath(); g.moveTo(lm[a].x * w, lm[a].y * h); g.lineTo(lm[b].x * w, lm[b].y * h); g.stroke();
    }
  }
  for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    if (!seen(lm[i])) continue;
    g.beginPath(); g.arc(lm[i].x * w, lm[i].y * h, lw * 1.3, 0, Math.PI * 2);
    g.fillStyle = "#fff"; g.fill(); g.lineWidth = Math.max(2, lw / 2); g.strokeStyle = "#172A3A"; g.stroke();
  }
}

function drawLabel(g, text, w) {
  const size = Math.max(16, Math.round(w / 28));
  g.font = `500 ${size}px Roboto, system-ui, sans-serif`;
  const pad = Math.round(size * 0.45);
  const tw = g.measureText(text).width;
  g.fillStyle = "rgba(23,42,58,0.78)";
  g.fillRect(pad, pad, tw + pad * 2, size + pad * 1.4);
  g.fillStyle = "#fff";
  g.textBaseline = "top";
  g.fillText(text, pad * 2, pad * 1.7);
}

/** The clip let go of once it is measured: nothing of it is kept. */
export function closeClip(clip) {
  if (!clip) return;
  try { clip.video.removeAttribute("src"); clip.video.load(); } catch { /* gone */ }
  URL.revokeObjectURL(clip.url);
}
