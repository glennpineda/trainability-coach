#!/usr/bin/env python3
"""
Glenn's client programs from Studio 2, for Installation > Your client programs from Studio 2 (server/restore/studio2-clients.js).

Run on Glenn's own computer, where the old database's last copy is (MySQL dumps):

    python3 scripts/studio2-client-export.py ~/Downloads/trainability-main-5.sql ~/Downloads/trainability-user-4.sql

The first is the programs' database, the second the people's (the old app kept them apart).

It writes studio2-client-programs.json beside the dump. That file holds real people's names, emails and training,
so it stays on his computer and is uploaded by him, signed in, on Coach's Installation page. It is never put in the
repository or sent anywhere else.

What it takes: every program made by Glenn's old account (gln001pin002) for somebody else, with at least one
exercise, and for each of those clients only their first name, last name and email, for Coach to match them.

    {"kind": "studio2-client-programs", "version": 1,
     "clients": {oldId: [first, last, email]},
     "programs": [[oldClientId, name, made on, description, [[day name, day notes,
                  [[old exercise, name as written there ("" if the same), sets, reps ("30 s" or "15 min" when timed),
                    tempo, intensity, rest seconds, joined to the one before (0/1: the same superset group), note, weight in lb (0 for none)]]]]]]}

Each client program ends with its store listing, or null: [type, level, price in dollars, on sale (0/1)] from the
first Program Store (ProgramStore_T, ProgramType_T, LevelType_T), then its logged sessions (WorkoutLog_T, one row a set
in WorkoutExerciseLog_T, exercises added on the day in ExerciseLog_T), oldest first:
    [[day (its place in the program's days), done on, start "HH:MM" or "", end or "", logged by (0 Glenn, 1 the client,
      or another trainer's name), [[exercise (its place in the day), [[reps, weight lb, seconds, rpe]], notes]],
      [[exercise added on the day, [[reps, weight lb, seconds, rpe]], notes]]]]
A session with no sets was only started (marked as done); one with none beside another of the same day with sets is
left out.

    "others": [[made by, for a client (0/1), name, made on, description, days, store]]   other trainers' programs
    "ownStore": [[name, made on, store]]                                                   Glenn's own listed programs
    "measurements": {oldClientId: [measured]}, "ownMeasurements": [measured]   body measurements (Measurement_T) of his
                                             clients (Client_T, or a program made for them) and his own, where measured is
                                             [day, weight lb, body fat %, neck, shoulders, chest, waist, hips, arm left, arm right,
                                             thigh left, thigh right, calf left, calf right (inches), resting heart rate,
                                             blood pressure top, bottom, forearm left, forearm right (inches), notes], 0 for none

The program part is the same shape as server/restore/studio2-programs.json (Glenn's own), and `--mine` writes his own
programs that way, to check this reads the old tables as that file was read.
"""
import json, os, re, sys

GLENN = "gln001pin002"
TIMED = {"tva246lrj642", "tva468uyt864", "tva579qbg975"}  # Timed strength, Timed endurance, Cardio (VariableType_T)
TABLES = ["Program_T", "Workout_T", "WorkoutExercise_T", "Exercise_T", "ProgramStore_T", "ProgramType_T", "LevelType_T", "Measurement_T", "Client_T",
          "WorkoutLog_T", "WorkoutExerciseLog_T", "ExerciseLog_T", "User_T"]

TOKEN = re.compile(r"\(|\)|'(?:[^'\\]|\\.|'')*'|NULL|-?[0-9][0-9.eE+-]*")


def unquote(t):
    s = t[1:-1].replace("''", "'")
    return re.sub(r"\\(.)", lambda m: {"n": "\n", "r": "\r", "t": "\t", "0": ""}.get(m.group(1), m.group(1)), s)


