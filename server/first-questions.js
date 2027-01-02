import { get, run } from "./db.js";
import { checkAnswers, yesOf } from "../src/lib/first-questions.js";

/**
 * A client's first questions (src/lib/first-questions.js; Ideas scout, 2 Jan 2027, idea 4): one row a client, kept by
 * client id as nutrition is, so no new kind of id. Asked by a trainer; answered by the client on /me; noted by the
 * trainer after a yes on the health questions (Studio's health_noted, one note a row here, since a client has one
 * trainer in Coach). Asking again after they answered starts afresh.
 */
const now = () => new Date().toISOString();
const parse = (s) => { try { const v = JSON.parse(s || "null"); return v && typeof v === "object" ? v : null; } catch { return null; } };

const shape = (r) => (r ? {
  askedAt: r.asked_at, askedBy: r.trainer_name || "", answeredAt: r.answered_at || null, answers: parse(r.answers),
  notedAt: r.noted_at || null, notedBy: r.noted_by || "",
} : null);

export const rowOf = (clientId) => get(`SELECT * FROM coach_first_questions WHERE client_id = ?`, [clientId]);
export const questionsOf = async (clientId) => shape(await rowOf(clientId));

/** Sent (again): what was answered before goes, so they start afresh. */
export async function ask(clientId, trainer) {
  const at = now();
  if (await rowOf(clientId)) {
    await run(`UPDATE coach_first_questions SET trainer_id = ?, trainer_name = ?, asked_at = ?, answers = NULL, answered_at = NULL, noted_at = NULL, noted_by = '', updated_at = ? WHERE client_id = ?`,
      [trainer.id, String(trainer.name || "").slice(0, 120), at, at, clientId]);
  } else {
    await run(`INSERT INTO coach_first_questions (client_id, trainer_id, trainer_name, asked_at, answers, answered_at, noted_at, noted_by, updated_at) VALUES (?, ?, ?, ?, NULL, NULL, NULL, '', ?)`,
      [clientId, trainer.id, String(trainer.name || "").slice(0, 120), at, at]);
  }
  return questionsOf(clientId);
}

/** Taken back before they answered. */
export async function takeBack(clientId) {
  const r = await rowOf(clientId);
  if (!r) return "not_found";
  if (r.answered_at) return "answered";
  await run(`DELETE FROM coach_first_questions WHERE client_id = ?`, [clientId]);
  return "done";
}

/** The client's answers: `{ ok, yes }` or `{ error, status }`. Only while asked and not yet answered. */
export async function answer(clientId, body) {
  const r = await rowOf(clientId);
  if (!r) return { error: "There are no questions waiting for you.", status: 404 };
  if (r.answered_at) return { error: "You've already sent your answers.", status: 409 };
  const checked = checkAnswers(body);
  if (checked.error) return { error: checked.error, status: 400 };
  const at = now();
  await run(`UPDATE coach_first_questions SET answers = ?, answered_at = ?, updated_at = ? WHERE client_id = ?`, [JSON.stringify(checked.answers), at, at, clientId]);
  return { ok: true, yes: yesOf(checked.answers).length, trainerId: r.trainer_id };
}

/** Noted by the trainer, after a yes: off At a glance, still on the record. */
export async function note(clientId, user) {
  const r = await rowOf(clientId);
  if (!r || !yesOf(parse(r.answers)).length) return "not_found";
  if (!r.noted_at) await run(`UPDATE coach_first_questions SET noted_at = ?, noted_by = ?, updated_at = ? WHERE client_id = ?`, [now(), String(user.name || "").slice(0, 120), now(), clientId]);
  return "done";
}

/** Of these clients, those with a yes not yet noted: a Map of id → how many yes. */
export async function yesToNote(ids) {
  const out = new Map();
  if (!ids.length) return out;
  const { all } = await import("./db.js");
  const rows = await all(`SELECT client_id, answers FROM coach_first_questions WHERE noted_at IS NULL AND answered_at IS NOT NULL AND client_id IN (${ids.map(() => "?").join(", ")})`, ids);
  for (const r of rows) { const n = yesOf(parse(r.answers)).length; if (n) out.set(r.client_id, n); }
  return out;
}
