/**
 * A new client's first questions (Ideas scout, 2 Jan 2027, idea 4; Glenn, shown the mock-up: "Studio's PAR-Q only",
 * then "Just build all except for 5"). The trainer sends them; the client answers on their own page (/me) before they
 * start: their goal, days a week, where they train and with what, past injuries, and the health questions. Nothing
 * fills anything by itself: each answer has its own button for the trainer (Set as goal, Add to limitations, Use in a
 * program). Shared by the page and the server. Pure.
 *
 * The health questions are Studio's PAR-Q, copied word for word (Studio's server/waiver-document.js PARQ_INTRO,
 * PARQ_QUESTIONS, PARQ_YES_NOTE), as is what a yes does (its server/documents.js yesOf and yesWords, and
 * src/components/HealthAnswers.jsx): the trainer told, an amber line on the record and At a glance until they tap
 * Noted. Never a verdict: a yes says to talk to a doctor, in Studio's words. The health part can be skipped.
 */
export const PARQ_INTRO = "Please answer each question honestly. This questionnaire is intended to identify circumstances in which you should seek appropriate medical advice before increasing physical activity. A \u201cYES\u201d answer does not automatically mean you cannot exercise; it indicates that you should discuss the issue with an appropriate healthcare professional before beginning or progressing an exercise program, as appropriate.";

export const PARQ_QUESTIONS = [
  "Has your doctor ever said that you have a heart condition or that you should only do physical activity recommended by a doctor?",
  "Do you feel pain in your chest when you do physical activity?",
  "In the past month, have you had chest pain when you were not doing physical activity?",
  "Do you lose your balance because of dizziness or do you ever lose consciousness?",
  "Do you have a bone or joint problem (for example, back, knee, or hip) that could be made worse by a change in your physical activity?",
  "Is your doctor currently prescribing any medication for your blood pressure or for a heart condition?",
  "Do you know of any other reason why you should not engage in physical activity?",
];

export const PARQ_YES_NOTE = "Talk with your doctor or other appropriate healthcare professional before beginning or increasing your physical activity. Tell your healthcare professional which questions you answered \u201cYES\u201d and follow their recommendations. The Trainer may request appropriate medical clearance before allowing you to participate in certain activities.";

/* Where they train: as many as fit. */
export const WHERE = [["gym", "A gym"], ["home", "At home"], ["outdoors", "Outdoors"], ["other", "Somewhere else"]];
export const MAX_TEXT = 500;

/** The health questions answered yes, as Studio's yesOf: their words. */
export const yesOf = (answers) => (Array.isArray(answers?.parq) ? answers.parq : [])
  .filter(q => String(q?.answer || "").toLowerCase() === "yes").map(q => String(q.question || "").trim()).filter(Boolean);
/** Studio's yesWords. */
export const yesWords = (n) => `Answered yes to ${n} health ${n === 1 ? "question" : "questions"}`;

const clean = (v) => (typeof v === "string" ? v.trim().slice(0, MAX_TEXT) : "");

/**
 * What the client sent, checked: `{ answers }` or `{ error }` in their words. `parq` is null when they skipped the
 * health questions, or one answer for each question, yes or no, all of them.
 */
export function checkAnswers(body = {}) {
  const goal = clean(body.goal);
  const days = body.days == null || body.days === "" ? null : Number(body.days);
  if (days != null && !(Number.isInteger(days) && days >= 1 && days <= 7)) return { error: "Choose how many days a week, 1 to 7." };
  const where = Array.isArray(body.where) ? [...new Set(body.where.filter(w => WHERE.some(([k]) => k === w)))] : [];
  const equipment = clean(body.equipment);
  const injuries = clean(body.injuries);
  let parq = null;
  if (body.parq != null) {
    if (!Array.isArray(body.parq) || body.parq.length !== PARQ_QUESTIONS.length) return { error: "Answer each health question, or skip them all." };
    if (body.parq.some(a => a !== "yes" && a !== "no")) return { error: "Answer each health question with Yes or No, or skip them all." };
    parq = PARQ_QUESTIONS.map((question, i) => ({ question, answer: body.parq[i] }));
  }
  if (!goal && days == null && !where.length && !equipment && !injuries && !parq) return { error: "Answer at least one question before you send." };
  return { answers: { goal, days, where, equipment, injuries, parq } };
}

/** "A gym and at home", for the trainer. */
export function whereWords(where = []) {
  const w = where.map(k => WHERE.find(([x]) => x === k)?.[1]).filter(Boolean).map((t, i) => (i ? t.charAt(0).toLowerCase() + t.slice(1) : t));
  return w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w.at(-1)}` : w[0] || "";
}
