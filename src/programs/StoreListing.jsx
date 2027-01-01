import React, { useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Hand, ImagePlus, Lock, Pencil, Plus, Send, Store, Trash2, Undo2, UserRound, X, Check } from "lucide-react";
import { apiRequest } from "../lib/api";
import { DialogShell } from "../chrome/DialogShell";
import { BusyWords } from "../chrome/BusyWords";
import { Select } from "../chrome/Picker";
import { AuthorFace, credentialLine } from "./StoreProfile";

/*
 * A template's Store listing, step 1 of the Program Store (Glenn, 31 Dec 2026: "Yes, start step 1";
 * docs/PROGRAM-STORE.md, server/store-listing.js): what the author writes, the cover with its square for the tiles,
 * up to five more pictures, the facts the program gives itself, what is still to do before it can be sent for review,
 * and a preview of the program's page as a client or member will see it. Studio's Store has one 600-pixel square and
 * no page of its own, so the page is made here, in Coach's parts; the picture is cut in the browser as Studio's is
 * (src/lib/images.js toProductDataUrl: a canvas, a JPEG at 0.85).
 */
const muted = { color: "var(--iron)" };
const line = { borderColor: "var(--iron-line)" };
export const LEVEL = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
export const money = (cents) => (cents == null ? "" : cents === 0 ? "Free" : `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dateWords = (iso) => { const d = new Date(iso); return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`; };
/* Where a listing stands (server/store-review.js reviewOf), as its pill says it. */
export const STATUS = {
  draft: { label: "Draft", soft: true }, sent: { label: "Waiting for review", soft: true }, changes: { label: "Changes asked", warn: true },
  listed: { label: "Listed" }, off: { label: "Off sale", soft: true },
};
export function StatusPill({ status }) {
  const s = STATUS[status] || STATUS.draft;
  return (
    <span className="text-xs px-2 py-0.5 rounded-full" data-store-status={status}
      style={s.warn ? { background: "var(--ember)", color: "#fff", fontWeight: 500 } : s.soft ? { background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 500 } : { background: "var(--accent)", color: "#fff", fontWeight: 500 }}>
      {s.label}
    </span>
  );
}

/* ------------------------------------------------------------ pictures, cut in the browser */

