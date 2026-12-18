// Home: hostel address header, feature banners, craving carousel, filter
// chips and the restaurant feed with curfew-aware labels.
import { h } from '../dom.js';
import { restaurantCard, plateRow, levelChip, skeletonCards } from '../components.js';
import { MEAL_LABELS, minutesOfDay, toMinutes, formatClock } from '../../domain/time.js';
import { canBeatCurfew, curfewDeadline, nextOpenSlot, batchFeePerOrder } from '../../domain/delivery.js';
import { messScore, isWeakMess } from '../../domain/proteinGap.js';
import { gapTitle, GROUPS } from '../../domain/plate.js';
import { navigate } from '../../core/router.js';

const CRAVINGS = [
  { label: 'Eggs', q: 'egg', emoji: '🥚', hue: 45 },
  { label: 'Paneer', q: 'paneer', emoji: '🧀', hue: 140 },
  { label: 'Chicken', q: 'chicken', emoji: '🍗', hue: 15 },
  { label: 'Biryani', q: 'biryani', emoji: '🍛', hue: 30 },
  { label: 'Rolls', q: 'roll', emoji: '🌯', hue: 330 },
  { label: 'Dosa', q: 'dosa', emoji: '🥞', hue: 55 },
  { label: 'Pizza', q: 'pizza', emoji: '🍕', hue: 5 },
  { label: 'Fruit', q: 'fruit bowl', emoji: '🍎', hue: 0 },
  { label: 'Juice', q: 'fresh juice', emoji: '🧃', hue: 35 },
  { label: 'Lassi', q: 'lassi', emoji: '🥛', hue: 200 },
  { label: 'Maggi', q: 'maggi', emoji: '🍜', hue: 280 },
];

const FILTERS = [
  { id: 'curfew', label: 'Beats curfew', test: (r, c) => c.ok },
  { id: 'rating', label: 'Rating 4.0+', test: (r) => r.rating >= 4 },
  { id: 'fast', label: 'Under 30 mins', test: (r) => r.eta <= 30 },
  { id: 'veg', label: 'Pure veg', test: (r) => r.tags?.includes('Pure veg') },
];
const activeFilters = new Set();

