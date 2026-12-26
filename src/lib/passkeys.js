import { apiRequest } from "./api";

/**
 * Face ID, a fingerprint or the device's own PIN, for every Coach account (server/passkeys.js; Glenn,
 * 25 Dec 2026: "Just start with the face I'd now"). Studio's lib/passkeys.js, its team half: the browser
 * and the device do the asking; this carries the server's question to them and their answer back.
 */
const HERE = "cx-passkey-here";        // set up on this device: the sign-in page offers it before any email is typed
const OFFER = "cx-passkey-offer";      // the password was just typed: offered once the app is up (PasskeyAsk.jsx)
const ASKED = "cx-passkey-asked:";     // …once for each person on each device
const keep = (store, key, on) => { try { if (on) store.setItem(key, "1"); else store.removeItem(key); } catch { /* storage blocked */ } };
const has = (store, key) => { try { return store.getItem(key) === "1"; } catch { return false; } };
export const passkeyHere = () => has(localStorage, HERE);
export const setPasskeyHere = (on) => keep(localStorage, HERE, on);
export const offerAfterPassword = () => keep(sessionStorage, OFFER, true);
export const takeOffer = () => { const on = has(sessionStorage, OFFER); keep(sessionStorage, OFFER, false); return on; };
export const askedHere = (userId) => has(localStorage, ASKED + userId);
export const markAsked = (userId) => keep(localStorage, ASKED + userId, true);

