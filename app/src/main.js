// App bootstrap: wires store, clock, catalog, router and the nudge scheduler,
// draws the shell (desktop header, bottom tabs, iPhone preview) and re-renders
// the current screen whenever any of them change.
import { store, actions } from './state.js';
import { now, onClockChange } from './core/clock.js';
import { parseRoute, onRouteChange, navigate } from './core/router.js';
import { createCatalog } from './services/catalog/index.js';
import { createNotifier } from './services/notifier.js';
import { renderHostel } from './ui/screens/hostel.js';
import { analyseDay, orderedToday } from './domain/plate.js';
import { planNudges } from './domain/nudges.js';
import { dayKey, MEALS, formatClock } from './domain/time.js';
import { h, rupees } from './ui/dom.js';
import { icon } from './ui/icons.js';
import { bottomNav, NAV, brandMark, BRAND } from './ui/components.js';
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
import { renderCohost } from './ui/screens/cohost.js';
import { renderPools, renderPool, renderMeter, meterFor } from './ui/screens/pools.js';
import { initIdentity, isGuest, me as identity } from './core/identity.js';
import { planPoolNudges, planKitNudges, planWatchNudges } from './domain/poolNudges.js';
import { isoDate } from './domain/slots.js';
import { GATE } from './domain/pool.js';

initIdentity();

// Older saved state: add the hostel, block and gate fields.
if (!store.get().profile.hostel.gate) {
  store.update((s) => {
    const hs = s.profile.hostel;
    hs.hostelKey ??= 'cv-raman'; hs.block ??= 'B'; hs.gate = 'Gate 1';
    if (!/Hostel/.test(hs.name) || hs.name === 'Brahmaputra Hostel') hs.name = 'CV Raman Hostel, Block B';
  });
}
// The pool code reads the gate name from one place; keep it in step with the student's choice.
GATE.name = store.get().profile.hostel.gate ?? GATE.name;
store.subscribe((s) => { GATE.name = s.profile.hostel.gate ?? GATE.name; });

// Saved state from before the institute existed: add IIT Patna without wiping events.
if (!store.get().profile.hostel.institute) {
  store.update((s) => {
    const hs = s.profile.hostel;
    hs.institute = 'IIT Patna';
    if (hs.name === 'My Hostel' || hs.name === 'Brahmaputra Hostel') hs.name = 'CV Raman Hostel, Block B';
    if (hs.locationLabel === 'Central Bangalore') { hs.locationLabel = 'IIT Patna, Bihta'; hs.lat = 25.5357; hs.lng = 84.8512; }
  });
}

const SCREENS = {
  home: renderHome, restaurant: renderRestaurant, cart: renderCart, topup: renderTopUp,
  orders: renderOrders, inbox: renderInbox, profile: renderProfile, hostel: renderHostel,
  plans: renderPlans, e: renderEvent, join: renderJoinPage, cohost: renderCohost, pools: renderPools, pool: renderPool, meter: renderMeter,
};
const TAB_FOR = { restaurant: 'home', orders: 'home', cart: 'home', topup: 'home', hostel: 'profile', e: 'plans', pool: 'pools', meter: 'pools' };
// Friends only see these pages (plus the pool join flow for an event they are in).
const GUEST_ROUTES = new Set(['join', 'cohost', 'pool']);

// ---------- Preview mode (desktop or iPhone) and theme ----------
const stage = document.getElementById('stage');
const PREF = {
  get: (k, d) => { try { return localStorage.getItem(`cp.${k}`) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(`cp.${k}`, v); } catch { /* private mode */ } },
};
let view = PREF.get('view', 'desktop');
let theme = PREF.get('theme', 'light');

function applyChrome() {
  stage.dataset.view = view;
  document.documentElement.dataset.theme = theme;
  fitPhone();
}
function fitPhone() {
  // Shrink the phone to fit short windows; never grow it past real size.
  const scale = Math.min(1, (window.innerHeight - 40) / (844 + 26), (window.innerWidth - 24) / (390 + 26));
  stage.style.setProperty('--ps', String(Math.max(0.5, scale)));
}
window.addEventListener('resize', fitPhone);
const setView = (v) => { view = v; PREF.set('view', v); applyChrome(); render(); };
const toggleTheme = () => { theme = theme === 'dark' ? 'light' : 'dark'; PREF.set('theme', theme); applyChrome(); render(); };
applyChrome();

const root = document.getElementById('app');
const toastHost = document.getElementById('toasts');
const sbTime = document.getElementById('sbTime');
const dock = document.getElementById('dock');

function renderDock() {
  const btn = (id, label, ic) => h('button', { class: `dock-btn ${view === id ? 'on' : ''}`, 'aria-pressed': String(view === id), onclick: () => setView(id) }, icon(ic, 16), label);
  dock.replaceChildren(btn('desktop', 'Desktop', 'monitor'), btn('phone', 'Phone', 'phone'),
    h('button', { class: 'dock-btn', 'aria-label': 'Toggle dark mode', onclick: toggleTheme }, icon(theme === 'dark' ? 'sun' : 'moon', 16)));
}

const locationOf = () => { const { lat, lng } = store.get().profile.hostel; return { lat, lng }; };
const catalog = createCatalog(locationOf);
const cache = { restaurants: undefined, restaurant: {}, topUpItems: undefined, nightKit: undefined };
let query = '';

