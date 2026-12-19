// Nudges for pools: a weak-mess alert learned from orders, and the exam-week night kit.
// Pure: given the day, hostel, learned analysis and exams, returns nudges to fire.
import { toMinutes, formatClock } from './time.js';
import { habitualDrops, autoPoolId, cutoffOf, mealOfDrop, feeFor, demoOthers, newPool } from './pool.js';
import { parseIso } from './slots.js';

const DAY_NAMES = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export function planPoolNudges({ dateIso, day, hostel, analysis, prefs, enabled, pools = {} }) {
  if (!enabled || !prefs?.patterns) return [];
  const out = [];
  for (const drop of habitualDrops(hostel)) {
    if (drop.kind !== 'lunch' && drop.kind !== 'dinner') continue;
    const row = analysis.rows.find((r) => r.day === day && r.meal === drop.kind && r.weak);
    if (!row) continue;
    const id = autoPoolId(dateIso, drop.dropMin);
    const pool = pools[id] ?? newPool({ id, dropMin: drop.dropMin });
    const cutoff = cutoffOf(drop.dropMin);
    const joined = pool.members.length + demoOthers(pool, cutoff - 60);
    out.push({
      id: `${dateIso}:pool:${drop.kind}`,
      type: 'pool', fireAt: cutoff - 60, expiresAt: cutoff,
      title: `${DAY_NAMES[day]} ${drop.kind} looks weak near ${hostel.name}`,
      body: `Orders from your hostel spiked in ${row.weeksAbove} of the last ${row.weeks} ${DAY_NAMES[day]} ${drop.kind}s. The ${formatClock(drop.dropMin)} pool at the main gate has about ${joined} students; the fee is ₹${feeFor(joined + 1)} instead of ₹35. (Demo order history.)`,
      action: { route: `pool/${id}`, label: 'Open the pool' },
    });
  }
  return out;
}

// An exam within the next 36 hours: offer a night kit that lands before curfew.
export function examWithin(exams, nowDate, hours = 36) {
  const nowMs = nowDate.getTime();
  for (const x of exams ?? []) {
    if (!x.date) continue;
    const start = parseIso(x.date);
    const [hh, mm] = (x.time || '09:00').split(':').map(Number);
    start.setHours(hh, mm, 0, 0);
    const dt = start.getTime() - nowMs;
    if (dt > 0 && dt <= hours * 3_600_000) return { ...x, at: start };
  }
  return null;
}

export function planKitNudges({ dateIso, hostel, exams, nowDate, enabled }) {
  if (!enabled) return [];
  const exam = examWithin(exams, nowDate);
  if (!exam) return [];
  const evening = habitualDrops(hostel).filter((d) => d.dropMin >= 18 * 60);
  const drop = evening[evening.length - 1];
  if (!drop) return [];
  const id = autoPoolId(dateIso, drop.dropMin);
  const cutoff = cutoffOf(drop.dropMin);
  return [{
    id: `${dateIso}:kit`, type: 'kit', fireAt: cutoff - 90, expiresAt: cutoff,
    title: `${exam.name} exam tomorrow: night kit before curfew`,
    body: `Studying late? A snack kit (noodles, chai, peanuts, fruit, water) can land at the main gate by ${formatClock(drop.dropMin)}, well before your hostel closes. Order by ${formatClock(cutoff)}.`,
    action: { route: `pool/${id}/join/kit`, label: 'See the night kit' },
  }];
}

export const NIGHT_KIT = {
  id: 'kit', name: 'Night kit · Instamart (sample)', cuisine: 'Exam-night snacks', eta: 20, distanceKm: 0.5,
  hue: 250, emoji: '🌙', rating: 4.3,
  menu: [
    { id: 'kit-noodles', name: 'Cup noodles × 3', price: 105, veg: true },
    { id: 'kit-chai', name: 'Chai sachets × 6', price: 60, veg: true },
    { id: 'kit-nuts', name: 'Roasted peanuts and chana', price: 70, veg: true },
    { id: 'kit-banana', name: 'Bananas × 4', price: 40, veg: true },
    { id: 'kit-glucose', name: 'Glucose biscuits × 2', price: 30, veg: true },
    { id: 'kit-water', name: 'Water 2 L', price: 35, veg: true },
  ],
};
export { mealOfDrop, toMinutes };
