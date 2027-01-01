import http from "node:http";

/**
 * A stand-in for the parts of Stripe's API Coach's payouts use (server/
 * payouts.js), for the tests: never Stripe, never a real account. The
 * Stripe SDK is pointed at it with STRIPE_API_BASE.
 *
 *   GET  /v1/country_specs             the countries Stripe makes accounts in (here: a few, not PH)
 *   POST /v2/core/accounts             a v2 Account; honours Idempotency-Key; refuses
 *                                      bank_accounts.local for PH, as a wire-only country
 *   GET  /v2/core/accounts/:id         as stored
 *   POST /v2/core/account_links        a hosted-form link
 *   POST /v1/accounts/:id/login_links  an Express dashboard link
 *   POST /_test/accounts/:id           tests move an account on: { complete: true } or { due: [...] }
 *
 *   POST /v1/payment_intents           a card payment (the Program Store, step 5); honours Idempotency-Key
 *   GET  /v1/payment_intents/:id       as stored
 *   POST /v1/payment_intents/:id/cancel
 *   POST /v1/refunds                   the whole payment back
 *   POST /_test/payment_intents/:id    tests move a payment on: { status: "succeeded" }
 *
 * `created` counts accounts made, so a test can prove no duplicate; `intents` holds the payments, `refunds` the refunds.
 */
