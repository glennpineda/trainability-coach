import { lookup as dnsLookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Web pages for Books (Glenn, 31 Dec 2026: "Build web pages into books", to read TrainHeroic's blog into Coach IQ):
 * a page's words, fetched by the server the way Studio fetches a product page (its server/store-lookup.js
 * `fetchGuarded`, copied): only a public address on the web, checked again after every redirect, never one inside the
 * host's own network; HTML only, up to 3 MB. Then its title, its readable words (the article, without menus, scripts
 * and forms) and, for a blog's front page, the articles it links to on the same site.
 */

const PAGE_BYTES_MAX = 3 * 1024 * 1024;
export const TEXT_MAX = 80_000;
/* The tests' own page server, and nothing else. */
const allowLocal = () => process.env.NODE_ENV === "test" && process.env.WEB_PAGES_LOCAL === "on";

export const webAddress = (u) => { try { const x = new URL(String(u || "").trim()); x.hash = ""; return /^https?:$/.test(x.protocol) && x.href.length <= 1000 ? x.href : null; } catch { return null; } };

/* An address inside a private network, the machine itself, or one not on the public web (Studio's privateAddress). */
export function privateAddress(ip) {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  if (v === 6) {
    const x = ip.toLowerCase();
    const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return privateAddress(mapped[1]);
    return x === "::" || x === "::1" || /^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x);
  }
  return true;
}

async function reachable(href) {
  const u = new URL(href);
  if (!/^https?:$/.test(u.protocol)) return false;
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (allowLocal() && (host === "127.0.0.1" || host === "localhost")) return true;
  if (/^localhost$/i.test(host)) return false;
  if (isIP(host)) return !privateAddress(host);
  try {
    const found = await dnsLookup(host, { all: true });
    return found.length > 0 && found.every(a => !privateAddress(a.address));
  } catch { return false; }
}

/** A page's HTML through every check: `{ ok, html, url }` (where it ended up) or `{ error }` in words. */
export async function fetchPage(url) {
  let href = webAddress(url);
  const refused = { error: "It isn't a public page on the web." };
  if (!href) return { error: "That isn't a web address." };
  for (let hop = 0; hop < 5; hop++) {
    if (!await reachable(href)) return refused;
    let r;
    try {
      r = await fetch(href, { redirect: "manual", signal: AbortSignal.timeout(20_000), headers: { accept: "text/html,application/xhtml+xml", "user-agent": "Mozilla/5.0 (compatible; TrainabilityCoach/1)" } });
    } catch { return { error: "The site didn't answer." }; }
    if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
      href = webAddress(new URL(r.headers.get("location"), href).href);
      if (!href) return refused;
      continue;
    }
    const type = String(r.headers.get("content-type") || "").split(";")[0].trim();
    if (!r.ok) return { error: `The site answered ${r.status}.` };
    if (!/^text\/html$|^application\/xhtml\+xml$/i.test(type)) return { error: "It isn't a web page (HTML)." };
    if (Number(r.headers.get("content-length") || 0) > PAGE_BYTES_MAX) return { error: "The page is over 3 MB." };
    const chunks = []; let size = 0;
    for await (const chunk of r.body) {
      size += chunk.length;
      if (size > PAGE_BYTES_MAX) return { error: "The page is over 3 MB." };
      chunks.push(chunk);
    }
    return { ok: true, html: Buffer.concat(chunks).toString("utf8"), url: href };
  }
  return refused;
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", deg: "°", times: "×" };
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === "#") { const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m; }
  return ENTITIES[e.toLowerCase()] ?? m;
});

/* The part of the page that is the article: <article>, else <main>, else the body. */
function articleOf(html) {
  const pick = (tag) => {
    const all = [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`, "gi"))].map(m => m[1]);
    return all.sort((a, b) => b.length - a.length)[0] || "";
  };
  return pick("article") || pick("main") || (html.match(/<body\b[^>]*>([\s\S]*)<\/body>/i) || [])[1] || html;
}

/** `{ title, text }`: the page's title and its words, headings and list items kept on lines of their own. */
export function pageText(html) {
  const meta = (html.match(/<meta\b[^>]*property=["']og:title["'][^>]*>/i) || [])[0] || "";
  const title = decode(((meta.match(/content=["']([^"']*)["']/i) || [])[1]) || ((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [])[1]) || "").replace(/\s+/g, " ").trim();
  let body = articleOf(html)
    .replace(/<(script|style|noscript|svg|form|nav|header|footer|aside|iframe|template|button)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  body = body
    .replace(/<h([1-6])\b[^>]*>/gi, (_m, n) => `\n\n${"#".repeat(Number(n))} `)
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/tr|\/table|\/ul|\/ol|\/blockquote)\b[^>]*>/gi, "\n")
    .replace(/<(td|th)\b[^>]*>/gi, " | ")
    .replace(/<[^>]+>/g, " ");
  const text = decode(body).split("\n").map(l => l.replace(/[ \t\u00a0]+/g, " ").trim()).filter((l, i, a) => l || a[i - 1]).join("\n").replace(/\n{3,}/g, "\n\n").trim();
  return { title: title.slice(0, 200), text: text.slice(0, TEXT_MAX) };
}

/**
 * The articles a front page links to: on the same site, under the page's own path (a blog's /blog/ → /blog/a-post/),
 * not its lists (category, tag, author, page 2, feeds), its files or itself. In the order they appear.
 */
export function articlesOn(html, base) {
  const from = new URL(base);
  /* A blog's later page or one of its lists (/blog/page/2/, /blog/category/strength/) lists the blog's own articles. */
  const dir = from.pathname.endsWith("/") ? from.pathname : from.pathname.replace(/[^/]*$/, "");
  const prefix = dir.replace(/(category|categories|tag|tags|author|authors|page)\/.*$/i, "");
  const out = [];
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']+)["']/gi)) {
    let u;
    try { u = new URL(decode(m[1]), base); } catch { continue; }
    if (u.host !== from.host || !/^https?:$/.test(u.protocol) || u.search) continue;
    const p = u.pathname;
    if (!p.startsWith(prefix) || p === from.pathname || p.length <= prefix.length + 1) continue;
    if (/\/(category|categories|tag|tags|author|authors|page|feed|wp-json|wp-content|search|comments)(\/|$)/i.test(p.slice(prefix.length - 1))) continue;
    if (/\.(jpe?g|png|gif|webp|svg|pdf|zip|mp4|mp3|xml|css|js)$/i.test(p)) continue;
    u.hash = "";
    if (!out.includes(u.href)) out.push(u.href);
  }
  return out;
}
