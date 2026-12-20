// Host dashboard for one event. The screen follows the event's stage:
// collecting -> shortlist -> place -> confirming -> booked -> done.
import { h, rupees } from '../dom.js';
import { topBar, section, optChip, copyButton, qrPlaceholder, shareRow, note, BRAND } from '../components.js';
import { icon } from '../icons.js';
import { photoEl } from '../../data/images.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import { guestLink } from '../../core/identity.js';
import { FRIENDS, demoReply } from '../../data/friends.js';
import { RESTAURANTS } from '../../data/mockCatalog.js';
import { bestSlots, evaluateSlot, slotLabel, rangeLabel, hourLabel, hoursOfDay, isoDate, dayLabel } from '../../domain/slots.js';
import {
  occasionById, STATUS_LABELS, hostIds, hostNames, repliesOf, deadlineMs, canCloseEarly, formatFor,
  formatReason, yesIds, headcount, quorum, amountHostsOwe, sharesFor, estimateDineout, coverOf, coverText, coveredAmount, payText, voteTally,
} from '../../domain/event.js';
import { searchPlaces, label as dineoutLabel } from '../../services/dineout.js';
import { checkCustom } from '../../domain/split.js';
import { feeFor, cutoffOf, GATE, poolCount } from '../../domain/pool.js';
import { poolSpec, getPool, nowMinFor } from '../../domain/poolSpec.js';
import { startGroupOrder } from './pools.js';
import { formatClock, minutesOfDay } from '../../domain/time.js';

const ui = { budget: 400, invite: {}, custom: null, confirmDelete: null, confirmCancel: null };
const placeImg = (url) => { const img = h('img', { src: url, alt: '', loading: 'lazy' }); img.addEventListener('error', () => img.remove()); return img; };

