// Profile & settings: hostel, plate settings, what the app learned, nudge timing, dislikes,
// notification toggles, plus the demo clock used in presentations.
import { h } from '../dom.js';
import { topBar, section } from '../components.js';
import { actions, store } from '../../state.js';
import { formatClock } from '../../domain/time.js';
import { GROUPS, GROUP_IDS, preference } from '../../domain/plate.js';
import { setTimeOfDay, advanceMinutes, resetClock, isShifted } from '../../core/clock.js';

export function renderProfile(ctx) {
  const p = ctx.state.profile;
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);

  const jump = (hhmm) => { const [hh, mm] = hhmm.split(':').map(Number); setTimeOfDay(hh, mm); };

  return h('div', { class: 'screen profile' },
    topBar({ title: 'Profile' }),
    h('div', { class: 'profile-hero' },
      h('span', { class: 'avatar' }, p.name[0]),
      h('div', {},
        h('div', { class: 'profile-hero-name' }, p.name),
        h('div', { class: 'profile-hero-sub' }, `${ctx.hostel.name} · ${p.dailyProteinTarget}g protein a day${p.vegOnly ? ' · veg' : ''}`))),

    section('Demo clock',
      h('div', { class: 'clock-now' }, ctx.now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
        isShifted() ? h('span', { class: 'chip' }, 'demo time') : null),
      h('div', { class: 'row-gap wrap' },
        ['10:45', '11:00', '17:30', '18:00', '18:20', '19:00'].map((t) =>
          h('button', { class: 'btn small ghost', onclick: () => jump(t) }, formatClock(t))),
        h('button', { class: 'btn small ghost', onclick: () => advanceMinutes(15) }, '+15 min'),
        h('button', { class: 'btn small ghost', onclick: resetClock }, 'Real time')),
      h('p', { class: 'hint' }, 'Jump the clock to see top-up and curfew nudges fire before each mess meal.')),

    section('Hostel',
      h('a', { class: 'hostel-summary', href: '#/hostel' },
        h('div', {},
          h('strong', {}, p.hostel.name),
          h('div', { class: 'muted' }, `${p.hostel.locationLabel ?? 'Pinned on map'} · ${p.hostel.curfew ? `curfew ${formatClock(p.hostel.curfew)}` : 'no curfew'}`),
          h('div', { class: 'muted' }, `Mess: lunch ${formatClock(p.hostel.mealTimes.lunch)} · dinner ${formatClock(p.hostel.mealTimes.dinner)}`)),
        h('span', { class: 'btn small' }, 'Edit'))),

    section('Your plate',
      field('Daily protein target (g)', h('input', {
        type: 'number', min: 30, max: 200, value: p.dailyProteinTarget,
        onchange: (e) => actions.updateProfile({ dailyProteinTarget: Math.max(30, Number(e.target.value) || 60) }),
      }), 'Rule of thumb: about 0.8–1g per kg of body weight.'),
      field('Veg only', h('input', { type: 'checkbox', checked: p.vegOnly, onchange: (e) => actions.updateProfile({ vegOnly: e.target.checked }) })),
      field('Mess dishes I avoid', h('input', {
        value: p.dislikes.join(', '),
        onchange: (e) => actions.updateProfile({ dislikes: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) }),
      }), 'Used to judge whether tonight\'s mess looks weak, and never suggested as a top-up.')),

    section('What Thaali has learned',
      h('p', { class: 'hint' }, 'From your answers to top-up questions. Groups you usually take are asked about first; ones you keep skipping are asked less.'),
      GROUP_IDS.map((id) => {
        const { yes = 0, no = 0 } = p.topupHistory?.[id] ?? {};
        const pref = preference(p.topupHistory, id);
        return h('div', { class: 'learn-row' },
          h('span', {}, `${GROUPS[id].icon} ${GROUPS[id].label}`),
          h('span', { class: 'muted' }, yes + no ? `took ${yes} of ${yes + no}` : 'no answers yet'),
          h('span', { class: `chip ${pref > 1.05 ? 'ok' : pref < 0.95 ? 'medium' : 'muted'}` }, pref > 1.05 ? 'asked first' : pref < 0.95 ? 'asked less' : 'neutral'));
      }),
      h('button', { class: 'btn small ghost', onclick: actions.forgetTopUpHistory }, 'Forget my answers')),

    section('Nudges',
      field('Remind me before a meal (minutes)', h('input', {
        type: 'number', min: 30, max: 240, step: 15, value: p.leadMinutes,
        onchange: (e) => actions.updateProfile({ leadMinutes: Number(e.target.value) || 90 }),
      })),
      field('Top-up nudges', h('input', { type: 'checkbox', checked: p.notifications.topup,
        onchange: (e) => actions.updateProfile({ notifications: { ...p.notifications, topup: e.target.checked } }) })),
      field('Curfew alerts', h('input', { type: 'checkbox', checked: p.notifications.curfew,
        onchange: (e) => actions.updateProfile({ notifications: { ...p.notifications, curfew: e.target.checked } }) })),
      'Notification' in window && Notification.permission === 'default'
        ? h('button', { class: 'btn small', onclick: () => Notification.requestPermission().then(ctx.rerender) }, 'Allow phone notifications')
        : null),

    section('Data source',
      h('p', { class: 'muted' }, `Restaurants: ${ctx.catalog.label}`),
      h('div', { class: 'row-gap wrap' },
        h('button', { class: 'btn small ghost', onclick: actions.resetNudges }, 'Clear sent nudges'),
        h('button', { class: 'btn small danger', onclick: () => { store.reset(); resetClock(); } }, 'Reset demo'))));
}
