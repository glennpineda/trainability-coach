/* The log's number pad (src/programs/SetPad.jsx): a time is shown as minutes and seconds and typed from the right, as
   a microwave's: 4, 5 is 0:45; 1, 3, 0 is 1:30. The set keeps it in seconds. */
export const clockOf = (sec) => { const s = Math.max(0, Math.floor(Number(sec) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/* Seconds to the digits typed (90 is "130"), "" for none. */
export const digitsOfTime = (sec) => { const s = Math.floor(Number(sec)); if (!Number.isFinite(s) || s <= 0) return ""; return String(Math.floor(s / 60) * 100 + (s % 60)); };
/* The digits typed to seconds ("130" is 90, "45" is 45, "90" is 90), "" for none. */
export const secondsOfDigits = (d) => { if (!d) return ""; const n = Number(d); return String(Math.floor(n / 100) * 60 + (n % 100)); };