const left = (ms) => {
  if (ms <= 0) return 'deadline passed';
  const m = Math.round(ms / 60000);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m left` : `${m}m left`;
};
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

const STEPS = [['collecting', 'Replies'], ['shortlist', 'Time'], ['place', 'Place'], ['confirming', 'Confirm'], ['booked', 'Booked']];

// Go back to an earlier step without losing the replies. Anything chosen after that step is cleared,
// and friends who already confirmed are asked again, because the plan they said yes to changed.
function goBack(ctx, ev, key) {
  const fresh = key === 'shortlist' ? slotsFor(ctx, ev) : null;
  actions.mutateEvent(ev.id, (e) => {
    e.status = key;
    e.confirmations = {};
    e.booking = null;
    if (key === 'collecting') { e.slot = null; e.place = null; e.format = null; e.shortlist = []; }
    if (key === 'shortlist') { e.slot = null; e.place = null; e.format = null; e.shortlist = fresh; }
    if (key === 'place') { e.place = null; }
  });
}
const CAN_GO_BACK = ['collecting', 'shortlist', 'place', 'confirming'];

function stepper(ctx, ev) {
  if (ev.status === 'cancelled') return null;
  const at = ev.status === 'done' ? STEPS.length : STEPS.findIndex(([k]) => k === ev.status);
  const back = CAN_GO_BACK.includes(ev.status);
  return h('ol', { class: 'stepper-bar', 'aria-label': 'Progress' }, STEPS.map(([k, l], i) => {
    const klass = i < at ? 'done' : i === at ? 'now' : '';
    const inner = [h('i', {}, i < at ? icon('check', 12) : String(i + 1)), l];
    return i < at && back
      ? h('li', { class: klass }, h('button', { type: 'button', class: 'step-btn', title: `Go back to ${l}`, 'aria-label': `Go back to ${l}`, onclick: () => goBack(ctx, ev, k) }, inner))
      : h('li', { class: klass, 'aria-current': i === at ? 'step' : null }, inner);
  }));
}

export function renderEvent(ctx) {
  const ev = ctx.state.events[ctx.route.params[0]];
  if (!ev) {
    return h('div', { class: 'screen' }, topBar({ title: 'Event', back: true }),
      h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Event not found'), h('p', {}, 'It may have been deleted.'),
        h('button', { class: 'btn', onclick: () => navigate('plans') }, 'Back to Plans')));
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
      h('div', { class: 'meta' }, icon('users', 14), `Hosts: ${hostNames(ev).join(', ')} · about ${ev.settings.expectedGuests} friends invited`),
      h('div', { class: 'meta' }, icon('receipt', 14), payText(ev))),
    stepper(ctx, ev),
    h('div', { class: 'event-grid' },
      h('div', { class: 'main-col' },
        ctx.route.params[1] === 'share' && ev.status === 'collecting' ? sharePanel(ev) : null,
        (stages[ev.status] ?? collecting)(ctx, ev)),
      h('aside', { class: 'side' },
        ev.status === 'cancelled' ? null : linkSection(ev),
        ['cancelled', 'done'].includes(ev.status) ? null : cohostSection(ctx, ev),
        frictionCard(ev),
        manageSection(ctx, ev))));
}

// ---------- link and sharing ----------
const linkOf = (ev) => guestLink(`join/${ev.id}`);
const cohostLinkOf = (ev) => guestLink(`cohost/${ev.id}/${ev.cohostToken}`);

function sharePanel(ev) {
  const c = ev.metrics.create;
  return section('Your link is ready',
    h('div', { class: 'share-row' },
      h('div', { class: 'stack', style: { flex: 1 } },
        h('div', { class: 'link-box' }, h('code', {}, linkOf(ev))),
        shareRow(linkOf(ev), `Free for ${ev.title}? Tap when you can make it, no login needed:`),
        h('button', { class: 'btn small', onclick: () => window.open(linkOf(ev), '_blank') }, 'Open the friend view in a new tab')),
      qrPlaceholder(linkOf(ev))),
    h('p', { class: 'hint' }, 'Post it in your group chat or let people scan the code. Friends need no login to reply. In production this is a short Swiggy link; ?as=guest is a prototype switch.'),
    c ? h('p', { class: 'hint' }, `Created in ${plural(c.taps, 'tap')} and ${c.sec}s.`) : null);
}

function linkSection(ev) {
  return h('div', { class: 'demo-tools' },
    h('h3', {}, 'Friend link'),
    h('div', { class: 'link-box' }, h('code', {}, linkOf(ev)), copyButton(linkOf(ev))),
    h('div', { class: 'row-gap' },
      h('a', { class: 'btn small wa', href: `https://wa.me/?text=${encodeURIComponent(`Free for ${ev.title}? Tap when you can make it: ${linkOf(ev)}`)}`, target: '_blank', rel: 'noopener' }, icon('share', 14), 'WhatsApp'),
      h('button', { class: 'btn small', onclick: () => window.open(linkOf(ev), '_blank') }, 'Open friend view'),
      ev.status === 'collecting'
        ? h('button', { class: 'btn small', onclick: () => actions.mutateEvent(ev.id, (e) => {
          const have = new Set(Object.keys(e.replies));
          FRIENDS.filter((f) => !have.has(f.id) && !hostIds(e).includes(f.id)).slice(0, 4)
            .forEach((f) => { e.replies[f.id] = demoReply(f, e.id, e.dates, e.placeOptions ?? []); });
        }) }, 'Add 4 demo replies') : null));
}

