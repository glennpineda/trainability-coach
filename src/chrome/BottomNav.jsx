import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

/* How far the lit circle reaches past its tab: into the bar's padding above
   and below, as in Studio. */
const LIT_Y = 1;
/* A phone on its side (Studio's PHONE_LANDSCAPE, constants.js): the bar is a rail at the bottom right. Read here as
   in index.css, so the circle slides up and down on it. */
export const SIDE_RAIL = "(orientation: landscape) and (max-height: 500px)";
function useSideRail() {
  const [on, setOn] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(SIDE_RAIL).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(SIDE_RAIL);
    if (!mq) return undefined;
    const update = () => setOn(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return on;
}

/**
 * The tab bar, Studio's: floating over the bottom of the screen as a frosted
 * pill, icons only, with the page scrolling on under it. The tab you are on
 * sits in a filled circle that slides to the next one tapped. Each tab keeps
 * its name for a screen reader and as the browser's tooltip; the names are on
 * each screen's heading.
 *
 * Studio's since (Glenn, 25 Dec 2026, reviewing Getting around):
 * - **Drag the circle** ("Drag the circle"; Studio's, 25 Sep 2026): pressed on the lit tab and moved a few pixels, it
 *   follows the finger, the tab under it takes the colour, and letting go opens that tab. Any other tab is a tap.
 * - **Bigger, bolder icons**: 26px at a stroke of 2.25, Studio's.
 * - **On a phone on its side**, a rail at the bottom right (Studio's, 30 Oct and 18 Dec 2026: "align the nav bar on
 *   the right side to the bottom right"), the circle sliding up and down it.
 *
 * No Profile tab, unlike Studio: who you are and Log out live in the account
 * menu in the header's corner (Glenn, 16 Oct 2026).
 */
export function BottomNav({ tabs, activeTab, onChange }) {
  const barRef = useRef(null);
  const rail = useSideRail();
  const [lit, setLit] = useState(null);

  /* The circle is drawn from the lit tab's own box, and redrawn when the bar
     changes size (a phone turned, a window resized). */
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    const measure = () => {
      const btn = bar.querySelector(`[data-tab="${activeTab}"]`);
      if (!btn) return setLit(null);
      if (rail) {
        const w = btn.offsetWidth + 2 * LIT_Y;
        const h = Math.min(btn.offsetHeight, w);
        return setLit({ x: btn.offsetLeft - LIT_Y, y: btn.offsetTop + (btn.offsetHeight - h) / 2, w, h });
      }
      const h = btn.offsetHeight + 2 * LIT_Y;
      const w = Math.min(btn.offsetWidth, h);
      setLit({ x: btn.offsetLeft + (btn.offsetWidth - w) / 2, y: btn.offsetTop - LIT_Y, w, h });
    };
    measure();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(bar);
    return () => ro?.disconnect();
  }, [activeTab, rail, tabs.length]);

  /* Dragged from the lit tab only (Studio's BottomNav): along the bar, or up and down the rail. */
  const [drag, setDrag] = useState(null);
  const pressAt = useRef(null);
  const dragged = useRef(false);
  const nearestTab = (bar, at, along) => {
    let best = null, gap = Infinity;
    for (const b of bar.querySelectorAll("[data-tab]")) {
      const mid = along === "y" ? b.offsetTop + b.offsetHeight / 2 : b.offsetLeft + b.offsetWidth / 2;
      if (Math.abs(mid - at) < gap) { gap = Math.abs(mid - at); best = b.dataset.tab; }
    }
    return best;
  };
  const onPointerDown = (e) => {
    dragged.current = false;
    const on = e.target.closest?.("[data-tab]");
    if (!lit || e.button > 0 || !on || on.dataset.tab !== activeTab) return;
    pressAt.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, from: lit, moving: false, near: activeTab };
  };
  const onPointerMove = (e) => {
    const p = pressAt.current, bar = barRef.current;
    if (!p || p.id !== e.pointerId || !bar) return;
    const along = rail ? "y" : "x";
    const d = along === "y" ? e.clientY - p.y0 : e.clientX - p.x0;
    if (!p.moving) {
      if (Math.abs(d) < 6) return;
      p.moving = true;
      bar.setPointerCapture?.(e.pointerId);
    }
    const size = along === "y" ? p.from.h : p.from.w;
    const room = along === "y" ? bar.clientHeight : bar.clientWidth;
    const pos = Math.min(Math.max((along === "y" ? p.from.y : p.from.x) + d, 0), room - size);
    p.near = nearestTab(bar, pos + size / 2, along) || activeTab;
    setDrag({ pos, along, near: p.near });
  };
  const onPointerUp = (e) => {
    const p = pressAt.current;
    pressAt.current = null;
    if (!p || p.id !== e.pointerId || !p.moving) return;
    dragged.current = true;
    setDrag(null);
    if (p.near && p.near !== activeTab) onChange(p.near);
  };
  const onPointerCancel = () => { pressAt.current = null; setDrag(null); };
  const shown = drag ? drag.near : activeTab;

  return (
    <nav className={`cx-navslot${rail ? " cx-rail" : ""}`} aria-label="Coach">
      <div ref={barRef} className={`cx-navwrap${drag ? " cx-nav-dragging" : ""}`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel}
        onClickCapture={(e) => { if (dragged.current) { dragged.current = false; e.stopPropagation(); e.preventDefault(); } }}>
        {lit && (
          <span aria-hidden="true" className="cx-nav-lit"
            style={{ width: lit.w, height: lit.h,
                     transform: `translate(${drag?.along === "x" ? drag.pos : lit.x}px, ${drag?.along === "y" ? drag.pos : lit.y}px)` }} />
        )}
        {tabs.map(({ id, label, icon: Icon, count = 0, countWord = "new" }) => {
          const on = id === shown;
          return (
            <button key={id} type="button" data-tab={id} onClick={() => onChange(id)}
              aria-label={count ? `${label}, ${count} ${countWord}` : label} title={label} aria-current={id === activeTab ? "page" : undefined}
              className={`cx-navbtn${on ? " cx-navbtn-on" : ""}`}>
              <Icon size={26} strokeWidth={2.25} aria-hidden="true" />
              {/* How many are waiting, on the corner of the tab, as Studio's
                  bar shows them, with a ring of the bar's ground. */}
              {count > 0 && (
                <span aria-hidden="true" className="absolute flex items-center justify-center font-semibold"
                  style={{ top: 2, right: rail ? 2 : "18%", minWidth: 16, height: 16, padding: "0 4px", borderRadius: 999,
                           fontSize: 10, lineHeight: 1, background: "var(--fill-ember)", color: "#fff", boxShadow: "0 0 0 2px var(--chalk)" }}>
                  {count > 9 ? "9+" : count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
