import { useEffect, useState } from "react";
import { apiRequest } from "../lib/api";
import { currentSubscription } from "../chrome/NotificationsDialog";

/**
 * Notifications (server/push.js): what the server offers, and whether this device is on. `push` stays null while the
 * server has no push keys, or the account has nothing to be told (Studio's way: an On that could never work is worse
 * than no row). The account menu's list and Settings' Notifications line both read it.
 */
export function usePush(userId) {
  const [push, setPush] = useState(null);
  const [pushState, setPushState] = useState({ on: false, kinds: [] });
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const got = await apiRequest("GET", "/push");
        if (!live || !got.publicKey) return;
        const sub = await currentSubscription().catch(() => null);
        if (sub) { const found = await apiRequest("POST", "/push/lookup", { endpoint: sub.endpoint }); if (live) setPushState(found); }
        if (live) setPush(got);
      } catch { /* no line is the right answer to a server that can't say */ }
    })();
    return () => { live = false; };
  }, [userId]);
  return { push, pushState, setPushState };
}
