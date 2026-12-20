// The friend's page. Opened from a link, no app and no login by default.
// Steps: name + availability -> wait -> "I'm in" -> details -> memory note.
import { h, rupees } from '../dom.js';
import { guestBar, optChip } from '../components.js';
import { icon } from '../icons.js';
import { photoEl } from '../../data/images.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import { updateGuest } from '../../core/identity.js';
import * as friction from '../../services/friction.js';
import {
  WINDOWS, windowCells, dayLabel, hoursOfDay, cellKey, hourLabel, slotLabel,
} from '../../domain/slots.js';
import { occasionById, hostNames, repliesOf, quorum, yesIds, hostIds, coverText, coverOf, payText } from '../../domain/event.js';
import { formatClock } from '../../domain/time.js';
import { feeFor, cutoffOf, GATE } from '../../domain/pool.js';

let draft = { eventId: null, cells: new Set(), curfew: null, expanded: null, votes: new Set() };

export function renderJoinPage(ctx) {
  const ev = ctx.state.events[ctx.route.params[0]];
  if (!ev) {
    return h('div', { class: 'screen' }, guestBar('Link not found'),
      h('div', { class: 'guest-card' }, h('b', {}, 'This link is not valid'), h('p', {}, 'Ask your friend to send it again. (In the prototype, events live in this browser only.)')));
  }
  const me = ctx.me;
  const reply = ev.replies[me.id];
  const o = occasionById(ev.occasion);

  const head = h('div', { class: 'guest-top' },
    photoEl(o.photo, { w: 1200 }),
    h('div', { class: 'guest-top-body' },
      h('div', { class: 'eyebrow' }, icon(o.icon, 14), o.label),
      h('div', { class: 'lead' }, ev.title),
      h('div', { class: 'meta' }, `Hosted by ${hostNames(ev).join(' and ')}`),
      h('div', { class: 'guest-pay' }, icon('receipt', 14), payText(ev))));

  const body = !me.name || !reply
    ? replyForm(ctx, ev)
    : afterReply(ctx, ev, reply);

  return h('div', { class: 'screen guest fade-in' }, guestBar('Friend view', ctx.hostel?.institute), head, body);
}