const COVER_W = 1600, COVER_H = 900, SQUARE = 600, PICTURE_LONG = 1600;
export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file isn't a picture Coach can read. Try a JPEG or PNG.")); };
    img.src = url;
  });
}
const jpeg = (canvas) => canvas.toDataURL("image/jpeg", 0.85);
/* The cover: the middle of the picture at 16:9, 1600 × 900 at most. */
function coverCut(img) {
  const ratio = 16 / 9;
  let sw = img.naturalWidth, sh = sw / ratio;
  if (sh > img.naturalHeight) { sh = img.naturalHeight; sw = sh * ratio; }
  const sx = (img.naturalWidth - sw) / 2, sy = (img.naturalHeight - sh) / 2;
  const w = Math.min(COVER_W, Math.round(sw)), h = Math.round(w / ratio);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
  g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return c;
}
/* The square for the tiles, from the cover, `at` (0 to 1) across it. */
function squareCut(cover, at) {
  const side = cover.height, x = Math.round((cover.width - side) * at);
  const n = Math.min(SQUARE, side);
  const c = document.createElement("canvas"); c.width = n; c.height = n;
  c.getContext("2d").drawImage(cover, x, 0, side, side, 0, 0, n, n);
  return c;
}
/* One more picture, its longer side 1600 at most. */
function pictureCut(img) {
  const k = Math.min(1, PICTURE_LONG / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/* ------------------------------------------------------------ on the template's page */

/** The Store listing on a template's page: where it stands, what is still to do, Edit and Preview. */
/*
 * Where it stands and the step after (step 3, getting listed; Glenn, 31 Dec 2026: masters let trainers in, any master
 * reviews), with the store's switch said plainly while it is closed ("not visible anywhere publicly").
 */
export function StoreListingSection({ p, onEdit, onPreview, onProfile, onChanged, onSignedOut }) {
  const l = p.storeListing;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState(false);
  if (!l) return null;
  const ready = l.ready.filter(r => !r.soon);
  const done = ready.filter(r => r.done).length;
  const all = done === ready.length;
  const act = async (path) => {
    setBusy(true); setError("");
    try {
      if (path === "ask") { await apiRequest("POST", "/store/ask-to-list"); setAsked(true); }
      else onChanged?.(await apiRequest("POST", `/programs/${p.id}/store/${path}`, {}));
    } catch (err) { if (err.status === 401) onSignedOut?.(); else setError(err.message); }
    finally { setBusy(false); }
  };
  const canSend = l.mayList && (l.status === "draft" || l.status === "changes" || ((l.status === "listed" || l.status === "off") && l.changed));
  const words = l.status === "sent" ? `Waiting for a master's review, sent ${dateWords(l.review.at)}. You're told when they decide.`
    : l.status === "changes" ? null
    : l.status === "listed" ? `Listed ${dateWords(l.listedAt)}, approved by ${l.listedBy?.name || "a master"}.${l.changed ? " You've changed it since: the store shows it as it was approved until you send the changes and a master approves them." : ""}`
    : l.status === "off" ? `Off sale. It was listed ${dateWords(l.listedAt)}.${l.changed ? " You've changed it since: send the changes for review to put it back." : ""}`
    : all ? (l.mayList ? "Everything is written. Send it for review: a master reads it before it goes on the store." : "Everything is written.")
    : `${done} of ${ready.length} done. Clients and members will buy it from the Program Store.`;
  return (
    <div className="mt-3 pt-3 border-t" style={line} role="group" aria-label="Store listing" data-store-listing="">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-semibold flex items-center gap-1.5"><Store size={15} style={{ color: "var(--accent)" }} aria-hidden="true" /> Store listing</span>
        <StatusPill status={l.status} />
      </div>
      {words && <p className="text-sm mt-1" style={muted}>{words}</p>}
      {l.status === "changes" && (
        <div className="cx-card p-3 mt-2 text-sm" data-store-changes="">
          <div className="text-xs" style={muted}>{l.review.by?.name || "A master"} asked for changes, {dateWords(l.review.at)}</div>
          <p className="mt-1 whitespace-pre-line">{l.review.note}</p>
          <p className="text-xs mt-1" style={muted}>Change the listing, then send it again.</p>
        </div>
      )}
      {!l.storeOpen && <p className="text-xs mt-1" style={muted} data-store-closed="">The Program Store isn&rsquo;t open yet. Programs listed now go on sale when it opens.</p>}
      {(l.status === "draft" || l.status === "changes") && <StoreReady l={l} />}
      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3">
        <button type="button" className="cx-btn-row" onClick={onEdit} data-store-edit=""><Pencil size={15} aria-hidden="true" /> Edit the listing</button>
        <button type="button" className="text-sm cx-link" onClick={onPreview} data-store-preview=""><Eye size={15} aria-hidden="true" /> Preview</button>
        {onProfile && <button type="button" className="text-sm cx-link" onClick={onProfile} data-store-profile-open=""><UserRound size={15} aria-hidden="true" /> Your store profile</button>}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 mt-3" data-store-steps="">
        {canSend && (
          <button type="button" className="cx-btn-row" disabled={busy || !all} onClick={() => act("send")} data-store-send="">
            <Send size={15} aria-hidden="true" /> {l.status === "listed" || l.status === "off" ? "Send the changes for review" : l.status === "changes" ? "Send it again" : "Send for review"}
          </button>
        )}
        {l.status === "sent" && <button type="button" className="cx-btn-row" disabled={busy} onClick={() => act("withdraw")} data-store-withdraw=""><Undo2 size={15} aria-hidden="true" /> Take it back</button>}
        {l.status === "listed" && <button type="button" className="cx-btn-row" disabled={busy} onClick={() => act("off")} data-store-off=""><EyeOff size={15} aria-hidden="true" /> Take it off sale</button>}
        {l.status === "off" && !l.changed && l.mayList && <button type="button" className="cx-btn-row" disabled={busy} onClick={() => act("on")} data-store-on=""><Store size={15} aria-hidden="true" /> Put it back on sale</button>}
        {!l.mayList && (asked
          ? <p className="text-sm" style={muted} data-store-asked="">Asked. The masters are told; you can send it for review once one lets you in.</p>
          : <span className="grid gap-1">
              <span className="text-sm" style={muted}>A master lets trainers list on the Program Store.</span>
              <button type="button" className="cx-btn-row justify-self-start" disabled={busy} onClick={() => act("ask")} data-store-ask=""><Hand size={15} aria-hidden="true" /> Ask to list</button>
            </span>)}
      </div>
      {error && <p className="text-sm mt-2" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
    </div>
  );
}

/* ------------------------------------------------------------ the editor */

const priceWords = (cents) => (cents == null ? "" : (cents / 100).toFixed(cents % 100 ? 2 : 0));
/* "29", "$29.00" → 2900; "" → null; anything else → NaN. */
function centsOf(v) {
  const t = String(v || "").replace(/[$,\s]/g, "");
  if (!t) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return NaN;
  return Math.round(Number(t) * 100);
}

function Field({ label, hint, children }) {
  return (
    <label className="grid gap-1 text-xs" style={muted}>
      <span>{label}{hint && <span> · {hint}</span>}</span>
      {children}
    </label>
  );
}

/** Edit the listing: the words, the price, the pictures. Words are saved with Save; a picture as soon as it is chosen. */
export function StoreListingDialog({ p, onClose, onChanged, onSignedOut }) {
  const l = p.storeListing;
  const [f, setF] = useState(() => ({
    title: l.title || "", line: l.line, about: l.about, forWho: l.forWho, notFor: l.notFor, expect: l.expect, taste: l.taste || "",
    price: priceWords(l.priceCents), category: l.category, tags: l.tags.join(", "), rights: l.rights,
    faq: l.faq.length ? l.faq : [],
  }));
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fail = (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.message || "That didn't work. Try again."); };
  const send = async (method, path, body) => {
    setBusy(true); setError("");
    try { const out = await apiRequest(method, `/programs/${p.id}/store/${path}`, body); onChanged(out); return out; }
    catch (err) { fail(err); return null; } finally { setBusy(false); }
  };

  /* The cover: a new picture, cut to 16:9, the square chosen along it, then sent. */
  const [source, setSource] = useState(null);
  const [at, setAt] = useState(0.5);
  const [preview, setPreview] = useState(null);
  useEffect(() => {
    if (!source) { setPreview(null); return; }
    const cover = coverCut(source);
    setPreview({ cover: jpeg(cover), square: jpeg(squareCut(cover, at)) });
  }, [source, at]);
  const pickCover = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try { setSource(await loadImage(file)); setAt(0.5); } catch (err) { setError(err.message); }
  };
  const useCover = async () => { if (await send("POST", "cover", { cover: preview.cover, square: preview.square })) setSource(null); };
  const pickPicture = async (e) => {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    try { await send("POST", "pictures", { picture: jpeg(pictureCut(await loadImage(file))) }); } catch (err) { setError(err.message); }
  };
  const coverInput = useRef(null), pictureInput = useRef(null);

  async function save(e) {
    e.preventDefault();
    const priceCents = centsOf(f.price);
    if (Number.isNaN(priceCents)) { setError("Write the price in dollars, such as 29 or 29.50."); return; }
    const out = await send("PUT", "listing", {
      title: f.title, line: f.line, about: f.about, forWho: f.forWho, notFor: f.notFor, expect: f.expect, taste: f.taste, priceCents,
      category: f.category, tags: f.tags.split(",").map(t => t.trim()).filter(Boolean), rights: f.rights,
      faq: f.faq.filter(x => x.q.trim() || x.a.trim()),
    });
    if (out) onClose();
  }
  const ta = (k, rows = 3) => <textarea className="cx-input" rows={rows} maxLength={l.limits[k]} value={f[k]} onChange={set(k)} style={{ color: "var(--ink)" }} data-store-field={k} />;
  const left = (k) => `${f[k].length} of ${l.limits[k].toLocaleString("en-US")}`;
  const hasPictures = !!l.cover || l.pictures.length > 0 || !!source;

  return (
    <DialogShell title="Store listing" wide onClose={onClose} as="form" onSubmit={save}
      footer={(
        <div className="cx-btn-share">
          <button type="submit" className="cx-btn-primary py-2.5 text-sm" disabled={busy} aria-busy={busy} data-store-save="">{busy ? <BusyWords>Saving…</BusyWords> : "Save"}</button>
          <button type="button" className="cx-quiet py-2.5 text-sm" onClick={onClose}>Cancel</button>
        </div>
      )}>
      <div className="grid gap-4" data-store-dialog="">
        <p className="text-sm" style={muted}>
          What clients and members will read before they buy {p.name}. Write it for somebody who trains, not for a coach.
          The program's own facts fill themselves in.
        </p>

        <Field label="Store name" hint="leave it empty to use the template's name">
          <input className="cx-input" value={f.title} maxLength={l.limits.title} placeholder={p.name} onChange={set("title")} style={{ color: "var(--ink)" }} data-store-field="title" />
        </Field>
        <Field label="One line" hint={left("line")}>
          <input className="cx-input" value={f.line} maxLength={l.limits.line} placeholder="Get stronger in the big three, three days a week" onChange={set("line")} style={{ color: "var(--ink)" }} data-store-field="line" />
        </Field>

        {/* The cover and its square. */}
        <div className="grid gap-2" data-store-cover="">
          <span className="text-xs" style={muted}>Cover · wide (16:9), and a square of it for the store's tiles</span>
          {preview ? (
            <>
              <div className="relative rounded-xl overflow-hidden" style={{ aspectRatio: "16 / 9" }}>
                <img src={preview.cover} alt="The new cover" className="w-full h-full object-cover" />
                <div className="absolute top-0 bottom-0 border-2 border-dashed rounded-md" style={{ borderColor: "#fff", left: `${at * (100 - 56.25)}%`, width: "56.25%", boxShadow: "0 0 0 2000px rgba(0,0,0,.35)" }} aria-hidden="true" />
              </div>
              <label className="grid gap-1 text-xs" style={muted}>Where the square sits
                <input type="range" min="0" max="1" step="0.01" value={at} onChange={e => setAt(Number(e.target.value))} data-store-square="" />
              </label>
              <div className="flex flex-wrap gap-3 items-center">
                <button type="button" className="cx-btn-row" disabled={busy} onClick={useCover} data-store-use-cover=""><Check size={15} aria-hidden="true" /> Use this cover</button>
                <button type="button" className="cx-quiet text-sm" onClick={() => setSource(null)}>Cancel</button>
              </div>
            </>
          ) : l.coverUrl ? (
            <div className="flex gap-3 items-start">
              <img src={l.coverUrl} alt="The cover" className="rounded-xl object-cover" style={{ width: "62%", aspectRatio: "16 / 9" }} />
              <img src={l.squareUrl} alt="Its square, for the tiles" className="rounded-xl object-cover" style={{ width: "24%", aspectRatio: "1" }} />
            </div>
          ) : (
            <p className="text-sm" style={muted}>No cover yet. A photo of the training, or your own design, at least 1600 pixels wide is best.</p>
          )}
          {!preview && (
            <div className="flex flex-wrap gap-3">
              <button type="button" className="cx-btn-row" disabled={busy} onClick={() => coverInput.current?.click()} data-store-choose-cover="">
                <ImagePlus size={15} aria-hidden="true" /> {l.coverUrl ? "Change the cover" : "Choose a cover"}
              </button>
              {l.coverUrl && <button type="button" className="text-sm cx-link" disabled={busy} onClick={() => send("DELETE", "cover")}><Trash2 size={15} aria-hidden="true" /> Take it out</button>}
            </div>
          )}
          <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={pickCover} data-store-cover-file="" />
        </div>

        {/* Up to five more. */}
        <div className="grid gap-2" data-store-pictures="">
          <span className="text-xs" style={muted}>More pictures · {l.pictures.length} of 5</span>
          <div className="flex flex-wrap gap-2">
            {l.pictures.map(x => (
              <div key={x.tag} className="relative">
                <img src={x.url} alt="" className="rounded-lg object-cover" style={{ width: 76, height: 76 }} />
                <button type="button" className="absolute -top-2 -right-2 rounded-full p-1" style={{ background: "var(--chalk)", border: "1px solid var(--iron-line)" }}
                  aria-label="Take this picture out" disabled={busy} onClick={() => send("DELETE", `pictures/${x.tag}`)}><X size={13} aria-hidden="true" /></button>
              </div>
            ))}
            {l.pictures.length < 5 && (
              <button type="button" className="rounded-lg grid place-items-center" style={{ width: 76, height: 76, background: "var(--ghost-fill)" }} aria-label="Add a picture"
                disabled={busy} onClick={() => pictureInput.current?.click()} data-store-add-picture=""><Plus size={20} aria-hidden="true" style={muted} /></button>
            )}
          </div>
          <input ref={pictureInput} type="file" accept="image/*" className="hidden" onChange={pickPicture} />
          {hasPictures && (
            <label className="flex items-start gap-2 text-sm" style={{ color: "var(--ink)" }}>
              <input type="checkbox" checked={f.rights} onChange={set("rights")} className="mt-0.5" data-store-field="rights" />
              <span>I have the right to use these pictures, and anybody in them has agreed.</span>
            </label>
          )}
        </div>

        <Field label="About the program" hint={left("about")}>{ta("about", 5)}</Field>
        <Field label="Who it's for" hint={left("forWho")}>{ta("forWho")}</Field>
        <Field label="Not for" hint="such as an injury it doesn't suit, or somebody brand new">{ta("notFor", 2)}</Field>
        <Field label="What to expect" hint="what it does; no promised numbers">{ta("expect", 2)}</Field>
        {/* A look inside's one line (1.0.352): left empty, the page says Coach's own from the first exercise. */}
        <Field label="A taste of it" hint={`optional · empty, the page says “${p.storeListing.facts?.taste || "Starts with …"}”`}>{ta("taste", 2)}</Field>

        <div className="grid gap-2" data-store-faq="">
          <span className="text-xs" style={muted}>Questions and answers · optional, up to 6</span>
          {f.faq.map((x, i) => (
            <div key={i} className="grid gap-1.5 p-2.5 rounded-lg" style={{ background: "var(--ghost-fill)" }}>
              <input className="cx-input" placeholder="The question" maxLength={l.limits.q} value={x.q} style={{ color: "var(--ink)" }}
                onChange={e => setF(v => ({ ...v, faq: v.faq.map((y, j) => (j === i ? { ...y, q: e.target.value } : y)) }))} aria-label={`Question ${i + 1}`} />
              <textarea className="cx-input" rows={2} placeholder="Its answer" maxLength={l.limits.a} value={x.a} style={{ color: "var(--ink)" }}
                onChange={e => setF(v => ({ ...v, faq: v.faq.map((y, j) => (j === i ? { ...y, a: e.target.value } : y)) }))} aria-label={`Answer ${i + 1}`} />
              <button type="button" className="text-sm cx-link justify-self-start" onClick={() => setF(v => ({ ...v, faq: v.faq.filter((_, j) => j !== i) }))}>
                <Trash2 size={14} aria-hidden="true" /> Take it out
              </button>
            </div>
          ))}
          {f.faq.length < 6 && (
            <button type="button" className="text-sm cx-link justify-self-start" onClick={() => setF(v => ({ ...v, faq: [...v.faq, { q: "", a: "" }] }))} data-store-add-faq="">
              <Plus size={15} aria-hidden="true" /> Add a question
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Price" hint="in dollars, 0 for free">
            <input className="cx-input" inputMode="decimal" value={f.price} placeholder="29" onChange={set("price")} style={{ color: "var(--ink)" }} data-store-field="price" />
          </Field>
          <Field label="Category">
            <Select className="cx-input" value={f.category} onChange={set("category")} aria-label="Category">
              {l.categories.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="Tags" hint="up to 5, with commas between">
          <input className="cx-input" value={f.tags} placeholder="barbell, beginner" onChange={set("tags")} style={{ color: "var(--ink)" }} data-store-field="tags" />
        </Field>

        <Facts facts={l.facts} />
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      </div>
    </DialogShell>
  );
}

/* The facts the program gives itself, shown in the editor as they will be on the page. */
function Facts({ facts }) {
  const chips = factChips(facts);
  return (
    <div className="grid gap-1.5" data-store-facts="">
      <span className="text-xs" style={muted}>From the program · these fill themselves in and change with it</span>
      <div className="flex flex-wrap gap-1.5">{chips.map(c => <Chip key={c}>{c}</Chip>)}</div>
      <p className="text-sm"><span style={muted}>What you'll need: </span>{needWords(facts)}</p>
    </div>
  );
}
const Chip = ({ children, soft }) => (
  <span className="text-xs px-2.5 py-1 rounded-full" style={soft ? { background: "var(--ghost-fill)", color: "var(--ink)" } : { background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 500 }}>{children}</span>
);
const factChips = (f) => [
  f.goal, LEVEL[f.level] || f.level,
  f.weeks ? `${f.weeks} week${f.weeks === 1 ? "" : "s"}` : null,
  f.daysAWeek ? `${f.daysAWeek} day${f.daysAWeek === 1 ? "" : "s"} a week` : null,
  f.minutes ? `${f.minutes} min` : null,
].filter(Boolean);
const needWords = (f) => f.needs;

/* ------------------------------------------------------------ the preview */

/** The program's page in the store, as a client or member will see it. Nothing can be bought yet. */
export function StorePreview({ p, onClose }) {
  return (
    <DialogShell title="Preview" onClose={onClose}
      footer={<p className="text-xs" style={muted}>This is how the Program Store will show it. Nothing can be bought yet.</p>}>
      <div className="-mx-4 -mt-4"><StoreProgramPage l={p.storeListing} title={p.storeListing.title || p.name} basedOn={p.basedOn} /></div>
    </DialogShell>
  );
}

/**
 * The program's page itself: the trainer's preview and the store's (step 4; src/store/StoreBrowse.jsx) draw the same.
 * `l` is the listing's shape: the words, `coverUrl`, `pictures`, `facts`, `author`, `categories`.
 */
export function StoreProgramPage({ l, title, basedOn = null, action = null }) {
  const a = l.author;
  const creds = credentialLine(a);
  const f = l.facts;
  const category = l.categories.find(c => c.key === l.category)?.label;
  return (
      <div data-store-page="">
        <div className="relative" style={{ aspectRatio: "16 / 9", background: "linear-gradient(135deg, var(--navy, #172A3A), var(--accent))" }}>
          {l.coverUrl
            ? <img src={l.coverUrl} alt="" className="w-full h-full object-cover" />
            : <span className="absolute inset-0 grid place-items-center text-sm" style={{ color: "#fff", opacity: 0.8 }}>The cover goes here</span>}
          <span className="absolute top-3 left-3 text-xs px-2.5 py-1 rounded-full" style={{ background: "#fff", color: "#172A3A", fontWeight: 500 }}>
            {[category, LEVEL[f.level]].filter(Boolean).join(" · ")}
          </span>
        </div>
        <div className="p-4 grid gap-3">
          <div>
            <h3 className="cx-display text-2xl">{title}</h3>
            {l.line && <p className="text-sm mt-0.5" style={muted}>{l.line}</p>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {factChips(f).slice(2).map(c => <Chip key={c}>{c}</Chip>)}
            {f.sessions && <Chip soft>{f.sessions} sessions</Chip>}
          </div>
          <div className="cx-card p-3 grid gap-2" data-store-author="">
            <div className="flex gap-3 items-center">
              <AuthorFace a={a} />
              <span className="min-w-0">
                <span className="block text-xs" style={muted}>Designed by</span>
                <span className="block font-medium">{a.shownName || "You"}</span>
                {a.title && <span className="block text-xs" style={muted}>{a.title}</span>}
              </span>
            </div>
            {creds && <p className="text-xs" style={muted} data-store-author-credentials="">{creds}{a.verified ? " · Verified" : ""}</p>}
            {a.bio ? <p className="text-sm">{a.bio}</p>
              : <p className="text-xs" style={muted}>Your store profile goes here: tap Your store profile on the template to write it.</p>}
            {(a.place || a.website) && <p className="text-xs" style={muted}>{[a.place, a.website.replace(/^https?:\/\//, "")].filter(Boolean).join(" · ")}</p>}
            {basedOn && <p className="text-xs" style={muted}>Based on “{basedOn.name}” by {basedOn.by}</p>}
          </div>
          <div className="cx-card p-3 grid gap-2.5 text-sm" data-store-needs="">
            <div><div className="text-xs" style={muted}>What you'll need</div><div>{needWords(f)}</div></div>
            {l.notFor && <div className="pt-2.5 border-t" style={line}><div className="text-xs" style={muted}>Not for</div><div className="whitespace-pre-line">{l.notFor}</div></div>}
          </div>
          {l.about && <Words title="About the program" text={l.about} />}
          {l.forWho && <Words title="Who it's for" text={l.forWho} />}
          {l.expect && <Words title="What to expect" text={l.expect} />}
          <LookInside f={f} taste={l.taste} by={a.shownName} />
          {l.pictures.length > 0 && (
            <div className="flex gap-2 overflow-x-auto">{l.pictures.map(x => <img key={x.tag} src={x.url} alt="" className="rounded-lg object-cover flex-none" style={{ width: 120, height: 120 }} />)}</div>
          )}
          {l.faq.length > 0 && (
            <div className="grid gap-2">
              <h4 className="font-medium">Questions</h4>
              {l.faq.map((x, i) => <div key={i} className="text-sm"><div className="font-medium">{x.q}</div><div style={muted} className="whitespace-pre-line">{x.a}</div></div>)}
            </div>
          )}
          <div className="flex items-center justify-between gap-3 pt-1">
            <div>
              <div className="cx-display text-2xl">{l.priceCents != null ? money(l.priceCents) : "No price yet"}</div>
              <div className="text-xs" style={muted}>Updates from the author included</div>
            </div>
            {/* The buyer's own button on /me (store/StoreBuy.jsx, step 5); elsewhere a picture of it. */}
            {action || <button type="button" className="cx-btn-primary py-2.5 px-5 text-sm" disabled aria-disabled="true">{l.priceCents === 0 ? "Get it free" : "Get the program"}</button>}
          </div>
        </div>
      </div>
  );
}
/*
 * A look inside (Glenn, 1 Jan 2027: "some programs are short so we may not want to reveal too much. Maybe mention the name
 * of the workout days, and how long it is for etc. And a shorter look at the actual programs"): a row a day, its name,
 * kind, minutes and how many exercises; one line for a taste, the author's own or Coach's; the rest locked. The trainer's
 * Preview has the program's own facts, the store's page the approved ones (server/store-listing.js shownFacts).
 */
function LookInside({ f, taste, by }) {
  const days = f.days || (f.firstDay ? [{ name: f.firstDay.name, kind: "", minutes: f.minutes, exercises: f.firstDay.exercises.length }] : []);
  if (!days.length) return null;
  const own = (taste || "").trim();
  const said = own || f.taste || "";
  return (
    <div className="cx-card p-3" data-store-inside="">
      <h4 className="font-medium">A look inside</h4>
      <ul className="mt-1">
        {days.map((d, i) => (
          <li key={i} className="flex justify-between gap-3 py-1.5 text-sm border-t" style={i ? line : { borderColor: "transparent" }} data-store-inside-day={i}>
            {/* "Lower A", not "Lower A · Lower body": the kind only when the name doesn't say it. */}
            <span className="font-medium">{[d.name, d.kind && !String(d.name).toLowerCase().includes(d.kind.split(" ")[0].toLowerCase()) ? d.kind : ""].filter(Boolean).join(" · ")}</span>
            <span className="text-right" style={muted}>{[d.minutes ? `${d.minutes} min` : "", `${d.exercises} exercise${d.exercises === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
        {f.moreDays > 0 && <li className="py-1.5 text-sm border-t" style={{ ...line, ...muted }}>and {f.moreDays} more day{f.moreDays === 1 ? "" : "s"}</li>}
      </ul>
      {said && (
        <div className="mt-2 px-3 py-2.5 rounded-lg flex gap-2.5 text-sm" style={{ background: "var(--paper)" }} data-store-taste={own ? "author" : "coach"}>
          <span aria-hidden="true" className="font-bold text-lg leading-none" style={{ color: "var(--accent)" }}>“</span>
          {/* "8–12" kept on one line: a word joiner each side of the dash. */}
          <span>{said.replace(/–/g, "\u2060–\u2060")}{own && by && <span className="block text-xs mt-0.5" style={muted}>{by}</span>}</span>
        </div>
      )}
      <p className="text-sm mt-2 flex items-center gap-1.5" style={muted}><Lock size={14} aria-hidden="true" /> Every exercise, set and rep once you have it</p>
    </div>
  );
}
const Words = ({ title, text }) => (
  <div><h4 className="font-medium">{title}</h4><p className="text-sm whitespace-pre-line" style={muted}>{text}</p></div>
);

/** What is done and what isn't, for the template's page. */
export function StoreReady({ l }) {
  return (
    <ul className="grid gap-1 mt-2" data-store-ready="">
      {l.ready.map(r => (
        <li key={r.key} className="flex items-center gap-2 text-sm">
          <span className="w-4 h-4 rounded-full grid place-items-center flex-none" style={r.done ? { background: "var(--accent)", color: "#fff" } : { border: "2px solid var(--iron-line)" }} aria-hidden="true">
            {r.done && <Check size={11} />}
          </span>
          <span style={r.done ? undefined : muted}>{r.label}{r.soon ? " (comes next)" : ""}</span>
          <span className="sr-only">{r.done ? "done" : "not done"}</span>
        </li>
      ))}
    </ul>
  );
}
