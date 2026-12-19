// Tests for the events and pools domain. Open tests/plans.html through the dev server.
import { bestSlots, evaluateSlot, windowCells, WINDOWS, cellKey, dateRange } from '../src/domain/slots.js';
import { splitEqual, checkCustom } from '../src/domain/split.js';
import { feeFor, memberFee, newPool, poolCount, poolPhase, cutoffOf, habitualDrops, economics, nextTier, joinFee } from '../src/domain/pool.js';
import { generateHistory, analyse } from '../src/domain/learn.js';
import { formatFor, estimateDineout, quorum, newEvent, EVENT_DEFAULTS, coveredAmount, amountHostsOwe } from '../src/domain/event.js';
import { PLACES } from '../src/data/dineout.js';
import { planPoolNudges, examWithin, planWatchNudges } from '../src/domain/poolNudges.js';

const results = [];
const test = (name, fn) => { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); } };
const eq = (a, b, msg = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const ok = (v, msg) => { if (!v) throw new Error(msg ?? 'expected truthy'); };

const dates = dateRange('2026-12-21', 3); // Mon-Wed
const dinner = WINDOWS.find((w) => w.id === 'dinner');
const reply = (id, name, days, curfew = null) => ({ id, name, curfew, cells: days.flatMap((d) => windowCells(d, dinner)) });

// slots
test('slots: the day most people share wins', () => {
  const replies = [reply('a', 'A', [dates[0], dates[1]]), reply('b', 'B', [dates[1]]), reply('c', 'C', [dates[1], dates[2]])];
  const s = bestSlots({ dates, replies, hostIds: [], preference: 'dinner' });
  eq(s[0].date, dates[1]); eq(s[0].attendeeIds.length, 3);
});
test('slots: a host who replied must be free', () => {
  const replies = [reply('h', 'H', [dates[2]]), reply('a', 'A', [dates[0], dates[1]]), reply('b', 'B', [dates[0], dates[1]])];
  const s = bestSlots({ dates, replies, hostIds: ['h'] });
  ok(s.every((x) => x.date === dates[2]), 'only the host day');
});
test('slots: an early curfew rules a late slot out for that person', () => {
  const replies = [reply('a', 'A', [dates[0]], '19:30'), reply('b', 'B', [dates[0]])];
  const s = bestSlots({ dates, replies, hostIds: [], durationHours: 2, preference: 'dinner' });
  ok(s.length > 0 && !s[0].attendeeIds.includes('a'), 'A cannot make a 6-8 pm plan with a 7:30 gate');
  eq(s[0].missing[0].reason, 'curfew');
});
test('slots: nobody free gives no slots', () => eq(bestSlots({ dates, replies: [{ id: 'a', name: 'A', cells: [], curfew: null }], hostIds: [] }), []));
test('slots: nothing before the earliest time', () => {
  const r = [reply('a', 'A', [dates[0]])];
  const s = bestSlots({ dates, replies: r, hostIds: [], earliest: { date: dates[0], minute: 19 * 60 }, durationHours: 2 });
  ok(s.every((x) => x.start >= 19), 'starts at or after 7 pm');
});

// split
test('split: equal split keeps every rupee', () => { eq(splitEqual(100, ['a', 'b', 'c']), { a: 34, b: 33, c: 33 }); eq(Object.values(splitEqual(1001, ['a', 'b', 'c', 'd'])).reduce((x, y) => x + y), 1001); });
test('split: custom must add up', () => { eq(checkCustom(300, { a: 100, b: 150 }).ok, false); eq(checkCustom(300, { a: 100, b: 200 }).ok, true); });

// pool
test('pool: fee is max(5, 35/n)', () => { eq(feeFor(1), 35); eq(feeFor(2), 18); eq(feeFor(7), 5); eq(feeFor(20), 5); });
test('pool: a member never pays more than the fee they saw', () => {
  const p = newPool({ id: 'x', dropMin: 1200 });
  const m = { id: 'u', lockedFee: 9, itemsTotal: 100 };
  p.members.push(m, { id: 'v', lockedFee: 9 }); // count 2 -> current 18
  eq(memberFee(p, m, -1000) <= 9, true);
});
test('pool: fee drops when more join', () => {
  const p = newPool({ id: 'x', dropMin: 1200, eventId: 'e' });
  const m = { id: 'u', lockedFee: 35, itemsTotal: 100 };
  p.members.push(m);
  eq(memberFee(p, m, -1000), 35);
  for (let i = 0; i < 6; i += 1) p.members.push({ id: `o${i}`, lockedFee: 35 });
  eq(memberFee(p, m, -1000), 5);
});
test('pool: phases follow the cutoff and drop', () => {
  const p = newPool({ id: 'x', dropMin: 1200 });
  eq(poolPhase(p, cutoffOf(1200) - 1), 'open'); eq(poolPhase(p, cutoffOf(1200)), 'locked'); eq(poolPhase(p, 1200), 'arrived'); eq(poolPhase(p, 1300), 'closed');
});
test('pool: drops respect curfew', () => {
  const drops = habitualDrops({ curfew: '20:00', mealTimes: { lunch: '12:30', dinner: '19:30' } });
  ok(drops.every((d) => d.dropMin <= 20 * 60 - 10), 'no drop after curfew minus 10');
});
test('pool: Swiggy covers the gap when fees fall below trip cost', () => {
  const p = newPool({ id: 'x', dropMin: 1200, eventId: 'e' });
  for (let i = 0; i < 3; i += 1) p.members.push({ id: `m${i}`, lockedFee: 35, itemsTotal: 100 });
  const e = economics(p, -1000);
  eq(e.count, 3); ok(e.collected <= e.cost + 3, 'no big gap'); eq(poolCount(p, -1000), 3);
});

// learn
test('learn: weak days are found and quiet days are not', () => {
  const end = '2026-12-19';
  const a = analyse(generateHistory({ endIso: end, weeks: 6 }), { endIso: end, weeks: 4 });
  const weak = a.rows.filter((r) => r.weak).map((r) => `${r.day}-${r.meal}`).sort();
  eq(weak, ['mon-dinner', 'sun-lunch', 'thu-dinner']);
});
test('learn: too few orders stay hidden', () => {
  const a = analyse([], { endIso: '2026-12-19', weeks: 4, live: [{ date: '2026-12-14', meal: 'dinner', reason: 'bad' }] });
  ok(a.rows.every((r) => r.hidden && !r.weak));
});
test('nudges: a weak day produces a pool alert, an off switch produces none', () => {
  const hostel = { name: 'H', curfew: '22:00', mealTimes: { lunch: '12:30', dinner: '19:30' } };
  const end = '2026-12-24';
  const analysis = analyse(generateHistory({ endIso: end, weeks: 6 }), { endIso: end, weeks: 4 });
  const on = planPoolNudges({ dateIso: end, day: 'thu', hostel, analysis, prefs: { patterns: true }, enabled: true });
  ok(on.length >= 1 && on[0].action.route.startsWith('pool/'));
  eq(planPoolNudges({ dateIso: end, day: 'thu', hostel, analysis, prefs: { patterns: true }, enabled: false }), []);
  eq(planPoolNudges({ dateIso: end, day: 'tue', hostel, analysis, prefs: { patterns: true }, enabled: true }), []);
});
test('exam: only within 36 hours', () => {
  const now = new Date(2026, 11, 20, 20, 0);
  ok(examWithin([{ name: 'X', date: '2026-12-21', time: '09:00' }], now));
  eq(examWithin([{ name: 'X', date: '2026-12-25', time: '09:00' }], now), null);
});

// event
test('event: short free window means order in, long means dine out', () => {
  const ev = newEvent({ id: 'e', occasion: 'justus', title: 't', host: { id: 'h', name: 'H' }, startDate: '2026-12-21', days: 3, settings: EVENT_DEFAULTS, nowIso: '2026-12-19T10:00:00Z' });
  eq(formatFor(ev, { windowHours: 2 }), 'orderin'); eq(formatFor(ev, { windowHours: 4 }), 'dineout');
});
test('event: quorum is at least 3 and about 60%', () => {
  const ev = { cohosts: [], hostId: 'h', slot: { attendeeIds: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] } };
  eq(quorum(ev), 6);
  eq(quorum({ cohosts: [], hostId: 'h', slot: { attendeeIds: ['a'] } }), 3);
});
test('event: dine-out estimate uses cover charge for prepaid packs', () => {
  const p = PLACES[0];
  eq(estimateDineout(p, 4, 'pack').total, 229 * 4);
  eq(estimateDineout(p, 4, 'free').perHead, 200);
});

