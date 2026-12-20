// Batch orders: shared deliveries to the gate. The list, one batch, the join flow,
// the "hungry" counter, the underfill choices, a Swiggy-side view and the insights page.
import { h, rupees } from '../dom.js';
import { icon } from '../icons.js';
import { photoEl, photo } from '../../data/images.js';
import { topBar, section, optChip, vegMark, note, avatarStack } from '../components.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import { advanceMinutes, setTimeOfDay } from '../../core/clock.js';
import { RESTAURANTS } from '../../data/mockCatalog.js';
import { NIGHT_KIT } from '../../domain/poolNudges.js';
import {
  POOL, GATE, feeFor, feeLadder, cutoffOf, poolCount, poolPhase, memberFee, economics,
  habitualDrops, autoPoolId, isUnderfilled, demoOthers, tripsFor, joinFee, nextTier, mealOfDrop, newPool,
} from '../../domain/pool.js';
import { coveredAmount, coverOf, coverText, hostIds, voteTally } from '../../domain/event.js';
import { poolSpec, getPool, nowMinFor } from '../../domain/poolSpec.js';
import { formatClock, minutesOfDay, toMinutes, dayKey, DAYS, DAY_LABELS, MEAL_LABELS } from '../../domain/time.js';
import { isoDate, addDays } from '../../domain/slots.js';
import { generateHistory, analyse } from '../../domain/learn.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
// origin: the page the join flow started from, so placing the order can step back to it
// instead of leaving the menu pages in the back history.
// stage: menu -> pay (review and choose how to pay) -> done (order placed). Payment is simulated.
const emptyCart = () => ({ poolId: null, rid: null, items: {}, group: false, origin: null, viaList: false, stage: 'menu', pay: 'upi', placed: null });
let joinCart = emptyCart();
const startJoin = (poolId, group) => { joinCart = { ...emptyCart(), poolId, group, origin: location.hash }; navigate(`pool/${poolId}/join`); };
// The host builds one common order for everyone (order-in events).
export function startGroupOrder(poolId) { startJoin(poolId, true); }
let choosingTime = false; // the "start a batch for another time" chooser is open
const thumb = (url, cls) => {
  const box = h('div', { class: cls });
  if (url) { const img = h('img', { src: url, alt: '', loading: 'lazy' }); img.addEventListener('error', () => img.remove()); box.append(img); }
  return box;
};
// The night kit: live Instamart items when the proxy can reach them, else the sample kit.
function nightKit(ctx) {
  const live = ctx.cache.nightKit;
  if (!live) return NIGHT_KIT;
  return { ...NIGHT_KIT, name: 'Night kit · Instamart', cuisine: 'Live from Instamart', menu: live.menu, live: true, addressNote: live.note };
}
const phaseLabel = (p) => ({ open: 'Open', locked: 'Locked in', arrived: 'At the gate', closed: 'Closed' }[p]);
const clockParts = (min) => { const [t, ap] = formatClock(min).split(' '); return [t, ap]; };

