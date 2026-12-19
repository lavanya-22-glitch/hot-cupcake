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
  habitualDrops, autoPoolId, isUnderfilled, demoOthers, tripsFor, joinFee, nextTier, mealOfDrop,
} from '../../domain/pool.js';
import { coveredAmount, coverOf, hostIds } from '../../domain/event.js';
import { poolSpec, getPool, nowMinFor } from '../../domain/poolSpec.js';
import { formatClock, minutesOfDay, dayKey, DAYS, DAY_LABELS, MEAL_LABELS } from '../../domain/time.js';
import { isoDate } from '../../domain/slots.js';
import { generateHistory, analyse } from '../../domain/learn.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let joinCart = { poolId: null, items: {}, group: false };
// The host builds one common order for everyone (order-in events).
export function startGroupOrder(poolId) { joinCart = { poolId, items: {}, group: true }; navigate(`pool/${poolId}/join`); }
const thumb = (url, cls) => {
  const box = h('div', { class: cls });
  if (url) { const img = h('img', { src: url, alt: '', loading: 'lazy' }); img.addEventListener('error', () => img.remove()); box.append(img); }
  return box;
};
const phaseLabel = (p) => ({ open: 'Open', locked: 'Locked in', arrived: 'At the gate', closed: 'Closed' }[p]);
const clockParts = (min) => { const [t, ap] = formatClock(min).split(' '); return [t, ap]; };