// cover rules (the host can change them any time)
const mkEv = (cover) => ({ ...newEvent({ id: 'c', occasion: 'justus', title: 't', host: { id: 'h', name: 'H' }, startDate: '2026-12-21', days: 3, settings: EVENT_DEFAULTS, nowIso: '2026-12-19T10:00:00Z' }), cover, format: 'orderin' });
test('cover: own pays nothing, cap limits, all covers everything', () => {
  eq(coveredAmount(mkEv({ mode: 'own', cap: 250 }), 400), 0);
  eq(coveredAmount(mkEv({ mode: 'cap', cap: 250 }), 400), 250);
  eq(coveredAmount(mkEv({ mode: 'cap', cap: 250 }), 120), 120);
  eq(coveredAmount(mkEv({ mode: 'all', cap: 250 }), 400), 400);
});
test('cover: hosts owe follows the rule, changed later, and a group order counts in full', () => {
  const pool = { members: [{ id: 'f1', itemsTotal: 400 }, { id: 'f2', itemsTotal: 100 }, { id: 'h', itemsTotal: 80 }, { id: 'h', group: true, itemsTotal: 200 }] };
  eq(amountHostsOwe(mkEv({ mode: 'own', cap: 0 }), pool), 280);
  eq(amountHostsOwe(mkEv({ mode: 'cap', cap: 250 }), pool), 250 + 100 + 80 + 200);
  eq(amountHostsOwe(mkEv({ mode: 'all', cap: 0 }), pool), 780);
});
test('slots: a host-chosen time reports who can come', () => {
  const replies = [reply('a', 'A', ['2026-12-21']), reply('b', 'B', ['2026-12-22'])];
  const s = evaluateSlot({ date: '2026-12-21', start: 18, durationHours: 2, replies, hostIds: ['h'] });
  eq(s.attendeeIds, ['a']); eq(s.missing.map((m) => m.id), ['b']); ok(s.custom);
});
test('pool: next tier tells how many more students lower the fee', () => {
  eq(nextTier(1), { more: 1, fee: 18 });
  ok(nextTier(30) === null);
});
test('pool: an order-now event pool is always open and has a fixed fee', () => {
  const p = newPool({ id: 'evt-x', dropMin: 1200, eventId: 'x', instant: true });
  eq(poolPhase(p, 5000), 'open'); eq(joinFee(p, 5), 35);
  eq(memberFee(p, { lockedFee: 35 }, 5000), 35);
});

test('alerts: a batch watch fires once the count reaches the number', () => {
  const id = 'auto-2026-12-21-1160';
  const state = { events: {}, pools: {}, watches: { [id]: { threshold: 6 } } };
  const early = new Date('2026-12-21T08:00:00');
  eq(planWatchNudges({ state, now: early }).length, 0);
  state.pools[id] = { ...newPool({ id, dropMin: 1160 }), bonus: 20 };
  const got = planWatchNudges({ state, now: early });
  eq(got.length, 1); ok(got[0].id.startsWith('watch:'));
  eq(planWatchNudges({ state: { ...state, watches: {} }, now: early }).length, 0);
});

const failed = results.filter((r) => !r.ok);
document.getElementById('summary').textContent = `${results.length - failed.length}/${results.length} passed`;
document.getElementById('summary').className = failed.length ? 'fail' : 'pass';
document.getElementById('results').replaceChildren(...results.map((r) => {
  const div = document.createElement('div');
  div.className = r.ok ? 'pass' : 'fail';
  div.textContent = `${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ` — ${r.error}`}`;
  return div;
}));
window.__TEST_RESULT__ = { total: results.length, failed };