// ---------- Batch orders tab ----------
export function renderPools(ctx) {
  const today = isoDate(ctx.now);
  const tomorrow = addDays(today, 1);
  const drops = habitualDrops(ctx.hostel).map((d) => ({ ...d, date: today }));
  // Batches students started for other times stay listed once someone is in or watching.
  const habitual = new Set(drops.map((d) => autoPoolId(today, d.dropMin)));
  for (const p of Object.values(ctx.state.pools)) {
    const spec = poolSpec(ctx.state, p.id);
    if (!spec || spec.kind !== 'auto' || habitual.has(p.id) || spec.date < today) continue;
    if (!p.members.some((m) => m.id === ctx.me.id) && !ctx.state.watches?.[p.id]) continue;
    drops.push({ label: spec.date === today ? 'Extra' : spec.date === tomorrow ? 'Tomorrow\'s' : spec.date, dropMin: spec.dropMin, kind: 'extra', date: spec.date });
  }
  drops.sort((a, b) => a.date.localeCompare(b.date) || a.dropMin - b.dropMin);
  const analysis = meterFor(ctx);
  const day = dayKey(ctx.now);
  const cards = drops.map((d) => {
    const spec = poolSpec(ctx.state, autoPoolId(d.date, d.dropMin));
    const pool = getPool(ctx.state, spec);
    const nowMin = nowMinFor(spec, ctx.now);
    const phase = poolPhase(pool, nowMin);
    const count = poolCount(pool, nowMin);
    const mine = pool.members.some((m) => m.id === ctx.me.id);
    const busy = d.date === today && (d.kind === 'lunch' || d.kind === 'dinner') && analysis.rows.some((r) => r.day === day && r.meal === d.kind && r.weak);
    return { d, spec, pool, phase, count, mine, busy };
  });
  const open = cards.filter((c) => c.phase === 'open');
  const rest = cards.filter((c) => c.phase !== 'open');

  const card = ({ d, spec, phase, count, mine, busy }) => {
    const [t, ap] = clockParts(d.dropMin);
    // Same numbers as the batch page: the fee you would pay if you joined now.
    const base = count + (mine ? 0 : 1);
    const nt = nextTier(base);
    return h('a', { class: `batch-card ${phase === 'open' ? '' : 'off'}`, href: `#/pool/${spec.id}` },
      h('div', { class: 'batch-top' },
        h('div', { class: 'pool-time' }, t, h('small', {}, ap)),
        h('div', { class: 'batch-title' }, h('div', { class: 't' }, `${d.label} batch`),
          h('div', { class: 'm' }, `${GATE.name} · order by ${formatClock(cutoffOf(d.dropMin))}`)),
        h('span', { class: `chip ${phase === 'open' ? 'ok' : ''}` }, mine ? 'You are in' : phaseLabel(phase))),
      h('div', { class: 'batch-who' },
        avatarStack(count, { max: 6, you: mine, size: 30 }),
        h('div', { class: 'batch-count' }, h('b', {}, count), count === 1 ? ' student in' : ' students in')),
      phase === 'open' ? h('div', { class: 'batch-fee' },
        h('div', {}, h('span', { class: 'fee' }, `₹${feeFor(base)}`), h('s', {}, `₹${POOL.TRIP_COST}`), mine ? ' delivery now' : ' delivery if you join'),
        nt ? h('div', { class: 'tier' }, icon('trendDown', 14), `${plural(nt.more, 'more student')} brings it to ₹${nt.fee}`) : h('div', { class: 'tier' }, 'Lowest fee reached')) : null,
      phase === 'open' ? h('div', { class: 'drop-bar' }, h('i', { style: { width: `${Math.min(100, (count / (POOL.MIN_SIZE * 2)) * 100)}%` } })) : null,
      ctx.state.watches?.[spec.id] ? h('div', { class: 'watch-tag' }, icon('bell', 13), `Alert at ${ctx.state.watches[spec.id].threshold} students`) : null,
      busy ? h('div', { class: 'mess-tag' }, icon('utensils', 13), `Mess day: your hostel usually orders more on ${DAY_LABELS[day]} ${d.kind}s`) : null);
  };

  return h('div', { class: 'screen pools fade-in' },
    topBar({ title: 'Batch orders' }),
    h('div', { class: 'pool-hero' },
      h('div', { class: 'eyebrow' }, icon('drop', 14), `${GATE.name} · riders stop outside your hostel`),
      h('div', { class: 'big' }, 'Order together, pay less'),
      h('div', { class: 'meta' }, 'Students at the same gate order for the same time. One rider takes the whole batch, so the more join, the lower everyone\'s delivery fee. The fee you see can only go down.')),
    h('div', { class: 'plans-wrap' },
      h('h2', { class: 'section-title', style: { margin: '22px 0 0' } }, 'Open now'),
      h('div', { class: 'batch-grid' }, open.map(card)),
      open.length === 0 ? h('p', { class: 'hint' }, 'No batch is open right now. Start one for a later time.') : null,
      rest.length ? h('h2', { class: 'section-title', style: { margin: '22px 0 0' } }, 'Closed for orders') : null,
      rest.length ? h('div', { class: 'batch-grid' }, rest.map(card)) : null,
      cards.length === 0 ? h('p', { class: 'hint' }, 'No batches left today before your hostel closes.') : null,
      startOwn(ctx, today, tomorrow),
      h('a', { class: 'pool-card', href: '#/meter', style: { marginTop: '18px' } },
        h('span', { class: 'menu-ic' }, icon('chart', 20)),
        h('div', {}, h('div', { class: 't' }, 'Batch insights'), h('div', { class: 'm' }, 'Which days your hostel orders more, learned from past orders.')),
        icon('chevronRight', 18)),
      h('a', { class: 'pool-card', href: '#/topup' },
        h('span', { class: 'menu-ic' }, icon('utensils', 20)),
        h('div', {}, h('div', { class: 't' }, 'Mess Top-Up'), h('div', { class: 'm' }, 'Mess plate missing fruit, veg, curd or protein? Add a small top-up to a batch.')),
        icon('chevronRight', 18)),
      h('a', { class: 'pool-card', href: `#/pool/${kitPoolId(ctx, today, tomorrow)}/join/kit` },
          h('span', { class: 'menu-ic' }, icon('moon', 20)),
          h('div', {}, h('div', { class: 't' }, 'Exam-week night kit'), h('div', { class: 'm' }, 'Maggi, chai, coffee and snacks from Instamart, on the last batch before the gates close.')),
          icon('chevronRight', 18)),
      h('p', { class: 'hint', style: { marginTop: '14px' } }, 'Prototype: other students shown here are demo data.')));
}

// Last drop before the gates close: today's if it still takes orders, else tomorrow's.
function kitPoolId(ctx, today, tomorrow) {
  const nowMin = minutesOfDay(ctx.now);
  const evening = habitualDrops(ctx.hostel).filter((d) => d.dropMin >= 18 * 60);
  const last = evening[evening.length - 1];
  if (!last) return autoPoolId(tomorrow, habitualDrops(ctx.hostel).pop()?.dropMin ?? 19 * 60);
  return autoPoolId(cutoffOf(last.dropMin) > nowMin ? today : tomorrow, last.dropMin);
}

// Half-hour drop times that still take orders and land before the hostel gate closes.
// Only offers times whose cutoff is at least 10 minutes away, so a new batch is never born closed.
function startOwn(ctx, today, tomorrow) {
  const nowMin = minutesOfDay(ctx.now);
  const limit = ctx.hostel.curfew ? toMinutes(ctx.hostel.curfew) - 10 : 24 * 60 - 30;
  const taken = new Set(habitualDrops(ctx.hostel).map((d) => d.dropMin));
  const slots = (from) => {
    const out = [];
    for (let m = Math.ceil(from / 30) * 30; m <= limit && out.length < 8; m += 30) if (!taken.has(m)) out.push(m);
    return out;
  };
  const todaySlots = slots(nowMin + POOL.CUTOFF_BEFORE_DROP + 10);
  const date = todaySlots.length ? today : tomorrow;
  const times = todaySlots.length ? todaySlots : slots(11 * 60);
  if (!choosingTime) {
    return h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn block', onclick: () => { choosingTime = true; ctx.rerender(); } }, icon('plus', 16), 'Start a batch for another time'));
  }
  return h('div', { class: 'section', style: { margin: '14px 0 0' } },
    h('div', { class: 'row-between' }, h('b', {}, date === today ? 'Pick a time today' : 'Nothing left today. Pick a time tomorrow'),
      h('button', { class: 'btn small ghost', onclick: () => { choosingTime = false; ctx.rerender(); } }, 'Close')),
    times.length
      ? h('div', { class: 'opt-row', style: { marginTop: '10px' } }, times.map((m) => optChip(formatClock(m), false, () => { choosingTime = false; navigate(`pool/${autoPoolId(date, m)}`); })))
      : h('p', { class: 'hint' }, 'No time is left before your hostel gate closes.'),
    h('p', { class: 'hint' }, `Orders close ${POOL.CUTOFF_BEFORE_DROP} minutes before the rider reaches ${GATE.name}.`));
}

