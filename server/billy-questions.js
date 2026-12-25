import { run, all } from "./db.js";
import { insertWithNewId } from "./ids.js";

/**
 * The questions Billy is asked, kept so "Didn't help" has something to point
 * at (review phase 5; Glenn, 25 Dec 2026, "Didn't help button": Studio's
 * assistant/answers.js `recordQuestion` and `markUnhelpful`). Only the words
 * asked, never his answer or a photo or PDF sent with it, and kept half a
 * year (Studio's 183 days) unless marked, so a searchable record of every
 * question, some naming clients, doesn't grow for ever.
 */
const KEEP_DAYS = 183;

/** One question, as asked; its id, or null where it couldn't be kept. */
export async function record(userId, question, { withFile = false } = {}) {
  try {
    const at = new Date().toISOString();
    const id = await insertWithNewId("billyQuestion", (newId) => run(
      `INSERT INTO coach_billy_questions (id, at, user_id, question, with_file, unhelpful) VALUES (?, ?, ?, ?, ?, 0)`,
      [newId, at, String(userId || ""), String(question || "").slice(0, 4000), withFile ? 1 : 0]));
    sweep().catch(() => {});
    return id;
  } catch (err) {
    /* Not a reason to fail the answer somebody is waiting for. */
    console.error(`A question to Billy wasn't kept: ${err.message}`);
    return null;
  }
}

/** Somebody said the answer was no good: their own question only. */
export async function markUnhelpful(id, userId) {
  const r = await run(`UPDATE coach_billy_questions SET unhelpful = 1 WHERE id = ? AND user_id = ?`, [id, String(userId || "")]);
  return Number(r?.changes ?? r?.affectedRows ?? 0) > 0;
}

/** The ones marked, newest first, for whoever looks after Billy. */
export const unhelpful = () => all(`SELECT id, at, user_id AS userId, question, with_file AS withFile FROM coach_billy_questions WHERE unhelpful = 1 ORDER BY at DESC`);

async function sweep() {
  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  await run(`DELETE FROM coach_billy_questions WHERE at < ? AND unhelpful = 0`, [cutoff]);
}
