// The co-host invite page. Opened from a link or QR; one tap accepts.
// A co-host shares the bill and sees how the plan is going. No login.
import { h, rupees } from '../dom.js';
import { guestBar, shareRow, note } from '../components.js';
import { icon } from '../icons.js';
import { photoEl } from '../../data/images.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import { updateGuest, guestLink } from '../../core/identity.js';
import { occasionById, hostIds, hostNames, repliesOf, STATUS_LABELS, amountHostsOwe, sharesFor } from '../../domain/event.js';
import { slotLabel } from '../../domain/slots.js';
import { poolSpec, getPool } from '../../domain/poolSpec.js';

export function renderCohost(ctx) {
  const [eventId, token] = ctx.route.params;
  const ev = ctx.state.events[eventId];
  const institute = ctx.hostel?.institute;
  if (!ev || ev.cohostToken !== token) {
    return h('div', { class: 'screen' }, guestBar('Co-host invite', institute),
      h('div', { class: 'guest-card' }, h('b', {}, 'This invite is not valid'),
        h('p', { class: 'muted' }, 'The event may have been deleted, or the host made a new invite. Ask them to send the link again.')));
  }
  const me = ctx.me;
  const o = occasionById(ev.occasion);
  const isCohost = ev.cohosts.some((c) => c.id === me.id);
  const head = h('div', { class: 'guest-top' },
    photoEl(o.photo, { w: 1200 }),
    h('div', { class: 'guest-top-body' },
      h('div', { class: 'eyebrow' }, icon(o.icon, 14), o.label),
      h('div', { class: 'lead' }, ev.title),
      h('div', { class: 'meta' }, `Hosted by ${ev.hostName}`)));

  if (isCohost) return h('div', { class: 'screen guest fade-in' }, guestBar('Co-host', institute), head, cohostHome(ctx, ev));

  let name = me.name ?? '';
  const accept = () => {
    const n = name.trim();
    if (!n) return;
    updateGuest({ name: n });
    actions.addCohost(ev.id, { id: me.id, name: n });
  };
  return h('div', { class: 'screen guest fade-in' }, guestBar('Co-host invite', institute), head,
    h('div', { class: 'guest-card' },
      h('b', { class: 'q' }, `${ev.hostName} invited you to co-host`),
      h('p', { class: 'muted' }, 'Co-hosts help run the plan and split the bill with the host. You will see replies, the time and the place, and what you owe.'),
      h('b', {}, 'Your name'),
      h('input', { type: 'text', value: name, placeholder: 'So everyone knows it is you', 'aria-label': 'Your name', oninput: (e) => { name = e.target.value; } }),
      h('button', { class: 'btn primary green block', onclick: () => { accept(); ctx.rerender(); } }, icon('check', 16), 'Accept and co-host'),
      h('p', { class: 'hint' }, 'You can leave any time by asking the host to remove you.')));
}

function cohostHome(ctx, ev) {
  const orderIn = ev.format === 'orderin';
  const spec = orderIn ? poolSpec(ctx.state, `evt-${ev.id}`) : null;
  const pool = spec ? getPool(ctx.state, spec) : null;
  const total = amountHostsOwe(ev, pool);
  const shares = total ? sharesFor(ev, total, Object.entries(ev.confirmations).filter(([, v]) => v === 'yes').map(([k]) => k)) : null;
  const mine = shares?.[ctx.me.id];
  const link = guestLink(`join/${ev.id}`);
  return h('div', {},
    h('div', { class: 'guest-card' },
      h('div', { class: 'hint-card ok' }, icon('check', 16), h('div', {}, `You are a co-host with ${hostNames(ev).filter((n) => n !== ctx.me.name).join(' and ') || ev.hostName}.`)),
      h('div', { class: 'row-between' }, h('b', {}, 'Where it stands'), h('span', { class: `chip st-${ev.status}` }, STATUS_LABELS[ev.status])),
      h('p', { class: 'muted' }, `${repliesOf(ev).length} friends have replied.${ev.slot ? ` Time: ${slotLabel(ev.slot)}.` : ''}${ev.place ? ` Place: ${ev.place.name}.` : ''}`),
      mine ? h('p', {}, h('b', {}, `Your share so far: ${rupees(mine)}`), h('span', { class: 'muted' }, ' (estimate, split among hosts)')) : h('p', { class: 'muted' }, 'Your share shows up here once a place is booked.')),
    h('div', { class: 'guest-card' },
      h('b', {}, 'Help get replies'),
      h('p', { class: 'muted' }, 'Send the friend link to your own group too. Anyone who opens it can reply with no login.'),
      shareRow(link, `Free for ${ev.title}? Tap when you can make it:`)),
    h('div', { class: 'guest-card' }, note('info', 'The host picks the time and place. You will see them here as soon as they are set.')));
}