// ---------- One batch ----------
export function renderPool(ctx) {
  const [id, step, rid] = ctx.route.params;
  const spec = poolSpec(ctx.state, id);
  if (!spec) return h('div', { class: 'screen' }, topBar({ title: 'Batch order', back: true }), h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Batch not found')));
  if (step === 'join') return renderJoin(ctx, spec, rid);

  const pool = getPool(ctx.state, spec);
  const nowMin = nowMinFor(spec, ctx.now);
  const phase = poolPhase(pool, nowMin);
  const count = poolCount(pool, nowMin);
  const me = pool.members.find((m) => m.id === ctx.me.id);
  const base = count + (me ? 0 : 1); // the batch size once you are in
  const fee = feeFor(base);
  const cutoff = cutoffOf(spec.dropMin);
  const under = isUnderfilled(pool, nowMin);
  const eco = economics(pool, nowMin);

  const nt = nextTier(base);
  const ladder = feeLadder();
  const event = spec.kind === 'event' ? ctx.state.events[spec.eventId] : null;
  const instant = Boolean(spec.instant);

  return h('div', { class: 'screen pool fade-in' },
    topBar({ title: spec.kind === 'event' ? (instant ? 'Order in for the event' : 'Event batch order') : 'Batch order', back: true }),
    h('div', { class: 'pool-hero' },
      h('div', { class: 'eyebrow' }, icon('pin', 14), instant ? `${spec.gateName} · order now` : `${spec.gateName} · batch ${formatClock(spec.dropMin)}`),
      h('div', { class: 'big' }, count, ' ', h('small', {}, instant ? (count === 1 ? 'order placed' : 'orders placed') : count === 1 ? 'student in' : 'students in')),
      avatarStack(count, { max: 10, you: Boolean(me), size: 34 }),
      h('div', { class: 'meta' }, instant ? `Ordering is open. Each order is delivered the normal way, ₹${POOL.TRIP_COST} delivery each.`
        : phase === 'open'
          ? `Orders close at ${formatClock(cutoff)}. Delivery is ₹${fee} each now, against ₹${POOL.TRIP_COST} for a normal delivery.`
          : `${phaseLabel(phase)}. The rider is at the gate around ${formatClock(spec.dropMin)}.`),
      !instant && phase === 'open' && nt ? h('div', { class: 'tier-pill' }, icon('trendDown', 14), `${plural(nt.more, 'more student')} and everyone pays ₹${nt.fee}`) : null,
      instant ? null : h('div', { class: 'meter' }, h('div', { class: 'meter-fill', style: { width: `${Math.min(100, (count / (POOL.MIN_SIZE * 2)) * 100)}%` } }))),

    h('div', { class: 'pool-grid' },
      h('div', { class: 'main-col' },
        instant ? null : section('How the fee drops',
          h('div', { class: 'ladder' }, ladder.map(({ n, fee: f }, i) =>
            h('div', { class: base >= n && (i === ladder.length - 1 || base < ladder[i + 1].n) ? 'here' : '' }, h('b', {}, `₹${f}`), i === ladder.length - 1 ? `${n}+ orders` : `${n} orders`))),
          h('p', { class: 'hint' }, `One trip costs about ₹${POOL.TRIP_COST}, shared by everyone, never below ₹5. If more join after you, your fee drops. If it ever rose, Swiggy would absorb it.`)),

        me ? myOrder(ctx, spec, pool, me, nowMin, phase)
          : phase === 'open'
            ? section(instant ? 'Order now' : 'Join this batch',
              h('p', { class: 'muted', style: { marginBottom: '12px' } }, event && event.orderBy === 'common' ? 'The hosts are ordering for everyone, so there is nothing for you to do. You can still add your own order.' : 'Pick a restaurant and your items. You pay for your own order; only the ride is shared.'),
              event ? h('p', { class: 'hint' }, coverText(event)) : null,
              h('button', { class: 'btn primary block', onclick: () => startJoin(spec.id, false) }, instant ? 'Order food' : `Order for this batch · ₹${fee} delivery`),
              instant || spec.kind === 'event' ? null : hungryBlock(ctx, spec, pool))
            : section('This batch is closed', h('p', {}, 'Orders for this batch are closed.'),
              h('button', { class: 'btn block', onclick: () => navigate('pools') }, 'See other batches')),

        phase === 'open' && !instant ? alertBlock(ctx, spec, count) : null,
        under ? underfill(ctx, spec, pool, nowMin) : null,
        pool.resolved ? note('ok', { guarantee: 'Fee guarantee applied: everyone pays as if the batch had the minimum size.', cancel: 'Batch cancelled. Nothing was charged.', roll: 'Moved to the next batch.' }[pool.resolved]) : null),

      h('aside', { class: 'side' }, opsPanel(eco), instant ? null : demoPanel(ctx, spec, pool, nowMin))));
}

// Ask to be told when the batch reaches a number of students.
function alertBlock(ctx, spec, count) {
  const w = ctx.state.watches?.[spec.id];
  const fired = w && ctx.state.firedNudges[`watch:${spec.id}:${w.threshold}`];
  const choices = [3, 4, 5, 6, 8, 10, 12].filter((n) => n > count).slice(0, 4);
  return section('Alert me about this batch',
    w
      ? h('div', {},
        h('div', { class: `hint-card ${fired ? 'ok' : ''}` }, icon(fired ? 'check' : 'bell', 16),
          h('div', {}, fired ? `Alert sent: the batch reached ${w.threshold} students.` : `We will alert you when ${w.threshold} or more students are in. Right now: ${count}.`)),
        h('div', { class: 'row-gap' },
          h('button', { class: 'btn small', onclick: () => actions.unwatchBatch(spec.id) }, 'Turn off the alert'),
          fired ? null : h('span', { class: 'muted' }, 'Tip: "3 more students join" in the controls triggers it.')))
      : h('div', {},
        h('p', { class: 'muted', style: { marginBottom: '10px' } }, count >= 12 ? 'This batch is already big.' : 'Not sure yet? Pick a number and we will tell you when that many students have joined, so you can decide then.'),
        h('div', { class: 'opt-row' }, choices.map((n) => optChip(`${n} students`, false, () => actions.watchBatch(spec.id, n))))));
}

function hungryBlock(ctx, spec, pool) {
  const mine = pool.hungry.includes(ctx.me.id);
  const n = pool.hungry.length + (pool.eventId ? 0 : 2);
  return h('div', { class: 'row-between', style: { marginTop: '14px', paddingTop: '14px', borderTop: '1px dashed var(--line)' } },
    h('div', { class: 'muted', style: { fontSize: '13px' } }, `${plural(n, 'student')} may order around this time. Anonymous, and it does not commit you.`),
    h('button', { class: 'btn small', disabled: mine, onclick: () => actions.mutatePool(spec, (p) => { p.hungry.push(ctx.me.id); }) }, mine ? 'Counted' : 'I\'m hungry then'));
}

function myOrder(ctx, spec, pool, me, nowMin, phase) {
  const fee = memberFee(pool, me, nowMin);
  const total = me.itemsTotal;
  const event = spec.kind === 'event' ? ctx.state.events[spec.eventId] : null;
  const isHostOrder = Boolean(event) && (me.group || hostIds(event).includes(me.id));
  const covered = event && !isHostOrder ? coveredAmount(event, total) : 0;
  const date = spec.date;
  const meal = spec.dropMin < 15 * 60 ? 'lunch' : 'dinner';
  const asked = ctx.state.liveOrders.some((o) => o.date === date && o.meal === meal && o.by === ctx.me.id);
  return section('Your order',
    h('div', { class: 'muted', style: { marginBottom: '6px' } }, me.restaurantName),
    me.items.map((it) => h('div', { class: 'item-line' }, h('span', {}, `${it.qty} × ${it.name}`), h('b', {}, rupees(it.price * it.qty)))),
    h('div', { class: 'fee-line' }, h('span', {}, 'Items'), h('span', {}, rupees(total))),
    covered ? h('div', { class: 'fee-line' }, h('span', {}, 'Covered by hosts'), h('span', {}, `− ${rupees(covered)}`)) : null,
    h('div', { class: 'fee-line' }, h('span', {}, spec.instant ? 'Delivery' : `Gate delivery (locked at ₹${me.lockedFee})`), h('span', {}, rupees(fee))),
    h('div', { class: 'fee-line big' }, h('span', {}, me.group ? 'The hosts pay' : 'You pay'), h('span', {}, rupees(total - covered + fee))),
    me.group ? h('p', { class: 'hint' }, 'This is the common order for everyone at the event.') : null,
    me.payMethod ? h('div', { class: 'muted', style: { marginTop: '6px' } }, `${me.orderId ? `Order ${me.orderId} · ` : ''}${me.payMethod === 'cod' ? 'Cash on delivery at the gate' : me.payMethod === 'card' ? 'Paid by card (simulated)' : 'Paid by UPI (simulated)'}`) : null,
    h('p', { class: 'hint' }, 'Prototype: payment is simulated.'),
    spec.kind === 'auto' && !asked ? h('div', {},
      h('div', { class: 'muted' }, 'One tap: what made you order today?'),
      h('div', { class: 'opt-row' }, [['bad', 'Skipping the mess'], ['craving', 'Craving'], ['late', 'Missed the mess'], ['other', 'Other']].map(([k, l]) =>
        optChip(l, false, () => actions.logOrderReason({ date, meal, reason: k, by: ctx.me.id }))))) : null,
    spec.kind === 'auto' && asked ? h('p', { class: 'hint' }, 'Thanks, this helps us plan better batches for your hostel.') : null,
    phase === 'open' ? h('button', { class: 'btn block danger', onclick: () => actions.mutatePool(spec, (p) => { p.members = p.members.filter((m) => m.id !== ctx.me.id); }) }, spec.instant ? 'Cancel my order' : 'Cancel my order (free before the cutoff)') : null);
}

function underfill(ctx, spec, pool, nowMin) {
  const set = (v) => actions.mutatePool(spec, (p) => { p.resolved = v; if (v === 'cancel') p.members = []; });
  // Rolling really moves your order: to the next habitual batch today that still takes orders.
  const next = spec.kind === 'auto' ? habitualDrops(ctx.hostel).find((d) => d.dropMin > spec.dropMin && cutoffOf(d.dropMin) > nowMin) : null;
  const nextSpec = next && pool.members.some((m) => m.id === ctx.me.id) ? poolSpec(ctx.state, autoPoolId(spec.date, next.dropMin)) : null;
  const roll = () => {
    actions.mutatePool(spec, (p, s) => {
      p.resolved = 'roll';
      const mine = p.members.find((m) => m.id === ctx.me.id);
      p.members = p.members.filter((m) => m.id !== ctx.me.id);
      if (!mine) return;
      const np = (s.pools[nextSpec.id] ??= newPool(nextSpec));
      np.members = np.members.filter((m) => m.id !== ctx.me.id);
      np.members.push({ ...mine, lockedFee: Math.min(mine.lockedFee, feeFor(poolCount(np, nowMin) + 1)), joinedMin: nowMin }); // the fee promise travels with the order
    });
    navigate(`pool/${nextSpec.id}`);
  };
  return section('Not enough students in this batch',
    h('p', { class: 'muted', style: { marginBottom: '12px' } }, `Only ${poolCount(pool, nowMin)} joined; the minimum is ${pool.minSize}. Choose what happens (Swiggy decides this in production):`),
    h('button', { class: 'btn block', onclick: () => set('guarantee') }, `Guarantee: go ahead, nobody pays more than ₹${feeFor(pool.minSize)}`),
    nextSpec ? h('button', { class: 'btn block', onclick: roll }, `Roll my order to the ${formatClock(nextSpec.dropMin)} batch`) : null,
    h('button', { class: 'btn block', onclick: () => set('cancel') }, 'Cancel free'));
}

function opsPanel(eco) {
  return h('div', { class: 'ops' },
    h('h3', {}, 'Swiggy view (prototype)'),
    h('div', { class: 'row' }, h('span', {}, 'Orders in the batch'), h('b', {}, eco.count)),
    h('div', { class: 'row' }, h('span', {}, 'Rider trips'), h('b', {}, tripsFor(eco.count))),
    h('div', { class: 'row' }, h('span', {}, 'Delivery fees collected'), h('b', {}, rupees(eco.collected))),
    h('div', { class: 'row' }, h('span', {}, 'Trip cost (assumed ₹35)'), h('b', {}, rupees(eco.cost))),
    h('div', { class: 'row' }, h('span', {}, 'Swiggy covers'), h('b', {}, rupees(eco.gap))),
    h('div', { class: 'row' }, h('span', {}, 'Cost of "fee only goes down"'), h('b', {}, rupees(eco.absorbedByGuarantee))));
}

function demoPanel(ctx, spec, pool, nowMin) {
  const today = isoDate(ctx.now);
  const sameDay = spec.date === today;
  const jumpTo = (min) => setTimeOfDay(Math.floor(min / 60), min % 60);
  return h('div', { class: 'demo-tools' },
    h('h3', {}, 'Prototype controls'),
    spec.kind === 'auto' ? h('div', { class: 'row-gap' },
      h('button', { class: 'btn small', onclick: () => actions.mutatePool(spec, (p) => { p.bonus += 3; }) }, '3 more students join'),
      h('button', { class: 'btn small', onclick: () => actions.mutatePool(spec, (p) => {
        // Keep at least one demo student; the floor must ignore the bonus already applied.
        const raw = demoOthers(p, nowMin) - p.bonus;
        p.bonus = Math.max(1 - raw, p.bonus - 4);
      }) }, 'Students drop out')) : null,
    sameDay ? h('div', { class: 'row-gap' },
      h('button', { class: 'btn small', onclick: () => jumpTo(cutoffOf(spec.dropMin) - 30) }, '30 min to cutoff'),
      h('button', { class: 'btn small', onclick: () => jumpTo(cutoffOf(spec.dropMin) + 1) }, 'Past cutoff'),
      h('button', { class: 'btn small', onclick: () => advanceMinutes(15) }, '+15 min')) : null);
}

// ---------- Join flow ----------
function renderJoin(ctx, spec, rid) {
  const pool = getPool(ctx.state, spec);
  const nowMin = nowMinFor(spec, ctx.now);
  if (joinCart.poolId !== spec.id) joinCart = { ...emptyCart(), poolId: spec.id };
  // A batch link can outlive its cutoff (an old alert, the back button): never take an order then.
  if (poolPhase(pool, nowMin) !== 'open') {
    return h('div', { class: 'screen fade-in' }, topBar({ title: 'Batch closed', back: true }),
      h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, `The ${formatClock(spec.dropMin)} batch is closed for orders`),
        h('p', {}, 'Pick a batch that is still open.'),
        h('button', { class: 'btn primary', onclick: () => navigate('pools') }, 'See open batches')));
  }
  const already = pool.members.find((m) => m.id === ctx.me.id);

  if (!rid) {
    // At a party, the places friends voted for come first.
    const ev = spec.kind === 'event' ? ctx.state.events[spec.eventId] : null;
    const votes = Object.fromEntries((ev ? voteTally(ev) : []).map((o) => [o.id, o.voters.length]));
    const base = ctx.cache.restaurants;
    const list = [...(base ?? [])].sort((a, b) => (votes[b.id] ?? -1) - (votes[a.id] ?? -1));
    // The Instamart night kit only makes sense on an evening batch you order for yourself.
    const kit = spec.kind === 'auto' && spec.dropMin >= 18 * 60 ? [nightKit(ctx)] : [];
    return h('div', { class: 'screen fade-in' },
      topBar({ title: joinCart.group ? 'Group order: choose a restaurant' : 'Choose a restaurant', back: true }),
      h('p', { class: 'sub pad' }, spec.instant ? 'Ordering now, delivered to the gate.' : `For the ${formatClock(spec.dropMin)} batch.`),
      already ? h('div', { class: 'hint-card', style: { margin: '0 16px 10px' } }, icon('info', 16), h('div', {}, `You already have an order from ${already.restaurantName} in this batch. A new one replaces it.`)) : null,
      h('div', { class: 'pad' },
        [...kit, ...list].map((r) => h('button', { class: 'rest-row', onclick: () => { joinCart.viaList = true; navigate(`pool/${spec.id}/join/${r.id}`); } },
          thumb(r.imageUrl ?? photo(r.image ?? 'notes', 200), 'rest-thumb'),
          h('span', {}, h('b', {}, r.name), h('div', { class: 'muted' }, [r.cuisine, r.eta ? `${r.eta} min` : null].filter(Boolean).join(' · '))),
          r.id in votes ? h('span', { class: 'chip brand', style: { marginLeft: 'auto' } }, `${plural(votes[r.id], 'vote')}`) : null)),
        base === undefined ? [1, 2, 3].map(() => h('div', { class: 'rest-row' }, h('div', { class: 'sk-line shimmer w70' }))) : null,
        base && !list.length ? h('p', { class: 'hint' }, 'No restaurants found near your hostel right now.') : null));
  }
  // One order is from one restaurant: switching places starts a fresh cart.
  if (joinCart.stage === 'done' && joinCart.placed) return placedView(ctx, spec);
  if (joinCart.rid !== rid) { joinCart.rid = rid; joinCart.items = {}; joinCart.stage = 'menu'; }

  // Live Swiggy restaurants come without a menu, so load it the same way the restaurant page does.
  if (rid === 'kit' && ctx.cache.nightKit === undefined) {
    ctx.loadNightKit();
    return h('div', { class: 'screen fade-in' }, topBar({ title: 'Night kit · Instamart', back: true }),
      h('div', { class: 'pad' }, [1, 2, 3, 4].map(() => h('div', { class: 'item-line' }, h('div', { class: 'sk-line shimmer w70' })))),
      h('p', { class: 'hint pad' }, 'Looking up Instamart...'));
  }
  let r = rid === 'kit' ? nightKit(ctx) : ctx.cache.restaurant[rid];
  const known = rid === 'kit' ? null : (ctx.cache.restaurants ?? RESTAURANTS).find((x) => x.id === rid);
  if (r && known && (!r.name || r.name === 'Restaurant')) r = { ...r, name: known.name };
  if (r === undefined) {
    if (known?.menu?.length) r = known;
    else {
      ctx.loadRestaurant(rid);
      return h('div', { class: 'screen fade-in' }, topBar({ title: known?.name ?? 'Loading the menu', back: true }),
        h('div', { class: 'pad' }, [1, 2, 3, 4].map(() => h('div', { class: 'item-line' }, h('div', { class: 'sk-line shimmer w70' })))),
        h('p', { class: 'hint pad' }, 'Loading the menu from Swiggy...'));
    }
  }
  if (!r || !r.menu?.length) return h('div', { class: 'screen' }, topBar({ title: 'Restaurant', back: true }),
    h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Menu not available'), h('p', {}, 'Swiggy did not return a menu for this place. Pick another restaurant.')));
  const items = r.menu.filter((it) => (joinCart.items[it.id] ?? 0) > 0).map((it) => ({ id: it.id, name: it.name, price: it.price, qty: joinCart.items[it.id] }));
  const total = items.reduce((s, it) => s + it.price * it.qty, 0);
  const fee = joinFee(pool, poolCount(pool, nowMin) - (already ? 1 : 0)); // others in the batch, plus you
  const event = spec.kind === 'event' ? ctx.state.events[spec.eventId] : null;
  const group = joinCart.group;
  const mine = Boolean(event) && (group || hostIds(event).includes(ctx.me.id));
  const covered = event && !mine ? coveredAmount(event, total) : 0;
  const cover = event ? coverOf(event) : null;
  const needCurfew = !ctx.hostel.curfew && spec.dropMin >= 21 * 60 && !ctx.state.profile.curfewAsked && !event;

  const pics = r.menu.some((it) => it.imageUrl || it.image); // no empty photo boxes on a menu without photos (the night kit)
  const adj = (id, d) => { joinCart.items[id] = Math.max(0, (joinCart.items[id] ?? 0) + d); ctx.rerender(); };
  const toPay = group || mine ? total + fee : total - covered + fee;
  const place = () => {
    const orderId = `BT${Math.floor(100000 + Math.random() * 899999)}`;
    let lockedFee = fee;
    actions.mutatePool(spec, (p) => {
      p.members = p.members.filter((m) => m.id !== ctx.me.id);
      lockedFee = spec.instant ? POOL.TRIP_COST : feeFor(poolCount(p, nowMin) + 1);
      p.members.push({ id: ctx.me.id, name: ctx.me.name, restaurantName: r.name, items, itemsTotal: total, lockedFee, joinedMin: nowMin, group: group || undefined, payMethod: joinCart.pay, orderId });
    });
    joinCart.stage = 'done';
    joinCart.placed = { orderId, restaurant: r.name, items, toPay, fee: lockedFee, method: joinCart.pay, group, event: event ? { id: event.id, title: event.title } : null };
    ctx.rerender();
  };
  if (joinCart.stage === 'pay') return payView(ctx, spec, { r, items, total, covered, fee, toPay, group, mine, event, place });

  return h('div', { class: 'screen fade-in' },
    topBar({ title: r.name, back: true }),
    rid === 'kit' ? h('div', { class: `hint-card ${r.live ? 'ok' : ''}`, style: { margin: '0 16px 10px' } }, icon(r.live ? 'check' : 'info', 16),
      h('div', {}, r.live
        ? (r.addressNote === 'other-saved-address'
          ? 'Live Instamart items and prices. Instamart does not deliver to your college address yet, so these come from the store for another address you saved on Swiggy.'
          : 'Live Instamart items and prices for your saved college address.')
        : 'Sample kit: Instamart could not be reached right now.')) : null,
    needCurfew ? h('div', { class: 'hint-card', style: { margin: '0 16px' } }, icon('info', 16),
      h('div', {}, 'A late order: what time does your hostel gate close?',
        h('div', { class: 'opt-row' }, [['21:00', '9 PM'], ['22:00', '10 PM'], ['23:00', '11 PM']].map(([v, l]) => optChip(l, false, () => actions.updateHostel({ curfew: v }))),
          optChip('No curfew', false, () => actions.updateProfile({ curfewAsked: true }))))) : null,
    h('div', { class: 'pad' },
      r.menu.map((it) => h('div', { class: 'item-line' },
        h('div', { class: 'item-line-main' }, pics ? thumb(it.imageUrl ?? (it.image ? photo(it.image, 200) : ''), 'item-thumb') : null,
          h('span', {}, vegMark(it.veg), h('div', {}, it.name), h('div', { class: 'muted' }, rupees(it.price)))),
        h('div', { class: 'stepper' },
          h('button', { 'aria-label': `Remove ${it.name}`, onclick: () => adj(it.id, -1) }, icon('minus', 16)),
          h('span', {}, joinCart.items[it.id] ?? 0),
          h('button', { 'aria-label': `Add ${it.name}`, onclick: () => adj(it.id, 1) }, icon('plus', 16)))))),
    event && total && !mine && cover.mode !== 'own' ? h('div', { class: 'cap-note', style: { margin: '12px 16px 0' } },
      cover.mode === 'all' ? `The hosts pay for your items. You pay only the delivery, ${rupees(fee)}.`
        : `Hosts cover up to ${rupees(cover.cap)} of your items. You pay ${rupees(total - covered + fee)}.`) : null,
    event && total && group ? h('div', { class: 'cap-note', style: { margin: '12px 16px 0' } }, `Group order for everyone at the event. The hosts pay ${rupees(total + fee)}.`) : null,
    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary green block', disabled: !total, onclick: () => { joinCart.stage = 'pay'; ctx.rerender(); window.scrollTo(0, 0); } },
        total ? `Review and pay · ${plural(items.reduce((n, it) => n + it.qty, 0), 'item')} · ${rupees(toPay)}` : 'Pick at least one item')));
}

