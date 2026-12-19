// Learns which mess days are weak from order patterns, with no menu upload.
// A weak day shows as a repeated spike in orders from one hostel at the same
// weekday and meal. Hidden until at least `minOrders` orders back it.
import { mulberry32 } from './rng.js';
import { addDays, parseIso } from './slots.js';
import { DAYS } from './time.js';

const MEALS = ['lunch', 'dinner'];
export const dayOf = (iso) => DAYS[(parseIso(iso).getDay() + 6) % 7];

// Demo history for one hostel: Thursday and Monday dinners and Sunday lunch are weak.
export function generateHistory({ endIso, weeks = 6, seed = 11 }) {
  const rng = mulberry32(seed);
  const out = [];
  for (let i = weeks * 7; i >= 1; i -= 1) {
    const date = addDays(endIso, -i);
    const day = dayOf(date);
    for (const meal of MEALS) {
      const weak = (meal === 'dinner' && (day === 'thu' || day === 'mon')) || (meal === 'lunch' && day === 'sun');
      const orders = Math.max(1, Math.round((weak ? 16 : 5) + (rng() - 0.5) * 6));
      const bad = Math.round(orders * (weak ? 0.62 : 0.14));
      const late = Math.round(orders * (weak ? 0.08 : 0.2));
      const craving = Math.round(orders * (weak ? 0.15 : 0.4));
      out.push({ date, day, meal, orders, reasons: { bad, craving, late, other: Math.max(0, orders - bad - late - craving) } });
    }
  }
  return out;
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

// live: [{ date, meal, reason }] real orders recorded in the app
export function analyse(history, { endIso, weeks = 4, minOrders = 10, live = [] } = {}) {
  const from = addDays(endIso, -weeks * 7);
  const byDate = new Map();
  const add = (date, meal, orders, reasons) => {
    if (date < from || date >= endIso) return;
    const key = `${date}|${meal}`;
    const cur = byDate.get(key) ?? { date, day: dayOf(date), meal, orders: 0, reasons: { bad: 0, craving: 0, late: 0, other: 0 } };
    cur.orders += orders;
    for (const k of Object.keys(cur.reasons)) cur.reasons[k] += reasons[k] ?? 0;
    byDate.set(key, cur);
  };
  history.forEach((e) => add(e.date, e.meal, e.orders, e.reasons));
  live.forEach((e) => add(e.date, e.meal, 1, { [e.reason in { bad: 1, craving: 1, late: 1 } ? e.reason : 'other']: 1 }));

  const slots = new Map();
  for (const e of byDate.values()) {
    const key = `${e.day}|${e.meal}`;
    const s = slots.get(key) ?? { day: e.day, meal: e.meal, entries: [] };
    s.entries.push(e);
    slots.set(key, s);
  }
  const avgs = [...slots.values()].map((s) => s.entries.reduce((a, e) => a + e.orders, 0) / s.entries.length);
  const typical = Math.max(1, median(avgs));

  const rows = [...slots.values()].map((s) => {
    const total = s.entries.reduce((a, e) => a + e.orders, 0);
    const avg = total / s.entries.length;
    const above = s.entries.filter((e) => e.orders >= 1.5 * typical).length;
    const bad = s.entries.reduce((a, e) => a + e.reasons.bad, 0);
    return {
      day: s.day, meal: s.meal, total, avg: Math.round(avg * 10) / 10,
      weeks: s.entries.length, weeksAbove: above,
      badShare: total ? Math.round((bad / total) * 100) : 0,
      hidden: total < minOrders,
      weak: total >= minOrders && avg >= 1.6 * typical && above >= Math.max(1, s.entries.length - 1),
    };
  });
  const order = (d) => DAYS.indexOf(d);
  rows.sort((a, b) => order(a.day) - order(b.day) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));
  return { rows, typical: Math.round(typical * 10) / 10, weeks };
}

export const weakFor = (analysis, day, meal) => analysis.rows.find((r) => r.day === day && r.meal === meal && r.weak) ?? null;
