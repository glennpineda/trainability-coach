import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { all, get, run } from "./db.js";
import { insertWithNewId } from "./ids.js";
import { filePath } from "./durable-home.js";
import { sendEmail, looksLikeEmail, EMAIL_CONFIGURED, messagesOff } from "./email.js";
import { emailShell, esc, para, cta, MAIL, SIGNER, signedBy } from "./email-template.js";

/**
 * Messages between a trainer and their client (Glenn, 18 Oct 2026: "Let's do
 * messages now, apart from basic messaging, we should be able to attach
 * pictures, videos, workout programs, and even measurements").
 *
 * Kept in Coach: "messages sent from Coach should be stored on Coach,
 * messages sent from Studio in the future is stored on Studio. But /me will
 * enable viewing them all in one inbox." So the trainer writes here, and the
 * client reads and answers on Studio's client page, which asks Coach through
 * the client link (`/api/client-link/…`, server to server, see index.js).
 *
 * Studio has no messaging to copy. What is copied from it: the video upload
 * in pieces, its 100 MB limit and its MP4 check (Studio's ads-media.js), the
 * picture shrunk in the browser before it is sent (as its photos are), the
 * email template, and its one email at a time for a run of changes.
 *
 * A picture or a video is a file in the files folder (`messages/<att id>`);
 * a program is sent as a copy of it as it stood, so what the client reads
 * doesn't change under them when the trainer edits it later.
 */

export const VIDEO_MAX_BYTES = 100 * 1024 * 1024;   // Studio's, for its ad videos
export const PICTURE_MAX_BYTES = 15 * 1024 * 1024;  // a picture is shrunk before it is sent
export const TEXT_MAX = 4000;
/* One email to a client per conversation in this long, however many messages. */
export const NOTICE_EVERY_MS = 15 * 60 * 1000;

const now = () => new Date().toISOString();
const dir = () => filePath("messages");
const incomingDir = () => filePath(path.join("messages", "incoming"));

/* An upload's name is ours, never the caller's: 32 hex characters, checked
   before it touches a path (Studio's ads-media.js). */
const UPLOAD = /^[0-9a-f]{32}$/;
const ATT = /^att\d{3}[a-z]{3}\d{3}$/;
const incomingPath = (upload) => {
  if (!UPLOAD.test(String(upload))) throw Object.assign(new Error("That upload has expired. Try again."), { status: 404, code: "no_such_upload" });
  return path.join(incomingDir(), `${upload}.part`);
};
/* Whose an upload is, beside it from its first piece (review phase 5): a
   piece or the finish from anybody else is refused as if it had expired. It
   was whoever finished it. */
const ownerPath = (upload) => incomingPath(upload).replace(/\.part$/, ".who");
async function mustOwn(upload, owner) {
  const who = await fs.readFile(ownerPath(upload), "utf8").catch(() => null);
  if (!owner || who !== String(owner)) throw Object.assign(new Error("That upload has expired. Try again."), { status: 404, code: "no_such_upload" });
}
export const attachmentPath = (id) => {
  if (!ATT.test(String(id))) throw new Error("Bad attachment id");
  return path.join(dir(), id);
};
/* A video's still, beside it as a file (<id>.still): it was kept in the
   database as a data URI of up to 400 KB and sent with every list of
   messages (Run 1, O-14). Its row's `still` says "file:" and its type. */
export const stillPath = (id) => `${attachmentPath(id)}.still`;

/* ------------------------------------------------------------ uploads */

const failure = (status, code, error) => Object.assign(new Error(error), { status, code });

/** A new upload of `bytes`: an empty file to append to, and its name. */
export async function beginUpload({ kind, bytes, owner }) {
  const max = kind === "video" ? VIDEO_MAX_BYTES : kind === "picture" ? PICTURE_MAX_BYTES : 0;
  if (!max) throw failure(400, "invalid", "Choose a picture or a video.");
  if (!(Number(bytes) > 0)) throw failure(400, "empty", "That file is empty.");
  if (Number(bytes) > max) throw failure(413, "too_large", kind === "video" ? "That video is too large. Keep it under 100 MB." : "That picture is too large.");
  await fs.mkdir(incomingDir(), { recursive: true });
  const upload = crypto.randomBytes(16).toString("hex");
  await fs.writeFile(incomingPath(upload), Buffer.alloc(0));
  await fs.writeFile(ownerPath(upload), String(owner || ""));
  sweepIncoming().catch(() => {});
  return { upload };
}

/** One piece on the end. Refused once the whole would pass the video limit. */
export async function appendUpload(upload, bytes, owner) {
  const file = incomingPath(upload);
  await mustOwn(upload, owner);
  const stat = await fs.stat(file).catch(() => null);
  if (!stat) throw failure(404, "no_such_upload", "That upload has expired. Try again.");
  if (stat.size + bytes.length > VIDEO_MAX_BYTES) {
    await fs.rm(file, { force: true });
    throw failure(413, "too_large", "That video is too large. Keep it under 100 MB.");
  }
  await fs.appendFile(file, bytes);
  return { bytes: stat.size + bytes.length };
}