const PAY_METHODS = [
  ['upi', 'UPI', 'Pay now with any UPI app'],
  ['card', 'Card', 'Debit or credit card'],
  ['cod', 'Cash on delivery', 'Pay the rider in cash or UPI at the gate'],
];
const payLine = (method, amount, gate) => method === 'cod'
  ? `Pay ${rupees(amount)} to the rider at ${gate}, in cash or by scanning their QR`
  : `Paid ${rupees(amount)} by ${method === 'upi' ? 'UPI' : 'card'} (simulated)`;

// Review the order, see the bill and choose how to pay. Nothing real is charged in the prototype.
function payView(ctx, spec, { r, items, total, covered, fee, toPay, group, mine, event, place }) {
  const cutoff = cutoffOf(spec.dropMin);
  const back = () => { joinCart.stage = 'menu'; ctx.rerender(); };
  const hostsPay = group || (event && mine);
  return h('div', { class: 'screen fade-in checkout' },
    topBar({ title: 'Review and pay', back }),
    h('section', { class: 'section co-where' },
      h('span', { class: 'co-ic' }, icon('pin', 18)),
      h('div', {},
        h('b', {}, `Delivering to ${spec.gateName}`),
        h('div', { class: 'muted' }, spec.instant ? `${ctx.hostel.name} · ordered now, about 35 min` : `${ctx.hostel.name} · ${formatClock(spec.dropMin)} batch · orders close ${formatClock(cutoff)}`))),
    h('section', { class: 'section' },
      h('div', { class: 'co-rest' }, h('b', {}, r.name), h('button', { class: 'link-btn', onclick: back }, 'Edit items')),
      items.map((it) => h('div', { class: 'item-line' }, h('span', {}, `${it.qty} × ${it.name}`), h('b', {}, rupees(it.price * it.qty))))),
    h('section', { class: 'section' },
      h('h2', { class: 'section-title' }, 'Bill details'),
      h('div', { class: 'fee-line' }, h('span', {}, 'Item total'), h('span', {}, rupees(total))),
      covered ? h('div', { class: 'fee-line ok' }, h('span', {}, 'Covered by the hosts'), h('span', {}, `− ${rupees(covered)}`)) : null,
      h('div', { class: 'fee-line' }, h('span', {}, spec.instant ? 'Delivery fee' : 'Gate batch delivery'),
        h('span', {}, spec.instant ? null : h('s', { class: 'muted', style: { marginRight: '6px' } }, `₹${POOL.TRIP_COST}`), rupees(fee))),
      h('div', { class: 'fee-line big' }, h('span', {}, hostsPay ? 'The hosts pay' : 'To pay'), h('span', {}, rupees(toPay))),
      spec.instant ? null : h('p', { class: 'hint ok-text' }, icon('trendDown', 14), ` You save ${rupees(POOL.TRIP_COST - fee)} on delivery. If more students join before ${formatClock(cutoff)}, your fee drops further, never up.`)),
    h('section', { class: 'section' },
      h('h2', { class: 'section-title' }, 'How do you want to pay?'),
      h('div', { class: 'pay-opts' }, PAY_METHODS.map(([id, label, sub]) =>
        h('button', { type: 'button', class: `pay-opt ${joinCart.pay === id ? 'on' : ''}`, 'aria-pressed': String(joinCart.pay === id), onclick: () => { joinCart.pay = id; ctx.rerender(); } },
          h('span', { class: 'pay-radio' }), h('span', {}, h('b', {}, label), h('small', {}, sub))))),
      h('p', { class: 'hint' }, 'Prototype: no money moves and no payment details are asked for. A real version would use Swiggy checkout.')),
    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary green block', onclick: place },
        joinCart.pay === 'cod' ? `Place order · pay ${rupees(toPay)} at the gate` : `Pay ${rupees(toPay)} and place order`)));
}