def read_dump(path, want):
    """The rows of the tables wanted, from the INSERT statements of a mysqldump file."""
    rows = {t: [] for t in want}
    cur, cols, buf = None, None, []

    def flush():
        row = None
        for m in TOKEN.finditer("".join(buf)):
            t = m.group(0)
            if t == "(":
                row = []
            elif t == ")":
                if row is not None:
                    rows[cur].append(dict(zip(cols, row)))
                    row = None
            elif row is not None:
                row.append(unquote(t) if t[0] == "'" else (None if t == "NULL" else t))

    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            if cur is None:
                m = re.match(r"INSERT INTO `(\w+)` \((.*?)\) VALUES", line)
                if m and m.group(1) in want:
                    cur, cols, buf = m.group(1), re.findall(r"`(\w+)`", m.group(2)), [line[line.index("VALUES") + 6:]]
                    if line.rstrip().endswith(";"):
                        flush()
                        cur = None
                continue
            buf.append(line)
            if line.rstrip().endswith(";"):
                flush()
                cur = None
    return rows


def num(v):
    try:
        f = float(v or 0)
    except ValueError:
        return 0
    return int(f) if f == int(f) else f


def reps_of(x):
    if x.get("variableType_id_FK") in TIMED:
        s = num(x.get("variableDuration"))
        if not s:
            return ""
        return f"{s // 60} min" if s >= 300 and s % 60 == 0 else f"{s} s"
    r = num(x.get("variableRepetition"))
    return str(r) if r else ""


def program_of(p, workouts, items, exercises):
    days = []
    for w in sorted(workouts.get(p["id"], []), key=lambda w: (w.get("position") or "", w.get("created") or "")):
        rows, group = [], ""
        for x in sorted(items.get(w["id"], []), key=lambda x: (x.get("position") or "", x.get("created") or "")):
            sup = (x.get("superset") or "").strip()
            old = (exercises.get(x["exercise_id_FK"]) or {}).get("name", "").strip()
            shown = (x.get("name") or "").strip()
            rows.append([old, "" if shown == old else shown, str(num(x.get("variableSet")) or ""), reps_of(x),
                         (x.get("variableTempo") or "").strip(), (x.get("variableIntensity") or "").strip(),
                         num(x.get("variableRest")), 1 if sup and sup == group else 0,
                         (x.get("description") or "").strip(), num(x.get("variableLoad"))])
            group = sup
        days.append([(w.get("name") or "").strip(), (w.get("description") or "").strip(), rows])
    return [(p.get("name") or "").strip(), (p.get("created") or "")[:10], (p.get("description") or "").strip(), days]


