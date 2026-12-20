// Plans tab: your events, and the create form. The host answers who, who pays, when and where
// on the page; the rest sits under "More settings" with defaults.
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { photoEl, photo } from '../../data/images.js';
import { PLACES } from '../../data/dineout.js';
import { topBar, optChip, settingRow } from '../components.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import {
  OCCASIONS, SETTING_META, PAY_CHOICES, newEvent, newEventId, defaultTitle, occasionById, STATUS_LABELS, hostIds,
} from '../../domain/event.js';
import { isoDate, slotLabel, dateRange, dayLabel } from '../../domain/slots.js';
import * as friction from '../../services/friction.js';

const fresh = () => ({ occasion: 'birthday', days: 7, meal: 'dinner', title: '', overrides: {}, creating: false, from: null, to: null, guests: null, payMode: null, perHead: null, format: null, places: [], saveDefaults: false });
let form = fresh();

export function eventCard(ev) {
  const o = occasionById(ev.occasion);
  const when = ev.slot ? slotLabel(ev.slot) : `${Object.keys(ev.replies).length} replies so far`;
  return h('button', { class: 'event-card', onclick: () => navigate(`e/${ev.id}`) },
    h('div', { class: 'event-thumb' }, photoEl(o.photo, { w: 240 })),
    h('div', {}, h('div', { class: 't' }, ev.title), h('div', { class: 'm' }, `${o.label} · ${when}`)),
    h('span', { class: `chip st-${ev.status}` }, STATUS_LABELS[ev.status]));
}

export function renderPlans(ctx) {
  if (ctx.route.params[0] === 'new') return renderNew(ctx);
  friction.cancel('create');
  form = fresh();

  const mine = Object.values(ctx.state.events)
    .filter((e) => hostIds(e).includes(ctx.me.id))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const active = mine.filter((e) => !['done', 'cancelled'].includes(e.status));
  const past = mine.filter((e) => e.status === 'done');

  return h('div', { class: 'screen plans fade-in' },
    topBar({ title: 'Plans' }),
    h('div', { class: 'plans-hero' },
      photoEl('friendsDinner', { w: 1200 }),
      h('h2', {}, 'Getting everyone together, minus the group chat'),
      h('p', {}, 'Share one link. Friends tap when they are free. We find the best time and place, and split the bill.'),
      h('div', {}, h('button', { class: 'btn light', onclick: () => navigate('plans/new') }, icon('plus', 16), 'Start a party'))),
    mine.length === 0 ? h('div', { class: 'plans-wrap' },
      h('div', { class: 'steps3' },
        h('div', {}, h('b', {}, '1. Share'), 'Post the link in your group. No login for friends.'),
        h('div', {}, h('b', {}, '2. Pick'), 'We rank the best three times from everyone\'s replies.'),
        h('div', {}, h('b', {}, '3. Book'), 'Dine out or order in. Co-hosts split the bill.'))) : null,
    active.length ? h('div', { class: 'plans-wrap' }, h('h2', { class: 'section-title', style: { marginTop: '24px' } }, 'Upcoming'), h('div', { class: 'events-grid' }, active.map(eventCard))) : null,
    past.length ? h('div', { class: 'plans-wrap' }, h('h2', { class: 'section-title', style: { marginTop: '24px' } }, 'Memories'), h('div', { class: 'events-grid' }, past.map(eventCard))) : null);
}

// The questions every host should answer sit on the page; the rest fold away with defaults.
const UP_FRONT = new Set(['expectedGuests', 'payMode', 'format']);
const MAX_OPTIONS = 4;

function placeChoices(ctx, format) {
  if (format === 'orderin') {
    return (ctx.cache.restaurants ?? []).slice(0, 8).map((r) => ({
      id: r.id, kind: 'delivery', name: r.name, cuisine: r.cuisine, imageUrl: r.imageUrl ?? (r.image ? photo(r.image, 400) : null),
      meta: `${r.rating ? `★ ${r.rating.toFixed(1)} · ` : ''}${r.eta} min to the gate`,
    }));
  }
  return PLACES.map((p) => ({
    id: p.id, kind: 'dineout', name: p.name, cuisine: p.cuisine, imageUrl: p.imageUrl,
    meta: `★ ${p.rating} · ₹${p.costForTwo} for two · ${p.travelMin} min away`,
  }));
}

