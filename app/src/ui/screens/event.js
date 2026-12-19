// Host dashboard for one event. The screen follows the event's stage:
// collecting -> shortlist -> place -> confirming -> booked -> done.
import { h, rupees } from '../dom.js';
import { topBar, section, optChip, copyButton, qrPlaceholder, note } from '../components.js';
import { icon } from '../icons.js';
import { photoEl } from '../../data/images.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import { guestLink } from '../../core/identity.js';
import { FRIENDS, demoReply } from '../../data/friends.js';
import { RESTAURANTS } from '../../data/mockCatalog.js';
import { bestSlots, slotLabel, rangeLabel, hourLabel, isoDate, dayLabel } from '../../domain/slots.js';
import {
  occasionById, STATUS_LABELS, hostIds, hostNames, repliesOf, deadlineMs, canCloseEarly, formatFor,
  formatReason, yesIds, headcount, quorum, amountHostsOwe, sharesFor, estimateDineout,
} from '../../domain/event.js';
import { searchPlaces, label as dineoutLabel } from '../../services/dineout.js';
import { checkCustom } from '../../domain/split.js';
import { feeFor, cutoffOf, GATE, poolCount } from '../../domain/pool.js';
import { poolSpec, getPool, nowMinFor } from '../../domain/poolSpec.js';
import { formatClock, minutesOfDay } from '../../domain/time.js';

const ui = { budget: 400 };
const placeImg = (url) => { const img = h('img', { src: url, alt: '', loading: 'lazy' }); img.addEventListener('error', () => img.remove()); return img; };

