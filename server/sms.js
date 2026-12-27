/**
 * Sending text messages, through Twilio, as Studio does (its server/sms.js:
 * `deliver`, `toE164`, `plainForSms`, TWILIO_ALLOWLIST), cut down to what
 * Coach sends: the sign-in code a client asks for on /me (client-portal.js;
 * Glenn, 3 Dec 2026: "Text and email"). Nothing else is texted, so there are
 * no consent switches or STOP handling yet; a code is only ever sent because
 * the person asked for it there and then, as Studio sends its codes
 * (`mustSend`, past every switch).
 *
 *   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM or
 *   TWILIO_MESSAGING_SERVICE_SID: Coach's own Twilio settings.
 *   TWILIO_ALLOWLIST: while set, only these numbers are texted.
 *   SMS_COUNTRY_CODE: a number typed without a "+" (default 1).
 *   MESSAGES_OFF=on: nothing is sent at all.
 *
 * Their REST API is a form POST with Basic auth, so no package is needed.
 */
import { messagesOff } from "./email.js";
import { heard } from "./health.js";

export const SMS_CONFIGURED = () =>
  !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN &&
     (process.env.TWILIO_FROM || process.env.TWILIO_MESSAGING_SERVICE_SID));

/** A phone number as Twilio takes it ("+14155550144"), or null when no text can reach it. Studio's `toE164`. */
export function toE164(raw, defaultCountry = process.env.SMS_COUNTRY_CODE || "1") {
  const trimmed = String(raw || "").normalize("NFKC").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("+")) {
    const digits = trimmed.slice(1).replace(/\D/g, "");
    if (digits.startsWith("1")) return digits.length === 11 ? `+${digits}` : null;
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return null;
  if (defaultCountry === "1" && digits.length === 10) return `+1${digits}`;
  if (defaultCountry === "1" && digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  if (digits.length >= 8 && digits.length <= 15) return `+${digits}`;
  return null;
}

/** Dashes and curly quotes made plain, so a text stays in the cheaper GSM alphabet (Studio's `plainForSms`). */
export const plainForSms = (text) => String(text ?? "")
  .replace(/[—–‒−‐‑⁃•·]/g, "-")
  .replace(/[‘’‚‛′‹›]/g, "'")
  .replace(/[“”„‟″«»]/g, '"')
  .replace(/…/g, "...")
  .replace(/[     ]/g, " ")
  .replace(/​|‌|‍|⁠|﻿/g, "");

const allowlist = () => (process.env.TWILIO_ALLOWLIST || "").split(",").map(n => toE164(n)).filter(Boolean);
export const SMS_TIMEOUT_MS = 20 * 1000;

async function deliver({ to, body }) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const form = new URLSearchParams({ To: to, Body: plainForSms(body) });
  if (process.env.TWILIO_MESSAGING_SERVICE_SID) form.set("MessagingServiceSid", process.env.TWILIO_MESSAGING_SERVICE_SID);
  else form.set("From", process.env.TWILIO_FROM);
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: form,
    signal: AbortSignal.timeout(SMS_TIMEOUT_MS),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.message ? `${payload.code || res.status}: ${payload.message}` : `HTTP ${res.status}`);
  return payload.sid;
}

/** Send one text, or say why not: `{ sent, reason? }`. Never throws for an ordinary refusal. */
export async function sendSms({ to, body }) {
  /* Who, not what: a text can carry a sign-in code, and a log is read by more people than a phone. */
  if (messagesOff()) { console.log(`[messages off] held back a text to ${toE164(to) || "a number"}`); return { sent: false, off: true, reason: "messages are off" }; }
  if (!SMS_CONFIGURED()) return { sent: false, reason: "no SMS provider configured" };
  const number = toE164(to);
  if (!number) return { sent: false, reason: "not a textable number" };
  const allowed = allowlist();
  if (allowed.length && !allowed.includes(number)) return { sent: false, reason: "not on TWILIO_ALLOWLIST" };
  try {
    const sid = await deliver({ to: number, body });
    heard("texts", true);
    return { sent: true, sid };
  } catch (err) {
    console.error(`A text to ${number} wasn't sent: ${err.message}`);
    heard("texts", false, err.message);
    return { sent: false, reason: err.message };
  }
}