export function fakeStripe() {
  const accounts = new Map();
  const byKey = new Map();
  let n = 0;
  const intents = new Map(), refunds = [];
  const state = { accounts, created: 0, requests: [], intents, refunds };
  /* A v1 form body's "metadata[saleId]" keys, as an object. */
  const meta = (b) => (b.metadata && typeof b.metadata === "object" ? b.metadata
    : Object.fromEntries(Object.entries(b).filter(([k]) => k.startsWith("metadata[")).map(([k, v]) => [k.slice(9, -1), v])));
  const pi = (x) => ({ object: "payment_intent", ...x, client_secret: `${x.id}_secret_test` });
  const v2error = (res, status, code, message) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify({ error: { type: "invalid_request_error", code, message } })); };
  const send = (res, body, status = 200) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
  const shape = (a) => {
    const due = a.due.map(d => ({ awaiting_action_from: "user", description: d, minimum_deadline: { status: "currently_due" }, impact: { restricts_capabilities: [] } }));
    const st = a.complete ? "active" : "pending";
    const configuration = a.kind === "merchant"
      ? { merchant: { capabilities: { card_payments: { status: st, status_details: [] }, stripe_balance: { payouts: { status: st, status_details: [] } } } } }
      : { recipient: { capabilities: { bank_accounts: Object.fromEntries(a.rails.map(r => [r, { status: st, status_details: [] }])) } } };
    return { id: a.id, object: "v2.core.account", applied_configurations: [a.kind], configuration, contact_email: a.email, display_name: a.name,
      dashboard: a.dashboard || null, identity: { country: a.country.toUpperCase(), entity_type: "individual" }, defaults: a.defaults || null,
      metadata: a.metadata, requirements: { entries: due, summary: { minimum_deadline: due.length ? { status: "currently_due" } : null } } };
  };
  const server = http.createServer((req, res) => {
    let raw = ""; req.on("data", c => { raw += c; }); req.on("end", () => {
      const url = new URL(req.url, "http://x");
      state.requests.push({ method: req.method, path: url.pathname, auth: req.headers.authorization || "" });
      if (!String(req.headers.authorization || "").startsWith("Bearer sk_test_")) return v2error(res, 401, "api_key_invalid", "Use a test key");
      let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { body = Object.fromEntries(new URLSearchParams(raw)); }
      if (req.method === "GET" && url.pathname === "/v1/country_specs") {
        return send(res, { object: "list", url: "/v1/country_specs", has_more: false, data: ["US", "GB", "CA", "AU", "IE"].map(id => ({ id, object: "country_spec" })) });
      }
      if (req.method === "POST" && url.pathname === "/v2/core/accounts") {
        const key = req.headers["idempotency-key"];
        if (key && byKey.has(key)) return send(res, shape(accounts.get(byKey.get(key))));
        const kind = body.configuration?.merchant ? "merchant" : "recipient";
        const rails = Object.keys(body.configuration?.recipient?.capabilities?.bank_accounts || {});
        const country = String(body.identity?.country || "");
        if (kind === "recipient" && country === "ph" && rails.includes("local")) return v2error(res, 400, "capability_not_available_for_entity_type_in_country", "bank_accounts.local isn't available in PH");
        if (kind === "recipient" && country === "kp") return v2error(res, 400, "unsupported_country", "Payouts to KP aren't supported");
        const id = `acct_test${String(++n).padStart(6, "0")}`;
        state.created++;
        const a = { id, kind, rails, country, email: body.contact_email, name: body.display_name, dashboard: body.dashboard, defaults: body.defaults,
          metadata: body.metadata || {}, complete: false, due: kind === "merchant" ? ["individual.verification.document", "external_account"] : ["payout_method"] };
        accounts.set(id, a); if (key) byKey.set(key, id);
        return send(res, shape(a));
      }
      let m = /^\/v2\/core\/accounts\/([^/]+)$/.exec(url.pathname);
      if (req.method === "GET" && m) { const a = accounts.get(m[1]); return a ? send(res, shape(a)) : v2error(res, 404, "not_found", "No such account"); }
      if (req.method === "POST" && url.pathname === "/v2/core/account_links") {
        if (!accounts.has(body.account)) return v2error(res, 404, "not_found", "No such account");
        return send(res, { object: "v2.core.account_link", account: body.account, url: `https://connect.stripe.test/setup/${body.account}`, use_case: body.use_case });
      }
      m = /^\/v1\/accounts\/([^/]+)\/login_links$/.exec(url.pathname);
      if (req.method === "POST" && m) return send(res, { object: "login_link", url: `https://connect.stripe.test/express/${m[1]}` });
      if (req.method === "POST" && url.pathname === "/v1/payment_intents") {
        const key = req.headers["idempotency-key"];
        if (key && byKey.has(key)) return send(res, pi(intents.get(byKey.get(key))));
        const id = `pi_test${String(intents.size + 1).padStart(6, "0")}`;
        const x = { id, amount: Number(body.amount), currency: body.currency, status: "requires_payment_method", receipt_email: body.receipt_email || null, metadata: meta(body) };
        intents.set(id, x); if (key) byKey.set(key, id);
        return send(res, pi(x));
      }
      m = /^\/v1\/payment_intents\/([^/]+)$/.exec(url.pathname);
      if (req.method === "GET" && m) { const x = intents.get(m[1]); return x ? send(res, pi(x)) : v2error(res, 404, "resource_missing", "No such payment_intent"); }
      m = /^\/v1\/payment_intents\/([^/]+)\/cancel$/.exec(url.pathname);
      if (req.method === "POST" && m) { const x = intents.get(m[1]); if (!x) return v2error(res, 404, "resource_missing", "No such payment_intent"); x.status = "canceled"; return send(res, pi(x)); }
      if (req.method === "POST" && url.pathname === "/v1/refunds") {
        const x = intents.get(body.payment_intent);
        if (!x || x.status !== "succeeded") return v2error(res, 400, "charge_not_refundable", "It wasn't paid");
        const r = { id: `re_test${String(refunds.length + 1).padStart(6, "0")}`, object: "refund", payment_intent: x.id, amount: x.amount, status: "succeeded", metadata: meta(body) };
        refunds.push(r);
        return send(res, r);
      }
      m = /^\/_test\/payment_intents\/([^/]+)$/.exec(url.pathname);
      if (req.method === "POST" && m) { const x = intents.get(m[1]); Object.assign(x, { status: body.status }); return send(res, pi(x)); }
      m = /^\/_test\/accounts\/([^/]+)$/.exec(url.pathname);
      if (req.method === "POST" && m) { const a = accounts.get(m[1]); Object.assign(a, body.complete ? { complete: true, due: [] } : {}, body.due ? { due: body.due, complete: false } : {}); return send(res, shape(a)); }
      v2error(res, 404, "not_found", `Not faked: ${req.method} ${url.pathname}`);
    });
  });
  return new Promise(resolve => server.listen(0, "127.0.0.1", () => resolve({ ...state, state, url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(r => server.close(r)) })));
}