const left = (ms) => {
  if (ms <= 0) return 'deadline passed';
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m}m left`;
};
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function renderEvent(ctx) {
  const ev = ctx.state.events[ctx.route.params[0]];
  if (!ev) {
    return h('div', { class: 'screen' }, topBar({ title: 'Event', back: true }),
      h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Event not found'), h('p', {}, 'It may have been reset.')));
  }
  const o = occasionById(ev.occasion);
  const stages = { collecting, shortlist, place, confirming, booked, done, cancelled };

  return h('div', { class: 'screen event fade-in' },
    topBar({ title: 'Event', back: true, right: h('span', { class: `chip st-${ev.status}` }, STATUS_LABELS[ev.status]) }),
    h('div', { class: 'event-hero' },
      photoEl(o.photo, { w: 1200 }),
      h('div', { class: 'eyebrow' }, icon(o.icon, 14), o.label),
      h('div', { class: 'lead' }, ev.title),
      h('div', { class: 'meta' }, icon('clock', 14), ev.slot ? slotLabel(ev.slot) : `Between ${dayLabel(ev.dates[0])} and ${dayLabel(ev.dates[ev.dates.length - 1])}`),
      h('div', { class: 'meta' }, icon('users', 14), `Hosts: ${hostNames(ev).join(', ')}`)),
    h('div', { class: 'event-grid' },
      h('div', { class: 'main-col' },
        ctx.route.params[1] === 'share' && ev.status === 'collecting' ? sharePanel(ev) : null,
        (stages[ev.status] ?? collecting)(ctx, ev)),
      h('aside', { class: 'side' },
        ev.status === 'cancelled' ? null : linkSection(ev),
        frictionCard(ev))));
}

// ---------- link and sharing ----------
const linkOf = (ev) => guestLink(`join/${ev.id}`);

function sharePanel(ev) {
  const c = ev.metrics.create;
  return section('Your link is ready',
    h('div', { class: 'share-row' },
      h('div', { class: 'stack', style: { flex: 1 } },
        h('div', { class: 'link-box' }, h('code', {}, linkOf(ev)), copyButton(linkOf(ev))),
        h('button', { class: 'btn small', onclick: () => window.open(linkOf(ev), '_blank') }, 'Open the friend view in a new tab')),
      qrPlaceholder(linkOf(ev))),
    h('p', { class: 'hint' }, 'Post it in your group chat. Friends need no login to reply. In production this is a short Swiggy link; ?as=guest is a prototype switch.'),
    c ? h('p', { class: 'hint' }, `Created in ${plural(c.taps, 'tap')} and ${c.sec}s.`) : null);
}

function linkSection(ev) {
  return h('div', { class: 'demo-tools' },
    h('h3', {}, 'Friend link'),
    h('div', { class: 'link-box' }, h('code', {}, linkOf(ev)), copyButton(linkOf(ev))),
    h('div', { class: 'row-gap' },
      h('button', { class: 'btn small', onclick: () => window.open(linkOf(ev), '_blank') }, 'Open friend view'),
      ev.status === 'collecting'
        ? h('button', { class: 'btn small', onclick: () => actions.mutateEvent(ev.id, (e) => {
          const have = new Set(Object.keys(e.replies));
          FRIENDS.filter((f) => !have.has(f.id) && !hostIds(e).includes(f.id)).slice(0, 4)
            .forEach((f) => { e.replies[f.id] = demoReply(f, e.id, e.dates); });
        }) }, 'Add 4 demo replies') : null));
}

// ---------- stage: collecting ----------
function collecting(ctx, ev) {
  const replies = repliesOf(ev);
  const expected = ev.settings.expectedGuests;
  const msLeft = deadlineMs(ev) - ctx.now.getTime();
  const early = canCloseEarly(ev);
  return h('div', {},
    section('Who is free?',
      h('div', { class: 'progress-label' }, h('span', {}, `${replies.length} of about ${expected} replied`), h('span', {}, left(msLeft))),
      h('div', { class: 'meter' }, h('div', { class: 'meter-fill', style: { width: `${Math.min(100, Math.round((replies.length / expected) * 100))}%` } })),
      replies.length
        ? h('div', { class: 'who' }, replies.map((r) => h('span', { class: 'chip' }, r.name + (r.curfew ? ` · gate ${formatClock(r.curfew)}` : ''))))
        : h('p', { class: 'hint' }, 'No replies yet. Share the link above.'),
      early ? note('ok', 'Most friends have replied. You can close early and see the best times.') : null,
      msLeft <= 0 ? note('info', 'The reply deadline has passed. Close and see the best times.') : null,
      h('button', { class: 'btn primary block', disabled: !replies.length, onclick: () => shortlistNow(ctx, ev) },
        replies.length ? `See the best times (${plural(replies.length, 'reply')})` : 'Waiting for the first reply'),
      h('p', { class: 'hint' }, 'Nudge the group by sharing the link again; nobody needs to install anything.')));
}

function shortlistNow(ctx, ev) {
  const slots = bestSlots({
    dates: ev.dates, durationHours: ev.settings.durationHours, preference: ev.preference,
    replies: repliesOf(ev), hostIds: hostIds(ev), returnBufferMin: 30,
    earliest: { date: isoDate(ctx.now), minute: minutesOfDay(ctx.now) + 90 },
  });
  actions.mutateEvent(ev.id, (e) => { e.shortlist = slots; e.status = 'shortlist'; });
}

// ---------- stage: shortlist ----------
function shortlist(ctx, ev) {
  const base = hostIds(ev).length;
  const all = repliesOf(ev).length + base;
  return section('Best times',
    ev.shortlist.length === 0
      ? h('div', {}, note('warn', 'No time works for anyone yet. Wait for more replies or widen the days.'),
        h('button', { class: 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => { e.status = 'collecting'; }) }, 'Back to collecting replies'))
      : h('div', {},
        ev.shortlist.map((s, i) => h('div', { class: `slot-card ${i === 0 ? 'best' : ''}` },
          h('div', { class: 'row-between' }, h('div', { class: 'big' }, slotLabel(s)), i === 0 ? h('span', { class: 'chip ok' }, 'Best') : null),
          h('div', { class: 'count' }, icon('users', 15), `${s.attendeeIds.length + base} of ${all} can make it`),
          s.missing.length
            ? h('div', { class: 'miss' }, `Can't: ${s.missing.map((m) => `${m.name}${m.reason === 'curfew' ? ' (gate closes)' : ''}`).join(', ')}`)
            : h('div', { class: 'miss' }, 'Everyone who replied can come'),
          h('div', { class: 'miss' }, formatReason(ev, s)),
          h('button', { class: i === 0 ? 'btn primary block' : 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => { e.slot = s; e.format = formatFor(e, s); e.status = 'place'; }) }, 'Pick this time'))),
        h('button', { class: 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => { e.status = 'collecting'; }) }, 'Wait for more replies')));
}