// ---------- Batch orders tab ----------
export function renderPools(ctx) {
  const today = isoDate(ctx.now);
  const nowMin = minutesOfDay(ctx.now);
  const drops = habitualDrops(ctx.hostel);
  const analysis = meterFor(ctx);
  const day = dayKey(ctx.now);
  const cards = drops.map((d) => {
    const spec = poolSpec(ctx.state, autoPoolId(today, d.dropMin));
    const pool = getPool(ctx.state, spec);
    const phase = poolPhase(pool, nowMin);
    const count = poolCount(pool, nowMin);
    const mine = pool.members.some((m) => m.id === ctx.me.id);
    const busy = (d.kind === 'lunch' || d.kind === 'dinner') && analysis.rows.some((r) => r.day === day && r.meal === d.kind && r.weak);
    return { d, spec, pool, phase, count, mine, busy };
  });
  const open = cards.filter((c) => c.phase === 'open');
  const rest = cards.filter((c) => c.phase !== 'open');

  const card = ({ d, spec, phase, count, mine, busy }) => {
    const [t, ap] = clockParts(d.dropMin);
    const nt = nextTier(count);
    return h('a', { class: `batch-card ${phase === 'open' ? '' : 'off'}`, href: `#/pool/${spec.id}` },
      h('div', { class: 'batch-top' },
        h('div', { class: 'pool-time' }, t, h('small', {}, ap)),
        h('div', { class: 'batch-title' }, h('div', { class: 't' }, `${d.label} batch`),
          h('div', { class: 'm' }, `${GATE.name} · order by ${formatClock(cutoffOf(d.dropMin))}`)),
        h('span', { class: `chip ${phase === 'open' ? 'ok' : ''}` }, mine ? 'You are in' : phaseLabel(phase))),
      h('div', { class: 'batch-who' },
        avatarStack(count + (mine ? 0 : 0), { max: 6, you: mine, size: 30 }),
        h('div', { class: 'batch-count' }, h('b', {}, count), count === 1 ? ' student in' : ' students in')),
      phase === 'open' ? h('div', { class: 'batch-fee' },
        h('div', {}, h('span', { class: 'fee' }, `₹${feeFor(count + (mine ? 0 : 1))}`), h('s', {}, `₹${POOL.TRIP_COST}`), ' delivery'),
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
      rest.length ? h('h2', { class: 'section-title', style: { margin: '22px 0 0' } }, 'Earlier today') : null,
      rest.length ? h('div', { class: 'batch-grid' }, rest.map(card)) : null,
      cards.length === 0 ? h('p', { class: 'hint' }, 'No batches left today before your hostel closes.') : null,
      h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn block', onclick: () => startOwn(ctx) }, icon('plus', 16), 'Start a batch for another time')),
      h('a', { class: 'pool-card', href: '#/meter', style: { marginTop: '18px' } },
        h('span', { class: 'menu-ic' }, icon('chart', 20)),
        h('div', {}, h('div', { class: 't' }, 'Batch insights'), h('div', { class: 'm' }, 'Which days your hostel orders more, learned from past orders.')),
        icon('chevronRight', 18)),
      h('a', { class: 'pool-card', href: '#/topup' },
        h('span', { class: 'menu-ic' }, icon('utensils', 20)),
        h('div', {}, h('div', { class: 't' }, 'Mess Top-Up'), h('div', { class: 'm' }, 'Mess meals a bit light? Add protein to your plate with a small order.')),
        icon('chevronRight', 18)),
      ctx.state.profile.exams?.some((x) => x.date)
        ? h('a', { class: 'pool-card', href: `#/pool/${autoPoolId(today, drops.filter((d) => d.dropMin >= 18 * 60).pop()?.dropMin ?? 1290)}/join/kit` },
          h('span', { class: 'menu-ic' }, icon('moon', 20)),
          h('div', {}, h('div', { class: 't' }, 'Exam-week night kit'), h('div', { class: 'm' }, 'Snacks and chai before curfew, on the evening batch.')),
          icon('chevronRight', 18)) : null,
      h('p', { class: 'hint', style: { marginTop: '14px' } }, 'Prototype: other students shown here are demo data.')));
}

function startOwn(ctx) {
  const nowMin = minutesOfDay(ctx.now);
  const limit = ctx.hostel.curfew ? Number(ctx.hostel.curfew.slice(0, 2)) * 60 + Number(ctx.hostel.curfew.slice(3)) - 10 : 24 * 60;
  const next = Math.ceil((nowMin + POOL.CUTOFF_BEFORE_DROP + 30) / 30) * 30;
  const dropMin = Math.min(next, limit - (limit % 30));
  navigate(`pool/${autoPoolId(isoDate(ctx.now), dropMin)}`);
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
  const fee = feeFor(count + (me ? 0 : 1));
  const cutoff = cutoffOf(spec.dropMin);
  const under = isUnderfilled(pool, nowMin);
  const eco = economics(pool, nowMin);

  const nt = nextTier(count);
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
          h('div', { class: 'ladder' }, feeLadder().map(({ n, fee: f }) =>
            h('div', { class: count >= n && count < n + 2 ? 'here' : '' }, h('b', {}, `₹${f}`), `${n} orders`))),
          h('p', { class: 'hint' }, `One trip costs about ₹${POOL.TRIP_COST}, shared by everyone, never below ₹5. If more join after you, your fee drops. If it ever rose, Swiggy would absorb it.`)),

        me ? myOrder(ctx, spec, pool, me, nowMin, phase)
          : phase === 'open'
            ? section(instant ? 'Order now' : 'Join this batch',
              h('p', { class: 'muted', style: { marginBottom: '12px' } }, event && event.orderBy === 'common' ? 'The hosts are ordering for everyone, so there is nothing for you to do. You can still add your own order.' : 'Pick a restaurant and your items. You pay for your own order; only the ride is shared.'),
              event ? h('p', { class: 'hint' }, coverText(event)) : null,
              h('button', { class: 'btn primary block', onclick: () => { joinCart = { poolId: spec.id, items: {}, group: false }; navigate(`pool/${spec.id}/join`); } }, instant ? 'Order food' : 'Order for this batch'),
              instant || spec.kind === 'event' ? null : hungryBlock(ctx, spec, pool))
            : section('This batch is closed', h('p', {}, 'Orders for this batch are closed.'),
              h('button', { class: 'btn block', onclick: () => navigate('pools') }, 'See other batches')),

        phase === 'open' && !instant ? alertBlock(ctx, spec, count) : null,
        under ? underfill(spec, pool, nowMin) : null,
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
    h('p', { class: 'hint' }, 'Prototype: payment is simulated.'),
    spec.kind === 'auto' && !asked ? h('div', {},
      h('div', { class: 'muted' }, 'One tap: what made you order today?'),
      h('div', { class: 'opt-row' }, [['bad', 'Skipping the mess'], ['craving', 'Craving'], ['late', 'Missed the mess'], ['other', 'Other']].map(([k, l]) =>
        optChip(l, false, () => actions.logOrderReason({ date, meal, reason: k, by: ctx.me.id }))))) : null,
    spec.kind === 'auto' && asked ? h('p', { class: 'hint' }, 'Thanks, this helps us plan better batches for your hostel.') : null,
    phase === 'open' ? h('button', { class: 'btn block danger', onclick: () => actions.mutatePool(spec, (p) => { p.members = p.members.filter((m) => m.id !== ctx.me.id); }) }, spec.instant ? 'Cancel my order' : 'Cancel my order (free before the cutoff)') : null);
}

function underfill(spec, pool, nowMin) {
  const set = (v) => actions.mutatePool(spec, (p) => { p.resolved = v; if (v === 'cancel') p.members = []; });
  return section('Not enough students in this batch',
    h('p', { class: 'muted', style: { marginBottom: '12px' } }, `Only ${poolCount(pool, nowMin)} joined; the minimum is ${pool.minSize}. Choose what happens (Swiggy decides this in production):`),
    h('button', { class: 'btn block', onclick: () => set('guarantee') }, `Guarantee: go ahead at the ₹${feeFor(pool.minSize)} fee`),
    h('button', { class: 'btn block', onclick: () => set('roll') }, 'Roll my order to the next batch'),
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
      h('button', { class: 'btn small', onclick: () => actions.mutatePool(spec, (p) => { p.bonus = Math.max(-demoOthers(p, nowMin) + 1, p.bonus - 4); }) }, 'Students drop out')) : null,
    sameDay ? h('div', { class: 'row-gap' },
      h('button', { class: 'btn small', onclick: () => jumpTo(cutoffOf(spec.dropMin) - 30) }, '30 min to cutoff'),
      h('button', { class: 'btn small', onclick: () => jumpTo(cutoffOf(spec.dropMin) + 1) }, 'Past cutoff'),
      h('button', { class: 'btn small', onclick: () => advanceMinutes(15) }, '+15 min')) : null);
}