// ---------- step 1: name and availability ----------
function replyForm(ctx, ev) {
  const me = ctx.me;
  if (draft.eventId !== ev.id) { draft = { eventId: ev.id, cells: new Set(), curfew: null, expanded: null, votes: new Set() }; friction.cancel(`reply-${ev.id}`); }
  friction.start(`reply-${ev.id}`);

  if (ev.settings.guestLogin && !me.loggedIn) {
    return h('div', { class: 'guest-card' },
      h('b', {}, 'Sign in to reply'),
      h('p', { class: 'muted' }, 'The host asked for a Swiggy login. (Simulated here.)'),
      h('button', { class: 'btn primary block', onclick: () => { updateGuest({ loggedIn: true, name: me.name || 'Friend' }); ctx.rerender(); } }, 'Continue with Swiggy'));
  }

  const toggleWindow = (date, w) => {
    const cells = windowCells(date, w);
    const all = cells.every((c) => draft.cells.has(c));
    cells.forEach((c) => (all ? draft.cells.delete(c) : draft.cells.add(c)));
    ctx.rerender();
  };
  const toggleHour = (date, hh) => {
    const c = cellKey(date, hh);
    draft.cells.has(c) ? draft.cells.delete(c) : draft.cells.add(c);
    ctx.rerender();
  };
  const wholeDay = (date) => {
    const cells = WINDOWS.flatMap((w) => windowCells(date, w));
    const all = cells.every((c) => draft.cells.has(c));
    cells.forEach((c) => (all ? draft.cells.delete(c) : draft.cells.add(c)));
    ctx.rerender();
  };

  let typedName = me.name || ''; // the latest name typed, even before the page redraws
  const submit = () => {
    const name = typedName.trim();
    if (!name) return;
    const metrics = friction.stop(`reply-${ev.id}`) ?? { taps: 0, sec: 0 };
    actions.mutateEvent(ev.id, (e) => {
      e.replies[me.id] = { id: me.id, name, cells: [...draft.cells], curfew: draft.curfew, votes: [...draft.votes], at: new Date().toISOString(), metrics };
    });
    draft = { eventId: null, cells: new Set(), curfew: null, expanded: null, votes: new Set() };
  };

  const days = ev.dates.map((date) => {
    const some = WINDOWS.some((w) => windowCells(date, w).some((c) => draft.cells.has(c)));
    return h('div', { class: 'avail-day' },
      h('div', { class: 'avail-head' }, h('span', {}, dayLabel(date)),
        h('span', {},
          h('button', { onclick: () => wholeDay(date) }, 'Free all day'),
          ' ',
          h('button', { onclick: () => { draft.expanded = draft.expanded === date ? null : date; ctx.rerender(); } }, draft.expanded === date ? 'Less' : 'Hours'))),
      h('div', { class: 'win-row' }, WINDOWS.map((w) => {
        const cells = windowCells(date, w);
        const n = cells.filter((c) => draft.cells.has(c)).length;
        const cls = n === cells.length ? 'all' : n ? 'some' : '';
        return h('button', { class: `win ${cls}`, 'aria-pressed': String(n === cells.length), onclick: () => toggleWindow(date, w) },
          w.label, h('small', {}, `${hourLabel(w.from)}`));
      })),
      draft.expanded === date ? h('div', { class: 'hours' }, hoursOfDay().map((hh) =>
        h('button', { class: `hour ${draft.cells.has(cellKey(date, hh)) ? 'on' : ''}`, 'aria-pressed': String(draft.cells.has(cellKey(date, hh))), onclick: () => toggleHour(date, hh) }, hourLabel(hh)))) : null,
      some ? null : null);
  });

  // The send button reflects the name as it is typed. Typing does not redraw the page (that would
  // drop the keyboard focus), so the button is updated in place.
  const sendLabel = (name) => (draft.cells.size === 0 ? 'Pick at least one free block' : name.trim() ? 'Send my times' : 'Add your name first');
  const sendBtn = h('button', { class: 'btn primary block', disabled: !(me.name || '').trim() || draft.cells.size === 0, onclick: submit }, sendLabel(me.name || ''));
  const onName = (e) => {
    const name = e.target.value;
    typedName = name;
    updateGuest({ name });
    sendBtn.disabled = !name.trim() || draft.cells.size === 0;
    sendBtn.textContent = sendLabel(name);
  };

  return h('div', {},
    h('div', { class: 'guest-card' },
      h('b', {}, 'Your name'),
      h('input', { type: 'text', value: me.name ?? '', placeholder: 'So the hosts know it is you', 'aria-label': 'Your name', oninput: onName }),
      h('b', {}, 'When are you free?'),
      h('p', { class: 'muted' }, 'Tap the parts of the day you are free. One tap per block.'),
      days,
      h('b', { style: { display: 'block', marginTop: '14px' } }, 'Does your hostel gate close early?'),
      h('div', { class: 'opt-row' },
        [[null, 'No'], ['21:00', '9 PM'], ['22:00', '10 PM'], ['23:00', '11 PM']].map(([v, l]) => optChip(l, draft.curfew === v, () => { draft.curfew = v; ctx.rerender(); }))),
      h('p', { class: 'hint' }, 'Only used to avoid plans that make you miss the gate.'),
      ev.placeOptions?.length ? h('div', { class: 'guest-votes' },
        h('b', { style: { display: 'block', marginTop: '14px' } }, 'Where would you like to go?'),
        h('p', { class: 'muted' }, 'The hosts shortlisted these. Tap any you like, or skip.'),
        ev.placeOptions.map((o) => {
          const on = draft.votes.has(o.id);
          return h('button', { type: 'button', class: `np-place ${on ? 'on' : ''}`, 'aria-pressed': String(on), onclick: () => { on ? draft.votes.delete(o.id) : draft.votes.add(o.id); ctx.rerender(); } },
            h('span', { class: 'np-place-img' }, o.imageUrl ? h('img', { src: o.imageUrl, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }) : null),
            h('span', { class: 'np-place-body' }, h('b', {}, o.name), h('small', {}, o.cuisine), h('small', { class: 'muted' }, o.meta)),
            h('span', { class: 'np-check' }, on ? icon('check', 14) : null));
        })) : null,
      sendBtn));
}

