import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { BusyWords } from "../chrome/BusyWords";
import { AssistantMark } from "../billy/AssistantMark";
import { loadImage } from "./StoreListing";

/*
 * The author's store profile, step 2 of the Program Store (Glenn, 31 Dec 2026: "Start step 2"; docs/PROGRAM-STORE.md,
 * server/store-profile.js): who they are on all their listings, made once. Studio's own trainer profile is the
 * template (its ProfileTab, "What clients see"): the bio's placeholder, its count under the box, Billy's "Summarize
 * your bio" and his version in a dialog of its own with Use this and Keep mine, the website written like janefit.com.
 * The photo is a square cut in the browser, as Studio cuts a product's.
 */
const muted = { color: "var(--iron)" };
const PHOTO = 600;

/* The middle square of a picture, 600 × 600 at most, as a JPEG. */
function photoCut(img) {
  const side = Math.min(img.naturalWidth, img.naturalHeight), n = Math.min(PHOTO, side);
  const c = document.createElement("canvas"); c.width = n; c.height = n;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, n, n);
  g.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, n, n);
  return c.toDataURL("image/jpeg", 0.85);
}

const initials = (name = "") => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase() || "").join("") || "?";

/** Their face on the store: the photo, or their initials on a disc. */
export function AuthorFace({ a, size = 44 }) {
  return a.photoUrl
    ? <img src={a.photoUrl} alt="" className="rounded-full object-cover flex-none" style={{ width: size, height: size }} />
    : <span className="rounded-full grid place-items-center flex-none" aria-hidden="true"
        style={{ width: size, height: size, background: "var(--accent)", color: "#fff", fontWeight: 500, fontSize: size * 0.36 }}>{initials(a.shownName)}</span>;
}

/** "NASM CPT · CSCS · 8 years coaching" */
export const credentialLine = (a) => [...(a.credentials || []), a.years != null && a.years > 0 ? `${a.years} year${a.years === 1 ? "" : "s"} coaching` : ""].filter(Boolean).join(" · ");

function Field({ label, hint, children }) {
  return (
    <label className="grid gap-1 text-xs" style={muted}>
      <span>{label}{hint && <span> · {hint}</span>}</span>
      {children}
    </label>
  );
}