def logs_of(p, client, workouts, items, exercises, logs, sets, extras, who):
    """A program's logged sessions, in the file's shape (see above)."""
    out = []
    hhmm = lambda t: (t or "")[11:16] if t and not t.startswith("0000") else ""
    for di, w in enumerate(sorted(workouts.get(p["id"], []), key=lambda w: (w.get("position") or "", w.get("created") or ""))):
        rows = sorted(items.get(w["id"], []), key=lambda x: (x.get("position") or "", x.get("created") or ""))
        at = {x["id"]: i for i, x in enumerate(rows)}
        mine = []
        for l in logs.get(w["id"], []):
            started = l.get("started") or l.get("created") or ""
            if not started or started.startswith("0000"):
                continue
            ended = l.get("ended") or ""
            end = hhmm(ended) if ended[:10] == started[:10] and ended > started and not (l.get("autoended") or "").strip("0-: ") else ""
            done = sorted(sets.get(l["id"], []), key=lambda s: (num(s.get("variableSet")), s.get("created") or ""))
            makers = [s.get("created_user_id_FK") or "" for s in done] + [e.get("created_user_id_FK") or "" for e in extras.get(l["id"], [])]
            maker = max(set(makers), key=makers.count) if makers else GLENN
            by = 0 if maker == GLENN else 1 if maker == client else who(maker)
            one = lambda s: [num(s.get("variableRepetition")), num(s.get("variableLoad")), num(s.get("variableDuration")), num(s.get("rpe"))]
            entries = {}
            for s in done:
                if s["workoutExercise_id_FK"] in at:
                    e = entries.setdefault(at[s["workoutExercise_id_FK"]], [[], []])
                    e[0].append(one(s))
                    if (s.get("notes") or "").strip():
                        e[1].append(s["notes"].strip())
            added = {}
            for e in sorted(extras.get(l["id"], []), key=lambda e: (e.get("created") or "", num(e.get("variableSet")))):
                name = (exercises.get(e["exercise_id_FK"]) or {}).get("name", "").strip()
                a = added.setdefault(name, [[], []])
                a[0].append(one(e))
                if (e.get("notes") or "").strip():
                    a[1].append(e["notes"].strip())
            mine.append([di, started[:10], hhmm(started), end, by,
                         [[i, v[0], " ".join(v[1])] for i, v in sorted(entries.items())],
                         [[n, v[0], " ".join(v[1])] for n, v in added.items()]])
        full = {m[1] for m in mine if m[5] or m[6]}
        out += [m for m in mine if m[5] or m[6] or m[1] not in full]
    return sorted(out, key=lambda m: (m[1], m[2]))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    mine = "--mine" in sys.argv
    if not args:
        sys.exit(__doc__)
    src = os.path.expanduser(args[0])
    d = json.load(open(src)) if src.endswith(".json") else read_dump(src, TABLES[:12])
    if not mine:
        # The people are in the old app's other database (Studio's migration reads them from "users"): its own dump.
        if len(args) < 2:
            sys.exit("Give the people dump too, e.g. ~/Downloads/trainability-user-4.sql")
        d["User_T"] = read_dump(os.path.expanduser(args[1]), ["User_T"])["User_T"]
    exercises = {e["id"]: e for e in d["Exercise_T"]}
    workouts, items = {}, {}
    for w in d["Workout_T"]:
        workouts.setdefault(w["program_id_FK"], []).append(w)
    for x in d["WorkoutExercise_T"]:
        items.setdefault(x["workout_id_FK"], []).append(x)
    by_glenn = [p for p in d["Program_T"] if GLENN in (p.get("professional_user_id_FK"), p.get("created_user_id_FK"))]
    by_glenn.sort(key=lambda p: (p.get("created") or "", p["id"]))
    has_items = lambda p: any(items.get(w["id"]) for w in workouts.get(p["id"], []))
    if mine:
        out = [program_of(p, workouts, items, exercises) for p in by_glenn if p.get("client_user_id_FK") == GLENN and has_items(p)]
        dest = os.path.join(os.path.dirname(src), "studio2-programs.check.json")
        json.dump(out, open(dest, "w"), ensure_ascii=False, separators=(",", ":"))
        print(f"{len(out)} of your own programs written to {dest}")
        return
    theirs = [p for p in by_glenn if p.get("client_user_id_FK") not in (None, "", GLENN) and has_items(p)]
    logs, sets, extras = {}, {}, {}
    for l in d["WorkoutLog_T"]:
        logs.setdefault(l["workout_id_FK"], []).append(l)
    for s in d["WorkoutExerciseLog_T"]:
        sets.setdefault(s["workoutLog_id_FK"], []).append(s)
    for e in d["ExerciseLog_T"]:
        extras.setdefault(e["workoutLog_id_FK"], []).append(e)
    # The first Program Store: each listed program's type, level, price in dollars and whether it was on sale.
    types = {t["id"]: t["name"] for t in d["ProgramType_T"]}
    levels = {t["id"]: t["name"] for t in d["LevelType_T"]}
    store = {}
    for s in sorted(d["ProgramStore_T"], key=lambda s: s.get("created") or ""):
        store[s["program_id_FK"]] = [types.get(s["programType_id_FK"], ""), levels.get(s["levelType_id_FK"], ""), num(s.get("price")), num(s.get("status"))]
    users = {u["id"]: u for u in d["User_T"]}
    clients = {}
    for p in theirs:
        u = users.get(p["client_user_id_FK"]) or {}
        clients[p["client_user_id_FK"]] = [(u.get("firstname") or "").strip(), (u.get("lastname") or "").strip(), (u.get("email") or "").strip().lower()]
    # Other trainers' programs, for Glenn's own record: who made each, and whether it was for a client (never who).
    maker = lambda p: p.get("created_user_id_FK") or p.get("professional_user_id_FK") or ""
    others = [p for p in d["Program_T"] if GLENN not in (p.get("professional_user_id_FK"), p.get("created_user_id_FK")) and has_items(p)]
    others.sort(key=lambda p: (p.get("created") or "", p["id"]))
    who = lambda uid: " ".join(x for x in [((users.get(uid) or {}).get("firstname") or "").strip(), ((users.get(uid) or {}).get("lastname") or "").strip()] if x) or "another trainer"
    # Body measurements of his clients and himself, oldest first; 0 where not taken. The photos are paths only.
    MCOLS = ["weight", "bodyFat", "circNeck", "circShoulder", "circChest", "circWaist", "circHips", "circBicepLeft", "circBicepRight",
             "circThighLeft", "circThighRight", "circCalfLeft", "circCalfRight", "restingHeartRate", "bloodPressureSystolic",
             "bloodPressureDiastolic", "circForearmLeft", "circForearmRight"]
    his = {c["client_user_id_FK"] for c in d["Client_T"] if c.get("professional_user_id_FK") == GLENN} | set(clients)
    measured = {}
    for r in sorted(d["Measurement_T"], key=lambda r: r.get("created") or ""):
        if r["user_id_FK"] in his or r["user_id_FK"] == GLENN:
            measured.setdefault(r["user_id_FK"], []).append([(r.get("created") or "")[:10], *[num(r.get(c)) for c in MCOLS], (r.get("notes") or "").strip()])
    for uid in measured:
        if uid != GLENN and uid not in clients:
            u = users.get(uid) or {}
            clients[uid] = [(u.get("firstname") or "").strip(), (u.get("lastname") or "").strip(), (u.get("email") or "").strip().lower()]
    listed = [p for p in by_glenn if p.get("client_user_id_FK") == GLENN and has_items(p) and p["id"] in store]
    out = {"kind": "studio2-client-programs", "version": 1, "clients": clients,
           "programs": [[p["client_user_id_FK"], *program_of(p, workouts, items, exercises), store.get(p["id"]),
                         logs_of(p, p["client_user_id_FK"], workouts, items, exercises, logs, sets, extras, who)] for p in theirs],
           "others": [[who(maker(p)), 1 if p.get("client_user_id_FK") not in (None, "", maker(p), p.get("professional_user_id_FK")) else 0,
                       *program_of(p, workouts, items, exercises), store.get(p["id"])] for p in others],
           "ownStore": [[(p.get("name") or "").strip(), (p.get("created") or "")[:10], store[p["id"]]] for p in listed],
           "measurements": {uid: rows for uid, rows in measured.items() if uid != GLENN}, "ownMeasurements": measured.get(GLENN, [])}
    dest = os.path.join(os.path.dirname(src), "studio2-client-programs.json")
    json.dump(out, open(dest, "w"), ensure_ascii=False, separators=(",", ":"))
    print(f"{sum(len(p[6]) for p in out['programs'])} logged sessions, {len(out['programs'])} programs for {len({p[0] for p in out['programs']})} clients, {len(out['others'])} by other trainers and "
          f"{len(out['ownStore'])} of your own store listings, {sum(map(len, out['measurements'].values()))} measurements for "
          f"{len(out['measurements'])} clients and {len(out['ownMeasurements'])} of your own written to {dest}")


if __name__ == "__main__":
    main()