// ---------- stage: place ----------
function place(ctx, ev) {
  const slot = ev.slot;
  const people = hostIds(ev).length + slot.attendeeIds.length;
  const setFormat = (f) => actions.mutateEvent(ev.id, (e) => { e.format = f; });
  return h('div', {},
    section('How do you want to do it?',
      h('div', { class: 'opt-row' },
        optChip([icon('utensils', 16), 'Dine out'], ev.format === 'dineout', () => setFormat('dineout')),
        optChip([icon('drop', 16), 'Order in to the gate'], ev.format === 'orderin', () => setFormat('orderin'))),
      h('p', { class: 'hint' }, formatReason(ev, slot))),
    ev.format === 'dineout' ? dineoutPicker(ctx, ev, people) : orderInSetup(ctx, ev));
}

function dineoutPicker(ctx, ev, people) {
  const slot = ev.slot;
  const results = searchPlaces({ people, budgetPerHead: ui.budget, date: slot.date, startHour: slot.start });
  const choose = (r, dealKey) => {
    const est = dealKey === 'pack' ? r.pack : r.free;
    actions.mutateEvent(ev.id, (e) => {
      e.place = {
        id: r.place.id, name: r.place.name, cuisine: r.place.cuisine, dealId: est.deal.id, dealTitle: est.deal.title,
        isFree: est.deal.isFree, perHead: est.perHead, people, total: est.total, hour: slot.start, travelMin: r.place.travelMin,
      };
      e.status = e.settings.confirmStep ? 'confirming' : 'booked';
      if (e.status === 'booked') finishBooking(e);
    });
  };
  return section(`Dine-out places for ${people} people`,
    h('div', { class: 'progress-label' }, h('span', {}, 'Budget per head'), h('span', {}, rupees(ui.budget))),
    h('div', { class: 'opt-row' }, [250, 400, 600].map((b) => optChip(rupees(b), ui.budget === b, () => { ui.budget = b; ctx.rerender(); }))),
    results.map((r) => h('div', { class: `place-card ${r.available ? '' : 'dim'}` },
      h('div', { class: 'place-img' }, r.place.imageUrl ? placeImg(r.place.imageUrl) : null,
        r.available
          ? h('span', { class: 'chip ok' }, icon('check', 12), `Table at ${hourLabel(slot.start)}`)
          : h('span', { class: 'chip high' }, `No table at ${hourLabel(slot.start)}`)),
      h('div', { class: 'place-body' },
        h('div', { class: 'place-name' }, r.place.name),
        h('div', { class: 'place-meta' }, h('span', { class: 'rating-dot' }, icon('star', 11)), `${r.place.rating} · ${r.place.cuisine} · ${r.place.travelMin} min away · ₹${r.place.costForTwo} for two`),
        !r.available && r.nearestHours.length ? h('div', { class: 'muted' }, `Try ${r.nearestHours.map(hourLabel).join(' or ')}`) : null,
        r.fits ? null : h('span', { class: 'chip medium' }, 'Above your budget')),
      h('div', { class: 'deal-row' },
        h('div', {}, h('b', {}, 'Free table booking'), h('div', { class: 'muted' }, `About ${rupees(r.free.perHead)} each, ${rupees(r.free.total)} total (estimate)`),
          r.free.discountHint ? h('div', { class: 'muted' }, `Student Rewards may save about ${rupees(r.free.discountHint)}; verify in the app`) : null),
        h('button', { class: 'btn small primary', disabled: !r.available, onclick: () => choose(r, 'free') }, 'Choose')),
      h('div', { class: 'deal-row' },
        h('div', {}, h('b', {}, r.pack.deal.title), h('div', { class: 'muted' }, `${rupees(r.pack.perHead)} each, fixed: ${rupees(r.pack.total)} total, no surprise bill`),
          h('div', { class: 'muted' }, r.pack.deal.desc)),
        h('button', { class: 'btn small', disabled: !r.available, onclick: () => choose(r, 'pack') }, 'Choose')))),
    h('p', { class: 'hint' }, dineoutLabel));
}

