import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { lookOf, lookSummary, CHOICES, TONE_CHIP } from "../src/lib/look.js";

/*
 * The Black theme (Studio's, Glenn 17 and 19 Dec 2026; its regression/p1172.mjs), in Coach's version: what it holds
 * down. Every text colour clears 4.5:1 on the ground, the cards and the soft fills, and white on every colour of the
 * main button's and the lit tab's gradients; the hexagons are greys; a tone Coach doesn't know is Default; the light or
 * dark choice is kept beside it; a Coach account can save it, through the real server.
 */
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), "..");

/* The tokens as they stand under Black: index.css's light, then its dark (Black is always dark), then Black's own. */
const block = (css, selector) => {
  const at = css.indexOf(selector + " {");
  assert.ok(at >= 0, `${selector} is there`);
  const body = css.slice(css.indexOf("{", at) + 1, css.indexOf("\n  }", at) >= 0 && selector.startsWith("  ") ? css.indexOf("\n  }", at) : css.indexOf("\n}", at));
  const out = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
};
const indexCss = fs.readFileSync(path.join(ROOT, "src/index.css"), "utf8");
const lookCss = fs.readFileSync(path.join(ROOT, "src/look.css"), "utf8");
const T = { ...block(indexCss, "  :root"), ...block(indexCss, '  :root[data-scheme="dark"]'), ...block(lookCss, ':root[data-tone="black"]') };

