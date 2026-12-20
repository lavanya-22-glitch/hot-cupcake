// Home: location, search, the three things this app adds (plans, batch orders,
// exam-night kit, mess top-up), category circles, today's gate drops and the restaurant feed.
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { photoEl } from '../../data/images.js';
import { restaurantCard, skeletonCards, featureCard, secHead, avatarStack } from '../components.js';
import { minutesOfDay, formatClock, toMinutes, MEAL_LABELS } from '../../domain/time.js';
import { gapTitle, GROUPS } from '../../domain/plate.js';
import { canBeatCurfew } from '../../domain/delivery.js';
import { navigate } from '../../core/router.js';
import { habitualDrops, cutoffOf, autoPoolId, poolCount, feeFor, poolPhase, POOL, GATE } from '../../domain/pool.js';
import { poolSpec, getPool } from '../../domain/poolSpec.js';
import { isoDate } from '../../domain/slots.js';

const CATS = [
  // Healthy picks first: the same plate groups the Mess Top-Up looks for.
  { label: 'Fruit', q: 'fruit bowl', photo: 'saladBowl' },
  { label: 'Salad', q: 'salad', photo: 'vegBowl' },
  { label: 'Juice', q: 'fresh juice', photo: 'smoothie' },
  { label: 'Soup', q: 'soup', photo: 'curryBowls' },
  { label: 'Eggs', q: 'egg', photo: 'eggToast' },
  { label: 'Paneer', q: 'paneer', photo: 'paneerPan' },
  { label: 'Biryani', q: 'biryani', photo: 'biryaniPlate' },
  { label: 'Pizza', q: 'pizza', photo: 'pizza3' },
  { label: 'Burgers', q: 'burger', photo: 'burger2' },
  { label: 'Dosa', q: 'dosa', photo: 'dosa' },
  { label: 'Thali', q: 'thali', photo: 'thali' },
  { label: 'Rolls', q: 'roll', photo: 'sandwich' },
  { label: 'Noodles', q: 'noodle', photo: 'ramen' },
  { label: 'Desserts', q: 'cake', photo: 'chocCake' },
  { label: 'Shakes', q: 'shake', photo: 'chocShake' },
];

const FILTERS = [
  { id: 'curfew', label: 'Arrives before 10 PM', test: (r, c) => c.ok },
  { id: 'rating', label: 'Rating 4.0+', test: (r) => r.rating >= 4 },
  { id: 'fast', label: 'Under 30 mins', test: (r) => r.eta <= 30 },
  { id: 'veg', label: 'Pure veg', test: (r) => r.tags?.includes('Pure veg') },
  { id: 'budget', label: 'Under ₹250 for two', test: (r) => r.priceForTwo && r.priceForTwo <= 250 },
];
const activeFilters = new Set();

