import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Store } from "lucide-react";
import { apiRequest } from "../lib/api";
import { LoadingLine } from "../chrome/LoadingLine";
import { SearchBox } from "../chrome/ListParts";
import { StoreProgramPage, money, LEVEL } from "../programs/StoreListing";
import { GetProgram } from "./StoreBuy";

/*
 * The Program Store to browse, step 4 (Glenn, 31 Dec 2026: "Start step 4"; docs/PROGRAM-STORE.md): the programs on
 * sale, by category and searched, and each one's page. Studio's kiosk shop is the template (src/kiosk/Shop.jsx): a row
 * of categories over a grid of tiles, a square picture, the name and the price each; here in Coach's colours.
 *
 * The same in Coach (`base` "/store", for anybody signed in, open or not) and on a client's /me (`base` "/me/store",
 * only while the store is open). On /me (`buy`), each page has its Get button (StoreBuy.jsx, step 5); in Coach it is
 * only shown, since a program is got by the client it's for.
 */
const muted = { color: "var(--iron)" };

/* Every word typed in the name, the one line, the author, the category or a tag. */
const matches = (t, q, categories) => {
  const hay = [t.title, t.line, t.author, categories.find(c => c.key === t.category)?.label, ...(t.tags || [])].join(" ").toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
};

export function StoreBrowse({ base, onBack, onSignedOut, backLabel = "Back", buy = false, onGot }) {
  const [shelf, setShelf] = useState(null);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [here, setHere] = useState("");
  const [open, setOpen] = useState(null);
  const [page, setPage] = useState(null);
  const fail = (err) => { if (err.status === 401) onSignedOut?.(); else setError(err.code === "store_closed" ? "The Program Store isn't open yet." : err.message || "That didn't work. Try again."); };
  useEffect(() => { apiRequest("GET", `${base}/programs`).then(setShelf).catch(fail); }, [base]);
  useEffect(() => {
    if (!open) { setPage(null); return; }
    setPage(null);
    apiRequest("GET", `${base}/programs/${open}`).then(setPage).catch(fail);
    window.scrollTo?.({ top: 0 });
  }, [open, base]);

  const shown = useMemo(() => (shelf?.programs || []).filter(t => (!here || t.category === here) && matches(t, query, shelf.categories)), [shelf, here, query]);

  if (open) {
    return (
      <div className="grid gap-3" data-store-browse-page={open}>
        <div className="cx-card px-4 py-2.5"><button type="button" className="cx-link text-sm" onClick={() => setOpen(null)} data-store-browse-back=""><ArrowLeft size={16} aria-hidden="true" /> All programs</button></div>
        {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
        {!page ? (!error && <LoadingLine />) : (
          <div className="cx-card overflow-hidden">
            <StoreProgramPage l={page} title={page.title}
              action={buy ? <GetProgram page={page} onSignedOut={onSignedOut} onGot={(programId) => onGot?.({ programId, title: page.title })} /> : null} />
          </div>
        )}
        {!buy && <p className="text-xs text-center px-3 py-1.5 rounded-lg justify-self-center" style={{ ...muted, background: "var(--chalk)" }}>Clients get a program from the store on their own page.</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-3" data-store-browse="">
      {/* In a card, so it reads on /me's coloured ground as on Coach's. */}
      <div className="cx-card p-4 grid gap-1">
        {onBack && <button type="button" className="cx-link text-sm justify-self-start mb-1" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /> {backLabel}</button>}
        <h1 className="cx-display text-2xl flex items-center gap-2"><Store size={22} aria-hidden="true" style={{ color: "var(--accent)" }} /> Program Store</h1>
        <p className="text-sm" style={muted}>Programs written by Trainability coaches, to follow on your own.</p>
        {shelf && !shelf.open && <p className="text-xs mt-1" style={muted} data-store-browse-closed="">Closed: only people signed in to Coach see this until the Primary Master opens it.</p>}
      </div>
      {error && <p className="text-sm" role="alert" style={{ color: "var(--ember)" }}>{error}</p>}
      {!shelf ? (!error && <LoadingLine />) : shelf.programs.length === 0 ? (
        <div className="cx-card p-4 text-sm" style={muted} data-store-browse-empty="">No programs are on sale yet.</div>
      ) : (
        <>
          <SearchBox id="store-search" value={query} onChange={setQuery} label="Find a program" placeholder="Find a program" className="" />
          {shelf.categories.length > 1 && (
            /* Studio's aisles: one row that scrolls sideways, All first. */
            <div role="tablist" aria-label="Categories" className="flex gap-1.5 overflow-x-auto -mx-4 px-4 pb-0.5" style={{ scrollbarWidth: "none" }} data-store-categories="">
              {[{ key: "", label: "All" }, ...shelf.categories].map(c => (
                <button key={c.key || "all"} type="button" role="tab" aria-selected={here === c.key} onClick={() => setHere(c.key)}
                  className={`flex-none px-3.5 py-1.5 text-sm rounded-full border whitespace-nowrap ${here === c.key ? "cx-chip-on" : ""}`}
                  style={{ borderColor: "var(--iron-line)", minHeight: 36, ...(here === c.key ? {} : { background: "var(--chalk)" }) }} data-store-category={c.key || "all"}>{c.label}</button>
              ))}
            </div>
          )}
          {shown.length === 0 ? (
            <p className="text-sm" style={muted}>Nothing matches that. Try other words{here ? ", or All" : ""}.</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3" data-store-tiles="">
              {shown.map(t => (
                <li key={t.id}>
                  <button type="button" className="cx-card w-full h-full text-left overflow-hidden flex flex-col" onClick={() => setOpen(t.id)} data-store-tile={t.id}
                    aria-label={`${t.title} by ${t.author}, ${t.priceCents === 0 ? "free" : money(t.priceCents)}`}>
                    <span className="block w-full aspect-square" style={{ background: "linear-gradient(135deg, var(--navy, #172A3A), var(--accent))" }}>
                      {t.squareUrl && <img src={t.squareUrl} alt="" className="w-full h-full object-cover" loading="lazy" />}
                    </span>
                    <span className="p-2.5 flex flex-col gap-0.5 flex-1">
                      <span className="font-medium leading-snug" style={{ overflowWrap: "anywhere" }}>{t.title}</span>
                      <span className="text-xs" style={muted}>{t.author}</span>
                      <span className="text-xs" style={muted}>{[LEVEL[t.level], t.weeks ? `${t.weeks} wk` : "", t.daysAWeek ? `${t.daysAWeek}×/wk` : ""].filter(Boolean).join(" · ")}</span>
                      <span className="text-sm font-semibold mt-auto pt-1 tabular-nums">{money(t.priceCents)}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