// Co-hosts join by link or QR. They are not picked by name when the event is made.
function cohostSection(ctx, ev) {
  const url = cohostLinkOf(ev);
  const open = ui.invite[ev.id];
  const full = ev.cohosts.length >= 3;
  const demoPick = FRIENDS.find((f) => !hostIds(ev).includes(f.id));
  return h('div', { class: 'demo-tools cohost' },
    h('h3', {}, 'Co-hosts'),
    h('p', { class: 'hint', style: { margin: '0 0 8px' } }, 'Co-hosts split the bill and can reach the same plan. They join with a link, so you can add them at any point.'),
    h('div', { class: 'who' },
      h('span', { class: 'chip brand' }, `${ev.hostName} (you)`),
      ev.cohosts.map((c) => h('span', { class: 'chip' }, c.name,
        h('button', { class: 'chip-x', 'aria-label': `Remove ${c.name}`, onclick: () => actions.removeCohost(ev.id, c.id) }, icon('x', 12))))),
    open ? h('div', { class: 'invite-box' },
      h('div', { class: 'share-row' },
        h('div', { class: 'stack', style: { flex: 1, minWidth: 0 } },
          h('div', { class: 'link-box' }, h('code', {}, url)),
          shareRow(url, `Co-host ${ev.title} with me on ${BRAND.name}. Tap to accept:`)),
        qrPlaceholder(url)),
      h('div', { class: 'row-gap' },
        h('button', { class: 'btn small', onclick: () => window.open(url, '_blank') }, 'Open invite as the co-host'),
        demoPick ? h('button', { class: 'btn small', onclick: () => actions.addCohost(ev.id, demoPick) }, `Add ${demoPick.name} (demo)`) : null,
        h('button', { class: 'btn small', onclick: () => { ui.invite[ev.id] = false; ctx.rerender(); } }, 'Close'))) : null,
    open ? null : h('button', { class: 'btn small', disabled: full, onclick: () => { ui.invite[ev.id] = true; ctx.rerender(); } }, icon('plus', 14), full ? 'Co-host limit reached' : 'Invite a co-host'));
}

function manageSection(ctx, ev) {
  const armed = ui.confirmDelete === ev.id;
  const cancelArmed = ui.confirmCancel === ev.id;
  const canCancel = !['cancelled', 'done'].includes(ev.status);
  const arm = (key) => { ui[key] = ev.id; setTimeout(() => { if (ui[key] === ev.id) { ui[key] = null; ctx.rerender(); } }, 4000); ctx.rerender(); };
  return h('div', { class: 'demo-tools manage' },
    h('h3', {}, 'Manage'),
    canCancel ? h('button', { class: `btn small ${cancelArmed ? 'danger' : ''}`, onclick: () => {
      if (!cancelArmed) { arm('confirmCancel'); return; }
      ui.confirmCancel = null;
      actions.mutateEvent(ev.id, (e) => { e.status = 'cancelled'; });
    } }, icon('x', 14), cancelArmed ? 'Tap again to cancel the plan' : 'Cancel this plan') : null,
    h('button', { class: `btn small ${armed ? 'danger' : ''}`, onclick: () => {
      if (!armed) { arm('confirmDelete'); return; }
      ui.confirmDelete = null;
      actions.deleteEvent(ev.id);
      navigate('plans');
    } }, icon('x', 14), armed ? 'Tap again to delete for good' : 'Delete this event'),
    h('p', { class: 'hint', style: { margin: '8px 0 0' } }, 'Cancelling tells friends the plan is off and keeps it in your list. Deleting removes the event, replies and any batch tied to it for everyone. Friends who open the link will see it is gone.'));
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
      h('div', { class: 'next-box' },
        h('div', { class: 'next-title' }, 'What next?'),
        h('button', { class: 'btn primary block', disabled: !replies.length, onclick: () => planForMe(ctx, ev) },
          icon('sparkle', 16), replies.length ? 'Plan it for me' : 'Waiting for the first reply'),
        h('p', { class: 'hint' }, 'Picks the best time and the place friends voted for, then asks them to confirm. Nothing is booked until you check it.'),
        h('button', { class: 'btn block', onclick: () => shortlistNow(ctx, ev) }, replies.length ? 'I\'ll choose the time myself' : 'Set the time myself'))),
    votesSection(ev));
}

