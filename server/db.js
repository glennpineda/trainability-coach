import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

/**
 * Coach's own database: one interface, two backends, as in Studio
 * (server/db.js there, which this follows).
 *
 *   MySQL / MariaDB — on the host. GoDaddy gives each app a database of its
 *            own and names it with DB_HOST, DB_PORT, DB_NAME, DB_USER and
 *            DB_PASSWORD; Coach's is new and holds nothing of Studio's
 *            (Glenn, 16 Oct 2026).
 *   SQLite — everywhere else: a file next to this module, built into Node, so
 *            a Mac or a cloud session with none of those set never reaches
 *            the live one.
 *
 * Every table is named `coach_…`, so none can be taken for Studio's. The SQL is
 * written to run on both: ids made in code, VARCHAR keys, timestamps set
 * explicitly, and no upsert syntax (`save` reads, then inserts or updates).
 */

const DIR = path.dirname(fileURLToPath(import.meta.url));
const env = {
  host: () => process.env.DB_HOST,
  port: () => Number(process.env.DB_PORT) || 3306,
  user: () => process.env.DB_USER,
  password: () => process.env.DB_PASSWORD,
  database: () => process.env.DB_NAME,
};

export const dialect = () => (env.host() ? "mysql" : "sqlite");
const sqlitePath = () => process.env.COACH_SQLITE_PATH || path.join(DIR, "coach.sqlite");

/** Where it points, with no secret in it, for the log and /api/health. */
export function describe() {
  return dialect() === "mysql"
    ? `mysql ${env.user()}@${env.host()}:${env.port()}/${env.database()}${process.env.DB_SSL ? " (TLS)" : ""}`
    : `sqlite ${sqlitePath()}`;
}

let pool = null;
async function mysql() {
  if (pool) return pool;
  const m = await import("mysql2/promise");
  /* DB_SSL=true where the server asks for TLS (a MySQL 8.4 account will):
     Studio's db.js has the long story. */
  const ssl = process.env.DB_SSL && !/^(false|off)$/i.test(process.env.DB_SSL) ? {} : undefined;
  pool = m.default.createPool({
    host: env.host(), port: env.port(), user: env.user(), password: env.password(), database: env.database(),
    waitForConnections: true, connectionLimit: 5, timezone: "Z", ...(ssl ? { ssl } : {}),
  });
  return pool;
}

let sqlite = null;
function lite() {
  if (!sqlite) {
    sqlite = new DatabaseSync(sqlitePath());
    sqlite.exec("PRAGMA journal_mode = WAL");
  }
  return sqlite;
}

/** Rows for a SELECT. */
export async function all(sql, params = []) {
  if (dialect() === "mysql") return (await (await mysql()).query(sql, params))[0];
  return lite().prepare(sql).all(...params);
}

/** The first row, or null. */
export async function get(sql, params = []) {
  return (await all(sql, params))[0] ?? null;
}

/** INSERT, UPDATE, DELETE. */
export async function run(sql, params = []) {
  if (dialect() === "mysql") return (await (await mysql()).query(sql, params))[0];
  return lite().prepare(sql).run(...params);
}

/**
 * The tables, made if missing, on every start. Adding a table is adding a
 * statement here; a column added to a table already live goes in COLUMNS
 * below instead.
 */
