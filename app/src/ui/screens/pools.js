// Pools tab and pool pages: shared gate deliveries, the join flow, the
// "hungry" counter, the underfill choices, an ops view and the Mess Meter.
import { h, rupees } from '../dom.js';
import { topBar, section, optChip, vegMark } from '../components.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import { advanceMinutes, setTimeOfDay } from '../../core/clock.js';
import { RESTAURANTS } from '../../data/mockCatalog.js';
import { NIGHT_KIT } from '../../domain/poolNudges.js';
import {
  POOL, GATE, feeFor, feeLadder, cutoffOf, openOf, poolCount, poolPhase, memberFee, economics,
  habitualDrops, autoPoolId, isUnderfilled, demoOthers, tripsFor,
} from '../../domain/pool.js';
import { poolSpec, getPool, nowMinFor } from '../../domain/poolSpec.js';
import { formatClock, minutesOfDay, dayKey, DAY_LABELS, MEAL_LABELS } from '../../domain/time.js';
import { isoDate } from '../../domain/slots.js';
import { generateHistory, analyse, dayOf } from '../../domain/learn.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let joinCart = { poolId: null, items: {} };

// ---------- Pools tab ----------
export function renderPools(ctx) {
  const today = isoDate(ctx.now);
  const nowMin = minutesOfDay(ctx.now);
  const drops = habitualDrops(ctx.hostel);
  const cards = drops.map((d) => {
    const spec = poolSpec(ctx.state, autoPoolId(today, d.dropMin));
    const pool = getPool(ctx.state, spec);
    const phase = poolPhase(pool, nowMin);
    const count = poolCount(pool, nowMin);
    const mine = pool.members.some((m) => m.id === ctx.me.id);
    return { d, spec, pool, phase, count, mine };
  });
  const analysis = meterFor(ctx);
  const weakToday = analysis.rows.filter((r) => r.weak && r.day === dayKey(ctx.now));

  return h('div', { class: 'screen pools fade-in' },
    topBar({ title: 'Pools' }),
    h('p', { class: 'sub pad' }, `Orders for the ${GATE.name} at the same time go out on one trip. The more join, the lower the fee, and the fee you see can only go down.`),
    weakToday.length ? h('div', { class: 'hint-card' }, `Today's ${weakToday.map((r) => MEAL_LABELS[r.meal].toLowerCase()).join(' and ')} looks weak in your hostel based on recent orders. A pool may be cheaper than going to the mess.`) : null,
    h('h2', { class: 'section-title pad', style: { marginTop: '16px' } }, 'Today at the gate'),
    cards.map(({ d, spec, phase, count, mine }) => h('a', { class: `pool-card ${phase === 'closed' ? 'off' : ''}`, href: `#/pool/${spec.id}` },
      h('div', { class: 'row-between' },
        h('span', { class: 't' }, `${d.label} · drop ${formatClock(d.dropMin)}`),
        h('span', { class: `chip ${phase === 'open' ? 'ok' : ''}` }, mine ? 'You are in' : phaseLabel(phase))),
      h('div', { class: 'm' }, phase === 'open'
        ? `${plural(count, 'student')} so far · fee ₹${feeFor(count + (mine ? 0 : 1))} · order by ${formatClock(cutoffOf(d.dropMin))}`
        : `${plural(count, 'student')} · closed`))),
    cards.length === 0 ? h('p', { class: 'hint pad' }, 'No gate drops left today before your hostel closes.') : null,
    h('div', { class: 'fab' }, h('button', { class: 'btn block', onclick: () => startOwn(ctx) }, '＋ Start a pool for another time')),
    h('a', { class: 'pool-card', href: '#/meter' },
      h('div', { class: 't' }, '📊 Mess Meter'),
      h('div', { class: 'm' }, 'Which mess days look weak, learned from orders. No menu upload.')),
    ctx.state.profile.exams?.some((x) => x.date)
      ? h('a', { class: 'pool-card', href: `#/pool/${autoPoolId(today, habitualDrops(ctx.hostel).filter((d) => d.dropMin >= 18 * 60).pop()?.dropMin ?? 1290)}/join/kit` },
        h('div', { class: 't' }, '🌙 Exam-week night kit'), h('div', { class: 'm' }, 'Snacks and chai before curfew, on the evening pool.'))
      : null,
    h('p', { class: 'hint pad', style: { marginTop: '14px' } }, 'Pools are simulated: other students shown here are demo data. Riders stop at the gate, never at hostel rooms.'));
}

