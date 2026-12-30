const assert = require("assert");
const L = require("./logic");
const D = (name, extra) => Object.assign({ id: name, name, token: "t" }, extra);

// ---- recipients
let devs = [D("Spencer Hoffman"), D("Spencer Hoffman"), D("Mike Ames"), D("Mike Ross"), D("Dan Lee")];
assert.deepStrictEqual(L.pickRecipients(devs, "Spencer Hoffman").length, 2, "two devices, one person");
assert.deepStrictEqual(L.pickRecipients(devs, "spencer  hoffman").length, 2, "case/space insensitive");
assert.deepStrictEqual(L.pickRecipients(devs, "Spencer").length, 2, "unique first name resolves");
assert.deepStrictEqual(L.pickRecipients(devs, "Mike"), [], "two Mikes: nobody, never the wrong one");
assert.deepStrictEqual(L.pickRecipients(devs, "Mike Ross").map((d) => d.name), ["Mike Ross"]);
assert.deepStrictEqual(L.pickRecipients(devs, ""), []);
assert.deepStrictEqual(L.pickRecipients(devs, "Zed"), []);
assert.deepStrictEqual(L.exceptAuthor(devs, "Mike Ames").map((d) => d.name).sort(), ["Dan Lee", "Mike Ross", "Spencer Hoffman", "Spencer Hoffman"], "same-first-name crew still get the poll");

// ---- plan change
const A = { from: "Road Town", to: "Norman Island", depart: "12:00pm", arrive: "", moor: "" };
assert.strictEqual(L.planChangeMessage("day-1", { from: "", to: "" }, A), null, "first fill sends nothing");
assert.strictEqual(L.planChangeMessage("day-1", { from: "Road Town", to: "" }, A), null, "half-set before sends nothing");
assert.strictEqual(L.planChangeMessage("day-1", A, { ...A, to: "" }), null, "half-set after sends nothing");
assert.strictEqual(L.planChangeMessage("day-1", A, { ...A, notes: "x", locked: true }), null, "notes/lock only: nothing");
assert.strictEqual(L.planChangeMessage("day-1", A, { ...A, depart: "  12:00PM " }), null, "whitespace/case only: nothing");
assert.strictEqual(L.planChangeMessage("settings", A, { ...A, to: "X" }), null, "settings doc ignored");
let m = L.planChangeMessage("day-2", A, { ...A, to: "Cooper Island" });
assert.strictEqual(m.title, "Day 2 changed");
assert.strictEqual(m.body, "Now Road Town → Cooper Island (was Road Town → Norman Island)");
m = L.planChangeMessage("day-3", A, { ...A, depart: "9:00am" });
assert.strictEqual(m.body, "Road Town → Norman Island. depart 9:00am");
m = L.planChangeMessage("day-3", { ...A, moor: "first come" }, { ...A, moor: "" });
assert.strictEqual(m.body, "Road Town → Norman Island. mooring: not set");

// ---- calendar
assert.strictEqual(L.tomorrowsDay(new Date("2027-02-11T23:00:00Z")).id, "day-1", "7pm AST Feb 11 -> tomorrow is Feb 12 = day-1");
assert.strictEqual(L.tomorrowsDay(new Date("2027-02-12T23:00:00Z")).id, "day-2");
assert.strictEqual(L.tomorrowsDay(new Date("2027-02-18T23:00:00Z")).id, "day-8");
assert.strictEqual(L.tomorrowsDay(new Date("2027-02-19T23:00:00Z")), null, "after the last day");
assert.strictEqual(L.tomorrowsDay(new Date("2027-02-10T23:00:00Z")), null, "before the trip");
assert.strictEqual(L.tomorrowsDay(new Date("2026-12-31T23:00:00Z")), null, "months out");
// the boat's clock, not UTC: 02:00 UTC Feb 12 is still 10pm Feb 11 on the boat
assert.strictEqual(L.localDate(new Date("2027-02-12T02:00:00Z")), "2027-02-11");

// ---- reminder
assert.strictEqual(L.reminderMessage(1, { from: "", to: "" }), null, "no route: no reminder");
assert.strictEqual(L.reminderMessage(1, { from: "Road Town", to: "" }), null);
m = L.reminderMessage(4, { from: "Cooper", to: "Virgin Gorda", depart: "9:00am", arrive: "1:00pm", moor: "BoatyBall" });
assert.strictEqual(m.title, "Tomorrow · Day 4");
assert.strictEqual(m.body, "Cooper → Virgin Gorda · depart 9:00am · arrive 1:00pm · mooring: BoatyBall");
m = L.reminderMessage(5, { from: "A", to: "B" });
assert.strictEqual(m.body, "A → B", "no invented times");
// ---- announcements
assert.strictEqual(L.announcementMessage({ text: "   " }).ok, false);
assert.strictEqual(L.announcementMessage({ text: "x".repeat(141) }).ok, false);
assert.strictEqual(L.announcementMessage(null).ok, false);
m = L.announcementMessage({ text: "  Taxi leaves 10:30  ", by: "spencer Hoffman" });
assert.deepStrictEqual(m, { ok: true, title: "Message from Crude Escape", body: "Taxi leaves 10:30" });
assert.strictEqual(L.announcementMessage({ text: "hi" }).title, "Message from Crude Escape");
console.log("all tests passed");
