// App bootstrap: wires store, clock, catalog, router and the nudge scheduler,
// and re-renders the current screen whenever any of them change.
import { store } from './state.js';
import { now, onClockChange } from './core/clock.js';
import { parseRoute, onRouteChange, navigate } from './core/router.js';
import { createCatalog } from './services/catalog/index.js';
import { createNotifier } from './services/notifier.js';
import { renderHostel } from './ui/screens/hostel.js';
import { analyseMeal } from './domain/proteinGap.js';
import { planNudges } from './domain/nudges.js';
import { dayKey, MEALS } from './domain/time.js';
import { h, rupees } from './ui/dom.js';
import { bottomNav } from './ui/components.js';
import { renderHome } from './ui/screens/home.js';
import { renderRestaurant } from './ui/screens/restaurant.js';
import { renderCart } from './ui/screens/cart.js';
import { renderTopUp } from './ui/screens/topup.js';
import { renderOrders } from './ui/screens/orders.js';
import { renderInbox } from './ui/screens/inbox.js';
import { renderProfile } from './ui/screens/profile.js';
import { renderPlans } from './ui/screens/plans.js';
import { renderEvent } from './ui/screens/event.js';
import { renderJoinPage } from './ui/screens/join.js';
import { renderPools, renderPool, renderMeter, meterFor } from './ui/screens/pools.js';
import { initIdentity, isGuest, me as identity } from './core/identity.js';
import { planPoolNudges, planKitNudges } from './domain/poolNudges.js';
import { isoDate } from './domain/slots.js';

initIdentity();

const SCREENS = {
  home: renderHome, restaurant: renderRestaurant, cart: renderCart, topup: renderTopUp,
  orders: renderOrders, inbox: renderInbox, profile: renderProfile, hostel: renderHostel,
  plans: renderPlans, e: renderEvent, join: renderJoinPage, pools: renderPools, pool: renderPool, meter: renderMeter,
};
const TAB_FOR = { restaurant: 'home', orders: 'pools', hostel: 'profile', e: 'plans', pool: 'pools', meter: 'pools', cart: 'pools', topup: 'home' };
// Friends only see these pages (plus the pool join flow for an event they are in).
const GUEST_ROUTES = new Set(['join', 'pool']);

const root = document.getElementById('app');
const toastHost = document.getElementById('toasts');
const locationOf = () => { const { lat, lng } = store.get().profile.hostel; return { lat, lng }; };
const catalog = createCatalog(locationOf);
const cache = { restaurants: undefined, restaurant: {}, topUpItems: undefined };
let query = '';

function today(state, date) {
  const key = dayKey(date);
  const menuDay = state.messMenu.week[key] ?? {};
  const analyses = Object.fromEntries(MEALS.map((m) =>
    [m, analyseMeal(m, menuDay[m] ?? [], state.profile.dailyProteinTarget)]));
  return { dayKey: key, menuDay, analyses };
}

function todaysNudges(state = store.get(), date = now()) {
  if (isGuest()) return [];
  const t = today(state, date);
  const dateIso = isoDate(date);
  const p = state.profile;
  const old = planNudges({
    dateKey: date.toDateString(), day: t.dayKey, hostel: p.hostel,
    menuDay: t.menuDay, profile: p, topUpItems: cache.topUpItems ?? [],
  });
  const pool = planPoolNudges({
    dateIso, day: t.dayKey, hostel: p.hostel, analysis: meterFor({ now: date, state }),
    prefs: p.poolPrefs, enabled: p.notifications.pool, pools: state.pools,
  });
  const kit = planKitNudges({ dateIso, hostel: p.hostel, exams: p.exams, nowDate: date, enabled: p.notifications.kit });
  return [...old, ...pool, ...kit];
}

function showToast(nudge) {
  const toast = h('div', { class: `toast ${nudge.type}`, role: 'status' },
    h('div', { class: 'toast-app' }, 'Campus Plans · now'),
    h('strong', {}, nudge.title),
    h('p', {}, nudge.body),
    nudge.action ? h('button', { class: 'btn small primary', onclick: () => { toast.remove(); navigate(nudge.action.route); } }, nudge.action.label) : null);
  toastHost.append(toast);
  setTimeout(() => toast.classList.add('leaving'), 9000);
  setTimeout(() => toast.remove(), 9600);
}

function cartBar() {
  const { cart } = store.get();
  if (!cart.items.length) return null;
  const count = cart.items.reduce((s, l) => s + l.qty, 0);
  const total = cart.items.reduce((s, l) => s + l.qty * l.price, 0);
  return h('a', { class: 'cart-bar', href: '#/cart' },
    h('span', {}, `${count} item${count > 1 ? 's' : ''} · ${rupees(total)}`), h('strong', {}, 'View cart →'));
}

function render() {
  const state = store.get();
  const route = parseRoute();
  const guest = isGuest();
  const allowed = !guest || GUEST_ROUTES.has(route.name);
  const screen = allowed ? (SCREENS[route.name] ?? renderHome) : () => h('div', { class: 'screen' }, h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Open the link your friend sent')));
  const date = now();
  const ctx = {
    state, route, now: date, catalog, cache, query,
    me: identity(state.profile),
    hostel: state.profile.hostel,
    today: today(state, date),
    topUpItems: cache.topUpItems,
    nudges: todaysNudges(state, date),
    rerender: render,
    cartBar,
    search: (q) => { query = q; cache.restaurants = undefined; loadRestaurants(); render(); },
    loadRestaurant: (id) => {
      catalog.getRestaurant(id).then((r) => { cache.restaurant[id] = r; render(); });
    },
  };

  const scrollY = window.scrollY;
  const sameScreen = root.dataset.route === location.hash;
  root.classList.toggle('same-screen', sameScreen); // no entrance animation on a refresh
  root.replaceChildren(...[
    h('main', { class: guest ? 'content guest-mode' : 'content' }, screen(ctx)),
    guest ? null : bottomNav(TAB_FOR[route.name] ?? route.name, {
      cartCount: 0,
      unread: state.inbox.filter((n) => !n.read).length,
    }),
  ].filter(Boolean));
  root.dataset.route = location.hash;
  window.scrollTo(0, sameScreen ? scrollY : 0);
}

function loadRestaurants() {
  catalog.listRestaurants({ query }).then((list) => { cache.restaurants = list; render(); });
}

const notify = createNotifier({ store, getTodayNudges: () => todaysNudges(), showToast });

function loadTopUps() {
  catalog.listTopUpItems().then((items) => { cache.topUpItems = items; render(); notify(now()); });
}

// When the student moves their hostel pin, everything location-based reloads.
const locationKey = () => { const { lat, lng } = locationOf(); return `${lat.toFixed(4)},${lng.toFixed(4)}`; };
let lastLocation = locationKey();
store.subscribe(() => {
  if (locationKey() === lastLocation) return;
  lastLocation = locationKey();
  Object.assign(cache, { restaurants: undefined, restaurant: {}, topUpItems: undefined });
  loadRestaurants();
  loadTopUps();
});

store.subscribe(render);
onRouteChange(render);
onClockChange((date) => { render(); notify(date); });
setInterval(() => notify(now()), 15_000);

loadTopUps();
loadRestaurants();
render();