const SCHEMA = [
  /* A trainer's personal memory, its first part: their equipment (Glenn,
     16 Oct 2026, coach-iq/README.md). `kind` is "category" for the short
     checklist (dumbbells, machines …) and "item" for a particular piece a
     program asked about (a low row machine). `has` is 1 or 0; a category
     nobody has answered has no row. `source` says who wrote it down: the
     trainer on the page, or Billy from what they told him. */
  `CREATE TABLE IF NOT EXISTS coach_equipment (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    name_key VARCHAR(120) NOT NULL,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    has INTEGER NOT NULL,
    where_note VARCHAR(200) NOT NULL DEFAULT '',
    source VARCHAR(16) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    UNIQUE (trainer_id, kind, name_key)
  )`,
  /* Places inside a trainer's memory (ideas audit, 18), and their equipment
     answers, which replace coach_equipment above: its rows are moved into
     each trainer's first place on start (equipment.js, adoptOldAnswers) and
     it is otherwise left alone. */
  `CREATE TABLE IF NOT EXISTS coach_places (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    name VARCHAR(80) NOT NULL,
    archived INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_place_equipment (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    place_id VARCHAR(40) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    name_key VARCHAR(120) NOT NULL,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL,
    piece_key VARCHAR(40) NOT NULL DEFAULT '',
    has INTEGER NOT NULL,
    note VARCHAR(200) NOT NULL DEFAULT '',
    source VARCHAR(16) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    UNIQUE (place_id, kind, name_key)
  )`,
  /* Every change to an answer, so a correction is never a loss (ideas
     audit, 20). has is 1, 0, or -1 for taken back. */
  `CREATE TABLE IF NOT EXISTS coach_equipment_history (
    equipment_id VARCHAR(40) NOT NULL,
    changed_at VARCHAR(32) NOT NULL,
    has INTEGER NOT NULL,
    source VARCHAR(16) NOT NULL
  )`,
  /* A client's limitations, as their trainer wrote them (ideas audit, 22):
     plain everyday words, never a diagnosis, tied to Coach IQ's conditions
     and facts; seen by all of the client's trainers, deleted only by the one
     who wrote it. conditions, facts and joints are JSON lists. */
  `CREATE TABLE IF NOT EXISTS coach_limitations (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    text VARCHAR(300) NOT NULL,
    conditions VARCHAR(400) NOT NULL DEFAULT '[]',
    facts VARCHAR(400) NOT NULL DEFAULT '[]',
    joints VARCHAR(200) NOT NULL DEFAULT '[]',
    written_by VARCHAR(64) NOT NULL,
    written_by_name VARCHAR(120) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,
  /* A trainer's own names for exercises (ideas audit, 3): exercise_id is a
     library version or one of their private exercises, or '' for a name
     still to sort out. source is "trainer" or "billy", as for equipment. */
  `CREATE TABLE IF NOT EXISTS coach_own_names (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    name_key VARCHAR(120) NOT NULL,
    exercise_id VARCHAR(40) NOT NULL DEFAULT '',
    source VARCHAR(16) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    UNIQUE (trainer_id, name_key)
  )`,
  /* A trainer's private exercises, for what the library doesn't have (ideas
     audit, 3): exr… ids like the library's, so one can join it unchanged.
     needs and primary_muscles are JSON lists; suggested_at is set when the
     trainer suggests it for the shared library. Archived, never deleted. */
  `CREATE TABLE IF NOT EXISTS coach_private_exercises (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    name VARCHAR(120) NOT NULL,
    family_id VARCHAR(40) NOT NULL DEFAULT '',
    needs VARCHAR(400) NOT NULL DEFAULT '[]',
    primary_muscles VARCHAR(400) NOT NULL DEFAULT '[]',
    note VARCHAR(300) NOT NULL DEFAULT '',
    suggested_at VARCHAR(32) NULL,
    suggest_note VARCHAR(300) NOT NULL DEFAULT '',
    suggested_by_name VARCHAR(120) NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL
  )`,
  /* The Primary Master's review of Coach IQ (ideas audit, 24): a mark on one
     exercise version (kind "exercise", an exr… id) or one condition (kind
     "condition", its key). mark is "approve", "flag", or "clear" for taken
     back. Every mark is kept; the latest for a target is the one that
     counts, so the rows are its history too. In the app at once; written
     into the library's files when they are next committed (Glenn, 17 Oct
     2026: "App now, file later"). */
  `CREATE TABLE IF NOT EXISTS coach_iq_reviews (
    id VARCHAR(40) PRIMARY KEY,
    kind VARCHAR(16) NOT NULL,
    target VARCHAR(40) NOT NULL,
    mark VARCHAR(16) NOT NULL,
    comment VARCHAR(1000) NOT NULL DEFAULT '',
    reviewer_id VARCHAR(64) NOT NULL,
    reviewer_name VARCHAR(120) NOT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,
  /* Coach IQ's library itself, once it lives in the app (iq-store.js; Glenn,
     17 Oct 2026). Each family (kind "family", its exf… id), version ("exercise",
     its exr… id) and condition ("condition", its key) is one row, its data the
     same JSON as in coach-iq/exercises.json and conditions.json, which load
     it the first time and stay as its starting copy; pos keeps the files'
     order, new rows going last. */
  `CREATE TABLE IF NOT EXISTS coach_iq_docs (
    kind VARCHAR(16) NOT NULL,
    id VARCHAR(40) NOT NULL,
    pos INTEGER NOT NULL DEFAULT 0,
    data MEDIUMTEXT NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (kind, id)
  )`,
  /* Every change to the library (lih…, Glenn's tag): what each row it
     touched was before and after, as JSON, who and when. A change made by
     undoing another names it in undoes; the one undone names its undoer. */
  `CREATE TABLE IF NOT EXISTS coach_iq_history (
    id VARCHAR(40) PRIMARY KEY,
    summary VARCHAR(300) NOT NULL,
    changes MEDIUMTEXT NOT NULL,
    changed_by VARCHAR(64) NOT NULL,
    changed_by_name VARCHAR(120) NOT NULL,
    changed_at VARCHAR(32) NOT NULL,
    undoes VARCHAR(40) NOT NULL DEFAULT '',
    undone_by VARCHAR(40) NOT NULL DEFAULT ''
  )`,
  /* A book read into Coach IQ in the app (books.js; iqb…, Glenn's tag, 17
     Oct 2026). The PDF waits in the files folder while it is read and is
     thrown away once it has been; what is kept is ours: notes in our own
     words (one per part, JSON), what the book is (about), and the proposed
     changes to the principles, each with its open points, answers and fate
     (proposals). status: waiting, reading, ready, done, failed or
     discarded; step says what it is doing now. */
  `CREATE TABLE IF NOT EXISTS coach_iq_books (
    id VARCHAR(40) PRIMARY KEY,
    file_name VARCHAR(200) NOT NULL,
    bytes INTEGER NOT NULL DEFAULT 0,
    pages INTEGER NOT NULL DEFAULT 0,
    parts INTEGER NOT NULL DEFAULT 0,
    parts_done INTEGER NOT NULL DEFAULT 0,
    status VARCHAR(16) NOT NULL,
    step VARCHAR(200) NOT NULL DEFAULT '',
    error VARCHAR(500) NOT NULL DEFAULT '',
    about MEDIUMTEXT NOT NULL,
    notes MEDIUMTEXT NOT NULL,
    proposals MEDIUMTEXT NOT NULL,
    model VARCHAR(64) NOT NULL DEFAULT '',
    tokens_in INTEGER NOT NULL DEFAULT 0,
    tokens_out INTEGER NOT NULL DEFAULT 0,
    uploaded_by VARCHAR(64) NOT NULL,
    uploaded_by_name VARCHAR(120) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    finished_at VARCHAR(32) NULL
  )`,
  /* The program designer (programs.js; Glenn, 17 Oct 2026: "Go"). A program
     (prg…) is one trainer's, for one client of theirs at one of their places,
     seen by nobody else (Glenn: "Only the trainer who wrote it"); its days
     (prd…) and each day's exercises (pre…) are kept in order by pos. On an
     exercise only the exercise is needed (Glenn: "what exercise to do is the
     most important part"); sets, reps, load, effort, tempo, rest (seconds)
     and a note are all optional. superset 1 means done together with the
     one above. client_name is kept for the list and the printed page. */
  `CREATE TABLE IF NOT EXISTS coach_programs (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    client_id VARCHAR(64) NOT NULL,
    client_name VARCHAR(200) NOT NULL DEFAULT '',
    place_id VARCHAR(40) NOT NULL DEFAULT '',
    name VARCHAR(120) NOT NULL,
    goal VARCHAR(24) NOT NULL,
    level VARCHAR(16) NOT NULL,
    notes VARCHAR(2000) NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_program_days (
    id VARCHAR(40) PRIMARY KEY,
    program_id VARCHAR(40) NOT NULL,
    name VARCHAR(80) NOT NULL,
    notes VARCHAR(1000) NOT NULL DEFAULT '',
    pos INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS coach_program_exercises (
    id VARCHAR(40) PRIMARY KEY,
    program_id VARCHAR(40) NOT NULL,
    day_id VARCHAR(40) NOT NULL,
    exercise_id VARCHAR(40) NOT NULL,
    pos INTEGER NOT NULL DEFAULT 0,
    superset INTEGER NOT NULL DEFAULT 0,
    sets VARCHAR(20) NOT NULL DEFAULT '',
    reps VARCHAR(40) NOT NULL DEFAULT '',
    load_text VARCHAR(60) NOT NULL DEFAULT '',
    effort VARCHAR(60) NOT NULL DEFAULT '',
    tempo VARCHAR(20) NOT NULL DEFAULT '',
    rest_seconds INTEGER NULL,
    note VARCHAR(300) NOT NULL DEFAULT ''
  )`,
  /* A trainer's own settings, by name (trainer-settings.js): so far their
     units, "imperial" or "metric" (Glenn, 17 Oct 2026). One row per trainer
     and name, so no id of its own. */
  /* A trainer's store profile (store-profile.js; Glenn, 31 Dec 2026, step 2 of docs/PROGRAM-STORE.md): who they are on
     their Program Store listings, by their account; Studio's own trainer profile's fields (users.trading_name, title,
     bio, website). By trainer, as their programs are; moved with them when an account is linked (accounts.js). Verified
     only once a master has seen proof (step 3). */
  `CREATE TABLE IF NOT EXISTS coach_store_profiles (
    trainer_id VARCHAR(64) PRIMARY KEY,
    shown_name VARCHAR(60) NOT NULL DEFAULT '',
    title VARCHAR(60) NOT NULL DEFAULT '',
    bio TEXT NULL,
    credentials VARCHAR(1000) NOT NULL DEFAULT '[]', -- unused since build 1.0.331: coach_store_credentials
    years INTEGER NULL,
    place VARCHAR(80) NOT NULL DEFAULT '',
    website VARCHAR(200) NOT NULL DEFAULT '',
    photo VARCHAR(16) NOT NULL DEFAULT '',
    verified_by VARCHAR(200) NOT NULL DEFAULT '',
    verified_at VARCHAR(32) NOT NULL DEFAULT '',
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* The credentials on a trainer's store profile, each with its proof (store-credentials.js; Glenn, 31 Dec 2026: "to
     have a credential listed, they have to upload their documents (just like our trainers do today) to verify that,
     and remind them to keep updating it when its about to expire"). Studio's trainer_documents: the file, the day it
     expires (Billy's reading beside the one accepted), a new upload replacing the one before (kept), and the reminder
     stage reached (30, 7, 0). Ids 32 hex, as Studio's documents. The file is in the files folder, never served
     publicly. Listed on the store only while in date. */
  `CREATE TABLE IF NOT EXISTS coach_store_credentials (
    id VARCHAR(64) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    name VARCHAR(60) NOT NULL,
    file_name VARCHAR(200) NOT NULL,
    mime VARCHAR(64) NOT NULL,
    bytes INTEGER NOT NULL,
    expires_on VARCHAR(10) NOT NULL,
    billy_read VARCHAR(10) NULL,
    uploaded_at VARCHAR(32) NOT NULL,
    replaced_at VARCHAR(32) NULL,
    removed_at VARCHAR(32) NULL,
    reminded VARCHAR(4) NULL,
    reminded_at VARCHAR(32) NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_trainer_settings (
    trainer_id VARCHAR(64) NOT NULL,
    name VARCHAR(64) NOT NULL,
    value VARCHAR(200) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (trainer_id, name)
  )`,
  /* Settings for this installation, by name (settings.js): so far, where
     files are saved (durable-home.js). */
  `CREATE TABLE IF NOT EXISTS coach_settings (
    name VARCHAR(64) PRIMARY KEY,
    value MEDIUMTEXT NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* Coach's own accounts (accounts.js; Glenn, 18 Oct 2026: "anyone creating
     an account at Coach stores it on Coach's db, and if they have an account
     on Studio, it's just linked"), for trainers who aren't on Trainability's
     team. Ids are usr…, Glenn's tag, the same as Studio's users. email is
     kept lowercase. password_hash is Studio's scrypt form. */
  `CREATE TABLE IF NOT EXISTS coach_accounts (
    id VARCHAR(40) PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    name VARCHAR(120) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    last_login_at VARCHAR(32) NULL,
    UNIQUE (email)
  )`,
  /* A Coach account's clients (coach-clients.js; stage two, Glenn, 18 Oct
     2026), kept here because they aren't Trainability's. Ids are cli…, Glenn's
     tag, the same as Studio's clients. Studio's four (names, email, phone)
     must be there; email kept as typed, matched lowercase. */
  `CREATE TABLE IF NOT EXISTS coach_clients (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(40) NOT NULL,
    first_name VARCHAR(90) NOT NULL,
    last_name VARCHAR(90) NOT NULL,
    email VARCHAR(190) NOT NULL,
    phone VARCHAR(40) NOT NULL,
    date_of_birth VARCHAR(10) NOT NULL DEFAULT '',
    gender VARCHAR(40) NOT NULL DEFAULT '',
    pronouns VARCHAR(30) NOT NULL DEFAULT '',
    archived INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* A Coach account signed in on one device: a random token in the browser's
     cx_session cookie, only its SHA-256 kept here, so a copy of this table
     signs nobody in. */
  /* Messages (server/messages.js; Glenn, 18 Oct 2026). Messages sent from
     Coach are kept in Coach; Studio's client page reads them through the
     client link. One trainer and one client to a conversation for now (the
     id is its own so more can join one day). `*_read_at` is when each side
     last read it; `notified_at` when the client was last emailed about it. */
  /* Notifications on a device (server/push.js; Glenn, 18 Oct 2026), Studio's
     push_subscriptions: one row per trainer and browser, kept by the
     endpoint's hash and the trainer together, so a row needs no id of its
     own. kinds is a comma list of what the device is told about. */
  `CREATE TABLE IF NOT EXISTS coach_push_subscriptions (
    endpoint_hash VARCHAR(64) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    endpoint VARCHAR(1024) NOT NULL,
    p256dh VARCHAR(255) NOT NULL,
    auth VARCHAR(255) NOT NULL,
    kinds VARCHAR(255) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NULL,
    created_at VARCHAR(32) NOT NULL,
    last_ok_at VARCHAR(32) NULL,
    failures INTEGER NOT NULL DEFAULT 0,
    last_error VARCHAR(255) NULL,
    PRIMARY KEY (endpoint_hash, user_id)
  )`,
  /* A client's body measurements (server/measurements.js; Glenn, 18 Oct
     2026), one row per day taken, in kg, % and cm, each optional; seen by
     all the client's trainers, changed only by the one who took them. */
  `CREATE TABLE IF NOT EXISTS coach_measurements (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    taken_on VARCHAR(10) NOT NULL,
    weight REAL NULL, body_fat REAL NULL, neck REAL NULL, chest REAL NULL, waist REAL NULL, hips REAL NULL,
    arm_l REAL NULL, arm_r REAL NULL, thigh_l REAL NULL, thigh_r REAL NULL, calf_l REAL NULL, calf_r REAL NULL,
    note VARCHAR(1000) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* A client's fitness test results (server/fitness-tests.js; Glenn, 18 Oct
     2026): kind step, rockport or vo2; what was entered as JSON in `data`;
     the result worked out (heart rate, or VO2 max) and the step test's
     rating, with the age and table (sex) it was worked out with. */
  `CREATE TABLE IF NOT EXISTS coach_fitness_tests (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    kind VARCHAR(16) NOT NULL,
    taken_on VARCHAR(10) NOT NULL,
    age INTEGER NULL,
    sex VARCHAR(8) NOT NULL DEFAULT '',
    data VARCHAR(1000) NOT NULL DEFAULT '{}',
    result REAL NULL,
    rating VARCHAR(24) NULL,
    rating_ages VARCHAR(12) NULL,
    note VARCHAR(1000) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* A client's progress photos (server/progress-photos.js; Glenn, 19 Oct
     2026): one row per day's set, its pictures files in the files folder
     (progress/<id>-<angle>.jpg), `angles` the ones taken. */
  `CREATE TABLE IF NOT EXISTS coach_progress_photos (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    taken_on VARCHAR(10) NOT NULL,
    angles VARCHAR(64) NOT NULL DEFAULT '',
    note VARCHAR(1000) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* Billy checking a lift (server/lift-checks.js; Glenn, 28 Dec 2026, "Only stills and numbers"): one set filmed,
     its video never kept; `numbers` what the phone measured (JSON), `answer` Billy's notes (JSON), `stills` their
     labels in order, the pictures files in the files folder (lift-checks/<id>-<n>.jpg). `log_id` and `set_label`
     when it was checked from a logged session. */
  `CREATE TABLE IF NOT EXISTS coach_lift_checks (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    exercise_id VARCHAR(40) NOT NULL DEFAULT '',
    exercise_name VARCHAR(160) NOT NULL DEFAULT '',
    lift VARCHAR(16) NOT NULL,
    view VARCHAR(8) NOT NULL,
    set_label VARCHAR(40) NOT NULL DEFAULT '',
    question VARCHAR(1000) NOT NULL DEFAULT '',
    numbers MEDIUMTEXT NOT NULL,
    answer MEDIUMTEXT NOT NULL,
    stills TEXT NOT NULL,
    model VARCHAR(64) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL
  )`,
  /* A logged session (server/workout-logs.js; Run 1, I-14, Glenn, 19 Oct
     2026): one day of a program as it was actually done, `entries` its
     exercises as JSON (done or not, and set by set where the trainer opened
     one), weights in kg. */
  /* A trainer's Coach payout account (server/payouts.js; Glenn, 9 Nov 2026):
     Stripe's v2 Account id, merchant (direct charges) or recipient (Global
     Payouts, a contractor paid by Trainability), the country it was made
     for, and the status as Stripe last said it. Stripe's ids and statuses
     only: the names of what it still needs, never a bank detail. One a
     trainer; Studio's own payout accounts are Studio's and never here. */
  `CREATE TABLE IF NOT EXISTS coach_payout_accounts (
    trainer_id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(64) NOT NULL,
    kind VARCHAR(12) NOT NULL,
    country VARCHAR(2) NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'needs_info',
    requirements_due TEXT,
    charges_active INTEGER NOT NULL DEFAULT 0,
    payouts_active INTEGER NOT NULL DEFAULT 0,
    details_complete INTEGER NOT NULL DEFAULT 0,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    UNIQUE (account_id)
  )`,
  /* A contractor's e-signed Form W-8BEN (server/w8ben.js), sealed with the
     server's PAYOUTS_TAX_KEY; when it was signed and until when it holds are
     the only things kept in the clear. */
  `CREATE TABLE IF NOT EXISTS coach_w8ben (
    trainer_id VARCHAR(64) PRIMARY KEY,
    sealed TEXT NOT NULL,
    signed_at VARCHAR(32) NOT NULL,
    expires_on VARCHAR(10) NOT NULL
  )`,
  /* What a trainer does with exercises in their programs, counted for Coach
     IQ to learn their way (server/taste.js; Glenn, 20 Oct 2026: "make sure we
     learn how each trainer creates programs"): put in by hand, taken out,
     swapped in, swapped away, and taken out or swapped away after Coach IQ
     built it in. One row a trainer and exercise. */
  `CREATE TABLE IF NOT EXISTS coach_iq_taste (
    trainer_id VARCHAR(64) NOT NULL,
    exercise_id VARCHAR(40) NOT NULL,
    added INTEGER NOT NULL DEFAULT 0,
    removed INTEGER NOT NULL DEFAULT 0,
    swapped_in INTEGER NOT NULL DEFAULT 0,
    swapped_out INTEGER NOT NULL DEFAULT 0,
    iq_dropped INTEGER NOT NULL DEFAULT 0,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (trainer_id, exercise_id)
  )`,
  `CREATE TABLE IF NOT EXISTS coach_workout_logs (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    program_id VARCHAR(40) NOT NULL DEFAULT '',
    program_name VARCHAR(120) NOT NULL DEFAULT '',
    day_id VARCHAR(40) NOT NULL DEFAULT '',
    day_name VARCHAR(120) NOT NULL DEFAULT '',
    done_on VARCHAR(10) NOT NULL,
    entries MEDIUMTEXT NOT NULL,
    note VARCHAR(1000) NOT NULL DEFAULT '',
    units VARCHAR(10) NOT NULL DEFAULT 'imperial',
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* That a client agreed to progress photos being kept ("Trainers, with a
     client opt-in"), recorded once by one of their trainers. */
  `CREATE TABLE IF NOT EXISTS coach_photo_consent (
    client_id VARCHAR(64) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    agreed_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_conversations (
    id VARCHAR(40) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    client_id VARCHAR(64) NOT NULL,
    client_name VARCHAR(200) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    last_at VARCHAR(32) NOT NULL,
    trainer_read_at VARCHAR(32) NULL,
    client_read_at VARCHAR(32) NULL,
    notified_at VARCHAR(32) NULL
  )`,
  /* A question asked of Billy, for "Didn't help" (billy-questions.js). */
  `CREATE TABLE IF NOT EXISTS coach_billy_questions (
    id VARCHAR(40) PRIMARY KEY,
    at VARCHAR(32) NOT NULL,
    user_id VARCHAR(64) NOT NULL,
    question VARCHAR(4000) NOT NULL DEFAULT '',
    with_file INTEGER NOT NULL DEFAULT 0,
    unhelpful INTEGER NOT NULL DEFAULT 0
  )`,
  /* author_kind is "trainer" or "client". */
  `CREATE TABLE IF NOT EXISTS coach_messages (
    id VARCHAR(40) PRIMARY KEY,
    conversation_id VARCHAR(40) NOT NULL,
    author_kind VARCHAR(16) NOT NULL,
    author_id VARCHAR(64) NOT NULL,
    author_name VARCHAR(120) NOT NULL DEFAULT '',
    text VARCHAR(4000) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL
  )`,
  /* kind: picture, video or program (measurements to come). A picture or a
     video is a file in the files folder (messages/<id>); a program is a copy
     of it as it was sent, in `data` (JSON). message_id is empty while the
     attachment waits in the composer; owner_id is whoever uploaded it. */
  `CREATE TABLE IF NOT EXISTS coach_attachments (
    id VARCHAR(40) PRIMARY KEY,
    message_id VARCHAR(40) NOT NULL DEFAULT '',
    owner_id VARCHAR(64) NOT NULL,
    kind VARCHAR(16) NOT NULL,
    name VARCHAR(200) NOT NULL DEFAULT '',
    mime VARCHAR(60) NOT NULL DEFAULT '',
    bytes INTEGER NOT NULL DEFAULT 0,
    width INTEGER NULL,
    height INTEGER NULL,
    still MEDIUMTEXT NULL,
    data MEDIUMTEXT NULL,
    created_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_sessions (
    token_hash VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(40) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    expires_at VARCHAR(32) NOT NULL
  )`,
  /* Linking a Coach account to Trainability Studio (studio-link.js; Glenn, 25
     Dec 2026: "coach needs to be on its own account, but just syncs what it
     needs from studio"): one row a start, for the ten minutes the trainer is
     on Studio's Link Coach page. state_hash is the SHA-256 of the state sent
     there; verifier is PKCE's, never sent anywhere but to Studio's server. */
  /* Face ID or a fingerprint (passkeys.js; Glenn, 25 Dec 2026: "Just start
     with the face I'd now"), Studio's passkeys and passkey_challenges (its
     schema.js) for a Coach account: the credential's id and public key, never
     a face or a finger. Ids are psk…, Studio's tag. */
  `CREATE TABLE IF NOT EXISTS coach_passkeys (
    id VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(40) NOT NULL,
    credential_hash VARCHAR(64) NOT NULL,
    credential_id TEXT NOT NULL,
    public_key TEXT NOT NULL,
    alg INTEGER NOT NULL,
    sign_count BIGINT NOT NULL DEFAULT 0,
    copied INTEGER NOT NULL DEFAULT 0,
    name VARCHAR(60) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    last_used_at VARCHAR(32) NULL,
    UNIQUE (credential_hash)
  )`,
  `CREATE TABLE IF NOT EXISTS coach_passkey_challenges (
    challenge_hash VARCHAR(64) PRIMARY KEY,
    purpose VARCHAR(8) NOT NULL,
    account_id VARCHAR(40) NULL,
    expires_at VARCHAR(32) NOT NULL
  )`,
  /* The notifications an account was sent lately, for the list in the account menu (push.js; Studio's push_log,
     Glenn, 25 Dec 2026, reviewing Getting around: "Notifications list"). Kept 30 days. */
  `CREATE TABLE IF NOT EXISTS coach_push_log (
    id VARCHAR(40) PRIMARY KEY,
    user_id VARCHAR(40) NOT NULL,
    kind VARCHAR(64) NULL,
    title VARCHAR(255) NOT NULL,
    body VARCHAR(1000) NOT NULL,
    url VARCHAR(512) NULL,
    sent_at VARCHAR(32) NOT NULL,
    seen_at VARCHAR(32) NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_link_starts (
    state_hash VARCHAR(64) PRIMARY KEY,
    account_id VARCHAR(40) NOT NULL,
    verifier VARCHAR(128) NOT NULL,
    expires_at VARCHAR(32) NOT NULL
  )`,
  /* A client kept in Coach signing in on /me (client-portal.js; workout
     logging, phase 3, 3 Dec 2026), Studio's client_signin_codes and
     client_sessions: a code row for any address that asks (the asking
     budget too), and a session as its token's hash, apart from a trainer's. */
  `CREATE TABLE IF NOT EXISTS coach_client_codes (
    id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    code_hash VARCHAR(64) NOT NULL,
    channel VARCHAR(10) NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    ip VARCHAR(64) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    used_at VARCHAR(32) NULL
  )`,
  /* A client's Oura ring (oura.js; 28 Dec 2026): only the keys, sealed, one row a client; nothing of their health is
     written down. A connect started (OAuth state, fifteen minutes) and a link sent to a client who can't sign in to
     /me (seven days, once). */
  `CREATE TABLE IF NOT EXISTS coach_oura (
    client_id VARCHAR(64) PRIMARY KEY,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    scopes VARCHAR(200) NOT NULL DEFAULT '',
    connected_via VARCHAR(10) NOT NULL DEFAULT 'me',
    connected_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_oura_starts (
    state_hash VARCHAR(64) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    via VARCHAR(10) NOT NULL,
    expires_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_oura_links (
    token_hash VARCHAR(64) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    used_at VARCHAR(32) NULL
  )`,
  /* A client's WHOOP or Fitbit (tracker-core.js; 29 Dec 2026): as Oura's, only the keys, sealed, one row a client (one
     tracker at a time); a connect started, fifteen minutes. The trainer's link is Oura's (coach_oura_links), for any. */
  `CREATE TABLE IF NOT EXISTS coach_trackers (
    client_id VARCHAR(64) PRIMARY KEY,
    kind VARCHAR(10) NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    scopes TEXT NULL,
    connected_via VARCHAR(10) NOT NULL DEFAULT 'me',
    connected_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* Several trackers at once (Glenn, 2 Jan 2027: "What if the user decides to connect multiple devices (example oura
     and garmin)", then "Build two trackers at once"): the keys of WHOOP, Fitbit and Garmin, one row a client and kind,
     in place of coach_trackers (one row a client), whose rows migrate() moves here. Oura keeps its own, coach_oura. */
  `CREATE TABLE IF NOT EXISTS coach_tracker_keys (
    client_id VARCHAR(64) NOT NULL,
    kind VARCHAR(10) NOT NULL,
    access_token TEXT NOT NULL,
    refresh_token TEXT NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    scopes TEXT NULL,
    connected_via VARCHAR(10) NOT NULL DEFAULT 'me',
    connected_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (client_id, kind)
  )`,
  /* Which of them each kind of reading comes from (trackers.js): null is Coach's choice. */
  `CREATE TABLE IF NOT EXISTS coach_tracker_use (
    client_id VARCHAR(64) PRIMARY KEY,
    mornings VARCHAR(10) NULL,
    workouts VARCHAR(10) NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* A client's nutrition (server/nutrition.js; Glenn, 29 Dec 2026: "Build it"): one row a client, its daily targets
     (kcal and grams, water in ml), what Coach IQ worked them out from (`basis`, JSON) and its habits (JSON, keys h1…);
     each habit's ticks, one row a day the client ticked it. */
  `CREATE TABLE IF NOT EXISTS coach_nutrition (
    client_id VARCHAR(64) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    mode VARCHAR(10) NOT NULL DEFAULT 'full',
    kcal INT NULL, protein INT NULL, carbs INT NULL, fat INT NULL, water_ml INT NULL,
    note VARCHAR(500) NOT NULL DEFAULT '',
    basis TEXT NULL,
    habits TEXT NULL,
    set_on VARCHAR(10) NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_habit_ticks (
    client_id VARCHAR(64) NOT NULL,
    habit_key VARCHAR(10) NOT NULL,
    day VARCHAR(10) NOT NULL,
    ticked_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (client_id, habit_key, day)
  )`,
  `CREATE TABLE IF NOT EXISTS coach_tracker_starts (
    state_hash VARCHAR(64) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    kind VARCHAR(10) NOT NULL,
    via VARCHAR(10) NOT NULL,
    expires_at VARCHAR(32) NOT NULL
  )`,
  /* A member of Trainability Studio with their own page in Coach (Studio's Open your program, its Coach prompt 8; Glenn,
     29 Dec 2026: "automatically create their account if they don't have one - connected with their Studio
     information"): made the first time Studio hands them over, keyed by their Studio client id, which their programs
     already carry. Not one of a trainer's clients: no trainer's list shows it. Signs in on /me as any client does. */
  `CREATE TABLE IF NOT EXISTS coach_studio_members (
    studio_client_id VARCHAR(64) PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    first_name VARCHAR(90) NOT NULL,
    last_name VARCHAR(90) NOT NULL,
    phone VARCHAR(40) NOT NULL DEFAULT '',
    welcomed_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* A client's first questions (first-questions.js; Ideas scout, 2 Jan 2027, idea 4): one row a client, as nutrition. */
  `CREATE TABLE IF NOT EXISTS coach_first_questions (
    client_id VARCHAR(64) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    trainer_name VARCHAR(120) NOT NULL DEFAULT '',
    asked_at VARCHAR(32) NOT NULL,
    answers TEXT NULL,
    answered_at VARCHAR(32) NULL,
    noted_at VARCHAR(32) NULL,
    noted_by VARCHAR(120) NOT NULL DEFAULT '',
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* Weekly check-ins (checkins.js; Ideas scout, 2 Jan 2027, idea 3): a plan a client, and one answer a client a week. */
  `CREATE TABLE IF NOT EXISTS coach_checkin_plans (
    client_id VARCHAR(64) PRIMARY KEY,
    trainer_id VARCHAR(64) NOT NULL,
    on_ INTEGER NOT NULL DEFAULT 0,
    weekday INTEGER NOT NULL DEFAULT 0,
    stopped_at VARCHAR(32) NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* What a client's Garmin sends (server/garmin.js; ideas scout idea 5): Garmin pushes it as it syncs, so it is kept,
     unlike Oura's, which is read when it is shown. One row a kind of summary a day (`key` is the day), or an activity
     (`key` is Garmin's summary id); `data` the few fields Coach shows (JSON). Deleted when they disconnect. */
  `CREATE TABLE IF NOT EXISTS coach_garmin_data (
    client_id VARCHAR(64) NOT NULL,
    type VARCHAR(12) NOT NULL,
    summary_key VARCHAR(80) NOT NULL,
    day VARCHAR(10) NOT NULL,
    data MEDIUMTEXT NOT NULL,
    received_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (client_id, type, summary_key)
  )`,
  /* Garmin's id for a connected client, which its pushes carry (GET /wellness-api/rest/user/id). */
  `CREATE TABLE IF NOT EXISTS coach_garmin_users (
    garmin_user_id VARCHAR(80) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    connected_at VARCHAR(32) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS coach_checkins (
    client_id VARCHAR(64) NOT NULL,
    week_of VARCHAR(10) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    answers TEXT NULL,
    week TEXT NULL,
    skipped INTEGER NOT NULL DEFAULT 0,
    sent_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (client_id, week_of)
  )`,
  /* How a client's own page looks (/me's Accessibility; Studio's six, as a Coach account's): JSON, one row a client. */
  `CREATE TABLE IF NOT EXISTS coach_client_looks (
    client_id VARCHAR(64) PRIMARY KEY,
    look TEXT NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* A Studio hand-over ticket once used, so it opens one session (kept until it would have run out anyway). */
  `CREATE TABLE IF NOT EXISTS coach_used_tickets (
    ticket_hash VARCHAR(64) PRIMARY KEY,
    expires_at VARCHAR(32) NOT NULL
  )`,
  /* A program's history (program-history.js; Glenn, 1 Jan 2027: "keep all the history of the program, changes in
     planned time ..., changes in exercises and any of the planned reps/sets/time ... and why it was changed"): one row
     a change, newest last. kind: program, day or exercise; what: the change in words; before and after: JSON of the
     fields that changed; source: you, client (an ask approved), coach-iq, summary (the time check) or template. */
  `CREATE TABLE IF NOT EXISTS coach_program_history (
    id VARCHAR(40) PRIMARY KEY,
    program_id VARCHAR(40) NOT NULL,
    day_id VARCHAR(40) NOT NULL DEFAULT '',
    pe_id VARCHAR(40) NOT NULL DEFAULT '',
    kind VARCHAR(12) NOT NULL,
    what VARCHAR(400) NOT NULL,
    before_json VARCHAR(2000) NOT NULL DEFAULT '{}',
    after_json VARCHAR(2000) NOT NULL DEFAULT '{}',
    why VARCHAR(400) NOT NULL DEFAULT '',
    source VARCHAR(16) NOT NULL DEFAULT 'you',
    by_id VARCHAR(64) NOT NULL DEFAULT '',
    by_name VARCHAR(200) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL
  )`,
  /* The Program Store's sales, step 5 (server/store-sales.js; Glenn's tag "ord", 1 Jan 2027). One a program got, free
     or paid: the template and the approved version, the buyer (their sign-in email, which stays theirs whoever trains
     them, and who they were then), the name and price as sold, Stripe's ids and statuses only, a refund with who and
     why, and the copy last made for them. status: started (a payment begun), paid, failed or refunded. */
  `CREATE TABLE IF NOT EXISTS coach_store_sales (
    id VARCHAR(40) PRIMARY KEY,
    program_id VARCHAR(40) NOT NULL,
    version_at VARCHAR(32) NOT NULL,
    author_id VARCHAR(64) NOT NULL DEFAULT '',
    buyer_email VARCHAR(190) NOT NULL,
    buyer_client_id VARCHAR(40) NOT NULL DEFAULT '',
    buyer_name VARCHAR(200) NOT NULL DEFAULT '',
    buyer_trainer_id VARCHAR(64) NOT NULL DEFAULT '',
    title VARCHAR(120) NOT NULL,
    price_cents INT NOT NULL DEFAULT 0,
    status VARCHAR(12) NOT NULL DEFAULT 'started',
    not_for VARCHAR(2000) NOT NULL DEFAULT '',
    payment_intent_id VARCHAR(64) NOT NULL DEFAULT '',
    payment_status VARCHAR(32) NOT NULL DEFAULT '',
    refund_id VARCHAR(64) NOT NULL DEFAULT '',
    refunded_at VARCHAR(32) NOT NULL DEFAULT '',
    refunded_by VARCHAR(200) NOT NULL DEFAULT '',
    refund_why VARCHAR(400) NOT NULL DEFAULT '',
    copy_program_id VARCHAR(40) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    paid_at VARCHAR(32) NOT NULL DEFAULT ''
  )`,
  /* The program as a master approved it for the store (store-sales.js): every day and exercise, kept with the
     version, so a buyer gets what was reviewed whatever the author changes after. */
  `CREATE TABLE IF NOT EXISTS coach_store_copies (
    program_id VARCHAR(40) NOT NULL,
    version_at VARCHAR(32) NOT NULL,
    body MEDIUMTEXT NOT NULL,
    created_at VARCHAR(32) NOT NULL,
    PRIMARY KEY (program_id, version_at)
  )`,
  `CREATE TABLE IF NOT EXISTS coach_client_sessions (
    token_hash VARCHAR(64) PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    client_id VARCHAR(40) NOT NULL DEFAULT '',
    created_at VARCHAR(32) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    user_agent VARCHAR(250) NOT NULL DEFAULT ''
  )`,
  /* A client's goal with a date (server/goals.js; Studio's prompt of 1 Jan 2027): one live a client a trainer, the
     earlier ones kept as its history. Targets kept metric. */
  `CREATE TABLE IF NOT EXISTS coach_goals (
    id VARCHAR(40) PRIMARY KEY,
    client_id VARCHAR(64) NOT NULL,
    trainer_id VARCHAR(64) NOT NULL,
    words VARCHAR(255) NOT NULL DEFAULT '',
    kind VARCHAR(12) NOT NULL DEFAULT 'words',
    exercise_id VARCHAR(64) NULL,
    exercise_name VARCHAR(200) NOT NULL DEFAULT '',
    target_kg REAL NULL, target_reps INT NULL, target_seconds INT NULL, target_m REAL NULL, target_sessions REAL NULL,
    start TEXT NULL,
    look_back VARCHAR(10) NOT NULL,
    live INT NOT NULL DEFAULT 1,
    met INT NULL,
    answered_on VARCHAR(10) NULL,
    nudge INT NOT NULL DEFAULT 1,
    set_by VARCHAR(64) NOT NULL DEFAULT '',
    set_by_name VARCHAR(120) NOT NULL DEFAULT '',
    set_on VARCHAR(10) NOT NULL,
    words_by VARCHAR(10) NOT NULL DEFAULT 'trainer',
    created_at VARCHAR(32) NOT NULL,
    updated_at VARCHAR(32) NOT NULL
  )`,
  /* Invitations to make a Coach account (invitations.js; Glenn, 2 Jan 2027, the tag "inv"). */
  `CREATE TABLE IF NOT EXISTS coach_invitations (
    id VARCHAR(40) PRIMARY KEY,
    email VARCHAR(190) NOT NULL,
    name VARCHAR(120) NOT NULL DEFAULT '',
    kind VARCHAR(12) NOT NULL DEFAULT 'trainer',
    token VARCHAR(100) NOT NULL,
    invited_by VARCHAR(64) NOT NULL,
    invited_by_name VARCHAR(120) NOT NULL DEFAULT '',
    sent_at VARCHAR(32) NOT NULL,
    expires_at VARCHAR(32) NOT NULL,
    used_at VARCHAR(32) NULL,
    used_by VARCHAR(64) NULL,
    cancelled_at VARCHAR(32) NULL,
    created_at VARCHAR(32) NOT NULL
  )`,
];

/*
 * Columns added to a table after it first went live, which CREATE TABLE IF
 * NOT EXISTS can't add: each is added once, where it is missing. Newest last.
 */
const COLUMNS = [
  /* The kinds a device was turned off for (push.js), so a kind added later reaches it at once (Glenn, 31 Dec 2026).
     NULL on a row saved before: push.js reads its offs from `kinds` and the kinds there were then. */
  ["coach_push_subscriptions", "kinds_off", "VARCHAR(255) NULL"],
  /* When the other side first read a message, for "Read 2:14 PM" (review
     phase 5; Studio's chat_messages.read_at). */
  ["coach_messages", "read_at", "VARCHAR(32) NULL"],
  /* The client's address that bounced, not a flag, so a new one is tried
     (Studio's clients.email_bounced). */
  ["coach_conversations", "email_bounced", "VARCHAR(200) NULL"],
  /* The client's page (review phase 6; Glenn, 26 Dec 2026): its welcome shown once (Studio's clients.welcomed); a code
     typed in the last ten minutes, for Face ID (Studio's client_sessions.proved_at); and whose a passkey is, a trainer's
     (`team`) or a client's own for /me (`member`, account_id their cli… id), as Studio's client_passkeys. */
  ["coach_clients", "welcomed_at", "VARCHAR(32) NULL"],
  ["coach_client_sessions", "proved_at", "VARCHAR(32) NULL"],
  /* Where a /me session came from: "studio" for one Studio handed over (Back to Studio shows). */
  ["coach_client_sessions", "via", "VARCHAR(10) NOT NULL DEFAULT ''"],
  ["coach_passkeys", "whose", "VARCHAR(10) NOT NULL DEFAULT 'team'"],
  /* The library entry a trainer's suggested exercise became (build 1.0.12). */
  ["coach_private_exercises", "accepted_into", "VARCHAR(40) NOT NULL DEFAULT ''"],
  /* How a suggestion was decided (Glenn, 30 Dec 2026): added or linked to a library exercise ("added", "same", with
     when), or Not for the library (when, the Primary Master's word and name); a declined one stays the trainer's. */
  ["coach_private_exercises", "decided_at", "VARCHAR(32) NULL"],
  ["coach_private_exercises", "decided_how", "VARCHAR(10) NOT NULL DEFAULT ''"],
  ["coach_private_exercises", "declined_at", "VARCHAR(32) NULL"],
  ["coach_private_exercises", "decline_note", "VARCHAR(300) NOT NULL DEFAULT ''"],
  ["coach_private_exercises", "declined_by_name", "VARCHAR(120) NOT NULL DEFAULT ''"],
  ["coach_iq_books", "pdf_path", "VARCHAR(500) NOT NULL DEFAULT ''"],
  /* Web pages read as a book (books.js, Glenn, 31 Dec 2026): { given, follow, pages: [{ url, title, error }] }. NULL
     for a PDF. */
  ["coach_iq_books", "links", "MEDIUMTEXT NULL"],
  /* What kind of program, asked before it is made (build 1.0.25; Glenn, 17
     Oct 2026: "ask what kind of program they are think of creating"): its
     kind (programs.js, KINDS), the days a week and the session's minutes
     asked, the areas to focus on (JSON list), and what each day trains. */
  /* Who to call in an emergency, Studio's "Name (relation) · phone" (Phase 3, 25 Dec 2026). */
  ["coach_clients", "emergency_contact", "VARCHAR(190) NOT NULL DEFAULT ''"],
  /* The trainer themselves (coach-clients.js ensureSelf; Glenn, 28 Dec 2026: "create a /me for a trainer as well"): one
     per trainer, kept out of the Clients list, so they can give themselves programs and measurements and log on /me. */
  ["coach_clients", "self", "INTEGER NOT NULL DEFAULT 0"],
  ["coach_programs", "kind", "VARCHAR(24) NOT NULL DEFAULT 'full'"],
  ["coach_programs", "days_per_week", "INTEGER NULL"],
  ["coach_programs", "minutes", "INTEGER NULL"],
  ["coach_programs", "focus", "VARCHAR(200) NOT NULL DEFAULT '[]'"],
  /* How many weeks it runs (Glenn, 27 Dec 2026, "Program length, as you recommended"): null, the trainer's New
     program every; At a glance says a new one is needed once it has run that long. */
  ["coach_programs", "weeks", "INTEGER NULL"],
  /* The client's current program, at most one per client and trainer, chosen by the trainer (programs.js setCurrent);
     and one the trainer hid from the client's page (Glenn, 30 Dec 2026: "the trainer has to be able to assign the client
     their "current" program", "The client should be able to see past programs, unless the trainer decides to hide it"). */
  ["coach_programs", "current", "INTEGER NOT NULL DEFAULT 0"],
  ["coach_programs", "hidden", "INTEGER NOT NULL DEFAULT 0"],
  /* Program Templates (Glenn, 30-31 Dec 2026: "add created programs as "template" programs, option to copy or keep
     syncing with the original program it was copied from"). A template is a program with `template` 1 and no client.
     Its history is kept for the Program Store to come ("let's make sure we keep the history of it (who made it)"):
     who made it and when; the program it was saved from; the template it was copied from (`based_on_…`) and the first
     template in the line (`origin_…`), each with its name and maker as they were. `store_…`: published on the Program
     Store, by whom and when, or taken off ("let's have some settings for it that tells us that it is published"). */
  ["coach_programs", "template", "INTEGER NOT NULL DEFAULT 0"],
  ["coach_programs", "made_by_id", "VARCHAR(64) NOT NULL DEFAULT ''"],
  ["coach_programs", "made_by_name", "VARCHAR(200) NOT NULL DEFAULT ''"],
  ["coach_programs", "from_program_id", "VARCHAR(40) NOT NULL DEFAULT ''"],
  ["coach_programs", "from_program_name", "VARCHAR(120) NOT NULL DEFAULT ''"],
  ["coach_programs", "from_client_name", "VARCHAR(200) NOT NULL DEFAULT ''"],
  ["coach_programs", "based_on_id", "VARCHAR(40) NOT NULL DEFAULT ''"],
  ["coach_programs", "based_on_name", "VARCHAR(120) NOT NULL DEFAULT ''"],
  ["coach_programs", "based_on_by", "VARCHAR(200) NOT NULL DEFAULT ''"],
  ["coach_programs", "origin_id", "VARCHAR(40) NOT NULL DEFAULT ''"],
  ["coach_programs", "origin_name", "VARCHAR(120) NOT NULL DEFAULT ''"],
  ["coach_programs", "origin_by", "VARCHAR(200) NOT NULL DEFAULT ''"],
  ["coach_programs", "store_on", "INTEGER NOT NULL DEFAULT 0"],
  ["coach_programs", "store_at", "VARCHAR(32) NOT NULL DEFAULT ''"],
  ["coach_programs", "store_by", "VARCHAR(200) NOT NULL DEFAULT ''"],
  ["coach_programs", "store_off_at", "VARCHAR(32) NOT NULL DEFAULT ''"],
  /* A client's program made from a template keeps the link, kept in step or not (Glenn, 31 Dec 2026: "even if we just
     copy a template to a clients program list, let's not lose the connection where that program started"): the
     template, its name as it was, whether changes to it are offered (`template_sync`), and `template_base`, what both
     were when last matched (JSON: days and rows, the template's and the client's), so a change to the template, and
     one the trainer made for the client, can be told apart. */
  ["coach_programs", "template_id", "VARCHAR(40) NOT NULL DEFAULT ''"],
  ["coach_programs", "template_name", "VARCHAR(120) NOT NULL DEFAULT ''"],
  ["coach_programs", "template_sync", "INTEGER NOT NULL DEFAULT 0"],
  ["coach_programs", "template_base", "MEDIUMTEXT NULL"],
  /* A template's Store listing (server/store-listing.js; Glenn, 31 Dec 2026, step 1 of docs/PROGRAM-STORE.md): what
     the author writes, the price and the pictures' tags, as JSON. */
  ["coach_programs", "store_listing", "MEDIUMTEXT NULL"],
  /* A client's program got from the Program Store: the sale it came from (store-sales.js). */
  ["coach_programs", "store_sale_id", "VARCHAR(40) NOT NULL DEFAULT ''"],
  ["coach_program_days", "kind", "VARCHAR(16) NOT NULL DEFAULT 'full'"],
  /* A place that is one of Studio's (build 1.0.34; Glenn, 18 Oct 2026: "if
     the trainer is connected to a place in Studio, let's get that
     information from Studio as well"): Studio's id for it, and 1 while it is
     the trainer's place in Studio (their default place), so its name
     follows Studio's and it can't be renamed or removed here. */
  ["coach_places", "studio_place_id", "VARCHAR(64) NOT NULL DEFAULT ''"],
  ["coach_places", "from_studio", "INTEGER NOT NULL DEFAULT 0"],
  /* A Coach account joined to a Studio account (accounts.js, link; stage
     three, Glenn, 18 Oct 2026): Studio's user id, and when. Linked, it signs
     in with Studio's password and its data is that Studio user's. */
  ["coach_accounts", "studio_user_id", "VARCHAR(64) NOT NULL DEFAULT ''"],
  ["coach_accounts", "linked_at", "VARCHAR(32) NULL"],
  /* Signed in with a temporary password (stage four, as Studio's
     must_change_password): they choose their own before anything else. */
  ["coach_accounts", "must_change_password", "INTEGER NOT NULL DEFAULT 0"],
  /* A Coach account's Accessibility (accounts.js, setLook), Studio's six on
     its users, with its values; a Trainability trainer's are Studio's own. */
  ["coach_accounts", "theme", "VARCHAR(8) NOT NULL DEFAULT 'system'"],
  ["coach_accounts", "tone", "VARCHAR(8) NOT NULL DEFAULT ''"],
  ["coach_accounts", "contrast", "VARCHAR(8) NOT NULL DEFAULT 'system'"],
  ["coach_accounts", "motion", "VARCHAR(8) NOT NULL DEFAULT 'system'"],
  ["coach_accounts", "color", "VARCHAR(8) NOT NULL DEFAULT 'full'"],
  ["coach_accounts", "text_size", "VARCHAR(8) NOT NULL DEFAULT 'medium'"],
  /* Wide screen, as Studio's users.wide_screen (Glenn, 19 Oct 2026). */
  ["coach_accounts", "wide_screen", "INTEGER NOT NULL DEFAULT 0"],
  /* A trainer's account or a personal one, for someone who trains themselves (Glenn, 2 Jan 2027: "Yes, trainers and
     personal accounts"). Every account before it is a trainer's. */
  ["coach_accounts", "kind", "VARCHAR(12) NOT NULL DEFAULT 'trainer'"],
  /* Whose a program, measurements, a test or photos on an attachment are, so
     it can only be sent to that client (Run 1, A-1); empty on a picture or a
     video, which may go to anybody. */
  ["coach_attachments", "client_id", "VARCHAR(64) NOT NULL DEFAULT ''"],
  /* The angles a progress photo set has a small copy of (<id>-<angle>.t.jpg; Run 1, O-8). */
  ["coach_progress_photos", "thumbs", "VARCHAR(40) NOT NULL DEFAULT ''"],
  /* An exercise's technique beyond straight sets: drop, pyramid-up,
     pyramid-down or pyramid-double, and a drop set's number of drops
     (src/lib/techniques.js; Glenn, 19 Oct 2026). */
  ["coach_program_exercises", "technique", "VARCHAR(16) NOT NULL DEFAULT ''"],
  ["coach_program_exercises", "drops", "INTEGER NULL"],
  /* Measurements' later four (Glenn, 18 Oct 2026: "shoulder to the
     measurements too, … heart rate (optional), blood pressure (optional)"):
     cm, bpm and mmHg. */
  ["coach_measurements", "shoulders", "REAL NULL"],
  ["coach_measurements", "heart_rate", "REAL NULL"],
  ["coach_measurements", "bp_sys", "REAL NULL"],
  ["coach_measurements", "bp_dia", "REAL NULL"],
  /* Height, for BMI and the US Navy body-fat estimate (Run 1, I-12). */
  ["coach_measurements", "height", "REAL NULL"],
  /* Forearm, left and right (Glenn, 2 Jan 2027), in cm. */
  ["coach_measurements", "forearm_l", "REAL NULL"],
  ["coach_measurements", "forearm_r", "REAL NULL"],
  /* The Studio session a log was made from, on Today (Glenn, 19 Oct 2026: "Log from Today"). */
  ["coach_workout_logs", "appointment_id", "VARCHAR(64) NOT NULL DEFAULT ''"],
  /* A logged session's details (the fuller log, phase 1; Glenn, 3 Dec 2026):
     how they came in, how hard it was, how it went, when it started and
     ended, and the plan's minutes (workout-logs.js checkDetails). */
  ["coach_workout_logs", "details", "VARCHAR(1000) NOT NULL DEFAULT '{}'"],
  /* Who logged it (phase 3): '' its trainer, 'client' the client on /me. */
  ["coach_workout_logs", "logged_by", "VARCHAR(10) NOT NULL DEFAULT ''"],
  /* A program made step by step (Glenn, 20 Oct 2026: "Answering one question
     at a time"): each day's own session length and the muscle groups it is
     to work more (programs.js, MUSCLE_GROUPS, a JSON list), and the part of
     the day an exercise is in: '' the session itself, warmup or cooldown. */
  ["coach_program_days", "minutes", "INTEGER NULL"],
  ["coach_program_days", "muscles", "VARCHAR(200) NOT NULL DEFAULT '[]'"],
  ["coach_program_exercises", "part", "VARCHAR(12) NOT NULL DEFAULT ''"],
  /* Who chose an exercise (server/taste.js): 0 the trainer, 1 Coach IQ
     building from the steps, 2 Coach IQ's and then changed by the trainer. */
  ["coach_program_exercises", "by_iq", "INTEGER NOT NULL DEFAULT 0"],
  /* The name the program shows for it (Glenn, 30 Dec 2026: "We connect the exercise as an ID anyways, so let's just
     have a 'display name' for it"): the name typed toward when it was added ("Skull crusher" for Triceps Extension —
     Supine, Bench, Barbell), or one written in Details. '' shows the trainer's own name, else the common name. */
  ["coach_program_exercises", "display_name", "VARCHAR(120) NOT NULL DEFAULT ''"],
  /* A Coach account's country of residence, asked at sign-up (Glenn, 9 Nov
     2026), which decides how its payouts are set up (payouts.js). */
  ["coach_accounts", "country", "VARCHAR(2) NOT NULL DEFAULT ''"],
  /* Their own phone, on Settings' profile card (Studio's; Glenn, 27 Dec 2026). Not asked at sign-up. */
  ["coach_accounts", "phone", "VARCHAR(40) NOT NULL DEFAULT ''"],
  /* Coach on its own (studio-link.js; 25 Dec 2026): the key Studio gave for
     this account (sealed, never sent to a browser), and the role it had there
     when last asked. */
  ["coach_accounts", "studio_key", "VARCHAR(400) NOT NULL DEFAULT ''"],
  ["coach_accounts", "studio_role", "VARCHAR(16) NOT NULL DEFAULT ''"],
  ["coach_accounts", "studio_primary", "INTEGER NOT NULL DEFAULT 0"],
  /* When this session last typed the password or used Face ID (passkeys.js):
     adding a device needs one in the last ten minutes, as Studio's sessions.proved_at. */
  ["coach_sessions", "proved_at", "VARCHAR(32) NULL"],
];

/*
 * Indexes on what the app looks things up by (Run 1, O-1 and O-2): the
 * schema had only primary keys and UNIQUEs, so every list of a client's
 * measurements, a program's days or a conversation's messages read the whole
 * table. With 12,000 messages the Messages list took 1.3 to 2.2 seconds;
 * with these, about 7 ms. Added where missing on start, like COLUMNS.
 */
const INDEXES = [
  ["coach_store_credentials", ["trainer_id"]],
  ["coach_messages", ["conversation_id", "created_at"]],
  ["coach_attachments", ["message_id"]],
  ["coach_conversations", ["trainer_id", "client_id"]],
  ["coach_conversations", ["client_id"]],
  ["coach_measurements", ["client_id"]],
  ["coach_workout_logs", ["client_id"]],
  ["coach_client_codes", ["email"]],
  ["coach_fitness_tests", ["client_id"]],
  ["coach_progress_photos", ["client_id"]],
  ["coach_lift_checks", ["client_id"]],
  ["coach_limitations", ["client_id"]],
  ["coach_programs", ["trainer_id", "client_id"]],
  ["coach_program_days", ["program_id"]],
  ["coach_program_exercises", ["program_id"]],
  ["coach_program_exercises", ["day_id"]],
  ["coach_program_history", ["program_id"]],
  ["coach_store_sales", ["buyer_email"]],
  ["coach_store_sales", ["program_id"]],
  ["coach_clients", ["trainer_id"]],
  ["coach_sessions", ["account_id"]],
  ["coach_places", ["trainer_id"]],
  ["coach_place_equipment", ["trainer_id"]],
  ["coach_place_equipment", ["place_id"]],
  ["coach_private_exercises", ["trainer_id"]],
  ["coach_own_names", ["trainer_id"]],
  ["coach_push_subscriptions", ["user_id"]],
  ["coach_goals", ["client_id", "trainer_id"]],
  ["coach_goals", ["trainer_id"]],
  ["coach_invitations", ["email"]],
  ["coach_invitations", ["token"]],
  ["coach_invitations", ["invited_by"]],
];
const indexName = (table, cols) => `ix_${table.replace(/^coach_/, "")}_${cols.join("_")}`;

async function hasIndex(table, name) {
  if (dialect() === "mysql") {
    return !!(await get(`SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`, [table, name]));
  }
  return (await all(`PRAGMA index_list(${table})`)).some(i => i.name === name);
}

async function hasColumn(table, column) {
  if (dialect() === "mysql") {
    return !!(await get(`SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`, [table, column]));
  }
  return (await all(`PRAGMA table_info(${table})`)).some(c => c.name === column);
}

/* Columns made wider after they were made (MySQL keeps a VARCHAR's limit; sqlite has none). coach_settings.value was
   VARCHAR(1000): the Studio 2 import's record of who is brought in outgrows it after about ten people (2 Jan 2027). */
const WIDER = [["coach_settings", "value", "MEDIUMTEXT NOT NULL"]];

async function isVarchar(table, column) {
  const c = await get(`SELECT DATA_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`, [table, column]);
  return String(c?.t || "").toLowerCase() === "varchar";
}

export async function migrate() {
  for (const sql of SCHEMA) await run(sql);
  if (dialect() === "mysql") for (const [table, column, definition] of WIDER) {
    if (await isVarchar(table, column)) await run(`ALTER TABLE ${table} MODIFY ${column} ${definition}`);
  }
  for (const [table, column, definition] of COLUMNS) {
    if (!await hasColumn(table, column)) await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
  for (const [table, cols] of INDEXES) {
    const name = indexName(table, cols);
    if (!await hasIndex(table, name)) await run(`CREATE INDEX ${name} ON ${table} (${cols.join(", ")})`);
  }
  /* One tracker a client (coach_trackers) to several (coach_tracker_keys): each row moved once, as it was. */
  for (const r of await all(`SELECT * FROM coach_trackers`)) {
    if (!await get(`SELECT 1 AS y FROM coach_tracker_keys WHERE client_id = ? AND kind = ?`, [r.client_id, r.kind])) {
      await run(`INSERT INTO coach_tracker_keys (client_id, kind, access_token, refresh_token, expires_at, scopes, connected_via, connected_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [r.client_id, r.kind, r.access_token, r.refresh_token, r.expires_at, r.scopes, r.connected_via, r.connected_at, r.updated_at]);
    }
    await run(`DELETE FROM coach_trackers WHERE client_id = ?`, [r.client_id]);
  }
}