function startOwn(ctx) {
  const nowMin = minutesOfDay(ctx.now);
  const limit = ctx.hostel.curfew ? Number(ctx.hostel.curfew.slice(0, 2)) * 60 + Number(ctx.hostel.curfew.slice(3)) - 10 : 24 * 60;
  const next = Math.ceil((nowMin + POOL.CUTOFF_BEFORE_DROP + 30) / 30) * 30;
  const dropMin = Math.min(next, limit - (limit % 30));
  navigate(`pool/${autoPoolId(isoDate(ctx.now), dropMin)}`);
}

const phaseLabel = (p) => ({ open: 'Open', locked: 'Locked in', arrived: 'At the gate', closed: 'Closed' }[p]);

// ---------- One pool ----------
export function renderPool(ctx) {
  const [id, step, rid] = ctx.route.params;
  const spec = poolSpec(ctx.state, id);
  if (!spec) return h('div', { class: 'screen' }, topBar({ title: 'Pool', back: true }), h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Pool not found')));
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

  return h('div', { class: 'screen pool fade-in' },
    topBar({ title: spec.kind === 'event' ? 'Event order-in' : 'Pool', back: true }),
    h('div', { class: 'pool-hero' },
      h('div', { class: 'eyebrow' }, `${spec.gateName} · drop ${formatClock(spec.dropMin)}`),
      h('div', { class: 'big' }, `${plural(count, 'student')} in`),
      h('div', { class: 'meta' }, phase === 'open'
        ? `Orders close at ${formatClock(cutoff)}. Fee now ₹${fee} each (a normal delivery is ₹${POOL.TRIP_COST}).`
        : `${phaseLabel(phase)}. The rider is at the gate around ${formatClock(spec.dropMin)}.`),
      h('div', { class: 'meter' }, h('div', { class: 'meter-fill', style: { width: `${Math.min(100, (count / (POOL.MIN_SIZE * 2)) * 100)}%` } }))),

    section('Fee',
      h('div', { class: 'ladder' }, feeLadder().map(({ n, fee: f }) =>
        h('div', { class: count >= n && count < n + 2 ? 'here' : '' }, h('b', {}, `₹${f}`), `${n} orders`))),
      h('p', { class: 'hint' }, `One trip costs about ₹${POOL.TRIP_COST}, shared by everyone. Minimum ₹${5}. If more join after you, your fee drops. If it ever rose, Swiggy would absorb it.`)),

    me ? myOrder(ctx, spec, pool, me, nowMin, phase)
      : phase === 'open'
        ? section('Join this pool',
          h('p', {}, 'Pick a restaurant and your items. You pay for your own order; only the ride is shared.'),
          h('button', { class: 'btn primary block', onclick: () => { joinCart = { poolId: spec.id, items: {} }; navigate(`pool/${spec.id}/join`); } }, 'Order for this drop'),
          hungryBlock(ctx, spec, pool))
        : section('This pool is closed', h('p', {}, 'Orders for this drop are closed.'),
          h('button', { class: 'btn block', onclick: () => navigate('pools') }, 'See other drops')),

    under ? underfill(spec, pool, nowMin) : null,
    pool.resolved ? h('div', { class: 'hint-card ok' }, { guarantee: 'Fee guarantee applied: everyone pays as if the pool had the minimum size.', cancel: 'Pool cancelled. Nothing was charged.', roll: 'Moved to the next pool.' }[pool.resolved]) : null,

    opsPanel(eco, pool, nowMin, spec),
    demoPanel(ctx, spec, pool, nowMin));
}

function hungryBlock(ctx, spec, pool) {
  const mine = pool.hungry.includes(ctx.me.id);
  const n = pool.hungry.length + (pool.eventId ? 0 : 2);
  return h('div', { class: 'stack', style: { marginTop: '12px' } },
    h('div', { class: 'muted' }, `${plural(n, 'student')} said they may order around this time. It is anonymous and does not commit you.`),
    h('button', { class: 'btn small', disabled: mine, onclick: () => actions.mutatePool(spec, (p) => { p.hungry.push(ctx.me.id); }) }, mine ? 'Counted ✓' : "I'm hungry around then"));
}

function myOrder(ctx, spec, pool, me, nowMin, phase) {
  const fee = memberFee(pool, me, nowMin);
  const total = me.itemsTotal;
  const cap = spec.kind === 'event' ? ctx.state.events[spec.eventId]?.cap : null;
  const covered = cap ? Math.min(cap, total) : 0;
  const date = spec.date;
  const meal = spec.dropMin < 15 * 60 ? 'lunch' : 'dinner';
  const asked = ctx.state.liveOrders.some((o) => o.date === date && o.meal === meal && o.by === ctx.me.id);
  return section('Your order',
    h('div', { class: 'muted' }, me.restaurantName),
    me.items.map((it) => h('div', { class: 'item-line' }, h('span', {}, `${it.qty} × ${it.name}`), h('b', {}, rupees(it.price * it.qty)))),
    h('div', { class: 'fee-line' }, h('span', {}, 'Items'), h('span', {}, rupees(total))),
    cap ? h('div', { class: 'fee-line' }, h('span', {}, 'Covered by hosts'), h('span', {}, `− ${rupees(covered)}`)) : null,
    h('div', { class: 'fee-line' }, h('span', {}, `Gate delivery (locked at ₹${me.lockedFee})`), h('span', {}, rupees(fee))),
    h('div', { class: 'fee-line big' }, h('span', {}, 'You pay'), h('span', {}, rupees(total - covered + fee))),
    h('p', { class: 'hint' }, 'Payment is simulated. A real build would pay in Swiggy and use a held amount for the ride.'),
    spec.kind === 'auto' && !asked ? h('div', {},
      h('div', { class: 'muted' }, 'One tap: why order today?'),
      h('div', { class: 'opt-row' }, [['bad', 'Mess was bad'], ['craving', 'Craving'], ['late', 'Missed the mess'], ['other', 'Other']].map(([k, l]) =>
        optChip(l, false, () => actions.logOrderReason({ date, meal, reason: k, by: ctx.me.id }))))) : null,
    spec.kind === 'auto' && asked ? h('p', { class: 'hint' }, 'Thanks, this improves the Mess Meter.') : null,
    phase === 'open' ? h('button', { class: 'btn block danger', onclick: () => actions.mutatePool(spec, (p) => { p.members = p.members.filter((m) => m.id !== ctx.me.id); }) }, 'Cancel my order (free before the cutoff)') : null);
}

function underfill(spec, pool, nowMin) {
  const set = (v) => actions.mutatePool(spec, (p) => { p.resolved = v; if (v === 'cancel') p.members = []; });
  return section('Not enough students joined',
    h('p', {}, `Only ${poolCount(pool, nowMin)} joined; the minimum is ${pool.minSize}. Choose what happens (Swiggy decides this in production):`),
    h('button', { class: 'btn block', onclick: () => set('guarantee') }, `Guarantee: go ahead at the ₹${feeFor(pool.minSize)} fee`),
    h('button', { class: 'btn block', onclick: () => set('roll') }, 'Roll my order to the next pool'),
    h('button', { class: 'btn block', onclick: () => set('cancel') }, 'Cancel free'));
}

function opsPanel(eco, pool, nowMin, spec) {
  return h('div', { class: 'ops' },
    h('h3', {}, 'Swiggy view (prototype)'),
    h('div', { class: 'row' }, h('span', {}, 'Orders in the pool'), h('b', {}, eco.count)),
    h('div', { class: 'row' }, h('span', {}, 'Rider trips'), h('b', {}, tripsFor(eco.count))),
    h('div', { class: 'row' }, h('span', {}, 'Delivery fee collected'), h('b', {}, rupees(eco.collected))),
    h('div', { class: 'row' }, h('span', {}, 'Trip cost (assumed ₹35)'), h('b', {}, rupees(eco.cost))),
    h('div', { class: 'row' }, h('span', {}, 'Swiggy covers'), h('b', {}, rupees(eco.gap))),
    h('div', { class: 'row' }, h('span', {}, 'Cost of "fee only goes down"'), h('b', {}, rupees(eco.absorbedByGuarantee))));
}

function demoPanel(ctx, spec, pool, nowMin) {
  const today = isoDate(ctx.now);
  const sameDay = spec.date === today;
  const jumpTo = (min) => { const [hh, mm] = [Math.floor(min / 60), min % 60]; setTimeOfDay(hh, mm); };
  return h('div', { class: 'demo-tools' },
    h('h3', {}, 'Demo'),
    spec.kind === 'auto' ? h('div', { class: 'row-gap' },
      h('button', { class: 'btn small', onclick: () => actions.mutatePool(spec, (p) => { p.bonus += 3; }) }, '3 more students join'),
      h('button', { class: 'btn small', onclick: () => actions.mutatePool(spec, (p) => { p.bonus = Math.max(-demoOthers(p, nowMin) + 1, p.bonus - 4); }) }, 'Students drop out')) : null,
    sameDay ? h('div', { class: 'row-gap' },
      h('button', { class: 'btn small', onclick: () => jumpTo(cutoffOf(spec.dropMin) - 30) }, 'Jump: 30 min to cutoff'),
      h('button', { class: 'btn small', onclick: () => jumpTo(cutoffOf(spec.dropMin) + 1) }, 'Jump: past cutoff'),
      h('button', { class: 'btn small', onclick: () => advanceMinutes(15) }, '+15 min')) : null);
}

// ---------- Join flow ----------
function renderJoin(ctx, spec, rid) {
  const pool = getPool(ctx.state, spec);
  const nowMin = nowMinFor(spec, ctx.now);
  if (joinCart.poolId !== spec.id) joinCart = { poolId: spec.id, items: {} };
  const back = () => navigate(`pool/${spec.id}`);

  if (!rid) {
    const list = ctx.cache.restaurants ?? RESTAURANTS;
    return h('div', { class: 'screen fade-in' },
      topBar({ title: 'Choose a restaurant', back: true }),
      h('p', { class: 'sub pad' }, `For the ${formatClock(spec.dropMin)} gate drop. Restaurants: ${ctx.catalog.label}.`),
      h('div', { class: 'pad' },
        [NIGHT_KIT, ...list].map((r) => h('button', { class: 'rest-row', onclick: () => navigate(`pool/${spec.id}/join/${r.id}`) },
          h('span', { class: 'rest-emoji', style: { background: `hsl(${r.hue} 80% 88%)` } }, r.emoji),
          h('span', {}, h('b', {}, r.name), h('div', { class: 'muted' }, `${r.cuisine} · ${r.eta} min`))))));
  }

  const r = rid === 'kit' ? NIGHT_KIT : (ctx.cache.restaurants ?? RESTAURANTS).find((x) => x.id === rid);
  if (!r) return h('div', { class: 'screen' }, topBar({ title: 'Restaurant', back: true }));
  const items = r.menu.filter((it) => (joinCart.items[it.id] ?? 0) > 0).map((it) => ({ id: it.id, name: it.name, price: it.price, qty: joinCart.items[it.id] }));
  const total = items.reduce((s, it) => s + it.price * it.qty, 0);
  const fee = feeFor(poolCount(pool, nowMin) + 1);
  const event = spec.kind === 'event' ? ctx.state.events[spec.eventId] : null;
  const cap = event?.cap ?? null;
  const needCurfew = !ctx.hostel.curfew && spec.dropMin >= 21 * 60 && !ctx.state.profile.curfewAsked && !event;

  const adj = (id, d) => { joinCart.items[id] = Math.max(0, (joinCart.items[id] ?? 0) + d); ctx.rerender(); };
  const confirm = () => {
    actions.mutatePool(spec, (p) => {
      p.members = p.members.filter((m) => m.id !== ctx.me.id);
      p.members.push({ id: ctx.me.id, name: ctx.me.name, restaurantName: r.name, items, itemsTotal: total, lockedFee: feeFor(poolCount(p, nowMin) + 1), joinedMin: nowMin });
    });
    joinCart = { poolId: null, items: {} };
    navigate(`pool/${spec.id}`);
  };

  return h('div', { class: 'screen fade-in' },
    topBar({ title: r.name, back: true }),
    needCurfew ? h('div', { class: 'hint-card' }, 'A late order: what time does your hostel gate close?',
      h('div', { class: 'opt-row' }, [['21:00', '9 PM'], ['22:00', '10 PM'], ['23:00', '11 PM']].map(([v, l]) => optChip(l, false, () => actions.updateHostel({ curfew: v }))),
        optChip('No curfew', false, () => actions.updateProfile({ curfewAsked: true })))) : null,
    h('div', { class: 'pad' },
      r.menu.map((it) => h('div', { class: 'item-line' },
        h('span', {}, vegMark(it.veg), ' ', it.name, h('div', { class: 'muted' }, rupees(it.price))),
        h('div', { class: 'stepper' },
          h('button', { 'aria-label': `Remove ${it.name}`, onclick: () => adj(it.id, -1) }, '−'),
          h('span', {}, joinCart.items[it.id] ?? 0),
          h('button', { 'aria-label': `Add ${it.name}`, onclick: () => adj(it.id, 1) }, '+'))))),
    cap && total ? h('div', { class: 'cap-note', style: { margin: '12px 16px 0' } }, `Hosts cover up to ${rupees(cap)} of your items. You pay ${rupees(Math.max(0, total - cap) + fee)}.`) : null,
    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary block', disabled: !total, onclick: confirm },
        total ? `Join the pool · items ${rupees(total)} + gate fee ₹${fee}` : 'Pick at least one item')));
}

