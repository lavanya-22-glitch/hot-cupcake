// Profile: account summary, shortcuts, notification and event settings, and the
// prototype tools (demo clock, reset) kept at the bottom.
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { topBar, settingRow, BRAND } from '../components.js';
import { SETTING_META } from '../../domain/event.js';
import { actions, store } from '../../state.js';
import { formatClock } from '../../domain/time.js';
import { GROUPS, GROUP_IDS, preference } from '../../domain/plate.js';
import { setTimeOfDay, advanceMinutes, resetClock, isShifted, setDateTime } from '../../core/clock.js';

// The next given weekday (0 = Sunday) at hh:mm, today if it has not passed yet.
function nextWeekday(dow, hh, mm) {
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  while (d.getDay() !== dow || d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
  return d;
}

// Each row and section has its own colour, so the page is not one grey list.
const row = (ic, title, sub, href, tone = 'orange') => h('a', { class: `menu-row tone-${tone}`, href },
  h('span', { class: 'menu-ic' }, icon(ic, 20)),
  h('span', { class: 'menu-text' }, h('b', {}, title), h('small', {}, sub)),
  icon('chevronRight', 18));

export function renderProfile(ctx) {
  const p = ctx.state.profile;
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
  const toggle = (label, checked, onchange, hint) => h('label', { class: 'field toggle' }, h('span', {}, label),
    h('input', { type: 'checkbox', checked, onchange: (e) => onchange(e.target.checked) }), hint ? h('small', {}, hint) : null);
  const jump = (hhmm) => { const [hh, mm] = hhmm.split(':').map(Number); setTimeOfDay(hh, mm); };
  const card = (title, ic, tone, ...kids) => h('section', { class: `section set-card tone-${tone}` },
    h('h2', { class: 'section-title set-title' }, h('span', { class: 'set-ic' }, icon(ic, 16)), title), ...kids);
  const fold = (title, ic, tone, ...kids) => h('details', { class: `section fold set-card tone-${tone}` },
    h('summary', {}, h('span', { class: 'set-title' }, h('span', { class: 'set-ic' }, icon(ic, 16)), title), icon('chevronDown', 18)), ...kids);

  return h('div', { class: 'screen profile fade-in' },
    topBar({ title: 'Profile' }),
    h('div', { class: 'profile-hero' },
      h('span', { class: 'avatar' }, p.name[0]),
      h('div', {},
        h('div', { class: 'profile-hero-name' }, p.name),
        h('div', { class: 'profile-hero-sub' }, `${ctx.hostel.institute ? `${ctx.hostel.institute} · ` : ''}${ctx.hostel.name}${ctx.hostel.curfew ? ` · gate closes ${formatClock(ctx.hostel.curfew)}` : ''}`))),

    h('div', { class: 'profile-grid' },
      h('div', {},
        h('div', { class: 'section menu-list' },
          row('users', 'My parties', 'Parties you are hosting and past memories', '#/plans', 'orange'),
          row('pin', 'My hostel and gate', `${p.hostel.locationLabel ?? 'Pinned on map'} · lunch ${formatClock(p.hostel.mealTimes.lunch)}, dinner ${formatClock(p.hostel.mealTimes.dinner)}`, '#/hostel', 'blue'),
          row('receipt', 'Orders', 'Past and current orders', '#/orders', 'violet'),
          row('chart', 'Batch insights', 'How your hostel orders through the week', '#/meter', 'blue'),
          row('utensils', 'Mess Top-Up', 'Fruit, veg, curd, nuts or protein when the mess plate is missing them', '#/topup', 'green')),

        card('Notifications', 'bell', 'orange',
          toggle('Batch order alerts', p.notifications.pool, (v) => actions.updateProfile({ notifications: { ...p.notifications, pool: v } }),
            'A heads-up when a batch at your gate is filling up and delivery gets cheaper.'),
          toggle('Learn from my hostel\'s orders', p.poolPrefs.patterns, (v) => actions.updateProfile({ poolPrefs: { ...p.poolPrefs, patterns: v } }),
            'Uses order patterns only. Nobody uploads a menu.'),
          toggle('Exam-week night kit', p.notifications.kit, (v) => actions.updateProfile({ notifications: { ...p.notifications, kit: v } })),
          'Notification' in window && Notification.permission === 'default'
            ? h('button', { class: 'btn small', onclick: () => Notification.requestPermission().then(ctx.rerender) }, 'Allow phone notifications') : null),

        card('Next exam', 'cap', 'violet',
          field('Name', h('input', { type: 'text', value: p.exams[0].name, onchange: (e) => actions.updateProfile({ exams: [{ ...p.exams[0], name: e.target.value || 'Exam' }] }) })),
          h('div', { class: 'two' },
            field('Date', h('input', { type: 'date', value: p.exams[0].date ?? '', onchange: (e) => actions.updateProfile({ exams: [{ ...p.exams[0], date: e.target.value || null }] }) })),
            field('Time', h('input', { type: 'time', value: p.exams[0].time, onchange: (e) => actions.updateProfile({ exams: [{ ...p.exams[0], time: e.target.value || '09:00' }] }) }))),
          h('p', { class: 'hint' }, 'A night kit alert appears when an exam is within 36 hours.'))),

      h('div', {},
        fold('Party defaults', 'users', 'orange',
          h('p', { class: 'hint' }, 'You answer the main ones (friends, who pays, where) when you start a party. These are the starting values, and "Use these choices for my next parties" updates them.'),
          SETTING_META.map((meta) => settingRow(meta, p.eventDefaults[meta.key], (v) => actions.updateEventDefaults({ [meta.key]: v })))),

        fold('Prototype tools', 'bolt', 'grey',
          h('div', { class: 'clock-now' }, ctx.now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
            isShifted() ? h('span', { class: 'chip' }, 'demo time') : null),
          h('div', { class: 'row-gap' },
            ['10:45', '17:30', '18:00', '19:00', '20:00', '21:00'].map((t) => h('button', { class: 'btn small', onclick: () => jump(t) }, formatClock(t))),
            h('button', { class: 'btn small', onclick: () => advanceMinutes(15) }, '+15 min'),
            h('button', { class: 'btn small', onclick: () => setDateTime(nextWeekday(4, 17, 30)) }, 'Next Thu 5:30 PM'),
            h('button', { class: 'btn small', onclick: () => setDateTime(nextWeekday(0, 18, 0)) }, 'Next Sun 6 PM'),
            h('button', { class: 'btn small', onclick: resetClock }, 'Real time')),
          h('p', { class: 'hint' }, `Restaurants: ${ctx.catalog.label}. Jump the clock to see batch alerts fire.`),
          h('div', { class: 'row-gap' },
            h('button', { class: 'btn small', onclick: actions.resetNudges }, 'Clear alerts'),
            h('button', { class: 'btn small', onclick: actions.resetEvents }, 'Clear events and pools'),
            h('button', { class: 'btn small danger', onclick: () => { store.reset(); resetClock(); } }, 'Reset everything'))),

        fold('Mess Top-Up settings', 'utensils', 'green',
          field('Daily protein target (g)', h('input', { type: 'number', min: 30, max: 200, value: p.dailyProteinTarget,
            onchange: (e) => actions.updateProfile({ dailyProteinTarget: Math.max(30, Number(e.target.value) || 60) }) })),
          toggle('Veg only', p.vegOnly, (v) => actions.updateProfile({ vegOnly: v })),
          field('Mess dishes I avoid', h('input', { value: p.dislikes.join(', '),
            onchange: (e) => actions.updateProfile({ dislikes: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) }) }),
            'Never suggested as a top-up.'),
          toggle('Mess top-up nudges', p.notifications.topup, (v) => actions.updateProfile({ notifications: { ...p.notifications, topup: v } })),
          toggle('Curfew alerts', p.notifications.curfew, (v) => actions.updateProfile({ notifications: { ...p.notifications, curfew: v } }))),

        fold(`What ${BRAND.name} has learned`, 'sparkle', 'violet',
          h('p', { class: 'hint' }, 'From your answers to top-up questions. Groups you usually take are asked about first; ones you keep skipping are asked less.'),
          GROUP_IDS.map((id) => {
            const { yes = 0, no = 0 } = p.topupHistory?.[id] ?? {};
            const pref = preference(p.topupHistory, id);
            return h('div', { class: 'learn-row' },
              h('span', {}, `${GROUPS[id].icon} ${GROUPS[id].label}`),
              h('span', { class: 'muted' }, yes + no ? `took ${yes} of ${yes + no}` : 'no answers yet'),
              h('span', { class: `chip ${pref > 1.05 ? 'ok' : pref < 0.95 ? 'medium' : 'muted'}` }, pref > 1.05 ? 'asked first' : pref < 0.95 ? 'asked less' : 'neutral'));
          }),
          h('button', { class: 'btn small', onclick: actions.forgetTopUpHistory }, 'Forget my answers')))));
}