// The host's shortlist and how friends voted. Shown while replies come in and when choosing the place.
function votesSection(ev, { title = 'Friends\' votes on places' } = {}) {
  const tally = voteTally(ev);
  if (!tally.length) return null;
  const top = tally[0].voters.length;
  return section(title,
    tally.map((o, i) => h('div', { class: `vote-row ${i === 0 && top ? 'lead' : ''}` },
      h('div', { class: 'vote-main' }, h('b', {}, o.name), h('small', { class: 'muted' }, o.cuisine),
        h('div', { class: 'vote-bar' }, h('i', { style: { width: `${top ? Math.round((o.voters.length / Math.max(1, top)) * 100) : 0}%` } }))),
      h('span', { class: 'vote-n' }, o.voters.length ? plural(o.voters.length, 'vote') : 'no votes'))),
    h('p', { class: 'hint' }, top ? `Voted by: ${tally[0].voters.join(', ')} for ${tally[0].name}.` : 'Votes appear as friends reply.'));
}

function slotsFor(ctx, ev) {
  return bestSlots({
    dates: ev.dates, durationHours: ev.settings.durationHours, preference: ev.preference,
    replies: repliesOf(ev), hostIds: hostIds(ev), returnBufferMin: 30,
    earliest: { date: isoDate(ctx.now), minute: minutesOfDay(ctx.now) + 90 },
  });
}

function shortlistNow(ctx, ev) {
  const slots = slotsFor(ctx, ev);
  actions.mutateEvent(ev.id, (e) => { e.shortlist = slots; e.status = 'shortlist'; });
}

// A time the host typed in. Everyone who replied is asked, even if their times did not fit.
function useSlot(e, slot, custom) {
  const invited = custom ? Object.keys(e.replies) : null;
  e.slot = invited ? { ...slot, invitedIds: invited } : slot;
  e.format = formatFor(e, e.slot);
  e.status = 'place';
}

// One tap: best time, the right format, a table that fits (or an order-in batch), then confirm.
function planForMe(ctx, ev) {
  const slot = slotsFor(ctx, ev)[0];
  if (!slot) { shortlistNow(ctx, ev); return; }
  const people = hostIds(ev).length + slot.attendeeIds.length;
  actions.mutateEvent(ev.id, (e) => {
    useSlot(e, slot, false);
    if (e.format === 'dineout') {
      const order = voteTally(e).filter((o) => o.kind === 'dineout').map((o) => o.id);
      const voted = order.length ? searchPlaces({ people, budgetPerHead: 2000, date: slot.date, startHour: slot.start })
        .filter((r) => order.includes(r.place.id) && r.available)
        .sort((a, b) => order.indexOf(a.place.id) - order.indexOf(b.place.id))[0] : null;
      const hit = voted ?? searchPlaces({ people, budgetPerHead: ui.budget, date: slot.date, startHour: slot.start }).find((r) => r.available && r.fits)
        ?? searchPlaces({ people, budgetPerHead: 600, date: slot.date, startHour: slot.start }).find((r) => r.available);
      if (!hit) return; // nothing free: stay on the place step
      applyPlace(e, hit, 'free', people, slot);
    } else {
      e.poolId = `evt-${e.id}`;
      e.place = null;
      e.status = 'confirming';
    }
  });
}

// ---------- stage: shortlist ----------
function shortlist(ctx, ev) {
  const base = hostIds(ev).length;
  const all = repliesOf(ev).length + base;
  return h('div', {},
    section('Suggested times',
      h('p', { class: 'hint', style: { marginTop: 0 } }, 'Ranked by how many friends can come. Or set your own time below.'),
      ev.shortlist.length === 0
        ? note('warn', 'No time works for anyone yet. Wait for more replies, or set your own time.')
        : ev.shortlist.map((s, i) => h('div', { class: `slot-card ${i === 0 ? 'best' : ''}` },
          h('div', { class: 'row-between' }, h('div', { class: 'big' }, slotLabel(s)), i === 0 ? h('span', { class: 'chip ok' }, 'Best') : h('span', { class: 'chip' }, 'Suggested')),
          h('div', { class: 'count' }, icon('users', 15), `${s.attendeeIds.length + base} of ${all} can make it`),
          s.missing.length
            ? h('div', { class: 'miss' }, `Can't: ${s.missing.map((m) => `${m.name}${m.reason === 'curfew' ? ' (gate closes)' : ''}`).join(', ')}`)
            : h('div', { class: 'miss' }, 'Everyone who replied can come'),
          h('div', { class: 'miss' }, formatReason(ev, s)),
          h('button', { class: i === 0 ? 'btn primary outline block' : 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => useSlot(e, s, false)) }, 'Pick this time'))),
      h('div', { class: 'next-box' },
        h('div', { class: 'next-title' }, 'Not sure which one?'),
        ev.shortlist.length ? h('button', { class: 'btn primary block', onclick: () => planForMe(ctx, ev) }, icon('sparkle', 16), 'Plan it for me: best time and a place') : null,
        h('button', { class: 'link-btn', onclick: () => actions.mutateEvent(ev.id, (e) => { e.status = 'collecting'; }) }, 'Wait for more replies instead'))),
    customTime(ctx, ev, base, all));
}