/* What the file's first bytes say it is, or null: the pictures a phone or
   a browser makes, and an MP4 or QuickTime video (`ftyp` four bytes in, as
   Studio checks). Never what the uploader says it is. */
function sniff(head) {
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return { kind: "picture", mime: "image/jpeg" };
  if (head.toString("latin1", 0, 8) === "\x89PNG\r\n\x1a\n") return { kind: "picture", mime: "image/png" };
  if (head.toString("latin1", 0, 4) === "GIF8") return { kind: "picture", mime: "image/gif" };
  if (head.toString("latin1", 0, 4) === "RIFF" && head.toString("latin1", 8, 12) === "WEBP") return { kind: "picture", mime: "image/webp" };
  if (head.toString("latin1", 4, 8) === "ftyp") {
    const brand = head.toString("latin1", 8, 12);
    return { kind: "video", mime: brand === "qt  " ? "video/quicktime" : "video/mp4" };
  }
  return null;
}

/* A still is a small JPEG data URI the browser took from the video's first
   frame (Studio's ad videos do the same). */
const goodStill = (s) => typeof s === "string" && s.length <= 400_000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const dimension = (n) => (Number.isInteger(n) && n > 0 && n < 20000 ? n : null);

/** The finished upload, checked and kept as an attachment waiting to be sent. */
export async function finishUpload(upload, owner, { kind, name, width, height, still }) {
  const file = incomingPath(upload);
  await mustOwn(upload, owner);
  await fs.rm(ownerPath(upload), { force: true });
  const handle = await fs.open(file, "r").catch(() => null);
  if (!handle) throw failure(404, "no_such_upload", "That upload has expired. Try again.");
  const head = Buffer.alloc(16);
  let size = 0;
  try {
    await handle.read(head, 0, 16, 0);
    size = (await handle.stat()).size;
  } finally { await handle.close(); }
  const what = size >= 64 ? sniff(head) : null;
  if (!what || what.kind !== kind) {
    await fs.rm(file, { force: true });
    throw failure(400, "unsupported", kind === "video" ? "That file is not a video Coach can send. Send an MP4 or a video from your phone's camera." : "That file is not a picture Coach can send.");
  }
  if (kind === "picture" && size > PICTURE_MAX_BYTES) {
    await fs.rm(file, { force: true });
    throw failure(413, "too_large", "That picture is too large.");
  }
  await fs.mkdir(dir(), { recursive: true });
  const poster = kind === "video" && goodStill(still) ? /^data:(image\/\w+);base64,(.*)$/.exec(still) : null;
  const id = await insertWithNewId("attachment", (newId) => run(
    `INSERT INTO coach_attachments (id, message_id, owner_id, kind, name, mime, bytes, width, height, still, data, created_at)
     VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    [newId, owner, kind, String(name || "").slice(0, 200), what.mime, size, dimension(width), dimension(height), poster ? `file:${poster[1]}` : null, now()]));
  await fs.rename(file, attachmentPath(id));
  if (poster) await fs.writeFile(stillPath(id), Buffer.from(poster[2], "base64"));
  return shapeAttachment(await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]));
}

/* An attachment's row and files: a picture's or video's file, or a photos
   attachment's copies (<id>.<n>.<angle>.jpg). */
async function dropAttachment(id) {
  await fs.rm(attachmentPath(id), { force: true }).catch(() => {});
  await fs.rm(stillPath(id), { force: true }).catch(() => {});
  for (const n of [0, 1]) for (const a of PHOTO_ANGLES) await fs.rm(attachmentPhotoPath(id, n, a), { force: true }).catch(() => {});
  await run(`DELETE FROM coach_attachments WHERE id = ? AND message_id = ''`, [id]);
}

/** One of this trainer's attachments taken off the composer before sending
    (Run 1, O-6): gone, with its files. False when it isn't theirs or is sent. */
export async function removeUnsent(owner, id) {
  if (!ATT.test(String(id))) return false;
  const a = await get(`SELECT owner_id, message_id FROM coach_attachments WHERE id = ?`, [id]);
  if (!a || a.owner_id !== owner || a.message_id) return false;
  await dropAttachment(id);
  return true;
}

/** Attachments made and never sent, a day on (a page closed with them in
    the composer): gone, with their files. Run with the sessions' sweep. */
export async function sweepUnsent() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  for (const r of await all(`SELECT id FROM coach_attachments WHERE message_id = '' AND created_at < ?`, [cutoff])) await dropAttachment(r.id);
}

async function sweepIncoming() {
  const names = await fs.readdir(incomingDir()).catch(() => []);
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  for (const name of names) {
    const file = path.join(incomingDir(), name);
    const stat = await fs.stat(file).catch(() => null);
    if (stat && stat.mtimeMs < cutoff) await fs.rm(file, { force: true });
  }
}

/** A program kept as a copy, waiting to be sent: the shape programs.full gives. */
export async function programAttachment(owner, program, units) {
  /* The warm-up and the cool-down as the client reads them: names and doses. */
  const brief = (list) => (list || []).map(e => ({ name: e.name, sets: e.sets, reps: e.reps, note: e.note }));
  const days = program.days.map(d => ({
    name: d.name, notes: d.notes || "", warmup: brief(d.warmup), cooldown: brief(d.cooldown),
    exercises: d.exercises.map(e => ({ name: e.name, superset: !!e.superset, technique: e.technique || "", drops: e.drops ?? null, sets: e.sets, reps: e.reps, load: e.load, ...(e.loadKg ? { loadKg: e.loadKg } : {}), effort: e.effort, tempo: e.tempo, restText: e.restText, note: e.note, primary: e.primary || [], secondary: e.secondary || [] })),
  }));
  const data = { programId: program.id, name: program.name, clientName: program.clientName, goalLabel: program.goalLabel, kindLabel: program.kindLabel, notes: program.notes || "", updatedAt: program.updatedAt, units, days };
  const id = await insertWithNewId("attachment", (newId) => run(
    `INSERT INTO coach_attachments (id, message_id, owner_id, client_id, kind, name, mime, bytes, width, height, still, data, created_at)
     VALUES (?, '', ?, ?, 'program', ?, 'application/json', 0, NULL, NULL, NULL, ?, ?)`,
    [newId, owner, program.clientId, String(program.name).slice(0, 200), JSON.stringify(data), now()]));
  return shapeAttachment(await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]));
}

/**
 * A set of measurements kept as a copy, waiting to be sent (measurements.js):
 * the day, each value in metric with the trainer's units to show it in, and
 * the set before it for how each has changed, so what the client reads stays
 * as it was sent.
 */
export async function measurementsAttachment(owner, { clientId, set, previous, clientName, units, extra = {} }) {
  const data = { measurementId: set.id, clientName, takenOn: set.takenOn, takenBy: set.takenBy, note: set.note, values: set.values,
    previous: previous ? { takenOn: previous.takenOn, values: previous.values } : null, units,
    heightCm: extra.heightCm ?? null, previousHeightCm: extra.previousHeightCm ?? null, sex: extra.sex ?? null };
  const id = await insertWithNewId("attachment", (newId) => run(
    `INSERT INTO coach_attachments (id, message_id, owner_id, client_id, kind, name, mime, bytes, width, height, still, data, created_at)
     VALUES (?, '', ?, ?, 'measurements', ?, 'application/json', 0, NULL, NULL, NULL, ?, ?)`,
    [newId, owner, clientId, `Measurements, ${set.takenOn}`, JSON.stringify(data), now()]));
  return shapeAttachment(await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]));
}

/** A fitness test result kept as a copy, waiting to be sent, with the one before it of the same test. */
export async function testAttachment(owner, { clientId, test, previous, clientName, units }) {
  const data = { testId: test.id, clientName, units, kind: test.kind, takenOn: test.takenOn, takenBy: test.takenBy, age: test.age, sex: test.sex,
    data: test.data, result: test.result, rating: test.rating, ratingAges: test.ratingAges, note: test.note,
    previous: previous ? { takenOn: previous.takenOn, result: previous.result, rating: previous.rating } : null };
  const id = await insertWithNewId("attachment", (newId) => run(
    `INSERT INTO coach_attachments (id, message_id, owner_id, client_id, kind, name, mime, bytes, width, height, still, data, created_at)
     VALUES (?, '', ?, ?, 'test', ?, 'application/json', 0, NULL, NULL, NULL, ?, ?)`,
    [newId, owner, clientId, `Test, ${test.takenOn}`, JSON.stringify(data), now()]));
  return shapeAttachment(await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]));
}

/* A progress photo copied onto an attachment: `<att>.<set n>.<angle>.jpg`. */
const PHOTO_ANGLES = ["front", "left", "right", "back"];
export const attachmentPhotoPath = (id, n, angle) => {
  if (!ATT.test(String(id)) || !/^[01]$/.test(String(n)) || !PHOTO_ANGLES.includes(angle)) throw new Error("Bad attachment photo");
  return path.join(dir(), `${id}.${n}.${angle}.jpg`);
};

/**
 * Progress photos kept as a copy, waiting to be sent: one set, or two to
 * compare (the earlier first). The pictures are copied, so deleting the set
 * later doesn't take them from the message. `sets`: [{ row, files: { angle:
 * path } }].
 */
const photoSetsData = (sets) => sets.map(({ row, files }) => ({ setId: row.id, takenOn: row.taken_on, takenBy: row.trainer_name, angles: Object.keys(files) }));

export async function photosAttachment(owner, { clientId, sets, clientName }) {
  const data = { clientName, sets: photoSetsData(sets) };
  const id = await insertWithNewId("attachment", (newId) => run(
    `INSERT INTO coach_attachments (id, message_id, owner_id, client_id, kind, name, mime, bytes, width, height, still, data, created_at)
     VALUES (?, '', ?, ?, 'photos', ?, 'application/json', 0, NULL, NULL, NULL, ?, ?)`,
    [newId, owner, clientId, `Progress photos, ${sets.map(s => s.row.taken_on).join(" and ")}`, JSON.stringify(data), now()]));
  await copyPhotos(id, sets);
  return shapeAttachment(await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]));
}

/**
 * A progress report (Run 1, I-13; Glenn, 19 Oct 2026: "Progress report"):
 * one attachment with the client's measurements (the first set and the
 * latest), each fitness test's latest result against its first, and their
 * first and latest progress photos, kept as a copy as the others are.
 * `report`: { units, sex, measurements, tests }; `sets` as photosAttachment's.
 */
export async function reportAttachment(owner, { clientId, clientName, report, sets = [] }) {
  const data = { clientName, madeOn: now().slice(0, 10), ...report, photos: sets.length ? { sets: photoSetsData(sets) } : null };
  const id = await insertWithNewId("attachment", (newId) => run(
    `INSERT INTO coach_attachments (id, message_id, owner_id, client_id, kind, name, mime, bytes, width, height, still, data, created_at)
     VALUES (?, '', ?, ?, 'report', ?, 'application/json', 0, NULL, NULL, NULL, ?, ?)`,
    [newId, owner, clientId, `Progress report, ${data.madeOn}`, JSON.stringify(data), now()]));
  await copyPhotos(id, sets);
  return shapeAttachment(await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]));
}

async function copyPhotos(id, sets) {
  if (!sets.length) return;
  await fs.mkdir(dir(), { recursive: true });
  for (const [n, { files }] of sets.entries()) {
    /* A second name for the same file where the disk allows it, rather than
       a copy (up to eight 3 MB pictures per attach; Run 1, O-6): deleting
       the set later still leaves the message's. */
    for (const [angle, from] of Object.entries(files)) {
      const to = attachmentPhotoPath(id, n, angle);
      await fs.link(from, to).catch(() => fs.copyFile(from, to));
    }
  }
}

/**
 * Whether a client's progress photos on sent messages are hidden: they are
 * while the client doesn't agree to photos (Run 1, A-14; Glenn, 19 Oct 2026:
 * "it should be hidden"), from trainer and client alike. The files are kept,
 * so they show again if the client agrees again (Glenn: "Keep them hidden,
 * they come back if they agree again").
 */
export async function photosHidden(clientId) {
  return !clientId || !(await get(`SELECT 1 AS x FROM coach_photo_consent WHERE client_id = ?`, [clientId]));
}
const hasPhotos = (r) => r.kind === "photos" || r.kind === "report";

function shapeAttachment(r, { full = false, hidden = false } = {}) {
  const out = { id: r.id, kind: r.kind, name: r.name, mime: r.mime, bytes: Number(r.bytes) || 0,
    width: r.width == null ? null : Number(r.width), height: r.height == null ? null : Number(r.height) };
  /* Its still by a link (the trainer's; forClient signs one for the client),
     or, saved before build 1.0.138, as the data URI it was kept as. */
  if (r.kind === "video" && r.still) out.still = String(r.still).startsWith("file:") ? `/api/attachments/${r.id}/still` : r.still;
  if (r.kind === "program") {
    const d = parse(r.data);
    out.program = full ? d : { name: d.name, goalLabel: d.goalLabel, kindLabel: d.kindLabel, days: d.days?.length || 0, programId: d.programId };
  }
  /* Small enough to come whole every time. */
  if (r.kind === "measurements") out.measurements = parse(r.data);
  if (r.kind === "test") out.test = parse(r.data);
  /* Each picture's address: the trainer's; the client's are signed (index.js). */
  const withUrls = (d) => (hidden
    ? { ...d, hidden: true, sets: (d.sets || []).map(x => ({ ...x, angles: [], photos: {} })) }
    : { ...d, sets: (d.sets || []).map((x, n) => ({ ...x, photos: Object.fromEntries((x.angles || []).map(a => [a, `/api/attachments/${r.id}/photo/${n}/${a}`])) })) });
  if (r.kind === "photos") out.photos = withUrls(parse(r.data));
  if (r.kind === "report") {
    const d = parse(r.data);
    out.report = { ...d, photos: d.photos ? withUrls(d.photos) : null };
  }
  return out;
}
const parse = (s) => { try { return JSON.parse(s || "{}"); } catch { return {}; } };

/** An attachment, if `who` may see it: one of their own still waiting, or one in their conversation. */
export async function attachmentFor(id, { trainerId = null, clientId = null } = {}) {
  if (!ATT.test(String(id))) return null;
  const r = await get(`SELECT * FROM coach_attachments WHERE id = ?`, [id]);
  if (!r) return null;
  if (!r.message_id) return trainerId && r.owner_id === trainerId ? r : null;
  const c = await get(`SELECT c.* FROM coach_conversations c JOIN coach_messages m ON m.conversation_id = c.id WHERE m.id = ?`, [r.message_id]);
  if (!c) return null;
  if (trainerId && c.trainer_id === trainerId) return r;
  if (clientId && c.client_id === clientId) return r;
  return null;
}
/** An attachment that has been sent, for a signed link (which says who may see it). */
export const sentAttachment = (id) => (ATT.test(String(id)) ? get(`SELECT * FROM coach_attachments WHERE id = ? AND message_id <> ''`, [id]) : null);
export const attachmentShape = async (r) => shapeAttachment(r, { full: true, hidden: hasPhotos(r) && !!r.message_id && await photosHidden(r.client_id) });

/* ------------------------------------------------------------ conversations */

const conversationOf = (trainerId, clientId) =>
  get(`SELECT * FROM coach_conversations WHERE trainer_id = ? AND client_id = ?`, [trainerId, clientId]);

function shapeConversation(c, last, side) {
  const readAt = side === "trainer" ? c.trainer_read_at : c.client_read_at;
  return {
    id: c.id, trainerId: c.trainer_id, trainerName: c.trainer_name, clientId: c.client_id, clientName: c.client_name,
    lastAt: c.last_at,
    last: last ? { text: last.text, authorKind: last.author_kind, attachments: Number(last.attachments) || 0 } : null,
    unread: Number(c.unread) || 0,
    readAt: readAt || null,
  };
}

/* Each conversation's last message, and how many from the other side came
   after `side` last read it: three questions for the whole list, not two for
   each conversation every time it is read (review phase 5). */
async function withLast(rows, side) {
  if (!rows.length) return [];
  const other = side === "trainer" ? "client" : "trainer";
  const ids = rows.map(c => c.id);
  const marks = ids.map(() => "?").join(", ");
  const lasts = await all(`SELECT m.id, m.conversation_id, m.text, m.author_kind, m.created_at FROM coach_messages m
    WHERE m.conversation_id IN (${marks}) AND m.created_at = (SELECT MAX(x.created_at) FROM coach_messages x WHERE x.conversation_id = m.conversation_id)
    ORDER BY m.created_at, m.id`, ids);
  const lastOf = new Map(lasts.map(m => [m.conversation_id, m]));   // the later id wins a tie
  const counts = lasts.length ? await all(`SELECT message_id, COUNT(*) AS n FROM coach_attachments WHERE message_id IN (${lasts.map(() => "?").join(", ")}) GROUP BY message_id`, lasts.map(m => m.id)) : [];
  const attOf = new Map(counts.map(r => [r.message_id, Number(r.n)]));
  const readCol = side === "trainer" ? "trainer_read_at" : "client_read_at";
  const unread = await all(`SELECT m.conversation_id, COUNT(*) AS n FROM coach_messages m JOIN coach_conversations c ON c.id = m.conversation_id
    WHERE m.conversation_id IN (${marks}) AND m.author_kind = ? AND m.created_at > COALESCE(c.${readCol}, '') GROUP BY m.conversation_id`, [...ids, other]);
  const unreadOf = new Map(unread.map(r => [r.conversation_id, Number(r.n)]));
  return rows.map(c => {
    const last = lastOf.get(c.id);
    return shapeConversation({ ...c, unread: unreadOf.get(c.id) || 0 }, last ? { ...last, attachments: attOf.get(last.id) || 0 } : null, side);
  });
}

/* The newest 50 until Show older (Studio's chat.js `LIST_FIRST`; its Run 31,
   O-2, Glenn: "newest 50 and Show older"); the unread count is over them all. */
export const LIST_FIRST = 50;

/** A trainer's conversations, the latest first, only with clients still on their list. */
export async function trainerConversations(trainerId, clientIds, { older = true } = {}) {
  const rows = (await all(`SELECT * FROM coach_conversations WHERE trainer_id = ? ORDER BY last_at DESC`, [trainerId])).filter(c => clientIds.has(c.client_id));
  const shown = older ? rows : rows.slice(0, LIST_FIRST);
  const conversations = await withLast(shown, "trainer");
  /* Unread beyond the first 50 still counts for the bottom bar's number. */
  const rest = older ? [] : await withLast(rows.slice(LIST_FIRST), "trainer");
  const unread = [...conversations, ...rest].reduce((n, c) => n + c.unread, 0);
  return Object.assign(conversations, { more: rows.length > shown.length, unread });
}

/** A client's conversations with their trainers in Coach, the latest first. */
export async function clientConversations(clientId) {
  return withLast(await all(`SELECT * FROM coach_conversations WHERE client_id = ? ORDER BY last_at DESC`, [clientId]), "client");
}

export const conversationById = (id) => get(`SELECT * FROM coach_conversations WHERE id = ?`, [id]);

/** The messages of a conversation, oldest first, each with its attachments;
    with `after` (a message id the screen has), only those since it. */
export async function messagesOf(conversationId, { after = null } = {}) {
  const mark = after ? await get(`SELECT id, created_at FROM coach_messages WHERE id = ? AND conversation_id = ?`, [String(after), conversationId]) : null;
  const rows = mark
    ? await all(`SELECT * FROM coach_messages WHERE conversation_id = ? AND (created_at > ? OR (created_at = ? AND id > ?)) ORDER BY created_at, id`, [conversationId, mark.created_at, mark.created_at, mark.id])
    : await all(`SELECT * FROM coach_messages WHERE conversation_id = ? ORDER BY created_at, id`, [conversationId]);
  const atts = rows.length ? await all(`SELECT * FROM coach_attachments WHERE message_id IN (${rows.map(() => "?").join(", ")}) ORDER BY created_at, id`, rows.map(r => r.id)) : [];
  /* Asked once per client in the conversation (Run 1, A-14). */
  const hide = new Map();
  for (const a of atts) if (hasPhotos(a) && !hide.has(a.client_id)) hide.set(a.client_id, await photosHidden(a.client_id));
  return rows.map(m => ({
    id: m.id, authorKind: m.author_kind, authorName: m.author_name, text: m.text, at: m.created_at,
    attachments: atts.filter(a => a.message_id === m.id).map(a => shapeAttachment(a, { hidden: hasPhotos(a) && hide.get(a.client_id) })),
  }));
}

/* Read times (Studio's chat.js `markSeen`; Glenn, 10 Nov 2026: "have a read
   timestamp on messages, if the message is read then the question may be
   answered"): each message marked once, the first time the other side reads
   it, so "Read 2:14 PM" is when they first saw it, not when they last looked. */
async function markRead(conversationId, author, at) {
  await run(`UPDATE coach_messages SET read_at = ? WHERE conversation_id = ? AND author_kind = ? AND read_at IS NULL AND created_at <= ?`,
    [at, conversationId, author, at]);
}

/* The trainer's newest message the client has read, and when they first did,
   for its "Read 2:14 PM". One sent before read times were kept counts as read
   at the conversation's last reading, the best there is for it. */
async function seenOf(c, author = "trainer") {
  const readAt = author === "trainer" ? c.client_read_at : c.trainer_read_at;
  const r = await get(`SELECT id, read_at FROM coach_messages WHERE conversation_id = ? AND author_kind = ? AND read_at IS NOT NULL
    ORDER BY created_at DESC, id DESC LIMIT 1`, [c.id, author]);
  const old = readAt ? await get(`SELECT id, created_at FROM coach_messages WHERE conversation_id = ? AND author_kind = ? AND read_at IS NULL AND created_at <= ?
    ORDER BY created_at DESC, id DESC LIMIT 1`, [c.id, author, readAt]) : null;
  if (old && (!r || old.created_at > (await get(`SELECT created_at FROM coach_messages WHERE id = ?`, [r.id])).created_at)) return { messageId: old.id, at: readAt };
  return r ? { messageId: r.id, at: r.read_at } : null;
}

/**
 * Whether the client won't be told of a message sent now (Studio's chat.js
 * `untoldOf`; Glenn, 17 Nov 2026: "Build all three"): Coach tells a client
 * by email, so not when their address can't take one, has bounced, or this
 * server sends no email. Only whether, not why, as Studio's.
 */
export function untoldOf(client, conversation) {
  const email = String(client?.email || "").trim().toLowerCase();
  const bounced = conversation?.email_bounced && String(conversation.email_bounced).trim().toLowerCase() === email;
  return messagesOff() || !EMAIL_CONFIGURED() || !looksLikeEmail(email) || !!bounced;
}

/** The trainer's side of one conversation, read now. Null where there is none yet.
    `after`: only the messages since that one (Studio's Run 31, O-3), `since`
    saying so; the whole conversation where it isn't there any more. */
export async function trainerThread(trainerId, clientId, { after = null } = {}) {
  const c = await conversationOf(trainerId, clientId);
  if (!c) return null;
  const since = !!after && !!(await get(`SELECT id FROM coach_messages WHERE id = ? AND conversation_id = ?`, [String(after), c.id]));
  const messages = await messagesOf(c.id, { after: since ? after : null });
  /* Marked read only when the client has written since: every reading wrote
     before, every 15 seconds while a conversation was open (Run 1, O-4).
     `wasUnread` tells the page to ask for its red number again. */
  const waiting = await get(`SELECT COUNT(*) AS n FROM coach_messages WHERE conversation_id = ? AND author_kind = 'client' AND created_at > ?`, [c.id, c.trainer_read_at || ""]);
  const wasUnread = Number(waiting?.n) > 0;
  if (wasUnread) {
    const at = now();
    await run(`UPDATE coach_conversations SET trainer_read_at = ? WHERE id = ?`, [at, c.id]);
    await markRead(c.id, "client", at);
  }
  return { id: c.id, clientReadAt: c.client_read_at, messages, since, seen: await seenOf(c), wasUnread };
}

/** The client's side of one conversation, read now. `after`, as the
    trainer's: only what came since (Coach's /me, review phase 6); `seen`, the
    client's newest message their trainer has read, and when. */
export async function clientThread(conversation, { after = null } = {}) {
  const since = !!after && !!(await get(`SELECT id FROM coach_messages WHERE id = ? AND conversation_id = ?`, [String(after), conversation.id]));
  const messages = await messagesOf(conversation.id, { after: since ? after : null });
  const waiting = await get(`SELECT COUNT(*) AS n FROM coach_messages WHERE conversation_id = ? AND author_kind = 'trainer' AND created_at > ?`, [conversation.id, conversation.client_read_at || ""]);
  const wasUnread = Number(waiting?.n) > 0;
  /* Marked only when the trainer has written since, as the trainer's side. */
  if (wasUnread || !after) {
    const at = now();
    await run(`UPDATE coach_conversations SET client_read_at = ? WHERE id = ?`, [at, conversation.id]);
    await markRead(conversation.id, "trainer", at);
  }
  return { id: conversation.id, trainerId: conversation.trainer_id, trainerName: conversation.trainer_name, trainerReadAt: conversation.trainer_read_at,
    messages, since, wasUnread, seen: await seenOf(await conversationById(conversation.id), "client") };
}
/** A client's conversation with their trainer in Coach, or null before the first message. */
export const conversationFor = (trainerId, clientId) => conversationOf(trainerId, clientId);
/** Their conversation, started if this is the first message and the client writes it (Coach's /me). */
export async function conversationStarted(trainerId, trainerName, clientId, clientName) {
  const c = await conversationOf(trainerId, clientId);
  if (c) return c;
  const at = now();
  await insertWithNewId("conversation", (id) => run(
    `INSERT INTO coach_conversations (id, trainer_id, trainer_name, client_id, client_name, created_at, last_at, client_read_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [id, trainerId, trainerName || "", clientId, clientName || "", at, at, at]));
  return conversationOf(trainerId, clientId);
}

/** What makes a message worth sending, or the reason it isn't. */
export function checkMessage({ text, attachments = [] }) {
  const t = typeof text === "string" ? text.trim() : "";
  if (!t && !attachments.length) return "Write a message or attach something.";
  if (t.length > TEXT_MAX) return `A message is at most ${TEXT_MAX.toLocaleString("en-US")} characters.`;
  if (attachments.length > 10) return "Attach up to 10 things to one message.";
  return null;
}

/**
 * A trainer's message to a client, starting their conversation if this is
 * the first. `attachmentIds` must be this trainer's, still waiting. Returns
 * the conversation and whether the client should be emailed about it.
 */
/* The kinds of attachment that are one client's own. */
const OF_A_CLIENT = new Set(["program", "measurements", "test", "photos"]);

export async function sendFromTrainer(trainer, client, { text, attachmentIds = [] }) {
  const ids = [...new Set(attachmentIds.map(String))];
  for (const id of ids) {
    const a = await get(`SELECT owner_id, message_id, kind, client_id FROM coach_attachments WHERE id = ?`, [id]);
    if (!a || a.owner_id !== trainer.id || a.message_id) throw failure(400, "invalid", "That attachment is no longer there. Attach it again.");
    /* A client's program, measurements, test or photos go only to that
       client (Run 1, A-1): the composer offers only theirs, and this makes
       sure. One kept before attachments knew their client is attached again. */
    if (OF_A_CLIENT.has(a.kind) && a.client_id !== client.id) throw failure(400, "other_client", "That attachment is another client's. Attach it again from this conversation.");
  }
  const at = now();
  const clientName = `${client.firstName || ""} ${client.lastName || ""}`.trim();
  let c = await conversationOf(trainer.id, client.id);
  if (!c) {
    await insertWithNewId("conversation", (id) => run(
      `INSERT INTO coach_conversations (id, trainer_id, trainer_name, client_id, client_name, created_at, last_at, trainer_read_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [id, trainer.id, trainer.name || "", client.id, clientName, at, at, at]));
    c = await conversationOf(trainer.id, client.id);
  }
  const messageId = await insertWithNewId("message", (id) => run(
    `INSERT INTO coach_messages (id, conversation_id, author_kind, author_id, author_name, text, created_at) VALUES (?, ?, 'trainer', ?, ?, ?, ?)`,
    [id, c.id, trainer.id, trainer.name || "", String(text || "").trim(), at]));
  for (const id of ids) await run(`UPDATE coach_attachments SET message_id = ? WHERE id = ?`, [messageId, id]);
  /* Names kept fresh, for the client's inbox and the trainer's list. */
  await run(`UPDATE coach_conversations SET last_at = ?, trainer_read_at = ?, trainer_name = ?, client_name = ? WHERE id = ?`,
    [at, at, trainer.name || c.trainer_name, clientName || c.client_name, c.id]);
  const due = !c.notified_at || Date.now() - Date.parse(c.notified_at) >= NOTICE_EVERY_MS;
  return { conversationId: c.id, messageId, notify: due };
}

/** A client's answer, from Studio's client page. Words only, for now. */
export async function sendFromClient(conversation, { clientName, text }) {
  const at = now();
  const messageId = await insertWithNewId("message", (id) => run(
    `INSERT INTO coach_messages (id, conversation_id, author_kind, author_id, author_name, text, created_at) VALUES (?, ?, 'client', ?, ?, ?, ?)`,
    [id, conversation.id, conversation.client_id, String(clientName || conversation.client_name).slice(0, 120), String(text || "").trim(), at]));
  await run(`UPDATE coach_conversations SET last_at = ?, client_read_at = ? WHERE id = ?`, [at, at, conversation.id]);
  return { messageId };
}

/** How many messages from clients this trainer hasn't read, for the badge. */
export async function unreadFor(trainerId, clientIds) {
  return (await trainerConversations(trainerId, clientIds)).unread;
}

/* ------------------------------------------------------------ the email */

/**
 * The email that tells a client there is a message (Glenn: "Email notice, no
 * content"): who it is from and a button to their inbox on Studio's client
 * page, never the message itself.
 */
export function noticeEmail({ clientFirst, trainerName, inboxUrl, origin, kept = false }) {
  const first = String(clientFirst || "").trim() || "there";
  const from = String(trainerName || "").trim() || "Your trainer";
  const title = `${from} sent you a message`;
  /* A client kept in Coach reads it on Coach's /me (review phase 6). */
  const lead = `${from} sent you a message on ${kept ? "Trainability Coach" : "Trainability"}. Open your messages to read it and to answer.`;
  const text = signedBy(SIGNER, [`Hi ${first},`, "", lead, "", inboxUrl].join("\n"));
  const html = emailShell({
    name: "Trainability Coach", title, origin,
    body: para(`Hi ${esc(first)},`) + para(esc(lead)) + cta(inboxUrl, "Open your messages")
      + para("For your privacy, the message isn't in this email.", { size: 13, color: MAIL.inkSoft, bottom: 0 }),
    footer: [`Sent because ${esc(from)} sent you a message. You get one email however many messages they send in a few minutes.`],
  });
  return { subject: title, text, html };
}

/** The email, sent if one is due, and the time noted so the next waits. */
export async function notifyClient(conversationId, { email, clientFirst, trainerName, inboxUrl, origin, kept = false }) {
  /* Not to an address that bounced before (Studio's chat-first-email.js). */
  const c = await get(`SELECT email_bounced FROM coach_conversations WHERE id = ?`, [conversationId]);
  if (c?.email_bounced && String(c.email_bounced).trim().toLowerCase() === String(email || "").trim().toLowerCase()) {
    return { sent: false, reason: "email bounces" };
  }
  const result = await sendEmail({ to: email, ...noticeEmail({ clientFirst, trainerName, inboxUrl, origin, kept }) });
  /* The time noted only once it went: one that failed held the next back
     for 15 minutes (review phase 5). */
  if (result.sent) await run(`UPDATE coach_conversations SET notified_at = ? WHERE id = ?`, [now(), conversationId]);
  else {
    /* The address itself refused: kept, as Studio's `email_bounced`, the
       address and not a flag, so a new one is tried. */
    if (result.bounced) await run(`UPDATE coach_conversations SET email_bounced = ? WHERE id = ?`, [String(email).trim(), conversationId]);
    console.log(`Message notice to ${email || "a client with no email"} not sent: ${result.reason}`);
  }
  return result;
}

/* ------------------------------------------------------------ the client link */

/**
 * A link to an attachment's file that Studio's client page can put in an
 * <img> or <video>: signed with the client link's secret, and good for an
 * hour or more, so it can be handed to a browser without a Coach session.
 * It ends on the hour, an hour or two ahead, as a progress photo's link does
 * (progress-photos.js, signedUrl): the same link for a while, so the
 * browser's copy is used rather than the file fetched on every look (Run 1, O-11).
 */
export function signedFileUrl(origin, id, secret, ttlMs = 60 * 60 * 1000, { still = false } = {}) {
  const exp = (Math.floor(Date.now() / ttlMs) + 2) * ttlMs;
  const sig = crypto.createHmac("sha256", secret).update(`${id}.${exp}`).digest("base64url");
  return `${String(origin || "").replace(/\/$/, "")}/api/files/${id}${still ? "/still" : ""}?exp=${exp}&sig=${sig}`;
}
export function checkSignature(id, exp, sig, secret) {
  if (!secret || !(Number(exp) > Date.now())) return false;
  const want = crypto.createHmac("sha256", secret).update(`${id}.${Number(exp)}`).digest("base64url");
  const a = Buffer.from(String(sig || "")), b = Buffer.from(want);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