function orderInSetup(ctx, ev) {
  const slot = ev.slot;
  const dropMin = slot.start * 60;
  const setCap = (v) => actions.mutateEvent(ev.id, (e) => { e.cap = v; });
  const go = () => actions.mutateEvent(ev.id, (e) => {
    e.poolId = `evt-${e.id}`;
    e.place = null;
    e.status = e.settings.confirmStep ? 'confirming' : 'booked';
    if (e.status === 'booked') finishBooking(e);
  });
  return section('Order in to the gate',
    h('p', {}, `Everyone orders from any restaurant and the orders arrive together at the ${GATE.name} at ${formatClock(dropMin)}. Orders close at ${formatClock(cutoffOf(dropMin))}.`),
    h('div', { class: 'progress-label' }, h('span', {}, 'You cover each friend up to'), h('span', {}, ev.cap ? rupees(ev.cap) : 'No cap')),
    h('div', { class: 'opt-row' },
      [150, 250, 350].map((v) => optChip(rupees(v), ev.cap === v, () => setCap(v))),
      optChip('No cap', ev.cap === null, () => setCap(null))),
    h('p', { class: 'hint' }, ev.cap ? 'Friends pay anything above the cap and their own delivery fee.' : 'Each friend pays for their own order.'),
    h('button', { class: 'btn primary block', onclick: go }, 'Set up order-in'));
}

// ---------- stage: confirming ----------
function confirming(ctx, ev) {
  const attendees = repliesOf(ev).filter((r) => ev.slot.attendeeIds.includes(r.id));
  const yes = yesIds(ev).length;
  const q = quorum(ev);
  const have = hostIds(ev).length + yes;
  const waiting = attendees.filter((r) => !ev.confirmations[r.id]);
  const needMore = Math.max(0, q - have);
  const blocked = ev.settings.bookAfterQuorum && needMore > 0;
  const orderIn = ev.format === 'orderin';
  return h('div', {},
    section('The plan',
      planSummary(ev),
      h('div', { class: 'progress-label' }, h('span', {}, `${have} confirmed (including hosts)`), h('span', {}, `need ${q}`)),
      h('div', { class: 'meter' }, h('div', { class: 'meter-fill', style: { width: `${Math.min(100, Math.round((have / q) * 100))}%` } })),
      h('div', { class: 'who' }, attendees.map((r) => {
        const v = ev.confirmations[r.id];
        return h('span', { class: `chip ${v === 'yes' ? 'ok' : v === 'no' ? 'high' : ''}` }, `${r.name} · ${v === 'yes' ? 'in' : v === 'no' ? "can't" : 'waiting'}`);
      })),
      h('button', { class: 'btn primary green block', disabled: blocked, onclick: () => actions.mutateEvent(ev.id, finishBooking) },
        blocked ? `Need ${plural(needMore, 'more confirmation')}` : orderIn ? 'Open the pool' : 'Book the table (simulated)'),
      h('button', { class: 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => { e.status = 'cancelled'; }) }, 'Cancel (nothing is booked yet)'),
      h('p', { class: 'hint' }, 'We book only after enough friends confirm, because the booking cannot be changed once made.')),
    waiting.length ? h('div', { class: 'demo-tools' }, h('h3', {}, 'Demo'),
      h('button', { class: 'btn small', onclick: () => actions.mutateEvent(ev.id, (e) => { waiting.slice(0, 3).forEach((r) => { e.confirmations[r.id] = 'yes'; }); }) }, 'Simulate 3 confirmations')) : null);
}

function finishBooking(e) {
  e.status = 'booked';
  e.booking = { ref: `DO${Math.floor(100000 + Math.random() * 899999)}`, at: new Date().toISOString(), simulated: true };
  if (e.format === 'dineout' && e.place) {
    e.place.people = headcount(e);
    e.place.total = e.place.perHead * e.place.people;
  }
  if (e.format === 'orderin') e.poolId = `evt-${e.id}`;
}

function planSummary(ev) {
  const lines = [h('div', {}, h('b', {}, slotLabel(ev.slot)))];
  if (ev.format === 'dineout' && ev.place) {
    lines.push(h('div', {}, `${ev.place.name} · ${ev.place.dealTitle}`),
      h('div', { class: 'muted' }, `About ${rupees(ev.place.perHead)} each, ${rupees(ev.place.total)} for ${ev.place.people} (estimate)`));
  } else {
    lines.push(h('div', {}, `Order in to the ${GATE.name}, drop ${formatClock(ev.slot.start * 60)}`),
      h('div', { class: 'muted' }, ev.cap ? `Hosts cover each friend up to ${rupees(ev.cap)}` : 'Each friend pays for their own order'));
  }
  return h('div', { class: 'stack', style: { marginBottom: '10px' } }, lines);
}