function customTime(ctx, ev, base, all) {
  ui.custom = ui.custom?.eventId === ev.id ? ui.custom : { eventId: ev.id, date: ev.dates[0], start: ev.preference === 'lunch' ? 13 : 19, hours: ev.settings.durationHours };
  const c = ui.custom;
  const set = (patch) => { Object.assign(c, patch); ctx.rerender(); };
  const slot = evaluateSlot({ date: c.date, start: c.start, durationHours: c.hours, replies: repliesOf(ev), hostIds: hostIds(ev) });
  const free = slot.attendeeIds.length + base;
  const hours = hoursOfDay().filter((hh) => hh + c.hours <= 22);
  return section('Choose your own time',
    h('div', { class: 'time-pick' },
      h('label', { class: 'field' }, h('span', {}, 'Day'),
        h('select', { onchange: (e) => set({ date: e.target.value }) }, ev.dates.map((d) => h('option', { value: d, selected: d === c.date }, dayLabel(d))))),
      h('label', { class: 'field' }, h('span', {}, 'Starts at'),
        h('select', { onchange: (e) => set({ start: Number(e.target.value) }) }, hours.map((hh) => h('option', { value: hh, selected: hh === c.start }, hourLabel(hh)))))),
    h('div', { class: 'opt-row' }, [2, 3, 4].map((n) => optChip(`${n} hours`, c.hours === n, () => set({ hours: n, start: Math.min(c.start, 22 - n) })))),
    h('div', { class: 'slot-card' },
      h('div', { class: 'big' }, `${dayLabel(c.date)} · ${rangeLabel(slot.start, slot.end)}`),
      h('div', { class: 'count' }, icon('users', 15), repliesOf(ev).length ? `${free} of ${all} look free` : 'Nobody has replied yet'),
      slot.missing.length ? h('div', { class: 'miss' }, `May not make it: ${slot.missing.map((m) => m.name).join(', ')}. They are still asked.`) : null,
      h('div', { class: 'miss' }, formatReason(ev, slot)),
      h('button', { class: 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => useSlot(e, slot, true)) }, 'Use this time')));
}

// ---------- stage: place ----------
function place(ctx, ev) {
  const slot = ev.slot;
  const people = hostIds(ev).length + slot.attendeeIds.length;
  const setFormat = (f) => actions.mutateEvent(ev.id, (e) => { e.format = f; });
  return h('div', {},
    h('div', { class: 'change-row top' },
      h('span', {}, slotLabel(slot)),
      h('button', { class: 'link-btn', onclick: () => goBack(ctx, ev, 'shortlist') }, 'Change the time')),
    section('How do you want to do it?',
      h('div', { class: 'opt-row' },
        optChip([icon('utensils', 16), 'Dine out'], ev.format === 'dineout', () => setFormat('dineout')),
        optChip([icon('drop', 16), 'Order in to the gate'], ev.format === 'orderin', () => setFormat('orderin'))),
      h('p', { class: 'hint' }, formatReason(ev, slot))),
    ev.format === 'dineout' ? null : votesSection(ev, { title: 'Where friends want to order from' }),
    ev.format === 'dineout' ? dineoutPicker(ctx, ev, people) : orderInSetup(ctx, ev));
}