// ---------- step 2+: after replying ----------
function afterReply(ctx, ev, reply) {
  const me = ctx.me;
  const mine = ev.confirmations[me.id];
  const inSlot = ev.slot?.attendeeIds.includes(me.id) || ev.slot?.invitedIds?.includes(me.id);

  if (['collecting', 'shortlist'].includes(ev.status)) {
    return h('div', { class: 'guest-card' },
      h('b', { class: 'q' }, 'Thanks, your times are in'),
      h('p', { class: 'muted' }, `${repliesOf(ev).length} ${repliesOf(ev).length === 1 ? 'friend has' : 'friends have'} replied. The hosts will pick the best time and you will see it here.`),
      reply.metrics ? h('p', { class: 'hint' }, `Replying took you ${reply.metrics.taps} taps and about ${reply.metrics.sec}s.`) : null,
      h('button', { class: 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => { delete e.replies[me.id]; }) }, 'Change my times'));
  }

  if (ev.status === 'cancelled') return h('div', { class: 'guest-card' }, h('b', {}, 'This plan was cancelled'));

  const plan = h('div', { class: 'stack' },
    h('div', { class: 'big', style: { fontWeight: 800, fontSize: '18px' } }, ev.slot ? slotLabel(ev.slot) : ''),
    ev.place ? h('div', {}, `${ev.place.name}, about ${ev.place.travelMin} min away`) : null,
    ev.format === 'orderin' ? h('div', {}, ev.delivery === 'now' ? `Order in to ${GATE.name}. You can order right now.` : `Order in to ${GATE.name} at ${formatClock(ev.slot.start * 60)}. Order by ${formatClock(cutoffOf(ev.slot.start * 60))}.`) : null,
    ev.place ? h('div', { class: 'muted' }, `About ${rupees(ev.place.perHead)} each (estimate). ${payText(ev)}.`) : null,
    ev.place ? null : h('div', { class: 'muted' }, payText(ev)));

  if (!inSlot) {
    return h('div', { class: 'guest-card' }, h('b', {}, 'A time was picked, and it did not fit your times'),
      h('p', { class: 'muted' }, 'You are not counted for this one. The hosts can pick another time if many friends cannot make it.'), plan);
  }

  if (ev.status === 'place') {
    return h('div', { class: 'guest-card' }, h('b', {}, 'Time picked'), plan, h('p', { class: 'muted' }, 'The hosts are choosing the place. You will get a link to confirm.'));
  }

  if (ev.status === 'confirming') {
    return h('div', { class: 'guest-card' }, h('b', {}, 'Are you in?'), plan,
      h('p', { class: 'muted' }, `${hostIds(ev).length + yesIds(ev).length} confirmed. We book once ${quorum(ev)} are in, so nobody pays for an empty table.`),
      mine ? h('div', { class: 'hint-card ok' }, icon('check', 16), mine === 'yes' ? "You're in" : "You said you can't make it")
        : h('div', { class: 'row-gap' },
          h('button', { class: 'btn primary green', onclick: () => actions.mutateEvent(ev.id, (e) => { e.confirmations[me.id] = 'yes'; }) }, "I'm in"),
          h('button', { class: 'btn', onclick: () => actions.mutateEvent(ev.id, (e) => { e.confirmations[me.id] = 'no'; }) }, "Can't make it")),
      mine ? h('button', { class: 'btn block', onclick: () => actions.mutateEvent(ev.id, (e) => { delete e.confirmations[me.id]; }) }, 'Change my answer') : null);
  }

  if (ev.status === 'booked') {
    const going = mine === 'yes' || !ev.settings.confirmStep;
    return h('div', { class: 'guest-card' }, h('b', { class: 'q' }, 'Booked'), plan,
      going && ev.format === 'orderin'
        ? h('div', {},
          ev.orderBy === 'common'
            ? h('p', { class: 'muted' }, `The hosts are ordering for everyone, so there is nothing for you to do. See you at the gate${ev.delivery === 'now' ? '' : ` around ${formatClock(ev.slot.start * 60)}`}.`)
            : h('p', { class: 'muted' }, `${coverText(ev)}. ${ev.delivery === 'now' ? 'Delivery is ₹35 each.' : `The batch fee is about ₹${feeFor(Math.max(1, yesIds(ev).length))} and drops as more friends order.`}`),
          h('button', { class: ev.orderBy === 'common' ? 'btn block' : 'btn primary block', onclick: () => navigate(`pool/evt-${ev.id}/join`) }, ev.orderBy === 'common' ? 'Add my own order' : (ev.delivery === 'now' ? 'Order my food' : 'Choose my food')),
          h('button', { class: 'btn block', onclick: () => navigate(`pool/evt-${ev.id}`) }, 'See who has ordered'))
        : going ? h('p', { class: 'muted' }, 'See you there.') : null);
  }

  // done
  const myNote = ev.memories.find((m) => m.personId === me.id);
  let text = myNote?.text ?? '';
  return h('div', { class: 'guest-card' }, h('b', {}, 'The event is done'), ev.settings.memories ? h('div', {},
    ev.memories.map((m) => h('div', { class: 'note' }, h('b', {}, m.name), m.text)),
    h('textarea', { class: 'note-input', maxlength: 140, placeholder: 'One line you want to remember', oninput: (e) => { text = e.target.value; } }, text),
    h('button', { class: 'btn primary block', onclick: () => {
      if (!text.trim()) return;
      actions.mutateEvent(ev.id, (e) => {
        e.memories = e.memories.filter((m) => m.personId !== me.id);
        e.memories.push({ personId: me.id, name: me.name, text: text.trim(), at: new Date().toISOString() });
      });
    } }, 'Save my note')) : null);
}