// ---------- stage: booked ----------
function booked(ctx, ev) {
  const orderIn = ev.format === 'orderin';
  const spec = orderIn ? poolSpec(ctx.state, `evt-${ev.id}`) : null;
  const pool = spec ? getPool(ctx.state, spec) : null;
  const total = amountHostsOwe(ev, pool);
  const guestIds = yesIds(ev);
  const shares = sharesFor(ev, total, guestIds);
  const names = Object.fromEntries([...ev.cohosts, ...FRIENDS, { id: ev.hostId, name: ev.hostName }].map((p) => [p.id, p.name]));
  const setMode = (mode) => actions.mutateEvent(ev.id, (e) => { e.pay.mode = mode; e.pay.paid = {}; });
  const modes = [['cohosts_equal', 'Co-hosts split'], ['everyone', 'Everyone splits'], ['one', 'I pay all']]
    .concat(!orderIn && ev.cohosts.length ? [['cohosts_custom', 'Custom split']] : []);
  const custom = ev.pay.mode === 'cohosts_custom' && !orderIn;
  const chk = custom ? checkCustom(total, shares) : { ok: true, diff: 0 };

  return h('div', {},
    section('Booked',
      note('ok', orderIn
        ? `The gate drop is open until ${formatClock(cutoffOf(ev.slot.start * 60))}. Friends join with their own order.`
        : `Table booked (simulated). Reference ${ev.booking.ref}. Friends are told the time and place.`),
      planSummary(ev),
      orderIn ? h('div', { class: 'stack' },
        h('div', {}, `${plural(pool.members.length, 'friend')} ordered so far; pool fee now ₹${feeFor(pool.members.length || 1)} each`),
        h('button', { class: 'btn block', onclick: () => navigate(`pool/${spec.id}`) }, 'Open the pool')) : null),

    section('Money',
      h('div', { class: 'opt-row' }, modes.map(([m, l]) => optChip(l, ev.pay.mode === m, () => setMode(m)))),
      total === 0
        ? h('p', { class: 'hint' }, orderIn ? (ev.cap ? 'Nothing owed yet. It grows as friends order.' : 'No cap set: each friend pays for their own order.') : '')
        : h('div', {},
          h('div', { class: 'progress-label' }, h('span', {}, orderIn ? 'Hosts owe so far' : 'Total (estimate)'), h('b', {}, rupees(total))),
          Object.entries(shares).map(([id, amt]) => h('div', { class: 'money-row' },
            h('span', {}, names[id] ?? id),
            custom && hostIds(ev).includes(id)
              ? h('input', { type: 'number', min: 0, value: amt, 'aria-label': `Share of ${names[id]}`, onchange: (e) => actions.mutateEvent(ev.id, (x) => { x.pay.custom = { ...shares, ...x.pay.custom, [id]: Number(e.target.value) || 0 }; }) })
              : h('b', {}, rupees(amt)),
            ev.pay.paid[id]
              ? h('span', { class: 'paid' }, 'Paid ✓')
              : h('button', { class: 'btn small', onclick: () => actions.mutateEvent(ev.id, (x) => { x.pay.paid[id] = true; }) }, id === ev.hostId ? 'Pay (demo)' : 'Mark paid (demo)'))),
          custom && !chk.ok ? note('warn', `Shares are off by ${rupees(Math.abs(chk.diff))}. They must add up to ${rupees(total)}.`) : null),
      h('p', { class: 'hint' }, 'Payment requests are simulated. A real version would use Swiggy payments and the Dineout bill flow.')),

    orderIn && Object.keys(ev.confirmations).length ? h('div', { class: 'demo-tools' }, h('h3', {}, 'Demo'),
      h('button', { class: 'btn small', onclick: () => simulateOrders(ctx, ev, spec) }, 'Simulate friends ordering')) : null,

    h('div', { class: 'pad', style: { marginTop: '14px' } },
      h('button', { class: 'btn primary block', onclick: () => actions.mutateEvent(ev.id, (e) => { e.status = 'done'; }) }, 'The event happened: add memories')));
}