const lum = (h) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const hex = (t) => { const v = T[t]; assert.match(v || "", /^#[0-9A-Fa-f]{6}$/, `${t} is a colour (${v})`); return v; };
const hexes = (v) => v.match(/#[0-9A-Fa-f]{6}/g) || [];

test("every text colour clears 4.5:1 on the ground, the cards and the soft fills", () => {
  const low = [];
  const on = (t, g) => { const n = ratio(hex(t), hex(g)); if (!(n >= 4.5)) low.push(`${t} on ${g} ${n.toFixed(2)}`); };
  for (const t of ["--ink", "--ink-soft", "--iron", "--accent", "--ember", "--moss", "--amber"]) for (const g of ["--paper", "--chalk", "--ghost-fill", "--badge-open"]) on(t, g);
  for (const [t, g] of [["--ember", "--ember-soft"], ["--moss", "--moss-soft"], ["--amber", "--amber-soft"], ["--accent", "--accent-soft"], ["--accent", "--sky-soft"],
    ["--ink", "--accent-soft"], ["--iq-ink", "--iq-card"], ["--ink", "--iq-card"]]) on(t, g);
  /* A picked chip: ink on both ends of its grey. */
  for (const c of hexes(T["--chip-on"])) if (ratio(hex("--ink"), c) < 4.5) low.push(`--ink on --chip-on ${c}`);
  /* White on the main button, the lit tab and the plain fills. */
  for (const c of [...hexes(T["--go-fill"]), hex("--nav-from"), hex("--nav-to"), hex("--fill-cerulean"), hex("--fill-deep")]) if (ratio("#FFFFFF", c) < 4.5) low.push(`white on ${c}`);
  assert.deepEqual(low, []);
});

test("near-black and very dark grey, always dark, and the hexagons are greys", () => {
  assert.equal(T["--paper"], "#000000"); assert.equal(T["--chalk"], "#0B0B0C");
  assert.match(lookCss, /:root\[data-tone="black"\] \{[^}]*color-scheme: dark;/);
  for (const k of ["--hex-1", "--hex-2", "--hex-3", "--hex-4"]) {
    const n = [1, 3, 5].map(i => parseInt(hex(k).slice(i, i + 2), 16));
    assert.ok(Math.max(...n) - Math.min(...n) <= 12, `${k} is a grey (${hex(k)})`);
  }
  /* Its gradients give way under reduced colour and high contrast. */
  assert.match(lookCss, /:root\[data-color="reduced"\], html:root:root\[data-hc\] \{ --go-fill: initial;/);
  assert.ok(lookCss.indexOf(':root[data-tone="black"]') < lookCss.indexOf("---- reduced color"), "Black comes before reduced colour, so it wins over Black");
});

test("the header wears the silver badge under Black, with COACH in silver", () => {
  const svg = fs.readFileSync(path.join(ROOT, "src/assets/coach-badge-black.svg"), "utf8");
  for (const c of ["#0D0D0F", "#C9C9CE", "#E4E4E8", "#9A9AA2", "#5C5C64"]) assert.ok(svg.includes(c), `the badge has ${c}`);
  const header = fs.readFileSync(path.join(ROOT, "src/chrome/Header.jsx"), "utf8");
  assert.match(header, /scheme === "black" \? badgeMarkBlack/);
  assert.equal(T["--wordmark"], "#C9C9CE");
  assert.ok(ratio(T["--wordmark"], T["--paper"]) >= 4.5);
});

test("Black is a tone; one Coach doesn't know is Default; the summary leaves out light or dark", () => {
  assert.ok(CHOICES.tone.includes("black")); assert.equal(TONE_CHIP.black, "Black");
  assert.equal(Object.keys(TONE_CHIP).at(-1), "black", "after Green");
  assert.equal(lookOf({ theme: "light", tone: "black" }).tone, "black");
  assert.equal(lookOf({ theme: "light", tone: "charcoal" }).tone, "", "an unknown tone is Default");
  assert.equal(lookOf({ theme: "dark", tone: "charcoal" }).theme, "dark", "and their light or dark still holds");
  assert.equal(lookSummary({ ...lookOf({ theme: "light", tone: "black" }), contrast: "more" }), "Black · High contrast");
  assert.equal(lookSummary(lookOf({ theme: "light", tone: "purple" })), "Light · Purple");
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.match(html, /"green", "black"\]\.indexOf\(l\.tone\)/, "index.html knows it before the app draws");
  assert.match(html, /d\.scheme = d\.tone === "black" \? "dark"/, "and draws it dark");
});

/* Through the real server: a Coach account saves it, and keeps its Light beside it. */
let studio, server, base, dir, cookie = "";
const studioServer = () => new Promise(resolve => {
  const s = http.createServer((req, res) => {
    res.writeHead(req.url.startsWith("/api/auth/door") ? 200 : 401, { "Content-Type": "application/json" });
    res.end(JSON.stringify(req.url.startsWith("/api/auth/door") ? { door: "code" } : { error: "Not signed in" }));
  });
  s.listen(0, "127.0.0.1", () => resolve({ url: `http://127.0.0.1:${s.address().port}`, close: () => new Promise(r => s.close(r)) }));
});
before(async () => {
  studio = await studioServer();
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "coach-black-"));
  const port = 5300 + Math.floor(Math.random() * 90);
  base = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["server/index.js"], {
    cwd: ROOT, stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, PORT: String(port), DB_HOST: "", COACH_SQLITE_PATH: path.join(dir, "coach.sqlite"), COACH_FILES_DIR: path.join(dir, "files"),
      STUDIO_ORIGIN: studio.url, STRIPE_SECRET_KEY: "", APP_ORIGIN: "https://coach.test", NODE_ENV: "test" },
  });
  let log = ""; server.stderr.on("data", d => { log += d; }); server.stdout.on("data", d => { log += d; });
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 150));
  }
  throw new Error(`Coach didn't start:\n${log}`);
});
after(async () => { server?.kill(); await studio?.close(); });
const call = async (method, route, body) => {
  const r = await fetch(`${base}/api${route}`, { method, headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
  for (const c of r.headers.getSetCookie?.() || []) if (c.startsWith("cx_session=")) cookie = c.split(";")[0];
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

test("a Coach account saves Black, keeps its Light, and gets it back with another theme", async () => {
  assert.equal((await call("POST", "/auth/signup", { name: "Ria Dee", email: "ria@example.test", password: "goodpassword", country: "US" })).status, 200);
  assert.equal((await call("POST", "/auth/theme", { theme: "light" })).status, 200);
  let r = await call("POST", "/auth/tone", { tone: "black" });
  assert.equal(r.status, 200); assert.equal(r.body.user.tone, "black"); assert.equal(r.body.user.theme, "light");
  r = await call("GET", "/auth/me"); assert.equal(r.body.user.tone, "black", "still Black after a reload");
  assert.equal((await call("POST", "/auth/tone", { tone: "charcoal" })).status, 400, "one that isn't a theme: refused");
  r = await call("POST", "/auth/tone", { tone: "purple" });
  assert.equal(r.body.user.tone, "purple"); assert.equal(r.body.user.theme, "light", "their Light is back");
  cookie = "";
  assert.equal((await call("POST", "/auth/tone", { tone: "black" })).status, 401, "signed out: refused");
});
