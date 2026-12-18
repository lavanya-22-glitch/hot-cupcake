// App bootstrap: wires store, clock, catalog, router and the nudge scheduler,
// and re-renders the current screen whenever any of them change.
import { store, actions } from './state.js';
import { now, onClockChange } from './core/clock.js';
import { parseRoute, onRouteChange, navigate } from './core/router.js';
import { createCatalog } from './services/catalog/index.js';
import { createNotifier } from './services/notifier.js';
import { renderHostel } from './ui/screens/hostel.js';
import { analyseDay, orderedToday } from './domain/plate.js';
import { planNudges } from './domain/nudges.js';
import { dayKey } from './domain/time.js';
import { h, rupees } from './ui/dom.js';
import { bottomNav } from './ui/components.js';
import { renderHome } from './ui/screens/home.js';
import { renderRestaurant } from './ui/screens/restaurant.js';
import { renderCart } from './ui/screens/cart.js';
import { renderTopUp } from './ui/screens/topup.js';
import { renderOrders } from './ui/screens/orders.js';
import { renderInbox } from './ui/screens/inbox.js';
import { renderProfile } from './ui/screens/profile.js';

const SCREENS = {
  home: renderHome, restaurant: renderRestaurant, cart: renderCart, topup: renderTopUp,
  orders: renderOrders, inbox: renderInbox, profile: renderProfile, hostel: renderHostel,
};
const TAB_FOR = { restaurant: 'home', orders: 'cart', hostel: 'profile' };

const root = document.getElementById('app');
const toastHost = document.getElementById('toasts');
const locationOf = () => { const { lat, lng } = store.get().profile.hostel; return { lat, lng }; };
const catalog = createCatalog(locationOf);
const cache = { restaurants: undefined, restaurant: {}, topUpItems: undefined };
let query = '';

function today(state, date) {
  const key = dayKey(date);
  const menuDay = state.messMenu.week[key] ?? {};
  const ordered = orderedToday(state.orders, date);
  const plate = analyseDay(menuDay, state.profile, ordered);
  return { dayKey: key, menuDay, ordered, analyses: plate.meals, plate: plate.day };
}

function todaysNudges(state = store.get(), date = now()) {
  const t = today(state, date);
  return planNudges({
    dateKey: date.toDateString(), day: t.dayKey, hostel: state.profile.hostel,
    menuDay: t.menuDay, profile: state.profile, topUpItems: cache.topUpItems ?? [], ordered: t.ordered,
  });
}

function showToast(nudge) {
  const toast = h('div', { class: `toast ${nudge.type}`, role: 'status' },
    h('div', { class: 'toast-app' }, 'Thaali · now'),
    h('strong', {}, nudge.title),
    h('p', {}, nudge.body),
    h('div', { class: 'row-gap' },
      nudge.action ? h('button', { class: 'btn small primary', onclick: () => { toast.remove(); navigate(nudge.action.route); } }, nudge.action.label) : null,
      nudge.decline ? h('button', { class: 'btn small ghost', onclick: () => { toast.remove(); actions.answerTopUp(nudge.decline.group, false); } }, nudge.decline.label) : null));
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
  const screen = SCREENS[route.name] ?? renderHome;
  const date = now();
  const ctx = {
    state, route, now: date, catalog, cache, query,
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
  root.replaceChildren(
    h('main', { class: 'content' }, screen(ctx)),
    bottomNav(TAB_FOR[route.name] ?? route.name, {
      cartCount: state.cart.items.reduce((s, l) => s + l.qty, 0),
      unread: state.inbox.filter((n) => !n.read).length,
    }));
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
