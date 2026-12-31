import React, { useEffect, useRef, useState } from "react";
import { FileText, ImagePlus, Plus, Trash2, Upload } from "lucide-react";
import { API, apiRequest } from "../lib/api";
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
    setF(old => old || { name: x.name, title: x.title, bio: x.bio, years: x.years ?? "", place: x.place, website: x.website });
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
          <Credentials a={a} onChanged={fill} onSignedOut={onSignedOut} />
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

/* ------------------------------------------------------------ credentials, each with its proof */

/*
 * Glenn, 31 Dec 2026: "to have a credential listed, they have to upload their documents (just like our trainers do
 * today) to verify that, and remind them to keep updating it when its about to expire". Studio's DocumentRow
 * (src/components/TrainerContract.jsx): the file picked, Billy reading the expiry date off it (*Billy read the expiry
 * date as … Is that right? If not, change the date below.*), the date, **That's right, upload** or **Upload**,
 * Dismiss; on file, *Expires …* (*Expired* in red) with the file to open, and **Replace**, here **Renew**.
 */
const FILE_KINDS = "application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayWords = (d) => { const [y, m, n] = d.split("-").map(Number); return `${MONTHS[m - 1]} ${n}, ${y}`; };
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

async function sendFile(path, query, file) {
  const res = await fetch(`${API}/api/store-profile/credentials${path}?${new URLSearchParams(query)}`, {
    method: "POST", credentials: "include", headers: { "Content-Type": "application/octet-stream" }, body: file,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const err = new Error(data.error || "That didn't work. Try again."); err.status = res.status; throw err; }
  return data;
}

function Credentials({ a, onChanged, onSignedOut }) {
  const [open, setOpen] = useState(null);   // "new" | a credential's id, to renew
  const [error, setError] = useState("");
  const docs = a.documents || [];
  const take = async (id) => {
    setError("");
    try { onChanged(await apiRequest("DELETE", `/store-profile/credentials/${id}`)); }
    catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
  };
  return (
    <div className="grid gap-2" data-store-credentials="">
      <div className="text-xs" style={muted}>Credentials</div>
      <p className="text-xs -mt-1" style={muted}>
        Each is shown on your programs once you upload the certificate, and while it&rsquo;s in date. You&rsquo;re emailed
        30 days and 7 days before one expires, and on the day.
      </p>
      {docs.map(d => (
        <div key={d.id} className="cx-card p-3 grid gap-2" data-store-credential={d.name}>
          <div className="min-w-0">
            <div className="text-base">{d.name}</div>
            <div className="text-sm" style={d.inDate ? (d.days <= 30 ? { color: "var(--amber, #B7791F)" } : muted) : { color: "var(--ember)" }}>
              {d.inDate ? "Expires" : "Expired"} {dayWords(d.expiresOn)}
              {!d.inDate && " · not shown on your programs"} ·{" "}
              {d.billyRead && <span>{d.billyRead === d.expiresOn ? "read by Billy, confirmed" : `Billy read ${dayWords(d.billyRead)}, corrected`} · </span>}
              <a href={`${API}/api/store-profile/credentials/${d.id}/file`} target="_blank" rel="noreferrer" className="cx-link inline-flex items-center gap-1"><FileText size={14} aria-hidden="true" />{d.fileName}</a>
            </div>
          </div>
          {open === d.id ? <AddCredential renew={d} onDone={(x) => { setOpen(null); onChanged(x); }} onCancel={() => setOpen(null)} onSignedOut={onSignedOut} />
            : open === null && (
              <div className="cx-btn-share">
                <button type="button" className="cx-btn-row inline-flex items-center gap-1" onClick={() => setOpen(d.id)}><Upload size={13} aria-hidden="true" /> Renew</button>
                <button type="button" className="cx-quiet text-sm" onClick={() => take(d.id)}>Take it out</button>
              </div>
            )}
        </div>
      ))}
      {open === "new" ? <AddCredential onDone={(x) => { setOpen(null); onChanged(x); }} onCancel={() => setOpen(null)} onSignedOut={onSignedOut} />
        : open === null && docs.length < (a.credentialsMax || 6) && (
          <button type="button" className="text-sm cx-link justify-self-start inline-flex items-center gap-1" onClick={() => setOpen("new")} data-store-credential-add="">
            <Plus size={15} aria-hidden="true" /> Add a credential
          </button>
        )}
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
    </div>
  );
}

function AddCredential({ renew = null, onDone, onCancel, onSignedOut }) {
  const [name, setName] = useState("");
  const [file, setFile] = useState(null);
  const [expires, setExpires] = useState("");
  const [billy, setBilly] = useState(null);   // "reading", { read, expiresOn, seen, why }, or null
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pick = async (e) => {
    const picked = e.target.files?.[0] || null;
    setFile(picked); setBilly(null); setError("");
    if (!picked) return;
    setBilly("reading");
    try {
      const out = await sendFile("/read-date", { name: renew?.name || name, type: picked.type }, picked);
      setBilly(out);
      if (out.read) setExpires(out.expiresOn);
    } catch { setBilly({ read: false }); }
  };
  const upload = async () => {
    setBusy(true); setError("");
    try {
      onDone(await sendFile("", { ...(renew ? { replaces: renew.id } : { name }), expires, fileName: file.name, type: file.type, billy: billy?.read ? billy.expiresOn : "" }, file));
    } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(false); }
  };
  const asRead = billy?.read && expires === billy.expiresOn;
  const today = todayIso();
  return (
    <div className="grid gap-2 p-3 rounded-lg" style={{ background: "var(--accent-soft)" }} data-store-credential-form="">
      {!renew && (
        <Field label="The credential" hint="such as NASM CPT">
          <input className="cx-input" value={name} onChange={e => setName(e.target.value)} maxLength={60} data-store-credential-name="" />
        </Field>
      )}
      <Field label={renew ? `The renewed ${renew.name}` : "The certificate"} hint="a PDF or a photo, up to 8 MB">
        <input type="file" accept={FILE_KINDS} onChange={pick} className="text-sm" style={{ color: "var(--ink)" }} data-store-credential-file="" />
      </Field>
      {billy === "reading" && <p className="text-sm" style={muted}><BusyWords>Billy is reading the expiry date…</BusyWords></p>}
      {billy?.read && (
        <p className="text-sm cx-card p-2">
          Billy read the expiry date as <strong>{dayWords(billy.expiresOn)}</strong>{billy.seen ? <> from &ldquo;{billy.seen}&rdquo;</> : ""}. Is that right? If not, change the date below.
          {billy.expiresOn < today && <span className="block" style={{ color: "var(--ember)" }}>That date has passed: this one has expired. Upload the renewed one.</span>}
        </p>
      )}
      {billy && billy !== "reading" && !billy.read && billy.why !== "off" && <p className="text-sm" style={muted}>Billy could not find an expiry date on it. Type the date it expires.</p>}
      <Field label="Expires">
        <input type="date" className="cx-input" min={today} value={expires} onChange={e => setExpires(e.target.value)} style={{ color: "var(--ink)" }} data-store-credential-expires="" />
      </Field>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      <div className="cx-btn-share">
        <button type="button" className="cx-btn-primary py-2 text-sm" disabled={busy || !file || !expires || (!renew && !name.trim()) || billy === "reading"} onClick={upload} data-store-credential-upload="">
          {busy ? <BusyWords>Uploading…</BusyWords> : asRead ? "That's right, upload" : "Upload"}
        </button>
        <button type="button" className="cx-quiet py-2 text-sm" onClick={onCancel}>Dismiss</button>
      </div>
    </div>
  );
}
