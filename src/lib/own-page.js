import { apiRequest } from "./api";

/*
 * A trainer's own page (Glenn, 28 Dec 2026: "create a /me for a trainer as well (let them be able to track their own
 * workouts etc), through an easy button on the app"; the account menu's My training page and At a glance's Your training).
 * Coach signs them in to /me as their own record (POST /api/me/as-self, no code: they are signed in already), then
 * opens it in this window.
 */
export async function openOwnPage() {
  const out = await apiRequest("POST", "/me/as-self");
  window.location.assign(out.url || "/me");
}