export function renderHome(ctx) {
  const { hostel, now, cache, state, route } = ctx;
  const nowMin = minutesOfDay(now);
  const today = isoDate(now);
  if (route.params[0] === 'curfew') activeFilters.add('curfew');

  // Gate drops for today, with live counts and fees
  const drops = habitualDrops(hostel).map((d) => {
    const spec = poolSpec(state, autoPoolId(today, d.dropMin));
    const pool = getPool(state, spec);
    const count = poolCount(pool, nowMin);
    return { d, spec, count, phase: poolPhase(pool, nowMin), mine: pool.members.some((m) => m.id === ctx.me.id) };
  });
  const nextDrop = drops.find((x) => x.phase === 'open');
  const eveningDrop = [...drops].reverse().find((x) => x.d.dropMin >= 18 * 60) ?? nextDrop;

  // Mess top-up: the next mess meal today and the food group it is missing.
  const nextMeal = Object.entries(hostel.mealTimes)
    .filter(([meal]) => meal !== 'snacks')
    .find(([, time]) => toMinutes(time) > nowMin)?.[0] ?? null;
  const meal = nextMeal ? ctx.today.analyses[nextMeal] : null;
  const ask = meal?.level !== 'none' ? meal?.ask : null;
  const topupCard = ask
    ? { title: gapTitle(MEAL_LABELS[nextMeal], ask, meal), body: `Want a ${GROUPS[ask.group].ask} top-up? It rides the gate batch before the mess opens.`, cta: `Add ${GROUPS[ask.group].ask}`, route: `topup/${nextMeal}` }
    : meal && meal.level !== 'none'
      ? { title: `${MEAL_LABELS[nextMeal]} looks balanced today`, body: 'Nothing missing from the plate. See the week and plan ahead.', cta: 'See the week', route: 'topup' }
      : { title: 'What is your mess plate missing?', body: 'Add the mess menu. We check it against a balanced plate and ask before light meals.', cta: 'Add menu', route: 'topup' };

  const all = cache.restaurants ?? [];
  const feed = all
    .map((r) => ({ r, ok: canBeatCurfew(hostel.curfew, r.eta, nowMin) }))
    .filter(({ r, ok }) => [...activeFilters].every((id) => FILTERS.find((f) => f.id === id).test(r, { ok })))
    .sort((a, b) => Number(b.ok) - Number(a.ok));
  const top = [...all].sort((a, b) => b.rating - a.rating).slice(0, 6);

  const toggle = (id) => { activeFilters.has(id) ? activeFilters.delete(id) : activeFilters.add(id); if (id === 'curfew' && route.params[0]) navigate('home'); else ctx.rerender(); };
  const card = (r, ok = true) => restaurantCard(r, {
    drop: r.distanceKm <= 3,
    warning: ok ? null : `Won't arrive before the gates close at ${formatClock(hostel.curfew)}`,
  });

  return h('div', { class: 'screen home fade-in' },
    h('section', { class: 'home-hero' },
    h('header', { class: 'home-head' },
      h('div', {},
        h('a', { class: 'loc-row', href: '#/hostel', 'aria-label': `Delivering to ${hostel.name}. Change location` },
          icon('pin', 20, 'loc-pin'), h('span', { class: 'loc-name' }, hostel.name), icon('chevronDown', 16)),
        h('div', { class: 'loc-sub' }, `${hostel.institute ?? hostel.locationLabel ?? 'Pinned on map'}${hostel.curfew ? ` · gate closes ${formatClock(hostel.curfew)}` : ''}`)),
      h('a', { class: 'avatar', href: '#/profile', 'aria-label': 'Profile' }, state.profile.name[0])),
    h('div', { class: 'hero-campus' }, icon('cap', 14), hostel.institute ?? 'Your campus'),
    h('h1', { class: 'hero-title' }, 'Order food. Plan together. Pay less at the gate.'),
    h('div', { class: 'home-search-wrap' },
      h('form', { class: 'search', onsubmit: (e) => { e.preventDefault(); ctx.search(e.target.q.value); } },
        icon('search', 18, 's-ic'),
        h('input', { name: 'q', placeholder: 'Search for biryani, pizza, dosa', value: ctx.query ?? '', 'aria-label': 'Search' }),
        ctx.query ? h('button', { type: 'button', class: 'search-clear', 'aria-label': 'Clear search', onclick: () => ctx.search('') }, icon('x', 18)) : null))),

    ctx.query ? null : h('div', { class: 'features', role: 'list' },
      featureCard({ photo: 'friendsDinner', tag: 'Plans', tagIcon: 'users', title: 'Plan a get-together',
        body: 'One link. Friends tap when they are free, and we find the best time and place.', cta: 'Start a plan', route: 'plans/new' }),
      featureCard({ photo: 'delivery', tag: 'Batch orders', tagIcon: 'drop',
        title: nextDrop ? `Delivery at ₹${feeFor(nextDrop.count + 1)} to your gate` : 'Shared delivery to your gate',
        body: 'Orders to the same gate ride together. Your fee can only go down.', cta: 'See batches', route: 'pools' }),
      featureCard({ photo: 'lecture', tag: 'Exam week', tagIcon: 'moon', title: 'Night kit before the gates close',
        body: 'Noodles, chai and snacks, delivered before the gates close.',
        cta: 'See the kit', route: eveningDrop ? `pool/${eveningDrop.spec.id}/join/kit` : 'pools' }),
      featureCard({ photo: 'saladBowl', tag: 'Mess Top-Up', tagIcon: 'utensils', ...topupCard })),

    ctx.query ? null : h('section', {},
      secHead('What\'s on your mind?'),
      h('div', { class: 'cats' }, CATS.map((c) => h('button', { class: `cat ${ctx.query === c.q ? 'active' : ''}`, onclick: () => ctx.search(c.q) },
        h('span', { class: 'cat-img' }, photoEl(c.photo, { w: 300 })), h('span', {}, c.label))))),

    ctx.query ? null : h('section', {},
      secHead('Batch orders today', { route: 'pools', label: 'See all' }),
      h('div', { class: 'drops' }, drops.map(({ d, spec, count, phase, mine }) => h('a', { class: `drop-card ${phase === 'closed' ? 'off' : ''}`, href: `#/pool/${spec.id}` },
        h('div', { class: 'drop-time' }, formatClock(d.dropMin)),
        h('div', { class: 'drop-label' }, `${d.label} batch · ${GATE.name}`),
        h('div', { class: 'drop-fee' }, h('b', {}, `₹${feeFor(count + (mine ? 0 : 1))}`), h('s', {}, '₹35'), h('span', { class: 'muted' }, 'delivery')),
        h('div', { class: 'drop-bar' }, h('i', { style: { width: `${Math.min(100, (count / (POOL.MIN_SIZE * 2)) * 100)}%` } })),
        h('div', { class: 'drop-meta' }, h('span', { class: 'drop-who' }, avatarStack(count, { max: 3, size: 22, you: mine }), `${count} in`),
          h('span', {}, phase === 'open' ? `Order by ${formatClock(cutoffOf(d.dropMin))}` : mine ? 'You are in' : 'Closed')))))),

    ctx.query ? null : h('section', {},
      secHead('Top picks near campus'),
      h('div', { class: 'lane-scroll lane' }, cache.restaurants === undefined ? skeletonCards(3) : top.map((r) => card(r)))),

    h('section', {},
      secHead(ctx.query ? `Results for “${ctx.query}”` : `${feed.length || ''} restaurants delivering to ${hostel.name}`.trim()),
      h('div', { class: 'filters', role: 'toolbar', 'aria-label': 'Filters' },
        FILTERS.filter((f) => f.id !== 'curfew' || hostel.curfew).map((f) =>
          h('button', { class: `filter ${activeFilters.has(f.id) ? 'on' : ''}`, 'aria-pressed': String(activeFilters.has(f.id)), onclick: () => toggle(f.id) },
            f.label, activeFilters.has(f.id) ? icon('x', 13) : null))),
      cache.restaurants === undefined
        ? h('div', { class: 'grid' }, skeletonCards(4))
        : feed.length
          ? h('div', { class: 'grid' }, feed.map(({ r, ok }) => card(r, ok)))
          : h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Nothing matches'), h('p', {}, 'Try removing a filter.'))));
}
