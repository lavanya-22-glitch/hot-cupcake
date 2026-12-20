// Finds the best times for a group. Availability is stored as hour cells,
// "YYYY-MM-DD@H" meaning free from H:00 to H+1:00. Pure functions only.
import { toMinutes } from './time.js';

export const FIRST_HOUR = 9;
export const LAST_HOUR = 22; // exclusive: the last cell is 21:00-22:00

export const WINDOWS = [
  { id: 'morning', label: 'Morning', from: 9, to: 12 },
  { id: 'lunch', label: 'Lunch', from: 12, to: 15 },
  { id: 'evening', label: 'Evening', from: 15, to: 18 },
  { id: 'dinner', label: 'Dinner', from: 18, to: 22 },
];

// Hours at which a slot is said to "match" a lunch or dinner preference.
export const PREFS = { any: null, lunch: { from: 12, to: 13 }, dinner: { from: 18, to: 20 } };

const range = (a, b) => Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
const pad2 = (n) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const isoDate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const parseIso = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (iso, n) => { const d = parseIso(iso); d.setDate(d.getDate() + n); return isoDate(d); };
export const dateRange = (startIso, days) => Array.from({ length: days }, (_, i) => addDays(startIso, i));
export const isWeekend = (iso) => [0, 6].includes(parseIso(iso).getDay());
export const dayLabel = (iso) => { const d = parseIso(iso); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };

const h12 = (h) => h % 12 || 12;
const ampm = (h) => (h % 24 >= 12 ? 'PM' : 'AM');
export const hourLabel = (h) => `${h12(h)} ${ampm(h)}`;
export const rangeLabel = (s, e) => (ampm(s) === ampm(e)
  ? `${h12(s)}–${h12(e)} ${ampm(e)}` : `${h12(s)} ${ampm(s)}–${h12(e)} ${ampm(e)}`);

export const cellKey = (date, hour) => `${date}@${hour}`;
export const windowCells = (date, w) => range(w.from, w.to).map((h) => cellKey(date, h));
export const hoursOfDay = () => range(FIRST_HOUR, LAST_HOUR);

export function slotLabel(slot) {
  return `${dayLabel(slot.date)} · ${rangeLabel(slot.start, slot.end)}`;
}

// How many hours around `start` everyone in `people` stays free (ignores curfew).
function freeWindowHours(date, start, durationHours, people) {
  if (!people.length) return durationHours;
  const everyoneFree = (h) => people.every((p) => p.free.has(cellKey(date, h)));
  let from = start;
  let to = start + durationHours;
  while (from - 1 >= FIRST_HOUR && everyoneFree(from - 1)) from -= 1;
  while (to < LAST_HOUR && everyoneFree(to)) to += 1;
  return to - from;
}

/**
 * bestSlots: the top few times where most people can come.
 *  - replies: [{ id, name, cells: string[], curfew: 'HH:MM'|null }]
 *  - hostIds: hosts are always counted; a host who replied must be free
 *  - earliest: { date, minute } nothing may start before this
 *  - returnBufferMin: minutes after the end needed to be back before curfew
 */
export function bestSlots({
  dates, durationHours = 2, preference = 'any', replies, hostIds = [],
  returnBufferMin = 30, earliest = null, limit = 3,
}) {
  const people = replies.map((r) => ({ ...r, free: new Set(r.cells) }));
  const hostReplies = people.filter((p) => hostIds.includes(p.id));
  const guests = people.filter((p) => !hostIds.includes(p.id));
  const pref = PREFS[preference] ?? null;
  const all = [];

  dates.forEach((date, di) => {
    for (let s = FIRST_HOUR; s + durationHours <= LAST_HOUR; s += 1) {
      if (earliest && (date < earliest.date || (date === earliest.date && s * 60 < earliest.minute))) continue;
      const cells = range(0, durationHours).map((i) => cellKey(date, s + i));
      if (hostReplies.some((p) => !cells.every((c) => p.free.has(c)))) continue;

      const attendees = [];
      const missing = [];
      for (const g of guests) {
        if (!cells.every((c) => g.free.has(c))) { missing.push({ id: g.id, name: g.name, reason: 'busy' }); continue; }
        if (g.curfew && (s + durationHours) * 60 + returnBufferMin > toMinutes(g.curfew)) {
          missing.push({ id: g.id, name: g.name, reason: 'curfew' });
          continue;
        }
        attendees.push(g);
      }
      const bonus = pref && s >= pref.from && s <= pref.to ? 15 : 0;
      all.push({
        date, start: s, end: s + durationHours,
        attendeeIds: attendees.map((a) => a.id),
        attendeeNames: attendees.map((a) => a.name),
        missing,
        windowHours: freeWindowHours(date, s, durationHours, attendees),
        score: attendees.length * 100 + bonus + (isWeekend(date) ? 1 : 0) - di * 0.1 - s * 0.001,
      });
    }
  });

  const bestPerDate = new Map();
  for (const slot of all) {
    const cur = bestPerDate.get(slot.date);
    if (!cur || slot.score > cur.score) bestPerDate.set(slot.date, slot);
  }
  const picks = [...bestPerDate.values()].filter((s) => s.attendeeIds.length > 0).sort((a, b) => b.score - a.score);
  if (picks.length < limit) {
    const spare = all
      .filter((s) => s.attendeeIds.length > 0 && !picks.includes(s))
      .sort((a, b) => b.score - a.score);
    for (const s of spare) {
      if (picks.length >= limit) break;
      if (picks.every((p) => p.date !== s.date || Math.abs(p.start - s.start) >= durationHours)) picks.push(s);
    }
    picks.sort((a, b) => b.score - a.score);
  }
  return picks.slice(0, limit);
}

/**
 * evaluateSlot: who can make a time the host chose themselves.
 * Same shape as a suggested slot, plus `custom: true`.
 */
export function evaluateSlot({ date, start, durationHours = 2, replies, hostIds = [], returnBufferMin = 30 }) {
  const people = replies.map((r) => ({ ...r, free: new Set(r.cells) }));
  const guests = people.filter((p) => !hostIds.includes(p.id));
  const cells = range(0, durationHours).map((i) => cellKey(date, start + i));
  const attendees = [];
  const missing = [];
  for (const g of guests) {
    if (!cells.every((c) => g.free.has(c))) { missing.push({ id: g.id, name: g.name, reason: 'busy' }); continue; }
    if (g.curfew && (start + durationHours) * 60 + returnBufferMin > toMinutes(g.curfew)) { missing.push({ id: g.id, name: g.name, reason: 'curfew' }); continue; }
    attendees.push(g);
  }
  return {
    date, start, end: start + durationHours, custom: true,
    attendeeIds: attendees.map((a) => a.id), attendeeNames: attendees.map((a) => a.name), missing,
    windowHours: freeWindowHours(date, start, durationHours, attendees), score: 0,
  };
}
