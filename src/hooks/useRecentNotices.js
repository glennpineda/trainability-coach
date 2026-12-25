import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../lib/api";

/**
 * The notifications this account was sent lately (server/push.js `recentPushes`), and how many are not seen yet, for
 * Notifications in the account menu and the number on your picture (Studio's hooks/useRecentNotices.js, without its
 * pop-ups; Glenn, 25 Dec 2026, reviewing Getting around: "Notifications list"). Read now, every minute while Coach is
 * in sight, and on coming back to it. Opening the list is seeing them: the ones new then keep their dot while it is open.
 */
export function useRecentNotices({ enabled = false, open = false } = {}) {
  const [items, setItems] = useState([]);
  const [unseen, setUnseen] = useState(0);
  const read = useCallback(async () => {
    try {
      const r = await apiRequest("GET", "/notifications/recent");
      setItems(r.items || []); setUnseen(r.unseen || 0);
      return r.items || [];
    } catch { /* kept as it was; the next read tries again */ return null; }
  }, []);
  useEffect(() => {
    if (!enabled) return undefined;
    read();
    const again = () => { if (document.visibilityState === "visible") read(); };
    const every = window.setInterval(again, 60_000);
    document.addEventListener("visibilitychange", again);
    return () => { window.clearInterval(every); document.removeEventListener("visibilitychange", again); };
  }, [enabled, read]);

  /* Once per opening (React runs an effect twice in development, and a second read would come back already seen). */
  const marked = useRef(false);
  const [newIds, setNewIds] = useState(() => new Set());
  useEffect(() => {
    if (!enabled || !open) { marked.current = false; setNewIds(new Set()); return; }
    if (marked.current) return;
    marked.current = true;
    (async () => {
      const got = await read();
      if (got) setNewIds(new Set(got.filter(p => !p.seen).map(p => p.id)));
      try { await apiRequest("POST", "/notifications/seen"); setUnseen(0); } catch { /* counted again next read */ }
    })();
  }, [enabled, open, read]);

  return { items: items.map(p => ({ ...p, fresh: newIds.has(p.id) })), unseen };
}