// The "you're in" screen after placing a batch order.
function placedView(ctx, spec) {
  const o = joinCart.placed;
  const cutoff = cutoffOf(spec.dropMin);
  const nowMin = nowMinFor(spec, ctx.now);
  const leave = (hash) => { const { origin, viaList } = joinCart; joinCart = emptyCart();
    // Step back over the menu pages so Back from the batch does not reopen an empty menu.
    if (origin === hash) history.go(-(viaList ? 2 : 1)); else location.replace(hash); };
  const batchHash = `#/${o.event && o.group ? `e/${o.event.id}` : `pool/${spec.id}`}`;
  const steps = spec.instant
    ? [['Order placed', true], ['Restaurant preparing', false], [`At ${spec.gateName} in about 35 min`, false]]
    : [['Order placed', true], [`Orders close at ${formatClock(cutoff)}`, nowMin >= cutoff], ['One rider picks up the whole batch', false], [`At ${spec.gateName} around ${formatClock(spec.dropMin)}`, false]];
  return h('div', { class: 'screen fade-in placed' },
    h('div', { class: 'placed-hero' },
      h('div', { class: 'placed-check' }, icon('check', 34)),
      h('h1', {}, 'Order placed!'),
      h('p', {}, spec.instant ? `Your food is on its way to ${spec.gateName}.` : `You're in the ${formatClock(spec.dropMin)} batch. Your food reaches ${spec.gateName} around ${formatClock(spec.dropMin)}.`),
      h('div', { class: 'placed-id' }, `Order ${o.orderId} · ${o.restaurant}`)),
    h('section', { class: 'section' },
      h('ol', { class: 'placed-steps' }, steps.map(([label, done]) => h('li', { class: done ? 'done' : '' }, h('i', {}, done ? icon('check', 12) : null), label)))),
    h('section', { class: 'section' },
      o.items.map((it) => h('div', { class: 'item-line' }, h('span', {}, `${it.qty} × ${it.name}`), h('b', {}, rupees(it.price * it.qty)))),
      h('div', { class: 'fee-line' }, h('span', {}, 'Delivery (locked)'), h('span', {}, rupees(o.fee))),
      h('div', { class: 'fee-line big' }, h('span', {}, o.method === 'cod' ? 'To pay at the gate' : 'Paid'), h('span', {}, rupees(o.toPay))),
      h('div', { class: `hint-card ${o.method === 'cod' ? '' : 'ok'}` }, icon(o.method === 'cod' ? 'info' : 'check', 16), h('div', {}, payLine(o.method, o.toPay, spec.gateName))),
      spec.instant ? null : h('p', { class: 'hint' }, `Your delivery fee is locked at ₹${o.fee}. If more students join, it drops for everyone. You can cancel free until ${formatClock(cutoff)}.`)),
    h('div', { class: 'pad', style: { marginTop: '14px' } },
      h('button', { class: 'btn primary block', onclick: () => leave(batchHash) }, o.event && o.group ? 'Back to the party' : 'See the batch'),
      h('button', { class: 'btn block', onclick: () => leave('#/home') }, 'Back to home')));
}

