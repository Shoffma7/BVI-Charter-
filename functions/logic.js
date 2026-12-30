// Pure helpers for the push functions. No Firebase here, so they can be tested offline.
const TRIP_START = "2027-02-12";   // day-1 of the charter
const TRIP_DAYS = 8;               // day-1 .. day-8
const TZ = "America/Puerto_Rico";  // Atlantic Standard Time all year, same clock as the BVI

const norm = (s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " ");
const filled = (x) => !!String(x == null ? "" : x).trim();
const routeSet = (d) => !!d && filled(d.from) && filled(d.to);

// One person may have several devices; "same person" means the same normalized name.
function exactMatch(a, b) { a = norm(a); b = norm(b); return !!a && a === b; }
// Loose: one side is only a first name ("Spencer" vs "Spencer Hoffman").
function looseMatch(a, b) {
  a = norm(a); b = norm(b);
  if (!a || !b) return false;
  if (a === b) return true;
  const ta = a.split(" "), tb = b.split(" ");
  return (ta.length === 1 || tb.length === 1) && ta[0] === tb[0];
}

// Who gets a message addressed to a named person (the fund holder).
// Exact full-name match wins. A first-name-only match is used only if it points at ONE person.
// If it could be two different people, send to nobody rather than the wrong person.
function pickRecipients(devices, who) {
  const exact = devices.filter((d) => exactMatch(d.name, who));
  if (exact.length) return exact;
  const loose = devices.filter((d) => looseMatch(d.name, who));
  const people = new Set(loose.map((d) => norm(d.name)));
  return people.size === 1 ? loose : [];
}

// Everyone except the author. Exact match only, so a crew member who shares a first name still gets it.
function exceptAuthor(devices, by) {
  return devices.filter((d) => !exactMatch(d.name, by));
}

function dayNumber(id) {
  const m = /^day-(\d+)$/.exec(String(id));
  return m ? Number(m[1]) : null;
}

// Push for a CHANGE to a route that was already set. First-time fills send nothing (crew see it in the app).
function planChangeMessage(id, before, after) {
  const n = dayNumber(id);
  if (!n || !routeSet(before) || !routeSet(after)) return null;
  const keys = ["from", "to", "depart", "arrive", "moor"];
  const changed = keys.filter((k) => norm(before[k]) !== norm(after[k]));
  if (!changed.length) return null;
  const now = `${after.from.trim()} → ${after.to.trim()}`;
  const was = `${before.from.trim()} → ${before.to.trim()}`;
  const parts = [];
  if (changed.includes("from") || changed.includes("to")) parts.push(`Now ${now} (was ${was})`);
  else parts.push(now);
  if (changed.includes("depart")) parts.push(`depart ${filled(after.depart) ? after.depart.trim() : "time not set"}`);
  if (changed.includes("arrive")) parts.push(`arrive ${filled(after.arrive) ? after.arrive.trim() : "time not set"}`);
  if (changed.includes("moor")) parts.push(`mooring: ${filled(after.moor) ? after.moor.trim() : "not set"}`);
  return { title: `Day ${n} changed`, body: parts.join(". ").slice(0, 160), tab: "plan" };
}

// YYYY-MM-DD on the boat's clock.
function localDate(now, tz = TZ) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
const dayMs = 864e5;
const toUtc = (ymd) => Date.parse(ymd + "T00:00:00Z");
function addDays(ymd, n) { return new Date(toUtc(ymd) + n * dayMs).toISOString().slice(0, 10); }

// The evening-before reminder: which plan day is "tomorrow", if any.
function tomorrowsDay(now) {
  const tomorrow = addDays(localDate(now), 1);
  const n = Math.round((toUtc(tomorrow) - toUtc(TRIP_START)) / dayMs) + 1;
  return n >= 1 && n <= TRIP_DAYS ? { n, date: tomorrow, id: "day-" + n } : null;
}

// Only built from what is actually filled in. A day with no route yet gets NO reminder, never a guess.
function reminderMessage(n, day) {
  if (!routeSet(day)) return null;
  const parts = [`${day.from.trim()} → ${day.to.trim()}`];
  if (filled(day.depart)) parts.push(`depart ${day.depart.trim()}`);
  if (filled(day.arrive)) parts.push(`arrive ${day.arrive.trim()}`);
  if (filled(day.moor)) parts.push(`mooring: ${day.moor.trim()}`);
  return { title: `Tomorrow · Day ${n}`, body: parts.join(" · ").slice(0, 160), tab: "plan" };
}

// An organizer message: 1-140 characters, sent as typed.
function announcementMessage(a) {
  const text = String((a && a.text) || "").trim();
  if (!text || text.length > 140) return { ok: false };
  const first = norm(String((a && a.by) || "").split(" ")[0]);
  const who = first ? first.charAt(0).toUpperCase() + first.slice(1, 20) : "";
  return { ok: true, title: who ? `Message from ${who}` : "Crew message", body: text };
}

module.exports = { announcementMessage, TRIP_START, TRIP_DAYS, TZ, norm, routeSet, pickRecipients, exceptAuthor, planChangeMessage, localDate, addDays, tomorrowsDay, reminderMessage, dayNumber };
