// Sends push notifications to crew devices registered in hubDevices.
// Safety rules: nothing is sent from half-filled data, the first fill of a day sends nothing,
// and hubSystem/push {enabled:false} stops every push without a redeploy.
const { onDocumentCreated, onDocumentUpdated } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");
const L = require("./logic");
admin.initializeApp();
const db = admin.firestore();
const REGION = "us-central1";

// Emergency stop. Missing doc = on. Set enabled:false in the Firebase console to pause everything.
async function pushOn() {
  const s = await db.collection("hubSystem").doc("push").get();
  return !(s.exists && s.data().enabled === false);
}

async function devices(cat) {
  const snap = await db.collection("hubDevices").get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).filter((d) => d.token && (!cat || !d.prefs || d.prefs[cat] !== false));
}

async function send(list, title, body, tab) {
  if (!list.length) return 0;
  if (!(await pushOn())) { console.log("push paused (hubSystem/push enabled=false):", title); return 0; }
  const res = await admin.messaging().sendEachForMulticast({
    tokens: list.map((d) => d.token),
    notification: { title, body },
    data: { tab: tab || "home" },
    apns: { payload: { aps: { sound: "default" } } },
  });
  const dead = [];
  res.responses.forEach((r, i) => {
    const c = r.error && r.error.code;
    if (c === "messaging/registration-token-not-registered" || c === "messaging/invalid-registration-token") dead.push(list[i].id);
  });
  await Promise.all(dead.map((id) => db.collection("hubDevices").doc(id).delete()));
  console.log(`sent "${title}" to ${res.successCount}/${list.length}`);
  return res.successCount;
}

exports.onNewPoll = onDocumentCreated({ document: "hubPulse/{id}", region: REGION }, async (ev) => {
  const p = ev.data.data();
  if (!p || !String(p.q || "").trim()) return;
  await send(L.exceptAuthor(await devices("polls"), p.by), "New poll", String(p.q).trim().slice(0, 120), "polls");
});

exports.onExpenseRequest = onDocumentCreated({ document: "hubLedger/{id}", region: REGION }, async (ev) => {
  const e = ev.data.data();
  if (!e || e.kind !== "request") return;
  const cfg = await db.collection("hubLedger").doc("config").get();
  const holder = cfg.exists ? cfg.data().holder : "";
  if (!holder) return;
  const to = L.pickRecipients(await devices("money"), holder);
  if (!to.length) { console.log("expense request: no single device matches holder", holder); return; }
  const amt = "$" + (Number(e.amount || 0) / 100).toFixed(2);
  await send(to, "Expense waiting for your OK", `${e.by || "Someone"}: ${amt}${e.note ? " · " + e.note : ""}`.slice(0, 140), "money");
});

// Only a CHANGE to a route that was already set. Filling a day in for the first time sends nothing.
exports.onPlanChange = onDocumentUpdated({ document: "hubPassage/{id}", region: REGION }, async (ev) => {
  const m = L.planChangeMessage(ev.params.id, ev.data.before.data(), ev.data.after.data());
  if (!m) return;
  await send(await devices("plan"), m.title, m.body, m.tab);
});

// 7 pm boat time, the evening before each charter day. Built only from what the crew can see in the plan.
exports.eveningReminder = onSchedule({ schedule: "0 19 * * *", timeZone: L.TZ, region: REGION }, async () => {
  const t = L.tomorrowsDay(new Date());
  if (!t) return;
  const ref = db.collection("hubSystem").doc("lastReminder");
  const first = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (s.exists && s.data().date === t.date) return false;   // already sent for that day (retry safe)
    tx.set(ref, { date: t.date, at: Date.now() });
    return true;
  });
  if (!first) return;
  const day = await db.collection("hubPassage").doc(t.id).get();
  const m = day.exists ? L.reminderMessage(t.n, day.data()) : null;
  if (!m) { console.log("no reminder for", t.id, "(route not set)"); return; }
  await send(await devices("plan"), m.title, m.body, m.tab);
});

// An organizer's typed message (Plan tab, organizers only). Goes to every registered phone, once, with a 30 second gap.
exports.onAnnouncement = onDocumentCreated({ document: "hubAnnouncements/{id}", region: REGION }, async (ev) => {
  const ref = ev.data.ref;
  const v = L.announcementMessage(ev.data.data());
  if (!v.ok) { await ref.update({ result: { error: "invalid" } }); return; }
  const gap = db.collection("hubSystem").doc("lastAnnouncement");
  const open = await db.runTransaction(async (tx) => {
    const s = await tx.get(gap);
    if (s.exists && Date.now() - Number(s.data().at || 0) < 30000) return false;
    tx.set(gap, { at: Date.now() });
    return true;
  });
  if (!open) { await ref.update({ result: { error: "too_soon" } }); return; }
  if (!(await pushOn())) { await ref.update({ result: { error: "paused" } }); return; }
  const list = await devices();
  const n = await send(list, v.title, v.body, "home");
  await ref.update({ result: { sentTo: n, of: list.length, at: Date.now() } });
});
