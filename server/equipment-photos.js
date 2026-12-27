import { CATEGORIES, isCategory } from "./equipment.js";
import { PIECES } from "./coach-iq.js";
import * as billy from "./billy.js";

/**
 * Equipment from photos of a place (Glenn, 27 Dec 2026: "Is it possible to take a picture of a room (gym floor) and
 * automatically detect equipment?", then "Yes, build it"). Studio has nothing like it; designed for Coach's My
 * equipment.
 *
 * A trainer gives a few photos of a place; Claude (Billy's key and model, billy.js) says which of the checklist's kinds
 * (equipment.js CATEGORIES) and which named pieces (coach-iq.js PIECES) it can see, answering only from those lists,
 * so every answer is one Coach already knows. Each says whether it is sure. Nothing is saved here: the page shows the
 * list ticked, the trainer changes what is wrong, and only then are the existing routes called, as if they had ticked
 * each one. Only yes: equipment not in a photo may be out of shot, so nothing is ever set to no from one.
 *
 * The photos are read and dropped: never written to disk or the database, never logged (a gym floor has people on it).
 */

export const MAX_PHOTOS = 6;
/* A photo as the page sends it, made smaller first (about 1,600 px on its longer side, as Claude reads them best). */
export const MAX_PHOTO_BYTES = 2.5 * 1024 * 1024;
const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

/** What the page sent, or what is wrong with it. */
export function checkPhotos(photos) {
  if (!Array.isArray(photos) || photos.length === 0) return { error: "Add a photo of the place first." };
  if (photos.length > MAX_PHOTOS) return { error: `Up to ${MAX_PHOTOS} photos at a time.` };
  const out = [];
  for (const p of photos) {
    if (!p || !TYPES.has(p.type) || typeof p.data !== "string" || !/^[A-Za-z0-9+/=]+$/.test(p.data)) return { error: "That isn't a photo Coach can read. Use a JPEG, PNG or WebP." };
    if (p.data.length * 0.75 > MAX_PHOTO_BYTES) return { error: "One of the photos is too big. Try again: the app makes them smaller first." };
    out.push({ type: p.type, data: p.data });
  }
  return { photos: out };
}

const pieceKeys = new Set(Object.keys(PIECES));

/* The one tool Claude answers with, so the answer is always the lists' own keys. */
const TOOL = {
  name: "report_equipment",
  description: "Report the gym equipment you can see in the photos, using only the keys given.",
  input_schema: {
    type: "object",
    properties: {
      kinds: {
        type: "array",
        description: "Kinds of equipment visible in at least one photo.",
        items: {
          type: "object",
          properties: {
            key: { type: "string", enum: CATEGORIES.map(c => c.key) },
            sure: { type: "boolean", description: "False when it could be something else, is partly hidden or too far to tell." },
          },
          required: ["key", "sure"],
        },
      },
      pieces: {
        type: "array",
        description: "Particular machines or pieces visible in at least one photo.",
        items: {
          type: "object",
          properties: {
            key: { type: "string", enum: Object.keys(PIECES) },
            sure: { type: "boolean" },
          },
          required: ["key", "sure"],
        },
      },
    },
    required: ["kinds", "pieces"],
  },
};

function prompt(count) {
  return [
    `${count === 1 ? "This photo is" : `These ${count} photos are`} of one place where a personal trainer trains clients: a gym floor, a studio, a home gym or outdoors.`,
    "List the equipment you can actually see, using only the keys in the report_equipment tool.",
    "",
    "Kinds (the trainer's checklist):",
    ...CATEGORIES.map(c => `- ${c.key}: ${c.label}`),
    "",
    "Particular pieces (only those you can identify):",
    ...Object.entries(PIECES).map(([k, p]) => `- ${k}: ${p.label}`),
    "",
    "Rules:",
    "- Only what is visible. Don't guess at what a gym usually has.",
    "- A particular piece also means its kind: a leg press machine means machines too; a rower means cardio.",
    "- barbells means a barbell with a rack or stands to load it from.",
    "- space means clear floor or turf big enough for walking lunges or short sprints.",
    "- Mark sure false when it could be something else (a Smith machine or a squat rack; a leg press or a hack squat), is partly hidden, or is too far away to tell.",
    "- Ignore people, and say nothing about them.",
  ].join("\n");
}

/**
 * The equipment Claude sees: `{ kinds: [{ key, sure }], pieces: [{ key, label, kind, sure }] }`, each once, only keys
 * Coach knows. A piece's kind is added (sure as the piece) when Claude didn't list it.
 */
export async function recognise(photos, { client = billy.anthropic(), model = billy.model() } = {}) {
  const reply = await client.messages.create({
    model,
    max_tokens: 2000,
    tools: [TOOL],
    tool_choice: { type: "tool", name: TOOL.name },
    messages: [{
      role: "user",
      content: [
        ...photos.map(p => ({ type: "image", source: { type: "base64", media_type: p.type, data: p.data } })),
        { type: "text", text: prompt(photos.length) },
      ],
    }],
  });
  const used = reply.content?.find(b => b.type === "tool_use" && b.name === TOOL.name)?.input || {};
  return tidy(used);
}

/** Only known keys, each once (sure if any said so), and each piece's kind. Exported for the tests. */
export function tidy({ kinds = [], pieces = [] } = {}) {
  const k = new Map();
  const addKind = (key, sure) => { if (isCategory(key)) k.set(key, k.get(key) || !!sure); };
  for (const x of Array.isArray(kinds) ? kinds : []) addKind(x?.key, x?.sure);
  const p = new Map();
  for (const x of Array.isArray(pieces) ? pieces : []) {
    if (!pieceKeys.has(x?.key)) continue;
    p.set(x.key, p.get(x.key) || !!x.sure);
    addKind(PIECES[x.key].kind, x.sure);
  }
  const order = new Map(CATEGORIES.map((c, i) => [c.key, i]));
  return {
    kinds: [...k].map(([key, sure]) => ({ key, sure })).sort((a, b) => order.get(a.key) - order.get(b.key)),
    pieces: [...p].map(([key, sure]) => ({ key, label: PIECES[key].label, kind: PIECES[key].kind, sure }))
      .sort((a, b) => order.get(a.kind) - order.get(b.kind) || a.label.localeCompare(b.label)),
  };
}