export function renderHome(ctx) {
  const { hostel, now, today, cache, state, route } = ctx;
  const nowMin = minutesOfDay(now);
  if (route.params[0] === 'curfew') activeFilters.add('curfew');

  const upcoming = Object.entries(hostel.mealTimes)
    .filter(([meal]) => meal !== 'snacks')
    .find(([, time]) => toMinutes(time) > nowMin);
  const nextMeal = upcoming?.[0] ?? null;
  const analysis = nextMeal ? today.analyses[nextMeal] : null;
  const dinnerScore = messScore(today.analyses.dinner.protein, state.profile.dislikes);
  const lastOrder = hostel.curfew ? curfewDeadline(hostel.curfew, 35) : null;
  const slot = nextOpenSlot(hostel, nowMin);

  const feed = (cache.restaurants ?? [])
    .map((r) => ({ r, ok: canBeatCurfew(hostel.curfew, r.eta, nowMin) }))
    .filter(({ r, ok }) => [...activeFilters].every((id) => FILTERS.find((f) => f.id === id).test(r, { ok })))
    .sort((a, b) => Number(b.ok) - Number(a.ok));

  const toggle = (id) => { activeFilters.has(id) ? activeFilters.delete(id) : activeFilters.add(id); if (id === 'curfew' && route.params[0]) navigate('home'); else ctx.rerender(); };

  return h('div', { class: 'screen home fade-in' },
    // Address header
    h('header', { class: 'home-head' },
      h('div', { class: 'loc' },
        h('a', { class: 'loc-row', href: '#/hostel', 'aria-label': `Delivering to ${hostel.name}. Change hostel location and timings` },
          h('span', { class: 'loc-pin', 'aria-hidden': 'true' }, '➤'),
          h('span', { class: 'loc-name' }, hostel.name),
          h('span', { class: 'loc-caret', 'aria-hidden': 'true' }, '▾')),
        h('div', { class: 'loc-sub' }, `${hostel.locationLabel ?? 'Pinned on map'}${hostel.curfew ? ` · closes ${formatClock(hostel.curfew)}` : ' · no curfew'}`)),
      h('a', { class: 'avatar', href: '#/profile', 'aria-label': 'Profile' }, state.profile.name[0])),

    h('form', { class: 'search', onsubmit: (e) => { e.preventDefault(); ctx.search(e.target.q.value); } },
      h('span', { class: 'search-icon', 'aria-hidden': 'true' }, '⌕'),
      h('input', { name: 'q', placeholder: 'Search dishes or restaurants', value: ctx.query ?? '', 'aria-label': 'Search' }),
      ctx.query ? h('button', { type: 'button', class: 'search-clear', 'aria-label': 'Clear search', onclick: () => ctx.search('') }, '×') : null),

    // Feature banners (scroll-snap carousel)
    h('div', { class: 'banners', role: 'list' },
      analysis && analysis.level !== 'none'
        ? banner('topup', `Mess Top-Up · ${MEAL_LABELS[nextMeal]}`,
          analysis.ask ? gapTitle(MEAL_LABELS[nextMeal], analysis.ask, analysis) : `${MEAL_LABELS[nextMeal]} looks balanced today`,
          analysis.items.slice(0, 3).join(' · '),
          analysis.ask ? `Add ${GROUPS[analysis.ask.group].label.toLowerCase()}` : 'See week', `topup/${analysis.ask ? nextMeal : ''}`,
          h('div', { class: 'banner-meter' }, plateRow(analysis.own, { compact: true }), levelChip(analysis.level, analysis.ask)))
        : !nextMeal && Object.values(state.messMenu.week).some((d) => Object.values(d).some((m) => m.length))
          ? banner('topup', 'Mess Top-Up', 'Today\'s mess is done', 'See the week and plan tomorrow\'s top-ups.', 'See week', 'topup')
          : banner('topup', 'Mess Top-Up', 'Add your mess menu', 'We\'ll flag meals missing protein, fruit, veg, curd or nuts.', 'Add menu', 'topup/upload'),
      hostel.curfew ? banner(isWeakMess(dinnerScore) ? 'curfew warn' : 'curfew', 'Curfew-aware ordering',
        nowMin <= lastOrder ? `Order by ${formatClock(lastOrder)} tonight` : 'Curfew has passed tonight',
        `${hostel.name} closes at ${formatClock(hostel.curfew)}. We hide what won't make it.`,
        'Only in time', 'home/curfew') : null,
      slot ? banner('drop', 'Hostel drop', `₹${batchFeePerOrder(6)} delivery for ${MEAL_LABELS[slot.meal].toLowerCase()}`,
        `One shared trip lands ${formatClock(slot.drop)}. Order by ${formatClock(slot.cutoff)}.`, 'Browse top-ups', `topup/${slot.meal}`) : null),

    // Craving carousel
    h('section', { class: 'cravings-wrap' },
      h('h2', { class: 'section-title' }, `${state.profile.name}, what are you craving?`),
      h('div', { class: 'cravings', role: 'list' }, CRAVINGS.map((c) =>
        h('button', { class: `craving ${ctx.query === c.q ? 'active' : ''}`, role: 'listitem', onclick: () => ctx.search(ctx.query === c.q ? '' : c.q) },
          h('span', { class: 'craving-circle', style: { background: `radial-gradient(circle at 30% 30%, hsl(${c.hue} 90% 88%), hsl(${c.hue} 70% 72%))` } }, c.emoji),
          h('span', { class: 'craving-label' }, c.label))))),

    // Filters + feed
    h('div', { class: 'filters', role: 'toolbar', 'aria-label': 'Filters' },
      FILTERS.filter((f) => f.id !== 'curfew' || hostel.curfew).map((f) =>
        h('button', { class: `filter ${activeFilters.has(f.id) ? 'on' : ''}`, 'aria-pressed': String(activeFilters.has(f.id)), onclick: () => toggle(f.id) },
          f.label, activeFilters.has(f.id) ? ' ×' : ''))),

    h('section', { class: 'feed' },
      h('h2', { class: 'section-title' }, ctx.query ? `Results for “${ctx.query}”` : `${feed.length || ''} restaurants near ${hostel.name}`.trim()),
      cache.restaurants === undefined ? skeletonCards(3)
        : feed.length
          ? feed.map(({ r, ok }) => restaurantCard(r, {
            badge: !hostel.curfew ? null : ok ? `Beats ${formatClock(hostel.curfew)} curfew` : null,
            warning: ok ? null : `Won't arrive before ${formatClock(hostel.curfew)} curfew`,
          }))
          : h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Nothing matches'), h('p', {}, 'Try removing a filter.'))));
}

function banner(kind, eyebrow, title, body, cta, route, extra = null) {
  return h('button', { class: `banner ${kind}`, role: 'listitem', onclick: () => navigate(route) },
    h('span', { class: 'banner-eyebrow' }, eyebrow),
    h('span', { class: 'banner-title' }, title),
    h('span', { class: 'banner-body' }, body),
    extra,
    h('span', { class: 'banner-cta' }, `${cta} →`));
}