function today(state, date) {
  const key = dayKey(date);
  const menuDay = state.messMenu.week[key] ?? {};
  const ordered = orderedToday(state.orders, date);
  const plate = analyseDay(menuDay, state.profile, ordered);
  return { dayKey: key, menuDay, ordered, analyses: plate.meals, plate: plate.day };
}

function todaysNudges(state = store.get(), date = now()) {
  if (isGuest()) return [];
  const t = today(state, date);
  const dateIso = isoDate(date);
  const p = state.profile;
  const old = planNudges({
    dateKey: date.toDateString(), day: t.dayKey, hostel: p.hostel,
    menuDay: t.menuDay, profile: p, topUpItems: cache.topUpItems ?? [], ordered: t.ordered,
  });
  const pool = planPoolNudges({
    dateIso, day: t.dayKey, hostel: p.hostel, analysis: meterFor({ now: date, state }),
    prefs: p.poolPrefs, enabled: p.notifications.pool, pools: state.pools,
  });
  const kit = planKitNudges({ dateIso, hostel: p.hostel, exams: p.exams, nowDate: date, enabled: p.notifications.kit });
  const watches = planWatchNudges({ state, now: date });
  return [...old, ...pool, ...kit, ...watches];
}

function showToast(nudge) {
  const toast = h('div', { class: `toast ${nudge.type}`, role: 'status' },
    h('span', { class: 'toast-icon' }, icon(nudge.type === 'kit' ? 'moon' : 'drop', 18)),
    h('div', { class: 'toast-app' }, `${BRAND.name.toUpperCase()} · now`),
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
    h('span', {}, `${count} item${count > 1 ? 's' : ''} · ${rupees(total)}`), h('strong', {}, 'View cart', icon('arrowRight', 16)));
}

function siteHead(active, state, unread) {
  const hostel = state.profile.hostel;
  return h('header', { class: 'site-head' },
    h('div', { class: 'sh-inner' },
      h('a', { class: 'brand-link', href: '#/home', 'aria-label': `${BRAND.name} home` },
        brandMark(20), h('span', { class: 'brand-word' }, BRAND.name.toLowerCase(), h('small', {}, BRAND.tag))),
      h('a', { class: 'loc-pill', href: '#/hostel', 'aria-label': 'Change delivery location' },
        icon('pin', 18, 'loc-pin'), h('span', { title: hostel.locationLabel ?? 'Pinned on map' }, h('b', {}, hostel.institute ?? hostel.name), h('small', {}, hostel.name)), icon('chevronDown', 16)),
      h('nav', { class: 'sh-nav', 'aria-label': 'Main' }, NAV.map((n) =>
        h('a', { href: `#/${n.route}`, class: `nav-link ${active === n.route ? 'active' : ''}`, 'aria-current': active === n.route ? 'page' : null },
          icon(n.icon, 19), n.label, n.route === 'inbox' && unread ? h('span', { class: 'nav-badge' }, unread) : null))),
      h('div', { class: 'sh-tools' },
        h('button', { class: 'icon-btn', title: 'Preview as iPhone', 'aria-label': 'Preview as iPhone', onclick: () => setView('phone') }, icon('phone', 18)),
        h('button', { class: 'icon-btn', title: 'Toggle dark mode', 'aria-label': 'Toggle dark mode', onclick: toggleTheme }, icon(theme === 'dark' ? 'sun' : 'moon', 18)))));
}

// The scrolling element differs by layout: the content area (phone, narrow) or the window (desktop).
const scroller = () => {
  const c = root.querySelector('.content');
  return c && getComputedStyle(c).overflowY === 'auto' ? c : null;
};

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
    loadNightKit: () => {
      if (cache.nightKit !== undefined || menuLoading.has('kit')) return;
      menuLoading.add('kit');
      (catalog.listNightKit?.() ?? Promise.resolve(null))
        .then((kit) => { cache.nightKit = kit; }).finally(() => { menuLoading.delete('kit'); render(); });
    },
    loadRestaurant: (id) => {
      if (menuLoading.has(id)) return; // one request per menu, however often the screen redraws
      menuLoading.add(id);
      catalog.getRestaurant(id).then((r) => { cache.restaurant[id] = r; }).finally(() => { menuLoading.delete(id); render(); });
    },
  };

  const prev = scroller();
  const scrollY = prev ? prev.scrollTop : window.scrollY;
  const sameScreen = root.dataset.route === location.hash;
  const active = TAB_FOR[route.name] ?? route.name;
  const unread = state.inbox.filter((n) => !n.read).length;
  root.classList.toggle('same-screen', sameScreen); // no entrance animation on a refresh
  root.replaceChildren(...[
    guest ? null : siteHead(active, state, unread),
    h('main', { class: guest ? 'content guest-mode' : 'content' }, screen(ctx)),
    guest ? null : bottomNav(active, { unread }),
  ].filter(Boolean));
  root.dataset.route = location.hash;
  const next = scroller();
  if (next) next.scrollTop = sameScreen ? scrollY : 0; else window.scrollTo(0, sameScreen ? scrollY : 0);
  sbTime.textContent = formatClock(date.getHours() * 60 + date.getMinutes()).replace(/ (AM|PM)/, '');
  renderDock();
}

const menuLoading = new Set();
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
// A batch alert can be reached the moment someone joins, so check when state changes too.
store.subscribe(() => { if (Object.keys(store.get().watches ?? {}).length) notify(now()); });
onRouteChange(render);
onClockChange((date) => { render(); notify(date); });
setInterval(() => notify(now()), 15_000);

loadTopUps();
loadRestaurants();
render();