function simulateOrders(ctx, ev, spec) {
  const yes = yesIds(ev);
  const names = Object.fromEntries(FRIENDS.map((f) => [f.id, f.name]));
  const nowMin = nowMinFor(spec, ctx.now);
  actions.mutatePool(spec, (p) => {
    yes.filter((id) => !p.members.some((m) => m.id === id)).slice(0, 4).forEach((id, i) => {
      const r = RESTAURANTS[(i + 1) % RESTAURANTS.length];
      const picks = r.menu.slice(i % 2, (i % 2) + 2);
      const items = picks.map((it) => ({ id: it.id, name: it.name, price: it.price, qty: 1 }));
      const itemsTotal = items.reduce((s, it) => s + it.price * it.qty, 0);
      p.members.push({ id, name: names[id] ?? id, restaurantName: r.name, items, itemsTotal, lockedFee: feeFor(poolCount(p, nowMin) + 1), joinedMin: nowMin, demo: true });
    });
  });
}

// ---------- stage: done ----------
function done(ctx, ev) {
  const myNote = ev.memories.find((m) => m.personId === ctx.me.id);
  let text = myNote?.text ?? '';
  const keep = { '30d': '30 days', '1y': '1 year', forever: 'forever' }[ev.settings.memoryKeep];
  return h('div', {},
    ev.settings.memories
      ? h('div', { class: 'memory-card' },
        h('div', { class: 'eyebrow' }, 'Memory'),
        h('div', { class: 'lead' }, ev.title),
        h('div', { class: 'muted' }, `${slotLabel(ev.slot)} · ${ev.place?.name ?? `${GATE.name} drop`}`),
        ev.memories.length ? ev.memories.map((m) => h('div', { class: 'note' }, h('b', {}, m.name), m.text)) : h('p', { class: 'hint' }, 'No notes yet. Add one line about the night.'),
        h('textarea', { class: 'note-input', maxlength: 140, placeholder: 'One line you want to remember', oninput: (e) => { text = e.target.value; } }, text),
        h('button', { class: 'btn primary block', onclick: () => {
          if (!text.trim()) return;
          actions.mutateEvent(ev.id, (e) => {
            e.memories = e.memories.filter((m) => m.personId !== ctx.me.id);
            e.memories.push({ personId: ctx.me.id, name: ctx.me.name, text: text.trim(), at: new Date().toISOString() });
          });
        } }, myNote ? 'Update my note' : 'Save my note'),
        h('p', { class: 'hint' }, `Text only, no photos. Visible to people in the event. Kept for ${keep}. A reminder next year: "Last year on this day..."`))
      : section('Done', h('p', {}, 'Memory notes are switched off for this event.')));
}

function cancelled(ctx, ev) {
  return section('Cancelled', h('p', {}, 'Nothing was booked, so there is nothing to refund.'),
    h('button', { class: 'btn block', onclick: () => navigate('plans') }, 'Back to Plans'));
}

// ---------- friction meter ----------
function frictionCard(ev) {
  const rs = repliesOf(ev).filter((r) => r.metrics);
  const avgTaps = rs.length ? (rs.reduce((s, r) => s + r.metrics.taps, 0) / rs.length).toFixed(1) : null;
  const avgSec = rs.length ? Math.round(rs.reduce((s, r) => s + r.metrics.sec, 0) / rs.length) : null;
  const c = ev.metrics.create;
  const mins = ev.booking ? Math.max(1, Math.round((new Date(ev.booking.at) - new Date(ev.createdAt)) / 60000)) : null;
  return h('div', { class: 'friction' },
    h('b', {}, icon('clock', 16), 'Friction meter (prototype)'),
    h('ul', {},
      c ? h('li', {}, `Creating this event: ${plural(c.taps, 'tap')}, ${c.sec}s`) : null,
      avgTaps ? h('li', {}, `A friend's reply: ${avgTaps} taps, about ${avgSec}s (${plural(rs.length, 'real reply')})`) : h('li', {}, 'No timed friend replies yet. Use the friend view.'),
      mins ? h('li', {}, `Idea to booked: ${plural(mins, 'minute')} in this test`) : null),
    h('small', {}, 'Typing is not counted. Compare with how long the same plan takes in your group chat.'));
}