function renderNew(ctx) {
  friction.start('create');
  const defaults = ctx.state.profile.eventDefaults;
  if (form.guests == null) form.guests = defaults.expectedGuests;
  if (form.payMode == null) form.payMode = PAY_CHOICES.some(([v]) => v === defaults.payMode) ? defaults.payMode : 'cohosts_equal';
  if (form.format == null) form.format = defaults.format;
  const splits = form.payMode === 'everyone' || form.payMode === 'cohosts_equal';
  const settings = { ...defaults, ...form.overrides, expectedGuests: form.guests, payMode: form.payMode, format: form.format, perHead: splits ? form.perHead : null };
  const choices = placeChoices(ctx, form.format);
  // Picks made for one format do not carry over to the other.
  form.places = form.places.filter((id) => choices.some((c) => c.id === id));

  // Days friends can choose from: a preset from today, or dates the host picks (up to 14 days).
  const today = isoDate(ctx.now);
  const MAX_DAYS = 14;
  const dayCount = (a, b) => Math.round((new Date(`${b}T00:00`) - new Date(`${a}T00:00`)) / 86_400_000) + 1;
  if (form.days === 'pick') {
    form.from = form.from && form.from >= today ? form.from : today;
    form.to = form.to && form.to >= form.from ? form.to : form.from;
    if (dayCount(form.from, form.to) > MAX_DAYS) form.to = dateRange(form.from, MAX_DAYS).pop();
  }
  const range = form.days === 'pick' ? { start: form.from, days: dayCount(form.from, form.to) } : { start: today, days: form.days };

  const create = () => {
    if (form.creating) return; // a double tap must not make two events
    form.creating = true;
    if (form.saveDefaults) actions.updateEventDefaults({ ...form.overrides, expectedGuests: form.guests, payMode: form.payMode, format: form.format });
    const ev = newEvent({
      id: newEventId(),
      occasion: form.occasion,
      title: form.title.trim() || defaultTitle(form.occasion, ctx.me.name),
      host: { id: ctx.me.id, name: ctx.me.name },
      startDate: range.start,
      days: range.days,
      preference: form.meal,
      settings,
      placeOptions: choices.filter((c) => form.places.includes(c.id)),
      nowIso: ctx.now.toISOString(),
    });
    ev.metrics.create = friction.stop('create');
    actions.addEvent(ev);
    form = fresh();
    navigate(`e/${ev.id}/share`);
  };

  const rr = () => ctx.rerender();
  const chips = (items, current, set) => h('div', { class: 'opt-row' }, items.map(([value, label]) =>
    optChip(label, current === value, () => { set(value); rr(); })));
  const step = (n, title, sub, ...kids) => h('section', { class: 'np-step' },
    h('div', { class: 'np-head' }, h('span', { class: 'np-num' }, n), h('div', {}, h('h2', {}, title), sub ? h('p', {}, sub) : null)),
    ...kids);
  const setGuests = (v) => { form.guests = Math.min(30, Math.max(2, v)); rr(); };
  const togglePlace = (id) => {
    form.places = form.places.includes(id) ? form.places.filter((x) => x !== id) : form.places.length < MAX_OPTIONS ? [...form.places, id] : form.places;
    rr();
  };
  const pay = PAY_CHOICES.find(([v]) => v === form.payMode);
  const rest = SETTING_META.filter((m) => !UP_FRONT.has(m.key));

  return h('div', { class: 'screen new-event fade-in' },
    topBar({ title: 'Start a party', back: true }),

    step(1, 'What are we celebrating?', null,
      h('div', { class: 'occ-grid' }, OCCASIONS.map((o) =>
        h('button', { type: 'button', class: `occ ${form.occasion === o.id ? 'on' : ''}`, 'aria-pressed': String(form.occasion === o.id), onclick: () => { form.occasion = o.id; rr(); } },
          photoEl(o.photo, { w: 400 }), h('span', {}, icon(o.icon, 16), o.label)))),
      h('label', { class: 'field' }, h('span', {}, 'Party name'),
        h('input', { type: 'text', value: form.title, placeholder: defaultTitle(form.occasion, ctx.me.name), oninput: (e) => { form.title = e.target.value; } }))),

    step(2, 'Who is coming, and who pays?', 'Friends see this before they reply, so nobody is surprised by the bill.',
      h('div', { class: 'np-guests' },
        h('span', { class: 'q-label' }, 'How many friends are you inviting?'),
        h('div', { class: 'stepper big' },
          h('button', { type: 'button', 'aria-label': 'Fewer friends', onclick: () => setGuests(form.guests - 1) }, icon('minus', 18)),
          h('input', { type: 'number', min: 2, max: 30, value: form.guests, 'aria-label': 'Number of friends', onchange: (e) => setGuests(Number(e.target.value) || 2) }),
          h('button', { type: 'button', 'aria-label': 'More friends', onclick: () => setGuests(form.guests + 1) }, icon('plus', 18)))),
      h('p', { class: 'hint' }, 'Used to tell you when most people have replied, and to find a table big enough.'),
      h('span', { class: 'q-label' }, 'Who pays?'),
      h('div', { class: 'np-pay' }, PAY_CHOICES.map(([v, label, sub]) =>
        h('button', { type: 'button', class: `np-pay-opt ${form.payMode === v ? 'on' : ''}`, 'aria-pressed': String(form.payMode === v), onclick: () => { form.payMode = v; rr(); } },
          h('b', {}, label), h('small', {}, sub)))),
      splits ? h('div', { class: 'np-split' },
        h('span', { class: 'q-label' }, form.payMode === 'everyone' ? 'How much does each person pay?' : 'How much does each co-host pay?'),
        h('div', { class: 'opt-row' },
          optChip('Split the bill equally', form.perHead == null, () => { form.perHead = null; rr(); }),
          optChip('A fixed amount each', form.perHead != null, () => { form.perHead = form.perHead ?? 300; rr(); })),
        form.perHead != null ? h('div', { class: 'np-amount' },
          h('div', { class: 'opt-row' }, [150, 250, 300, 500].map((v) => optChip(`₹${v}`, form.perHead === v, () => { form.perHead = v; rr(); }))),
          h('label', { class: 'cap-input' }, 'Or type ₹', h('input', { type: 'number', min: 50, max: 5000, step: 10, value: form.perHead, 'aria-label': 'Amount each person pays, in rupees',
            onchange: (e) => { form.perHead = Math.min(5000, Math.max(50, Number(e.target.value) || 50)); rr(); } }))) : null,
        h('p', { class: 'hint' }, form.perHead == null
          ? (form.payMode === 'everyone' ? 'The final bill is divided equally between everyone who comes, you included.' : 'You and your co-hosts share the final bill equally.')
          : form.payMode === 'everyone'
            ? `Each friend who comes pays up to ₹${form.perHead}. You cover whatever is left. Friends see this before they reply.`
            : `Each co-host pays up to ₹${form.perHead}. You cover whatever is left.`)) : null),

    step(3, 'When?', 'Friends tap the times they are free inside this range.',
      h('span', { class: 'q-label' }, 'Which days could work?'),
      chips([[3, 'Next 3 days'], [7, 'Next 7 days'], [10, 'Next 10 days'], ['pick', 'Pick dates']], form.days, (v) => { form.days = v; }),
      form.days === 'pick' ? h('div', { class: 'two' },
        h('label', { class: 'field' }, h('span', {}, 'From'),
          h('input', { type: 'date', min: today, value: form.from, onchange: (e) => { form.from = e.target.value || today; rr(); } })),
        h('label', { class: 'field' }, h('span', {}, 'To'),
          h('input', { type: 'date', min: form.from, max: dateRange(form.from, MAX_DAYS).pop(), value: form.to, onchange: (e) => { form.to = e.target.value || form.from; rr(); } }))) : null,
      form.days === 'pick' ? h('p', { class: 'hint' }, range.days === 1
        ? `Just ${dayLabel(range.start)}. Friends tap the times they are free that day.`
        : `${dayLabel(range.start)} to ${dayLabel(form.to)}, ${range.days} days. Pick the same day twice for a single day; up to ${MAX_DAYS} days.`) : null,
      h('span', { class: 'q-label' }, 'Lunch or dinner?'),
      chips([['dinner', 'Dinner'], ['lunch', 'Lunch'], ['any', 'Any time']], form.meal, (v) => { form.meal = v; })),

    step(4, 'Where?', 'Optional. Shortlist a few places and friends vote while they reply.',
      chips([['auto', 'Decide for me'], ['dineout', 'Dine out'], ['orderin', 'Order in to the gate']], form.format, (v) => { form.format = v; }),
      h('p', { class: 'hint' }, form.format === 'auto' ? 'We go out if everyone has 3 free hours, otherwise we order in. You can shortlist dine-out places now.'
        : form.format === 'orderin' ? 'Restaurants that deliver to your hostel, live from Swiggy.' : 'Places with a table booking near campus (sample Dineout data).'),
      choices.length ? h('div', { class: 'np-places' }, choices.map((c) => {
        const on = form.places.includes(c.id);
        return h('button', { type: 'button', class: `np-place ${on ? 'on' : ''}`, 'aria-pressed': String(on), disabled: !on && form.places.length >= MAX_OPTIONS, onclick: () => togglePlace(c.id) },
          h('span', { class: 'np-place-img' }, c.imageUrl ? h('img', { src: c.imageUrl, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }) : null),
          h('span', { class: 'np-place-body' }, h('b', {}, c.name), h('small', {}, c.cuisine), h('small', { class: 'muted' }, c.meta)),
          h('span', { class: 'np-check' }, on ? icon('check', 14) : null));
      })) : h('p', { class: 'hint' }, 'Loading restaurants...'),
      h('p', { class: 'hint' }, form.places.length ? `${form.places.length} of up to ${MAX_OPTIONS} picked. Friends can vote for more than one.` : 'Skip this and we suggest a place once the time is set.')),

    h('details', { class: 'np-more', ontoggle: (e) => { if (e.target.open) e.target.scrollIntoView({ behavior: 'smooth', block: 'start' }); } },
      h('summary', {}, h('span', {}, h('b', {}, 'More settings'), h('small', {}, 'Reply deadline, confirmations, memories. All have defaults.')), icon('chevronDown', 18)),
      rest.map((meta) => settingRow(meta, settings[meta.key], (v) => { form.overrides[meta.key] = v; })),
      h('p', { class: 'hint' }, 'Co-hosts: after you create the party, invite them with a link or QR. They tap accept and share the bill.')),

    h('label', { class: 'np-save' }, h('input', { type: 'checkbox', checked: form.saveDefaults, onchange: (e) => { form.saveDefaults = e.target.checked; } }),
      'Use these choices for my next parties too'),

    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary block', onclick: create }, `Create and get link · ${form.guests} friends · ${pay ? pay[1] : ''}`)));
}
