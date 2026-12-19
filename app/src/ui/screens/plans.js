// Plans tab: your events, and the quick-create form. Creating needs one tap with
// the defaults; everything else sits under "More options" as toggles.
import { h } from '../dom.js';
import { topBar, optChip, settingRow, emptyState } from '../components.js';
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
    h('div', { class: 'row-between' },
      h('span', { class: 't' }, `${o.icon} ${ev.title}`),
      h('span', { class: `chip st-${ev.status}` }, STATUS_LABELS[ev.status])),
    h('div', { class: 'm' }, when));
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
    h('p', { class: 'sub pad' }, 'Birthday, internship treat, results party, or just us. Friends tap when they are free; we find the best time.'),
    h('div', { class: 'fab' }, h('button', { class: 'btn primary block', onclick: () => navigate('plans/new') }, '＋ New event')),
    mine.length === 0
      ? emptyState('No events yet', 'Create one and share the link in your group chat.')
      : null,
    active.length ? h('div', {}, h('h2', { class: 'section-title pad', style: { marginTop: '18px' } }, 'Active'), active.map(eventCard)) : null,
    past.length ? h('div', {}, h('h2', { class: 'section-title pad', style: { marginTop: '18px' } }, 'Memories'), past.map(eventCard)) : null);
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
      h('h2', { class: 'section-title' }, 'What is the occasion?'),
      chips(OCCASIONS.map((o) => [o.id, `${o.icon} ${o.label}`]), form.occasion, (v) => { form.occasion = v; }),
      h('h2', { class: 'section-title' }, 'Which days could work?'),
      chips([[3, 'Next 3 days'], [7, 'Next 7 days'], [10, 'Next 10 days']], form.days, (v) => { form.days = v; }),
      h('h2', { class: 'section-title' }, 'Lunch or dinner?'),
      chips([['dinner', 'Dinner'], ['lunch', 'Lunch'], ['any', 'Any time']], form.meal, (v) => { form.meal = v; })),

    h('div', { class: 'pad' },
      h('button', { class: 'btn block', onclick: () => { form.more = !form.more; ctx.rerender(); }, 'aria-expanded': String(form.more) },
        form.more ? 'Hide options' : 'More options (all have defaults)')),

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
