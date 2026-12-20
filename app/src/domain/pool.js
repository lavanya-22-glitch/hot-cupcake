// Pooled gate deliveries. Orders keep separate carts and payments; only the
// dispatch is shared. The fee a member sees on joining can only go down.
import { batchFeePerOrder, BATCH_TRIP_FEE } from './delivery.js';
import { toMinutes, formatClock } from './time.js';
import { hashStr } from './rng.js';

export const POOL = {
  MIN_SIZE: 4,
  CUTOFF_BEFORE_DROP: 25,
  MAX_PER_RIDER: 12,
  OPEN_BEFORE_CUTOFF: 120,
  ARRIVE_WINDOW: 15,
  TRIP_COST: BATCH_TRIP_FEE,
};
export const GATE = { id: 'gate-main', name: 'Main gate' };

export const feeFor = (count) => batchFeePerOrder(Math.max(1, count));
// Fee a new member locks in: the shared-trip fee, or the standard fee for an order-now pool.
export const joinFee = (pool, count) => (pool.instant ? BATCH_TRIP_FEE : feeFor(count + 1));
// How many more students bring the fee down, and to what.
export function nextTier(count) {
  const now = feeFor(count);
  for (let n = count + 1; n <= count + 20; n += 1) if (feeFor(n) < now) return { more: n - count, fee: feeFor(n) };
  return null;
}
export const cutoffOf = (dropMin) => dropMin - POOL.CUTOFF_BEFORE_DROP;
export const openOf = (dropMin) => cutoffOf(dropMin) - POOL.OPEN_BEFORE_CUTOFF;
export const tripsFor = (count) => Math.max(1, Math.ceil(count / POOL.MAX_PER_RIDER));

export function newPool(spec) {
  return {
    id: spec.id, dropMin: spec.dropMin, gateName: spec.gateName ?? GATE.name,
    eventId: spec.eventId ?? null,
    instant: Boolean(spec.instant),
    minSize: spec.eventId ? 1 : POOL.MIN_SIZE,
    members: [], hungry: [], bonus: 0, resolved: null,
  };
}

// Demo students already in a habitual pool. Event pools have none: only invited friends.
export function demoOthers(pool, nowMin) {
  if (pool.eventId) return 0;
  const open = openOf(pool.dropMin);
  const cutoff = cutoffOf(pool.dropMin);
  const t = Math.min(1, Math.max(0, (Math.min(nowMin, cutoff) - open) / (cutoff - open)));
  const seed = hashStr(pool.id);
  const base = 1 + (seed % 3);
  const grow = Math.round(t * (3 + ((seed >> 3) % 4)));
  return Math.max(0, base + grow + (pool.bonus ?? 0));
}

export const poolCount = (pool, nowMin) => pool.members.length + demoOthers(pool, nowMin);

export function poolPhase(pool, nowMin) {
  if (pool.instant) return 'open'; // order-now event pools have no cutoff
  if (nowMin < cutoffOf(pool.dropMin)) return 'open';
  if (nowMin < pool.dropMin) return 'locked';
  if (nowMin < pool.dropMin + POOL.ARRIVE_WINDOW) return 'arrived';
  return 'closed';
}

export const isUnderfilled = (pool, nowMin) =>
  poolPhase(pool, nowMin) !== 'open' && poolCount(pool, nowMin) < pool.minSize && !pool.resolved;

// A member never pays more than the fee they saw when they joined.
export function memberFee(pool, member, nowMin) {
  if (pool.instant) return member.lockedFee;
  const current = feeFor(poolCount(pool, nowMin));
  const guaranteed = pool.resolved === 'guarantee' ? feeFor(pool.minSize) : Infinity;
  return Math.min(member.lockedFee, current, guaranteed);
}

// What the guarantee costs Swiggy, for the ops view.
export function economics(pool, nowMin) {
  const count = poolCount(pool, nowMin);
  const others = demoOthers(pool, nowMin);
  const current = feeFor(count);
  const memberFees = pool.members.map((m) => memberFee(pool, m, nowMin));
  const collected = memberFees.reduce((a, b) => a + b, 0) + others * current;
  const cost = tripsFor(count) * POOL.TRIP_COST;
  const absorbedByGuarantee = pool.members.reduce((s, m) => s + Math.max(0, current - m.lockedFee), 0);
  return { count, current, collected, cost, gap: Math.max(0, cost - collected), absorbedByGuarantee, trips: tripsFor(count) };
}

// Habitual drop times for a hostel: lunch and dinner before the mess opens,
// plus two evening drops. Anything after the hostel curfew is not offered.
export function habitualDrops(hostel) {
  const limit = hostel.curfew ? toMinutes(hostel.curfew) - 10 : 24 * 60;
  const meal = (key, label) => ({ label, dropMin: toMinutes(hostel.mealTimes[key]) - 10, kind: key });
  return [meal('lunch', 'Lunch'), meal('dinner', 'Dinner'),
    { label: 'Late evening', dropMin: 21 * 60 + 30, kind: 'evening' },
    { label: 'Night', dropMin: 22 * 60 + 45, kind: 'night' }]
    .filter((d) => d.dropMin <= limit)
    .sort((a, b) => a.dropMin - b.dropMin);
}

export const autoPoolId = (dateIso, dropMin) => `auto-${dateIso}-${dropMin}`;
export const dropLabel = (dropMin) => formatClock(dropMin);
export const mealOfDrop = (dropMin) => (dropMin < 15 * 60 ? 'lunch' : 'dinner');

// The fee ladder shown on a pool page: every size where the fee steps down (7+ is the ₹5 floor).
export const feeLadder = () => [2, 3, 4, 5, 6, 7].map((n) => ({ n, fee: feeFor(n) }));
