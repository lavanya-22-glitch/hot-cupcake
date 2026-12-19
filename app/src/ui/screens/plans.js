// Plans tab: your events, and the quick-create form. Creating needs one tap with
// the defaults; everything else sits under "More options" as toggles.
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { photoEl } from '../../data/images.js';
import { topBar, optChip, settingRow } from '../components.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';
import {
  OCCASIONS, SETTING_META, newEvent, newEventId, defaultTitle, occasionById, STATUS_LABELS, hostIds,
} from '../../domain/event.js';
import { isoDate, slotLabel } from '../../domain/slots.js';
import { FRIENDS } from '../../data/friends.js';
import * as friction from '../../services/friction.js';

const fresh = () => ({ occasion: 'birthday', days: 7, meal: 'dinner', title: '', more: false, cohosts: [], overrides: {} });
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
      h('div', {}, h('button', { class: 'btn light', onclick: () => navigate('plans/new') }, icon('plus', 16), 'New event'))),
    mine.length === 0 ? h('div', { class: 'plans-wrap' },
      h('div', { class: 'steps3' },
        h('div', {}, h('b', {}, '1. Share'), 'Post the link in your group. No login for friends.'),
        h('div', {}, h('b', {}, '2. Pick'), 'We rank the best three times from everyone\'s replies.'),
        h('div', {}, h('b', {}, '3. Book'), 'Dine out or order in. Co-hosts split the bill.'))) : null,
    active.length ? h('div', { class: 'plans-wrap' }, h('h2', { class: 'section-title', style: { marginTop: '24px' } }, 'Upcoming'), h('div', { class: 'events-grid' }, active.map(eventCard))) : null,
    past.length ? h('div', { class: 'plans-wrap' }, h('h2', { class: 'section-title', style: { marginTop: '24px' } }, 'Memories'), h('div', { class: 'events-grid' }, past.map(eventCard))) : null);
}

function renderNew(ctx) {
  friction.start('create');
  const defaults = ctx.state.profile.eventDefaults;
  const settings = { ...defaults, ...form.overrides };

  const create = () => {
    const ev = newEvent({
      id: newEventId(),
      occasion: form.occasion,
      title: form.title.trim() || defaultTitle(form.occasion, ctx.me.name),
      host: { id: ctx.me.id, name: ctx.me.name },
      cohosts: FRIENDS.filter((f) => form.cohosts.includes(f.id)).map((f) => ({ id: f.id, name: f.name })),
      startDate: isoDate(ctx.now),
      days: form.days,
      preference: form.meal,
      settings: { ...defaults, ...form.overrides },
      nowIso: ctx.now.toISOString(),
    });
    ev.metrics.create = friction.stop('create');
    actions.addEvent(ev);
    form = fresh();
    navigate(`e/${ev.id}/share`);
  };

  const chips = (items, current, set) => h('div', { class: 'opt-row' }, items.map(([value, label]) =>
    optChip(label, current === value, () => { set(value); ctx.rerender(); })));

  return h('div', { class: 'screen new-event fade-in' },
    topBar({ title: 'New event', back: true }),
    h('section', { class: 'section' },
      h('span', { class: 'q-label' }, 'What are we celebrating?'),
      h('div', { class: 'occ-grid' }, OCCASIONS.map((o) =>
        h('button', { type: 'button', class: `occ ${form.occasion === o.id ? 'on' : ''}`, 'aria-pressed': String(form.occasion === o.id), onclick: () => { form.occasion = o.id; ctx.rerender(); } },
          photoEl(o.photo, { w: 400 }), h('span', {}, icon(o.icon, 16), o.label)))),
      h('span', { class: 'q-label' }, 'Which days could work?'),
      chips([[3, 'Next 3 days'], [7, 'Next 7 days'], [10, 'Next 10 days']], form.days, (v) => { form.days = v; }),
      h('span', { class: 'q-label' }, 'Lunch or dinner?'),
      chips([['dinner', 'Dinner'], ['lunch', 'Lunch'], ['any', 'Any time']], form.meal, (v) => { form.meal = v; }),
      h('button', { class: 'btn block', onclick: () => { form.more = !form.more; ctx.rerender(); }, 'aria-expanded': String(form.more) },
        form.more ? 'Hide options' : 'More options (all have defaults)', icon(form.more ? 'chevronDown' : 'chevronRight', 16))),

    form.more ? h('section', { class: 'section' },
      h('label', { class: 'field' }, h('span', {}, 'Event name'),
        h('input', { type: 'text', value: form.title, placeholder: defaultTitle(form.occasion, ctx.me.name), oninput: (e) => { form.title = e.target.value; } })),
      h('div', { class: 'field' }, h('span', {}, 'Co-hosts (you split the cost)'),
        h('div', { class: 'opt-row' }, FRIENDS.slice(0, 6).map((f) =>
          optChip(f.name, form.cohosts.includes(f.id), () => {
            form.cohosts = form.cohosts.includes(f.id) ? form.cohosts.filter((x) => x !== f.id) : [...form.cohosts, f.id];
            ctx.rerender();
          })))),
      SETTING_META.map((meta) => settingRow(meta, settings[meta.key], (v) => { form.overrides[meta.key] = v; })),
    ) : null,

    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary block', onclick: create }, 'Create and get link')));
}
