import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Download, ImagePlus, RefreshCw, Share2, SwitchCamera, X, ImageOff } from "lucide-react";
import { apiRequest } from "../lib/api";
import { SHAPES, shapeOf, factsOf, drawPhoto, drawFrame, fontsReady, loadLogo } from "../lib/share-picture";

/*
 * Share my workout (Glenn, 2 Jan 2027; the mock he passed the same day): from the workout's summary, on the person's
 * own page. The front camera is live with the frame already over it, so they line themselves up and see the picture
 * before it is taken; Story or Square above it; the shutter, From my photos and No photo under it. Then Retake or
 * Share: the phone's share sheet with the picture (Instagram, Facebook, WhatsApp and the rest), or Save picture where
 * there is none, as Studio's year review and Momentum card (src/public/YearReview.jsx, MomentumCard.jsx, the same
 * canShare check and words). The photo stays on the phone: nothing is sent or kept.
 *
 *   s        the summary (WorkoutSummary's `s`), its items with `ex` and `work`
 *   onClose  () => void
 */
const canShareFiles = () => typeof navigator !== "undefined" && !!navigator.canShare && (() => {
  try { return navigator.canShare({ files: [new File([""], "x.png", { type: "image/png" })] }); } catch { return false; }
})();

export function ShareWorkout({ s, onClose }) {
  const [shape, setShape] = useState("story");
  const [facts, setFacts] = useState(() => factsOf(s));
  /* live: the camera; taken: a photo or none (photo null). */
  const [mode, setMode] = useState("live");
  const [camera, setCamera] = useState("asking"); // asking | on | none
  const [facing, setFacing] = useState("user");
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState("");
  const canvas = useRef(null);
  const video = useRef(null);
  const frame = useRef(null); // the frame drawn once per shape, laid over each video frame
  const logo = useRef(null);
  const photo = useRef(null); // { src, pw, ph, mirror } once taken; null for No photo
  const file = useRef(null);
  const canShare = canShareFiles();
  const paintNow = useRef(() => {}); // this render's paint, for the camera's loop

  /* The facts: a New best needs the bests before this workout; the goal line, the client's goal. */
  useEffect(() => {
    let alive = true;
    const ids = [...new Set((s.items || []).map(x => x.ex).filter(Boolean))];
    const q = new URLSearchParams({ ids: ids.join(","), before: s.doneOn || "", ...(s.logId ? { except: s.logId } : { latest: "1" }) });
    Promise.all([
      ids.length ? apiRequest("GET", `/me/bests?${q}`).then(r => r.bests || {}).catch(() => ({})) : {},
      apiRequest("GET", "/me/goal").then(r => r.goal || null).catch(() => null),
    ]).then(([bests, goal]) => alive && setFacts(factsOf(s, { bests, goal })));
    return () => { alive = false; };
  }, [s]);

  /* The frame for this shape and these facts, once the fonts and the mark are in. */
  useEffect(() => {
    let alive = true;
    (async () => {
      await fontsReady();
      if (!logo.current) logo.current = await loadLogo();
      const { w, h } = shapeOf(shape);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      drawFrame(c.getContext("2d"), shape, facts, logo.current);
      if (alive) { frame.current = c; paintNow.current(); }
    })();
    return () => { alive = false; };
  }, [shape, facts]); // eslint-disable-line react-hooks/exhaustive-deps

  /* The picture as it stands: the photo layer (the camera's frame, the photo taken, or Coach's blue), then the frame. */
  const paint = () => {
    const c = canvas.current; if (!c) return;
    const { w, h } = shapeOf(shape);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const ctx = c.getContext("2d");
    const v = video.current;
    if (mode === "live" && camera === "on" && v && v.videoWidth) drawPhoto(ctx, shape, v, { pw: v.videoWidth, ph: v.videoHeight, mirror: facing === "user" });
    else if (mode === "taken" && photo.current) drawPhoto(ctx, shape, photo.current.src, photo.current);
    else drawPhoto(ctx, shape, null);
    if (frame.current) ctx.drawImage(frame.current, 0, 0);
  };
  paintNow.current = paint;

  /* The camera, while it is live; put away when a photo is taken, or the sheet closes. */
  useEffect(() => {
    if (mode !== "live") return undefined;
    if (!navigator.mediaDevices?.getUserMedia) { setCamera("none"); return undefined; }
    let stream = null, gone = false, raf = 0;
    setCamera("asking");
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (gone) { stream.getTracks().forEach(t => t.stop()); return; }
        const v = video.current;
        v.srcObject = stream;
        await v.play().catch(() => {});
        setCamera("on");
        const loop = () => { paintNow.current(); raf = requestAnimationFrame(loop); };
        loop();
      } catch { if (!gone) setCamera("none"); }
    })();
    return () => { gone = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); };
  }, [mode, facing]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { paint(); }); // every change of shape, mode or photo

  useEffect(() => {
    const key = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); onClose(); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [onClose]);

  /* The shutter: the camera's frame as it is now, kept (mirrored as it was seen, for the front camera). */
  const take = () => {
    const v = video.current; if (!v?.videoWidth) return;
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    photo.current = { src: c, pw: c.width, ph: c.height, mirror: facing === "user" };
    setMode("taken"); setSaid("");
  };
  const picked = (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => { photo.current = { src: img, pw: img.naturalWidth, ph: img.naturalHeight, mirror: false }; setMode("taken"); setSaid(""); URL.revokeObjectURL(url); };
    img.onerror = () => { setSaid("That photo couldn't be opened. Try another."); URL.revokeObjectURL(url); };
    img.src = url;
  };
  const noPhoto = () => { photo.current = null; setMode("taken"); setSaid(""); };
  const retake = () => { photo.current = null; setMode("live"); setSaid(""); };

  const share = async () => {
    const c = canvas.current; if (!c) return;
    setBusy(true); setSaid("");
    try {
      paint();
      const blob = await new Promise(resolve => c.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("no picture");
      const name = `my-workout-${facts.doneOn}-${shape}.png`;
      const f = new File([blob], name, { type: "image/png" });
      if (canShare) {
        /* Something chosen on the phone's share sheet (saved, sent, posted): done, so the dialog closes (Glenn, 2 Jan 2027:
           "After i click share, and say, I just saved the picture, it just goes back to this dialog like nothing happened").
           Cancel on the sheet leaves it open, to retake or change the shape. */
        try { await navigator.share({ files: [f], title: "My workout" }); } catch (err) { if (err?.name === "AbortError") return; throw err; }
        onClose();
        return;
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        setSaid("Saved to your downloads.");
      }
    } catch { setSaid("The picture couldn't be made. Try again."); }
    finally { setBusy(false); }
  };

  const story = shape === "story";
  /* The frame's size, worked out from the room it has (Glenn, 2 Jan 2027, on an iPad: "The frame and picture seems to
     be being stretched for the square version"): the aspect ratio alone lost to the full height on a wide screen, and
     the canvas was squeezed into a tall box. Now the biggest 9:16 or 1:1 that fits, both sides set. */
  const room = useRef(null);
  const [fit, setFit] = useState(null);
  useEffect(() => {
    const el = room.current;
    if (!el) return undefined;
    const measure = () => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const r = story ? 9 / 16 : 1;
      const width = Math.max(0, Math.floor(Math.min(w, h * r)));
      setFit({ width, height: Math.floor(width / r) });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [story]);
  const live = mode === "live";
  return createPortal(
    <div className="fixed inset-0 flex items-stretch sm:items-center justify-center sm:p-4" style={{ zIndex: 60, background: "rgba(0,0,0,0.55)" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="cx-share-title" className="cx-card w-full sm:max-w-md flex flex-col h-[100dvh] sm:h-[92dvh] !rounded-none sm:!rounded-2xl"
        style={{ color: "var(--ink)" }} data-share-workout="">
        <div className="flex items-center justify-between px-4 py-3 border-b flex-none" style={{ borderColor: "var(--iron-line)" }}>
          <h2 id="cx-share-title" className="cx-display text-xl">Share my workout</h2>
          <button type="button" className="cx-icon-btn" onClick={onClose} aria-label="Close" title="Close"><X size={18} aria-hidden="true" /></button>
        </div>
        <div className="px-4 pt-3 flex-none">
          <div className="flex rounded-[10px] p-[3px] gap-[3px]" style={{ background: "var(--paper)" }} role="radiogroup" aria-label="Shape">
            {SHAPES.map(x => (
              <button key={x.key} type="button" role="radio" aria-checked={shape === x.key} onClick={() => setShape(x.key)} data-share-shape={x.key}
                className="flex-1 py-1.5 text-sm rounded-lg"
                style={shape === x.key ? { background: "var(--chalk)", color: "var(--ink)", fontWeight: 500, boxShadow: "0 1px 3px rgba(0,0,0,.12)" } : { color: "var(--iron)" }}>
                {x.label}
              </button>
            ))}
          </div>
        </div>
        <div ref={room} className="flex-1 min-h-0 flex items-center justify-center px-4 py-3">
          <div className="relative flex-none" style={fit ? { width: fit.width, height: fit.height } : { visibility: "hidden" }} data-share-frame="">
            <canvas ref={canvas} className="w-full h-full rounded-[14px] block" style={{ boxShadow: "0 2px 10px rgba(0,0,0,.2)" }}
              role="img" aria-label={`The picture: ${facts.day}, ${facts.date}${facts.stats.length ? `, ${facts.stats.map(x => `${x.big} ${x.small}`).join(", ")}` : ""}${facts.best ? `, new best ${facts.best}` : ""}`} data-share-canvas="" />
            {live && camera === "on" && (
              <button type="button" className="absolute top-2.5 right-2.5 rounded-full p-2" style={{ background: "rgba(0,0,0,.45)", color: "#fff" }}
                onClick={() => setFacing(f => (f === "user" ? "environment" : "user"))} aria-label="Switch camera" title="Switch camera" data-share-flip="">
                <SwitchCamera size={18} aria-hidden="true" />
              </button>
            )}
            {live && camera === "none" && (
              <p className="absolute inset-x-3 top-3 text-sm rounded-lg px-3 py-2" style={{ background: "rgba(0,0,0,.6)", color: "#fff" }} data-share-no-camera="">
                The camera couldn't be opened. Choose a photo, or share it with no photo.
              </p>
            )}
          </div>
          <video ref={video} muted playsInline className="hidden" />
        </div>
        {said && <p className="px-4 text-sm text-center flex-none" role="status" style={{ color: "var(--iron)" }}>{said}</p>}
        <div className="px-4 pt-2 pb-4 flex-none" style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}>
          {live ? (
            <div className="flex items-center justify-around">
              <button type="button" className="cx-link flex flex-col items-center gap-1 text-xs w-24" onClick={() => file.current?.click()} data-share-pick="">
                <ImagePlus size={20} aria-hidden="true" />From my photos
              </button>
              <button type="button" className="rounded-full flex items-center justify-center disabled:opacity-40" disabled={camera !== "on"} onClick={take}
                style={{ width: 74, height: 74, border: "5px solid var(--accent)" }} aria-label="Take the photo" data-share-shutter="">
                <span className="block rounded-full" style={{ width: 54, height: 54, background: "var(--accent)" }}>
                  {camera === "asking" && <Camera size={22} aria-hidden="true" className="m-auto mt-4" style={{ color: "#fff" }} />}
                </span>
              </button>
              <button type="button" className="cx-link flex flex-col items-center gap-1 text-xs w-24" onClick={noPhoto} data-share-none="">
                <ImageOff size={20} aria-hidden="true" />No photo
              </button>
            </div>
          ) : (
            <div className="grid gap-2" style={{ gridTemplateColumns: "1fr 1.4fr" }}>
              <button type="button" className="cx-btn-quiet py-2.5 text-sm flex items-center justify-center gap-2" onClick={retake} data-share-retake="">
                <RefreshCw size={16} aria-hidden="true" />{photo.current ? "Retake" : "Take a photo"}
              </button>
              <button type="button" className="cx-btn-primary py-2.5 text-sm flex items-center justify-center gap-2 disabled:opacity-40" disabled={busy} onClick={share} data-share-go="">
                {canShare ? <Share2 size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />}
                {busy ? "Making it…" : canShare ? "Share" : "Save picture"}
              </button>
            </div>
          )}
          <input ref={file} type="file" accept="image/*" onChange={picked} className="hidden" aria-label="Choose a photo" />
        </div>
      </div>
    </div>,
    document.body,
  );
}