// ---------- Mess Meter ----------
export function meterFor(ctx) {
  const endIso = isoDate(ctx.now);
  const history = generateHistory({ endIso, weeks: 6 });
  return analyse(history, { endIso, weeks: 4, minOrders: 10, live: ctx.state.liveOrders });
}

export function renderMeter(ctx) {
  const a = meterFor(ctx);
  const rows = a.rows;
  const max = Math.max(...rows.map((r) => r.avg), 1);
  return h('div', { class: 'screen fade-in' },
    topBar({ title: 'Mess Meter', back: true }),
    h('p', { class: 'sub pad' }, 'Which mess meals are weak in your hostel, learned from how many students order food instead. Nobody uploads a menu. Demo data: the history here is generated.'),
    section('Last 4 weeks',
      rows.map((r) => h('div', { class: `meter-row ${r.hidden ? 'hidden' : ''}` },
        h('span', {}, `${DAY_LABELS[r.day]} ${MEAL_LABELS[r.meal].toLowerCase()}`),
        h('div', { class: `bar ${r.weak ? 'weak' : ''}` }, h('i', { style: { width: `${Math.round((r.avg / max) * 100)}%` } })),
        h('span', {}, r.hidden ? 'few' : r.weak ? 'weak' : `${r.avg}`))),
      h('p', { class: 'hint' }, `A meal shows as weak when orders run well above the usual ${a.typical} per meal, repeatedly. Meals with fewer than 10 orders are hidden, so one noisy day proves nothing. About ${Math.round(rows.filter((r) => r.weak).reduce((s, r) => s + r.badShare, 0) / Math.max(1, rows.filter((r) => r.weak).length))}% of orders on weak days say the mess was bad.`)),
    h('div', { class: 'hint-card' }, 'Your own reasons count too. When you order from a pool, tap why, and the meter updates.'));
}
