import React, { useRef, useState } from "react";
import { Camera, ImagePlus, X } from "lucide-react";
import { apiRequest } from "../lib/api";
import { shrinkPhoto } from "../hooks/useBilly";
import { DialogShell } from "../chrome/DialogShell";
import { BusyWords } from "../chrome/BusyWords";

/*
 * Equipment from photos of a place (Glenn, 27 Dec 2026: "Is it possible to take a picture of a room (gym floor) and
 * automatically detect equipment?", then "Yes, build it"). Studio has nothing like it.
 *
 * Three steps in one box: the photos (up to 6, made smaller here first), what Claude saw from Coach's own lists, each
 * ticked (those it wasn't sure of say "Check this" and start unticked), and Add. Add answers Yes, through the page's own calls, to each
 * kind and piece still ticked; nothing is ever answered No from a photo, as what isn't in one may be out of shot.
 * Answers already Yes, and answers set for everyone, are left as they are. The photos are not kept.
 */
const MAX = 6;

export function EquipmentFromPhotos({ place, onAdd, onClose, onSignedOut }) {
  const [photos, setPhotos] = useState([]);   // { url } data URLs, made smaller
  const [seen, setSeen] = useState(null);     // what Claude saw, with `on` for each
  const [busy, setBusy] = useState("");       // "reading" | "adding"
  const [error, setError] = useState("");
  const picker = useRef(null);

  const kindOf = (key) => place.categories.find(c => c.key === key);
  const hasItem = (label) => place.items.some(i => i.has && i.name.toLowerCase() === label.toLowerCase());

  const pick = async (files) => {
    setError("");
    const room = MAX - photos.length;
    const chosen = [...files].filter(f => f.type.startsWith("image/")).slice(0, room);
    if (files.length > room) setError(`Up to ${MAX} photos at a time.`);
    try {
      /* 1600 px, the most Claude looks at (it makes anything bigger smaller itself), for the best chance at small kit
         (Glenn, 2 Jan 2027: "enlarge the pictures just in case for better detection"; 1024 px in 1.0.420 was a wrong
         guess at the host's 502). */
      const made = await Promise.all(chosen.map(f => shrinkPhoto(f)));
      setPhotos(p => [...p, ...made.map(url => ({ url }))]);
    } catch (err) {
      setError(err.message || "That photo couldn't be opened.");
    }
  };

  const read = async () => {
    setBusy("reading"); setError("");
    try {
      const { ticket } = await apiRequest("POST", "/equipment/from-photos", {
        photos: photos.map(p => ({ type: "image/jpeg", data: p.url.split(",")[1] })),
      });
      /* Claude takes a while over several photos: asked again every 2 seconds, for up to 3 minutes. */
      let out = { done: false };
      for (let i = 0; i < 90 && !out.done; i++) {
        await new Promise(r => setTimeout(r, 2000));
        out = await apiRequest("GET", `/equipment/from-photos/${ticket}`);
      }
      if (!out.done) throw Object.assign(new Error("The photos took too long to read. Try again with fewer."), { status: 504 });
      /* Ticked, except what it wasn't sure of (tick it if it's there), and what is already a Yes here or set for everyone, which stays as it is. */
      setSeen({
        kinds: out.kinds.map(k => {
          const c = kindOf(k.key);
          const already = c?.has === true, locked = !!c?.locked;
          return { ...k, label: c?.label || k.key, already, locked, on: !already && !locked && k.sure };
        }),
        pieces: out.pieces.map(p => {
          const already = hasItem(p.label), locked = place.items.some(i => i.locked && i.name.toLowerCase() === p.label.toLowerCase());
          return { ...p, already, locked, on: !already && !locked && p.sure };
        }),
      });
    } catch (err) {
      if (err.status === 401) return onSignedOut?.();
      setError(err.status ? err.message : "Couldn't reach Coach. Check your connection and try again.");
    } finally {
      setBusy("");
    }
  };

  const toggle = (list, key) => setSeen(s => ({ ...s, [list]: s[list].map(x => (x.key === key ? { ...x, on: !x.on } : x)) }));
  const chosen = seen ? [...seen.kinds, ...seen.pieces].filter(x => x.on) : [];

  const add = async () => {
    setBusy("adding"); setError("");
    /* Closed either way: anything that couldn't be added says so on the page. */
    await onAdd({ kinds: seen.kinds.filter(k => k.on).map(k => k.key), pieces: seen.pieces.filter(p => p.on) });
    setBusy("");
    onClose();
  };

  const Row = ({ x, list }) => (
    <li className="flex items-center gap-3 py-2 border-t first:border-t-0" style={{ borderColor: "var(--iron-line)" }}>
      <input type="checkbox" id={`cx-seen-${x.key}`} className="w-5 h-5 flex-none" style={{ accentColor: "var(--accent)" }}
        checked={x.on} disabled={x.already || x.locked || !!busy} onChange={() => toggle(list, x.key)} />
      <label htmlFor={`cx-seen-${x.key}`} className="min-w-0 flex-1 text-sm">{x.label}</label>
      {x.already ? <span className="text-xs flex-none" style={{ color: "var(--iron)" }}>Already yes</span>
        : x.locked ? <span className="text-xs flex-none" style={{ color: "var(--iron)" }}>Set for everyone</span>
        : !x.sure && <span className="text-xs font-medium flex-none" style={{ color: "var(--ember)" }}>Check this</span>}
    </li>
  );

  return (
    <DialogShell title="Equipment from photos" onClose={busy ? () => {} : onClose} label="Equipment from photos"
      footer={(
        <>
          {error && <p className="text-sm mb-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
          <div className="cx-btn-share">
            {!seen ? (
              <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={!photos.length || !!busy} aria-busy={busy === "reading"} onClick={read}>
                {busy === "reading" ? <BusyWords>Looking at the photos…</BusyWords> : "Find the equipment"}
              </button>
            ) : (
              <button type="button" className="cx-btn-primary py-2.5 text-sm" disabled={!chosen.length || !!busy} aria-busy={busy === "adding"} onClick={add}>
                {busy === "adding" ? <BusyWords>Adding…</BusyWords> : chosen.length ? `Add ${chosen.length} to ${place.name}` : "Nothing ticked"}
              </button>
            )}
            <button type="button" className="cx-quiet py-2.5 text-sm" disabled={!!busy} onClick={onClose}>Cancel</button>
          </div>
        </>
      )}>
      {!seen ? (
        <div className="text-sm space-y-3" data-photos-step="choose">
          <p>
            Take or choose up to {MAX} photos of {place.name}, from different corners so nothing hides behind a rack.
            Coach looks for the equipment in them and you check what it found before anything is added.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {photos.map((p, i) => (
              <div key={i} className="relative aspect-square rounded-lg overflow-hidden" style={{ background: "var(--ghost-fill)" }}>
                <img src={p.url} alt={`Photo ${i + 1}`} className="w-full h-full object-cover" />
                <button type="button" className="absolute top-1 right-1 rounded-full p-1" disabled={!!busy}
                  style={{ background: "rgba(0,0,0,0.55)", color: "#fff" }} aria-label={`Take out photo ${i + 1}`}
                  onClick={() => setPhotos(ps => ps.filter((_, j) => j !== i))}>
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
            {photos.length < MAX && (
              <button type="button" disabled={!!busy} onClick={() => picker.current?.click()}
                className="aspect-square rounded-lg flex flex-col items-center justify-center gap-1 text-xs font-medium border-2 border-dashed"
                style={{ borderColor: "var(--iron-line)", color: "var(--accent)" }}>
                {photos.length ? <ImagePlus size={22} aria-hidden="true" /> : <Camera size={22} aria-hidden="true" />}
                {photos.length ? "Add a photo" : "Take or choose a photo"}
              </button>
            )}
          </div>
          <input ref={picker} type="file" accept="image/*" multiple hidden
            onChange={e => { pick(e.target.files); e.target.value = ""; }} />
          <p className="text-xs" style={{ color: "var(--iron)" }}>
            The photos are only looked at, never kept. It can&apos;t tell weights, such as how heavy the dumbbells go:
            add those yourself.
          </p>
        </div>
      ) : (
        <div className="text-sm" data-photos-step="check">
          {!seen.kinds.length && !seen.pieces.length ? (
            <p>No equipment was found in these photos. Try photos taken closer, or in better light.</p>
          ) : (
            <>
              <p className="mb-2">Here&apos;s what Coach found. Untick anything that isn&apos;t there. Those marked <b>Check this</b> it wasn&apos;t sure of: tick them if they&apos;re there.</p>
              {seen.kinds.length > 0 && (
                <>
                  <h3 className="text-[15px] font-semibold mt-3">The basics</h3>
                  <ul>{seen.kinds.map(x => <Row key={x.key} x={x} list="kinds" />)}</ul>
                </>
              )}
              {seen.pieces.length > 0 && (
                <>
                  <h3 className="text-[15px] font-semibold mt-3">Particular pieces</h3>
                  <ul>{seen.pieces.map(x => <Row key={x.key} x={x} list="pieces" />)}</ul>
                </>
              )}
              <p className="text-xs mt-3" style={{ color: "var(--iron)" }}>
                Only Yes is added: anything not found stays as it is, as it may just be out of the photos.
              </p>
            </>
          )}
          <button type="button" className="cx-link text-sm mt-3" disabled={!!busy} onClick={() => setSeen(null)}>Back to the photos</button>
        </div>
      )}
    </DialogShell>
  );
}
