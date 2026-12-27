import { all, get, run } from "./db.js";
import { UNITS, DEFAULT_UNITS } from "../src/lib/units.js";

/**
 * A trainer's own settings in Coach, kept by name in `coach_trainer_settings`
 * against their Studio id. So far, their units (Glenn, 17 Oct 2026: "Each
 * trainer only", imperial until they choose): how weights and distances are
 * shown to them, in Coach IQ and by Billy (src/lib/units.js). And how often
 * their clients' measurements are due, in weeks (Glenn, 19 Oct 2026: "about
 * every 5 weeks, this should be a setting on the profile settings"), 0 for
 * off: the Clients list says "Measurements due" when it has been that long.
 */

export const MEASURE_EVERY_DEFAULT = 5;
export const MEASURE_EVERY_MAX = 12;
/* How old a client's newest program is before they need a new one, in weeks, 0 for off (Glenn, 27 Dec 2026, for At
   a glance: "None, or 6+ weeks old"): a usual training block. */
export const PROGRAM_EVERY_DEFAULT = 6;
export const PROGRAM_EVERY_MAX = 12;

async function put(trainerId, name, value) {
  const stamp = new Date().toISOString();
  const had = await get(`SELECT name FROM coach_trainer_settings WHERE trainer_id = ? AND name = ?`, [trainerId, name]);
  if (had) await run(`UPDATE coach_trainer_settings SET value = ?, updated_at = ? WHERE trainer_id = ? AND name = ?`, [value, stamp, trainerId, name]);
  else await run(`INSERT INTO coach_trainer_settings (trainer_id, name, value, updated_at) VALUES (?, ?, ?, ?)`, [trainerId, name, value, stamp]);
}

export async function measureEveryOf(trainerId) {
  const row = await get(`SELECT value FROM coach_trainer_settings WHERE trainer_id = ? AND name = 'measure_every'`, [trainerId]);
  const n = Number(row?.value);
  return row && Number.isInteger(n) && n >= 0 && n <= MEASURE_EVERY_MAX ? n : MEASURE_EVERY_DEFAULT;
}
export async function setMeasureEvery(trainerId, weeks) {
  const n = Number(weeks);
  if (!Number.isInteger(n) || n < 0 || n > MEASURE_EVERY_MAX) return false;
  await put(trainerId, "measure_every", String(n));
  return true;
}

export async function programEveryOf(trainerId) {
  const row = await get(`SELECT value FROM coach_trainer_settings WHERE trainer_id = ? AND name = 'program_every'`, [trainerId]);
  const n = Number(row?.value);
  return row && Number.isInteger(n) && n >= 0 && n <= PROGRAM_EVERY_MAX ? n : PROGRAM_EVERY_DEFAULT;
}
export async function setProgramEvery(trainerId, weeks) {
  const n = Number(weeks);
  if (!Number.isInteger(n) || n < 0 || n > PROGRAM_EVERY_MAX) return false;
  await put(trainerId, "program_every", String(n));
  return true;
}

/*
 * One client's own Measurements every (Glenn, 27 Dec 2026: "a per client setting that overrides this", then
 * "Program length, as you recommended": measurements on the client, a length on each program). Kept as the trainer's
 * setting named `measure_every:<client id>`, so it is this trainer's for this client, as their own setting is theirs.
 * Null: the trainer's own. 0: off for this client.
 */
const clientKey = (clientId) => `measure_every:${clientId}`;
export async function clientMeasureEveryOf(trainerId, clientId) {
  const row = await get(`SELECT value FROM coach_trainer_settings WHERE trainer_id = ? AND name = ?`, [trainerId, clientKey(clientId)]);
  const n = Number(row?.value);
  return row && row.value !== "" && Number.isInteger(n) && n >= 0 && n <= MEASURE_EVERY_MAX ? n : null;
}
/** Every client's own, for a list: client id → weeks. */
export async function clientMeasureEvery(trainerId) {
  const rows = await all(`SELECT name, value FROM coach_trainer_settings WHERE trainer_id = ? AND name LIKE 'measure_every:%'`, [trainerId]);
  const out = new Map();
  for (const r of rows) {
    const n = Number(r.value);
    if (r.value !== "" && Number.isInteger(n) && n >= 0 && n <= MEASURE_EVERY_MAX) out.set(r.name.slice("measure_every:".length), n);
  }
  return out;
}
/** `weeks` null puts them back on the trainer's own. */
export async function setClientMeasureEvery(trainerId, clientId, weeks) {
  if (weeks === null) { await put(trainerId, clientKey(clientId), ""); return true; }
  const n = Number(weeks);
  if (!Number.isInteger(n) || n < 0 || n > MEASURE_EVERY_MAX) return false;
  await put(trainerId, clientKey(clientId), String(n));
  return true;
}

export async function unitsOf(trainerId) {
  const row = await get(`SELECT value FROM coach_trainer_settings WHERE trainer_id = ? AND name = 'units'`, [trainerId]);
  return UNITS.includes(row?.value) ? row.value : DEFAULT_UNITS;
}

export async function setUnits(trainerId, units) {
  if (!UNITS.includes(units)) return false;
  const stamp = new Date().toISOString();
  const had = await get(`SELECT name FROM coach_trainer_settings WHERE trainer_id = ? AND name = 'units'`, [trainerId]);
  if (had) await run(`UPDATE coach_trainer_settings SET value = ?, updated_at = ? WHERE trainer_id = ? AND name = 'units'`, [units, stamp, trainerId]);
  else await run(`INSERT INTO coach_trainer_settings (trainer_id, name, value, updated_at) VALUES (?, 'units', ?, ?)`, [trainerId, units, stamp]);
  return true;
}

/** Everything a trainer has set, for the page. */
export async function settingsOf(trainerId) {
  return { units: await unitsOf(trainerId), measureEvery: await measureEveryOf(trainerId), programEvery: await programEveryOf(trainerId) };
}