// ---------- Batch insights (learned order pattern) ----------
export function meterFor(ctx) {
  const endIso = isoDate(ctx.now);
  const history = generateHistory({ endIso, weeks: 6 });
  return analyse(history, { endIso, weeks: 4, minOrders: 10, live: ctx.state.liveOrders });
}

export function renderMeter(ctx) {
  const a = meterFor(ctx);
  const cell = (day, meal) => a.rows.find((r) => r.day === day && r.meal === meal);
  const weakRows = a.rows.filter((r) => r.weak);
  const avgBad = Math.round(weakRows.reduce((s, r) => s + r.badShare, 0) / Math.max(1, weakRows.length));
  return h('div', { class: 'screen fade-in' },
    topBar({ title: 'Batch insights', back: true }),
    h('p', { class: 'sub pad' }, 'When your hostel orders more, learned from past orders. Nobody uploads a menu. Demo data: the history here is generated.'),
    section('Busy meals in the last 4 weeks',
      h('div', { class: 'heat' },
        h('span', {}), DAYS.map((d) => h('span', { class: 'h' }, DAY_LABELS[d])),
        ['lunch', 'dinner'].flatMap((meal) => [h('span', { class: 'l' }, MEAL_LABELS[meal]),
          ...DAYS.map((d) => { const c = cell(d, meal); return h('span', { class: `c ${c?.weak ? 'w' : ''} ${c?.hidden ? 'f' : ''}`, title: c ? `${c.avg} orders on average` : '' }, c?.hidden ? '·' : c?.weak ? 'High' : c?.avg ?? ''); })])),
      h('div', { class: 'legend' },
        h('span', {}, h('i', { style: { background: 'var(--brand)' } }), 'Well above usual, repeatedly'),
        h('span', {}, h('i', { style: { background: 'var(--sunken)' } }), `Usual (about ${a.typical} orders)`),
        h('span', {}, '· Too few orders to show')),
      h('p', { class: 'hint' }, `A meal is marked when orders run well above usual for several weeks in a row. Meals with fewer than 10 orders are hidden, so one noisy day proves nothing. About ${avgBad}% of orders on those days say the mess was the reason.`)),
    note('info', 'Your own reasons count too. When you order from a batch, tap what made you order, and this updates.'));
}