function applyPlace(e, r, dealKey, people, slot) {
  const est = dealKey === 'pack' ? r.pack : r.free;
  e.place = {
    id: r.place.id, name: r.place.name, cuisine: r.place.cuisine, dealId: est.deal.id, dealTitle: est.deal.title,
    isFree: est.deal.isFree, perHead: est.perHead, people, total: est.total, hour: slot.start, travelMin: r.place.travelMin,
  };
  e.status = 'confirming'; // always a review step: nothing is booked until the host taps Book
}

function dineoutPicker(ctx, ev, people) {
  const slot = ev.slot;
  const tally = Object.fromEntries(voteTally(ev).map((o) => [o.id, o.voters.length]));
  const shortlisted = (id) => id in tally;
  const results = searchPlaces({ people, budgetPerHead: ui.budget, date: slot.date, startHour: slot.start })
    .sort((a, b) => Number(shortlisted(b.place.id)) - Number(shortlisted(a.place.id)) || (tally[b.place.id] ?? 0) - (tally[a.place.id] ?? 0));
  const choose = (r, dealKey) => actions.mutateEvent(ev.id, (e) => applyPlace(e, r, dealKey, people, slot));
  return section(`Dine-out places for ${people} people`,
    h('div', { class: 'progress-label' }, h('span', {}, 'Budget per head'), h('span', {}, rupees(ui.budget))),
    h('div', { class: 'opt-row' }, [250, 400, 600].map((b) => optChip(rupees(b), ui.budget === b, () => { ui.budget = b; ctx.rerender(); }))),
    results.map((r) => h('div', { class: `place-card ${r.available ? '' : 'dim'}` },
      h('div', { class: 'place-img' }, r.place.imageUrl ? placeImg(r.place.imageUrl) : null,
        r.available
          ? h('span', { class: 'chip ok' }, icon('check', 12), `Table at ${hourLabel(slot.start)}`)
          : h('span', { class: 'chip high' }, `No table at ${hourLabel(slot.start)}`)),
      h('div', { class: 'place-body' },
        h('div', { class: 'place-name' }, r.place.name, shortlisted(r.place.id) ? h('span', { class: 'chip brand', style: { marginLeft: '8px' } }, `${plural(tally[r.place.id], 'vote')}`) : null),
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

// Who pays for friends' orders. The host can change this at any time, even while friends are ordering.
function coverEditor(ctx, ev) {
  const c = coverOf(ev);
  const set = (patch) => actions.mutateEvent(ev.id, (e) => { e.cover = { ...coverOf(e), ...patch }; delete e.cap; });
  return h('div', { class: 'cover-editor' },
    h('div', { class: 'q-label' }, 'Who pays for friends\' orders?'),
    h('div', { class: 'opt-row' },
      optChip('Everyone pays their own', c.mode === 'own', () => set({ mode: 'own' })),
      optChip('I cover up to a limit', c.mode === 'cap', () => set({ mode: 'cap' })),
      optChip('I cover everything', c.mode === 'all', () => set({ mode: 'all' }))),
    c.mode === 'cap' ? h('div', {},
      h('div', { class: 'opt-row' }, [150, 250, 350, 500].map((v) => optChip(rupees(v), c.cap === v, () => set({ cap: v }))),
        h('label', { class: 'cap-input' }, 'Or type', h('input', { type: 'number', min: 50, max: 5000, step: 10, value: c.cap, 'aria-label': 'Limit per friend in rupees',
          onchange: (e) => set({ cap: Math.max(0, Number(e.target.value) || 0) }) }))),
      h('p', { class: 'hint' }, `Friends pay anything above ${rupees(c.cap)} of their own order.`)) : null,
    c.mode === 'all' ? h('p', { class: 'hint' }, 'Friends can order anything they like and the hosts pay for it. A limit keeps the bill predictable.') : null,
    c.mode === 'own' ? h('p', { class: 'hint' }, 'Nothing is covered. Everyone pays for what they order, plus their share of the delivery.') : null,
    h('p', { class: 'hint' }, 'You can change this any time, even while friends are ordering.'));
}

// When it arrives and who places the orders. Changeable any time.
function orderModeEditor(ctx, ev) {
  const dropMin = ev.slot.start * 60;
  const upd = (patch) => actions.mutateEvent(ev.id, (e) => Object.assign(e, patch));
  return h('div', {},
    h('div', { class: 'q-label' }, 'When should it arrive?'),
    h('div', { class: 'opt-row' },
      optChip(`Shared batch at ${formatClock(dropMin)}`, ev.delivery !== 'now', () => upd({ delivery: 'batch' })),
      optChip('Order right now', ev.delivery === 'now', () => upd({ delivery: 'now' }))),
    h('p', { class: 'hint' }, ev.delivery === 'now'
      ? 'Friends can order straight away. Each order is delivered the normal way, ₹35 delivery each.'
      : `Cheaper: one rider for the whole batch, and the fee falls as more friends order. Orders close at ${formatClock(cutoffOf(dropMin))}.`),
    h('div', { class: 'q-label' }, 'Who places the orders?'),
    h('div', { class: 'opt-row' },
      optChip('Everyone from their phone', ev.orderBy !== 'common', () => upd({ orderBy: 'phones' })),
      optChip('I order for everyone', ev.orderBy === 'common', () => upd({ orderBy: 'common' }))),
    h('p', { class: 'hint' }, ev.orderBy === 'common'
      ? 'You pick the food in one common order. The hosts pay for it.'
      : 'Each friend picks their own food from their phone.'));
}

function orderInSetup(ctx, ev) {
  const go = () => actions.mutateEvent(ev.id, (e) => {
    e.poolId = `evt-${e.id}`;
    e.place = null;
    e.status = 'confirming'; // always a review step
  });
  return section('Order in to the gate',
    h('p', {}, `Everyone eats where they are and the food comes to ${GATE.name}, right outside the hostel.`),
    orderModeEditor(ctx, ev),
    ev.orderBy === 'common' ? null : coverEditor(ctx, ev),
    h('button', { class: 'btn primary block', onclick: go }, 'Continue'));
}

// ---------- stage: confirming ----------
function confirming(ctx, ev) {
  const attendees = repliesOf(ev).filter((r) => (ev.slot.invitedIds ?? ev.slot.attendeeIds).includes(r.id));
  const yes = yesIds(ev).length;
  const q = quorum(ev);
  const have = hostIds(ev).length + yes;
  const waiting = attendees.filter((r) => !ev.confirmations[r.id]);
  const needMore = Math.max(0, q - have);
  const blocked = ev.settings.confirmStep && ev.settings.bookAfterQuorum && needMore > 0;
  const orderIn = ev.format === 'orderin';
  return h('div', {},
    section('The plan',
      planSummary(ev),
      h('div', { class: 'change-row' },
        h('span', {}, 'Not what you wanted?'),
        h('button', { class: 'link-btn', onclick: () => goBack(ctx, ev, 'shortlist') }, 'Change the time'),
        h('button', { class: 'link-btn', onclick: () => goBack(ctx, ev, 'place') }, orderIn ? 'Change how to order' : 'Change the place')),
      ev.settings.confirmStep ? h('div', { class: 'progress-label' }, h('span', {}, `${have} confirmed (including hosts)`), h('span', {}, `need ${q}`)) : note('info', 'Friends are not asked to confirm for this event. Check the plan, then book.'),
      ev.settings.confirmStep ? h('div', { class: 'meter' }, h('div', { class: 'meter-fill', style: { width: `${Math.min(100, Math.round((have / q) * 100))}%` } })) : null,
      ev.settings.confirmStep ? h('div', { class: 'who' }, attendees.map((r) => {
        const v = ev.confirmations[r.id];
        return h('span', { class: `chip ${v === 'yes' ? 'ok' : v === 'no' ? 'high' : ''}` }, `${r.name} · ${v === 'yes' ? 'in' : v === 'no' ? "can't" : 'waiting'}`);
      })) : null,
      h('button', { class: 'btn primary green block', disabled: blocked, onclick: () => actions.mutateEvent(ev.id, finishBooking) },
        blocked ? `Need ${plural(needMore, 'more confirmation')}` : orderIn ? 'Start ordering' : 'Book the table (simulated)'),
      h('p', { class: 'hint' }, payText(ev) + '. To call it off, use Cancel this plan under Manage.'),
      orderIn && ev.orderBy !== 'common' ? coverEditor(ctx, ev) : null,
      h('p', { class: 'hint' }, 'We book only after enough friends confirm, because a booking cannot be changed once made. Until then you can go back and change anything.')),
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
    lines.push(h('div', {}, ev.delivery === 'now' ? `Order in to ${GATE.name}, ordering open now` : `Order in to ${GATE.name}, batch at ${formatClock(ev.slot.start * 60)}`),
      h('div', { class: 'muted' }, ev.orderBy === 'common' ? 'The hosts place one common order for everyone' : coverText(ev)));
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
        ? (ev.delivery === 'now' ? 'Ordering is open now.' : `The batch is open until ${formatClock(cutoffOf(ev.slot.start * 60))}.`)
        : `Table booked (simulated). Reference ${ev.booking.ref}. Friends are told the time and place.`),
      planSummary(ev),
      orderIn ? orderInPanel(ctx, ev, spec, pool) : null),

    section('Money',
      h('div', { class: 'opt-row' }, modes.map(([m, l]) => optChip(l, ev.pay.mode === m, () => setMode(m)))),
      total === 0
        ? h('p', { class: 'hint' }, orderIn ? (coverOf(ev).mode === 'own' ? 'Nothing owed: each friend pays for their own order.' : 'Nothing owed yet. It grows as friends order.') : '')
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

    orderIn && ev.orderBy !== 'common' && Object.keys(ev.confirmations).length ? h('div', { class: 'demo-tools' }, h('h3', {}, 'Demo'),
      h('button', { class: 'btn small', onclick: () => simulateOrders(ctx, ev, spec) }, 'Simulate friends ordering')) : null,

    h('div', { class: 'pad', style: { marginTop: '14px' } },
      h('button', { class: 'btn primary block', onclick: () => actions.mutateEvent(ev.id, (e) => { e.status = 'done'; }) }, 'The event happened: add memories')));
}

function orderInPanel(ctx, ev, spec, pool) {
  const mine = pool.members.find((m) => m.id === ctx.me.id);
  const n = pool.members.length;
  return h('div', { class: 'stack' },
    h('div', {}, ev.delivery === 'now'
      ? `${plural(n, 'order')} placed so far. Delivery is ₹35 each.`
      : `${plural(n, 'friend')} ordered so far; batch fee now ₹${feeFor(n || 1)} each`),
    h('details', { class: 'fold-lite' }, h('summary', {}, 'Change how ordering works'), orderModeEditor(ctx, ev)),
    ev.orderBy === 'common'
      ? h('div', {},
        mine?.group ? h('div', { class: 'hint-card ok' }, icon('check', 16), h('div', {}, `Group order placed: ${rupees(mine.itemsTotal)} for everyone.`)) : null,
        h('button', { class: 'btn primary block', onclick: () => startGroupOrder(spec.id) }, mine?.group ? 'Change the group order' : 'Build the group order'),
        h('p', { class: 'hint' }, 'Friends do not need to do anything. The hosts pay for this order.'))
      : h('div', {},
        h('div', { class: 'row-gap' },
          h('button', { class: 'btn primary block', onclick: () => navigate(`pool/${spec.id}/join`) }, mine ? 'Change my order' : 'Order my food'),
          h('button', { class: 'btn block', onclick: () => navigate(`pool/${spec.id}`) }, 'See the batch')),
        coverEditor(ctx, ev),
        h('p', { class: 'hint' }, 'Friends open their link and tap Choose my food. Changing the cover updates what they see right away.')));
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
        h('div', { class: 'muted' }, `${slotLabel(ev.slot)} · ${ev.place?.name ?? `${GATE.name} order-in`}`),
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