/** Whether this device can check a face, a finger or its own PIN for a page. */
export async function canPasskey() {
  try {
    return !!(window.isSecureContext && navigator.credentials && window.PublicKeyCredential
      && await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}

const toBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
const toText = (b) => btoa(Array.from(new Uint8Array(b), c => String.fromCharCode(c)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/* What the browser says when it didn't happen, in words. Closing the device's own box isn't a failure. */
function inWords(err) {
  if (err?.code && typeof err.code === "string") return err;
  const said = (code, message) => Object.assign(new Error(message), { code });
  if (err?.name === "InvalidStateError") return said("passkey_there", "This device is set up already.");
  if (err?.name === "NotAllowedError" || err?.name === "AbortError") return said("passkey_closed", "Nothing was changed. Try again when you're ready.");
  if (err?.name === "SecurityError") return said("passkey_address", "That only works on the app's own address. Use your password here.");
  return said("passkey_device", "This device couldn't do that. Use your password instead.");
}

/** Set this device up. `password` where it hasn't been typed lately (`prove_password`). Answers the devices. */
export async function addPasskey(password = null) {
  const { publicKey } = await apiRequest("POST", "/auth/passkeys/options", password ? { password } : {});
  let made;
  try {
    made = await navigator.credentials.create({ publicKey: {
      ...publicKey, challenge: toBytes(publicKey.challenge), user: { ...publicKey.user, id: toBytes(publicKey.user.id) },
      excludeCredentials: publicKey.excludeCredentials.map(c => ({ ...c, id: toBytes(c.id) })),
    } });
  } catch (err) {
    const e = inWords(err);
    if (e.code === "passkey_there") setPasskeyHere(true);
    throw e;
  }
  const out = await apiRequest("POST", "/auth/passkeys", { answer: { clientDataJSON: toText(made.response.clientDataJSON), attestationObject: toText(made.response.attestationObject) } });
  setPasskeyHere(true);
  return out;
}

/** Sign in with this device: `{ user }`, as the password answers. */
export async function signInWithPasskey(remember = false) {
  const { publicKey } = await apiRequest("POST", "/auth/passkey/options", {});
  let got;
  try { got = await navigator.credentials.get({ publicKey: { ...publicKey, challenge: toBytes(publicKey.challenge) } }); }
  catch (err) { throw inWords(err); }
  try {
    const out = await apiRequest("POST", "/auth/passkey", { remember, answer: {
      id: got.id, clientDataJSON: toText(got.response.clientDataJSON), authenticatorData: toText(got.response.authenticatorData),
      signature: toText(got.response.signature), userHandle: got.response.userHandle ? toText(got.response.userHandle) : null,
    } });
    setPasskeyHere(true);
    return out;
  } catch (err) {
    if (err.code === "passkey_unknown") setPasskeyHere(false);
    throw err;
  }
}

export const fetchPasskeys = () => apiRequest("GET", "/auth/passkeys");

/* ------------------------------------------------------------------ a client's own, for /me
   (review phase 6; Glenn, 26 Dec 2026: "Face ID after a code"; Studio's lib/passkeys.js `offerAfterCode` and its member
   calls): the same steps on /api/me, kept apart on the device, so a trainer's and a client's on one phone don't mix. */
const ME_HERE = "cx-me-passkey-here";
const ME_OFFER = "cx-me-passkey-offer";
const ME_ASKED = "cx-me-passkey-asked:";
export const mePasskeyHere = () => has(localStorage, ME_HERE);
export const setMePasskeyHere = (on) => keep(localStorage, ME_HERE, on);
export const offerAfterCode = () => keep(sessionStorage, ME_OFFER, true);
export const takeMeOffer = () => { const on = has(sessionStorage, ME_OFFER); keep(sessionStorage, ME_OFFER, false); return on; };
export const meAskedHere = (clientId) => has(localStorage, ME_ASKED + clientId);
export const markMeAsked = (clientId) => keep(localStorage, ME_ASKED + clientId, true);

/** Set this device up for their page. `code` where none was typed lately (`prove_code`). Answers the devices. */
export async function addMePasskey(code = null) {
  const { publicKey } = await apiRequest("POST", "/me/passkeys/options", code ? { code } : {});
  let made;
  try {
    made = await navigator.credentials.create({ publicKey: {
      ...publicKey, challenge: toBytes(publicKey.challenge), user: { ...publicKey.user, id: toBytes(publicKey.user.id) },
      excludeCredentials: publicKey.excludeCredentials.map(c => ({ ...c, id: toBytes(c.id) })),
    } });
  } catch (err) {
    const e = inWords(err);
    if (e.code === "passkey_there") setMePasskeyHere(true);
    if (e.code === "passkey_device" || e.code === "passkey_address") e.message = e.message.replace("Use your password", "Use a code");
    throw e;
  }
  const out = await apiRequest("POST", "/me/passkeys", { answer: { clientDataJSON: toText(made.response.clientDataJSON), attestationObject: toText(made.response.attestationObject) } });
  setMePasskeyHere(true);
  return out;
}
/** Open their page with this device: what GET /me answers. */
export async function signInMeWithPasskey() {
  const { publicKey } = await apiRequest("POST", "/me/passkey/options", {});
  let got;
  try { got = await navigator.credentials.get({ publicKey: { ...publicKey, challenge: toBytes(publicKey.challenge) } }); }
  catch (err) { const e = inWords(err); e.message = e.message.replace("Use your password", "Use a code"); throw e; }
  try {
    const out = await apiRequest("POST", "/me/passkey", { answer: {
      id: got.id, clientDataJSON: toText(got.response.clientDataJSON), authenticatorData: toText(got.response.authenticatorData),
      signature: toText(got.response.signature), userHandle: got.response.userHandle ? toText(got.response.userHandle) : null,
    } });
    setMePasskeyHere(true);
    return out;
  } catch (err) {
    if (err.code === "passkey_unknown") setMePasskeyHere(false);
    throw err;
  }
}
export const fetchMePasskeys = () => apiRequest("GET", "/me/passkeys");
export const removeMePasskey = (id) => apiRequest("DELETE", `/me/passkeys/${encodeURIComponent(id)}`);
export const sendMeProveCode = () => apiRequest("POST", "/me/passkeys/code", {});
export const removePasskey = (id) => apiRequest("DELETE", `/auth/passkeys/${encodeURIComponent(id)}`);
