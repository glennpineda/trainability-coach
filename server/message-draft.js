import * as billy from "./billy.js";
import { all, get } from "./db.js";

/**
 * Billy drafts a message to a client (Ideas scout, 2 Jan 2027, idea 2; Glenn: "Yes, this is also part of the paid
 * tier"). Studio's **Write it for me** (its PhoneMessages.jsx, Billy calls): a pen beside the words, Billy drafts them
 * from the person's records, and a person checks them before anything goes. Here the draft goes into the message box;
 * the trainer edits it and sends it as their own. Nothing is sent from here, and the client is never told Billy wrote
 * it (as Studio's calls don't say).
 *
 * PAID TIER: part of the paid Personal Trainer Assistant, as all of Coach's AI is. The subscription isn't built yet,
 * so nothing turns it off today; when it is, a trainer on the free tier doesn't get **Write it for me** (the link above
 * the box, the pen on Gone quiet, and POST /api/messages/:client/draft).
 *
 * What Billy is given, and only this: the two first names; the last sessions logged (date, program and day) and how
 * many in the last four weeks; the current program; their goal in words; new bests from sessions in the last 30 days;
 * the last few messages of the conversation (Glenn ruled he may read them). Never tracker readings (as settled:
 * Billy is given no tracker data), health answers, limitations, notes or measurements.
 */
export const MESSAGES_READ = 8;
const DAY = 864e5;
const daysAgo = (iso, today) => Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${iso.slice(0, 10)}T12:00:00Z`)) / DAY);

/** What Billy is shown about the client, gathered here. `{ facts, from }`: `from` names what there was, for the page's line. */
export async function factsFor({ client, trainerId, trainerName, today }) {
  const logs = await all(`SELECT done_on, program_name, day_name FROM coach_workout_logs WHERE client_id = ? ORDER BY done_on DESC, created_at DESC LIMIT 60`, [client.id]);
  const program = await get(`SELECT name, created_at FROM coach_programs WHERE client_id = ? AND trainer_id = ? AND archived = 0 ORDER BY current DESC, updated_at DESC LIMIT 1`, [client.id, trainerId]);
  const goal = await get(`SELECT words, exercise_name, look_back FROM coach_goals WHERE client_id = ? AND trainer_id = ? AND live = 1 ORDER BY created_at DESC LIMIT 1`, [client.id, trainerId]);
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - 30 * DAY).toISOString().slice(0, 10);
  const bests = (await all(`SELECT taken_on, data, result FROM coach_fitness_tests WHERE client_id = ? AND kind = 'onerm' AND taken_on >= ? AND data LIKE '%"fromSession"%' ORDER BY taken_on DESC LIMIT 5`, [client.id, since]))
    .map(r => { try { const d = JSON.parse(r.data); return `${d.exercise}: new best on ${r.taken_on} (${d.reps} reps at ${d.weightKg} kg)`; } catch { return null; } }).filter(Boolean);
  const c = await get(`SELECT id FROM coach_conversations WHERE trainer_id = ? AND client_id = ?`, [trainerId, client.id]);
  const said = c ? (await all(`SELECT author_kind, text, created_at FROM coach_messages WHERE conversation_id = ? AND text <> '' ORDER BY created_at DESC LIMIT ?`, [c.id, MESSAGES_READ])).reverse() : [];
  const month = logs.filter(l => daysAgo(l.done_on, today) <= 28).length;
  const facts = [
    `Today is ${today}. The client's first name: ${client.firstName || "the client"}. The trainer's first name: ${(trainerName || "").split(/\s+/)[0] || "the trainer"}.`,
    logs.length ? `Last session logged: ${logs[0].done_on} (${daysAgo(logs[0].done_on, today)} days ago), ${[logs[0].program_name, logs[0].day_name].filter(Boolean).join(": ")}. Sessions logged in the last 4 weeks: ${month}.` : "No sessions logged yet.",
    logs.length > 1 ? `Sessions before that: ${logs.slice(1, 4).map(l => `${l.done_on} ${l.day_name || ""}`.trim()).join("; ")}.` : "",
    program ? `Current program: ${program.name}.` : "No current program.",
    goal ? `Their goal: ${goal.words || goal.exercise_name}${goal.look_back ? ` (to look back on ${goal.look_back})` : ""}.` : "",
    bests.length ? `New bests in the last 30 days: ${bests.join("; ")}.` : "",
    said.length ? `The last messages, oldest first:\n${said.map(m => `${m.author_kind === "client" ? "Client" : "Trainer"} (${m.created_at.slice(0, 10)}): ${m.text.slice(0, 400)}`).join("\n")}` : "No messages yet.",
  ].filter(Boolean).join("\n");
  const from = [logs.length && "sessions", goal && "goal", bests.length && "new bests", said.length && "your last messages"].filter(Boolean);
  return { facts, from };
}

const WHY = {
  quiet: "They haven't logged a session for a while: check in warmly, without guilt, and make it easy to come back (one small next step).",
  "": "Write the message a thoughtful trainer would send today, from what is going on.",
};

const SYSTEM = [
  "You draft a short text message from a personal trainer to one of their clients, for the trainer to check, change and send as their own.",
  "Write as the trainer, in the first person, warm and plain, like a real text: 1 to 3 short sentences, no more than 60 words.",
  "Use only the facts given. Never invent sessions, numbers, plans, dates or anything else. Don't mention health, injuries, weight or body shape.",
  "Don't greet with 'Dear', don't sign off with a name, no hashtags, at most one emoji and only if the last messages use them.",
  "If the client asked something in the last messages and the trainer hasn't answered, answer only if the facts allow it; otherwise say you'll get back to them.",
  "Write the message only: no quotation marks, no note about it.",
].join("\n");

/** The draft, as plain words. */
export async function draft({ facts, why = "" }, { client = billy.anthropic(), model = billy.model() } = {}) {
  const reply = await client.messages.create({
    model, max_tokens: 300, system: SYSTEM,
    messages: [{ role: "user", content: `${facts}\n\nWhat this message is for: ${WHY[why] ?? WHY[""]}` }],
  });
  return (reply.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim().replace(/^["“]|["”]$/g, "").slice(0, 1000);
}