// ---------- Join flow ----------
function renderJoin(ctx, spec, rid) {
  const pool = getPool(ctx.state, spec);
  const nowMin = nowMinFor(spec, ctx.now);
  if (joinCart.poolId !== spec.id) joinCart = { poolId: spec.id, items: {}, group: false };

  if (!rid) {
    const list = ctx.cache.restaurants ?? RESTAURANTS;
    return h('div', { class: 'screen fade-in' },
      topBar({ title: joinCart.group ? 'Group order: choose a restaurant' : 'Choose a restaurant', back: true }),
      h('p', { class: 'sub pad' }, spec.instant ? 'Ordering now, delivered to the gate.' : `For the ${formatClock(spec.dropMin)} batch.`),
      h('div', { class: 'pad' },
        [NIGHT_KIT, ...list].map((r) => h('button', { class: 'rest-row', onclick: () => navigate(`pool/${spec.id}/join/${r.id}`) },
          thumb(r.imageUrl ?? photo(r.image ?? 'notes', 200), 'rest-thumb'),
          h('span', {}, h('b', {}, r.name), h('div', { class: 'muted' }, `${r.cuisine} · ${r.eta} min`))))));
  }

  const r = rid === 'kit' ? NIGHT_KIT : (ctx.cache.restaurants ?? RESTAURANTS).find((x) => x.id === rid);
  if (!r) return h('div', { class: 'screen' }, topBar({ title: 'Restaurant', back: true }));
  const items = r.menu.filter((it) => (joinCart.items[it.id] ?? 0) > 0).map((it) => ({ id: it.id, name: it.name, price: it.price, qty: joinCart.items[it.id] }));
  const total = items.reduce((s, it) => s + it.price * it.qty, 0);
  const fee = joinFee(pool, poolCount(pool, nowMin));
  const event = spec.kind === 'event' ? ctx.state.events[spec.eventId] : null;
  const group = joinCart.group;
  const mine = Boolean(event) && (group || hostIds(event).includes(ctx.me.id));
  const covered = event && !mine ? coveredAmount(event, total) : 0;
  const cover = event ? coverOf(event) : null;
  const needCurfew = !ctx.hostel.curfew && spec.dropMin >= 21 * 60 && !ctx.state.profile.curfewAsked && !event;

  const adj = (id, d) => { joinCart.items[id] = Math.max(0, (joinCart.items[id] ?? 0) + d); ctx.rerender(); };
  const confirm = () => {
    actions.mutatePool(spec, (p) => {
      p.members = p.members.filter((m) => m.id !== ctx.me.id);
      p.members.push({ id: ctx.me.id, name: ctx.me.name, restaurantName: r.name, items, itemsTotal: total, lockedFee: spec.instant ? POOL.TRIP_COST : feeFor(poolCount(p, nowMin) + 1), joinedMin: nowMin, group: group || undefined });
    });
    joinCart = { poolId: null, items: {}, group: false };
    navigate(event && group ? `e/${event.id}` : `pool/${spec.id}`);
  };

  return h('div', { class: 'screen fade-in' },
    topBar({ title: r.name, back: true }),
    needCurfew ? h('div', { class: 'hint-card', style: { margin: '0 16px' } }, icon('info', 16),
      h('div', {}, 'A late order: what time does your hostel gate close?',
        h('div', { class: 'opt-row' }, [['21:00', '9 PM'], ['22:00', '10 PM'], ['23:00', '11 PM']].map(([v, l]) => optChip(l, false, () => actions.updateHostel({ curfew: v }))),
          optChip('No curfew', false, () => actions.updateProfile({ curfewAsked: true }))))) : null,
    h('div', { class: 'pad' },
      r.menu.map((it) => h('div', { class: 'item-line' },
        h('div', { class: 'item-line-main' }, thumb(it.imageUrl ?? (it.image ? photo(it.image, 200) : ''), 'item-thumb'),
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
      h('button', { class: 'btn primary green block', disabled: !total, onclick: confirm },
        total ? (group ? `Place the group order · ${rupees(total)}` : spec.instant ? `Place order · items ${rupees(total)} + delivery ₹${fee}` : `Join the batch · items ${rupees(total)} + gate fee ₹${fee}`) : 'Pick at least one item')));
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