/** Write the store profile. Opened from Settings and from a template's Store listing; `onSaved(profile)` after Save. */
export function StoreProfileDialog({ onClose, onSaved, onSignedOut }) {
  const [a, setA] = useState(null);
  const [f, setF] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [billy, setBilly] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const file = useRef(null);
  const fail = (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };
  const fill = (x) => {
    setA(x);
    setF(old => old || { name: x.name, title: x.title, bio: x.bio, credentials: x.credentials.join(", "), years: x.years ?? "", place: x.place, website: x.website });
  };
  useEffect(() => { apiRequest("GET", "/store-profile").then(fill, fail); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => { setF(x => ({ ...x, [k]: e.target.value })); setError(""); };

  const photo = async (e) => {
    const picked = e.target.files?.[0]; e.target.value = "";
    if (!picked) return;
    setBusy(true); setError("");
    try { fill(await apiRequest("POST", "/store-profile/photo", { photo: photoCut(await loadImage(picked)) })); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };
  const noPhoto = async () => {
    setBusy(true); setError("");
    try { fill(await apiRequest("DELETE", "/store-profile/photo")); } catch (err) { fail(err); } finally { setBusy(false); }
  };
  const shorter = async () => {
    setDrafting(true); setError("");
    try { setBilly((await apiRequest("POST", "/store-profile/shorter-bio", { bio: f.bio })).bio); }
    catch (err) { fail(err); } finally { setDrafting(false); }
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { const out = await apiRequest("PUT", "/store-profile", f); setA(out); onSaved?.(out); }
    catch (err) { fail(err); } finally { setBusy(false); }
  };

  const L = a?.limits || { name: 60, title: 60, bio: 300, credential: 60, place: 80 };
  return (
    <DialogShell as="form" onSubmit={save} onClose={onClose} title="Store profile"
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy || !f} aria-busy={busy} data-store-profile-save="">{busy ? "Saving…" : "Save"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      {!f ? <p className="text-sm" style={muted}><BusyWords>Loading…</BusyWords></p> : (
        <div className="grid gap-4" data-store-profile="">
          <p className="text-sm" style={muted}>
            Who you are on the Program Store, on every program you list. Clients and members read it before they buy, so
            write it for them.
          </p>
          <div className="flex items-center gap-3" data-store-profile-photo="">
            <AuthorFace a={{ ...a, shownName: f.name || a.shownName }} size={64} />
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              <button type="button" className="cx-btn-row" onClick={() => file.current?.click()} disabled={busy}>
                <ImagePlus size={15} aria-hidden="true" /> {a.photoUrl ? "Change the photo" : "Add a photo"}
              </button>
              {a.photoUrl && <button type="button" className="text-sm cx-link" onClick={noPhoto} disabled={busy}><Trash2 size={15} aria-hidden="true" /> Take it out</button>}
            </div>
            <input ref={file} type="file" accept="image/*" className="hidden" onChange={photo} data-store-profile-file="" />
          </div>
          <Field label="Your name on the store" hint="leave it empty to use your own">
            <input className="cx-input" value={f.name} onChange={set("name")} maxLength={L.name} placeholder={a.shownName} />
          </Field>
          <Field label="Title">
            <input className="cx-input" value={f.title} onChange={set("title")} maxLength={L.title} placeholder="e.g. Strength coach" />
          </Field>
          <Field label="Bio">
            <textarea className="cx-input" rows={4} value={f.bio} onChange={set("bio")} maxLength={L.bio} data-store-profile-bio=""
              placeholder="Who you are, how you train, and who you train best" />
            <span className="flex justify-between items-start gap-2">
              {f.bio.trim() ? (
                <button type="button" className="cx-btn-quiet text-sm px-3 py-1.5 flex items-center gap-1.5" onClick={shorter} disabled={drafting}>
                  <AssistantMark size={18} id="store-bio-billy" still mood="normal" />
                  {drafting ? <BusyWords>Billy is summarizing…</BusyWords> : "Summarize your bio"}
                </button>
              ) : <span />}
              <span className="tabular-nums flex-none">{f.bio.length}/{L.bio}</span>
            </span>
          </Field>
          <Field label="Credentials" hint="with commas between, such as NASM CPT, CSCS">
            <input className="cx-input" value={f.credentials} onChange={set("credentials")} />
          </Field>
          <p className="text-xs -mt-2" style={muted}>Shown as you write them. They&rsquo;re marked Verified once the store has seen proof.</p>
          <Field label="Years coaching">
            <input className="cx-input" inputMode="numeric" value={f.years} onChange={set("years")} maxLength={2} />
          </Field>
          <Field label="Where you coach" hint="if you like">
            <input className="cx-input" value={f.place} onChange={set("place")} maxLength={L.place} placeholder="e.g. Portland, Oregon" />
          </Field>
          <Field label="Website" hint="if you like">
            <input className="cx-input" value={f.website} onChange={set("website")} maxLength={200} placeholder="janefit.com" inputMode="url" />
          </Field>
          {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        </div>
      )}
      {billy !== null && (
        <DialogShell title="Billy's version" onClose={() => setBilly(null)}
          footer={(
            <div className="cx-btn-share">
              <button type="button" className="cx-btn-primary py-2.5 text-sm" onClick={() => { setF(x => ({ ...x, bio: billy })); setBilly(null); }}>Use this</button>
              <button type="button" className="cx-quiet py-2.5 text-sm" onClick={() => setBilly(null)}>Keep mine</button>
            </div>
          )}>
          <div className="flex items-start gap-3">
            <AssistantMark size={40} id="store-bio-billy-dialog" mood="normal" />
            <p className="text-base">Here&rsquo;s your bio in one paragraph. Nothing is saved until you press Save.</p>
          </div>
          <div className="mt-3 p-3 text-base cx-card" style={{ whiteSpace: "pre-line" }}>{billy}</div>
          <div className="text-xs mt-1 text-right tabular-nums" style={muted}>{billy.length} characters — yours is {f.bio.length}</div>
        </DialogShell>
      )}
    </DialogShell>
  );
}
