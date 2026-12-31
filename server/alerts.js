import { all } from "./db.js";
import { getSetting, setSetting } from "./settings.js";
import { pushTo, logPush } from "./push.js";
import { sendEmail } from "./email.js";
import { emailShell, para, cta, esc, signedBy } from "./email-template.js";

/*
 * The business's alerts (Glenn, 31 Dec 2026: "well we need to add business alerts to coach for these kind of things").
 * Studio's alertBusiness (server/notifications.js): a key; told once a day, or once for the life of the problem
 * (`once`); a title and a lead; to the people who run the business by their app alerts (a push, urgent, tagged with the
 * key) and by email. Coach has no business of its own, so the people who run it are the Primary Master (a linked
 * account Studio says is its Primary Master): in the app's notifications (the account menu's list, written down even
 * when no device has push on) and by email. Never throws.
 */

const today = () => new Date().toISOString().slice(0, 10);

/** Who is told: each Primary Master's account (`to: "primary"`), or every master's (`to: "masters"`, as Studio tells
    its masters; the store's reviews, Glenn, 31 Dec 2026: any master reviews), with the id their notifications are kept under. */
export async function primaryMasters(to = "primary") {
  const rows = await all(`SELECT id, studio_user_id, email, name FROM coach_accounts WHERE ${to === "masters" ? "studio_role = 'master'" : "studio_primary = 1"} AND studio_key IS NOT NULL AND studio_key <> ''`);
  return rows.map(r => ({ id: r.studio_user_id || r.id, email: r.email, name: r.name }));
}

export async function alertBusiness({ key, title, lead, once = false, to = "primary", url = "/", origin = process.env.APP_ORIGIN || "", send = sendEmail }) {
  try {
    const settingKey = `alert:${key}`;
    const last = await getSetting(settingKey);
    if (once ? last : last === today()) return { sent: 0, reason: once ? "already told" : "already told today" };
    const people = await primaryMasters(to);
    if (!people.length) return { sent: 0, reason: to === "masters" ? "no master" : "no Primary Master" };
    await setSetting(settingKey, today());
    const site = origin ? `${origin.replace(/\/$/, "")}/` : "";
    let sent = 0;
    for (const m of people) {
      const pushed = await pushTo(m.id, "alerts", { title, body: lead, url, tag: String(key) });
      if (!pushed.sent) await logPush(m.id, "alerts", { title, body: lead, url });
      const first = String(m.name || "").trim().split(/\s+/)[0] || "there";
      const mail = await send({
        to: m.email, subject: title,
        text: signedBy("Trainability Coach", [`Hi ${first},`, "", lead, ...(site ? ["", site] : [])].join("\n")),
        html: emailShell({ title, origin, body: para(`Hi ${esc(first)},`) + para(esc(lead)) + (site ? cta(site, "Open Coach") : ""),
          footer: [to === "masters" ? "Sent to every master once for each thing that needs one of you." : "Sent to the Primary Master once for each thing that needs the business."] }),
      });
      if (mail?.sent || pushed.sent) sent += 1;
    }
    if (sent) console.log(`Alert: ${title} — told ${sent} ${to === "masters" ? "master(s)" : "Primary Master(s)"}`);
    return { sent };
  } catch (err) {
    console.warn("Business alert failed:", err.message);
    return { sent: 0, reason: err.message };
  }
}
