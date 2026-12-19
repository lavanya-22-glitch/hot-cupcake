// Works out a pool's details from its id. Habitual pools are "auto-<date>-<dropMinute>";
// an event's order-in pool is "evt-<eventId>". Nothing is stored until someone joins.
import { GATE, newPool } from './pool.js';
import { formatClock, minutesOfDay } from './time.js';
import { isoDate } from './slots.js';

export function poolSpec(state, id) {
  if (id.startsWith('evt-')) {
    const ev = state.events[id.slice(4)];
    if (!ev?.slot) return null;
    return { id, kind: 'event', eventId: ev.id, date: ev.slot.date, dropMin: ev.slot.start * 60, gateName: GATE.name, label: ev.title, instant: ev.delivery === 'now' };
  }
  const m = /^auto-(\d{4}-\d{2}-\d{2})-(\d+)$/.exec(id);
  if (!m) return null;
  const dropMin = Number(m[2]);
  return { id, kind: 'auto', date: m[1], dropMin, gateName: GATE.name, label: `${formatClock(dropMin)} batch` };
}

export const getPool = (state, spec) => {
  const p = state.pools[spec.id];
  return p ? { ...p, instant: Boolean(spec.instant) } : newPool(spec); // the host can switch an event to order-now any time
};

// A pool on a future day is fully open; one on a past day is closed.
export function nowMinFor(spec, now) {
  const today = isoDate(now);
  if (spec.date > today) return -100000;
  if (spec.date < today) return 100000;
  return minutesOfDay(now);
}
