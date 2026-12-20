// App state shape, initial values and the actions screens call.
import { createStore } from './core/store.js';
import { parseMessMenu } from './domain/messMenu.js';
import { SAMPLE_MENU_TEXT } from './data/sampleMessMenu.js';
import { EVENT_DEFAULTS } from './domain/event.js';
import { newPool } from './domain/pool.js';

const sample = parseMessMenu(SAMPLE_MENU_TEXT).week;

export const INITIAL_STATE = {
  profile: {
    name: 'Ananya',
    // The student's own hostel: pinned on a map, curfew and mess times set by them.
    hostel: {
      id: 'my-hostel',
      institute: 'IIT Patna',
      hostelKey: 'cv-raman',
      block: 'B',
      gate: 'Gate 1',
      name: 'CV Raman Hostel, Block B',
      type: 'Hostel',
      lat: 25.5357,
      lng: 84.8512,
      locationLabel: 'IIT Patna, Bihta',
      curfew: '22:00',
      mealTimes: { breakfast: '07:30', lunch: '12:30', snacks: '17:00', dinner: '19:30' },
    },
    dailyProteinTarget: 60,
    vegOnly: false,
    leadMinutes: 90,
    dislikes: ['Tinda', 'Lauki', 'Cabbage'],
    // Balanced mess top-up and pool nudges are on; the curfew nudge is off by default.
    notifications: { topup: true, curfew: false, pool: true, kit: true },
    eventDefaults: { ...EVENT_DEFAULTS },
    poolPrefs: { hungry: true, patterns: true },
    exams: [{ id: 'x1', name: 'Algorithms', date: null, time: '09:00' }],
    // Learned from answers to top-up questions: { fruit: { yes: 2, no: 1 }, ... }
    topupHistory: {},
  },
  messMenu: { week: sample, source: 'sample', updatedAt: null },
  cart: { restaurantId: null, restaurantName: '', items: [], delivery: 'standard', forMeal: null },
  orders: [],
  inbox: [],
  firedNudges: {},
  slotJoins: {}, // simulated other students per slot id, for the demo
  events: {},    // shared with other tabs: friends' replies land here
  pools: {},     // pooled deliveries, created on first write
  watches: {},   // batch alerts: { [poolId]: { threshold } }
  liveOrders: [], // reasons students gave for ordering, feeds the Mess Meter
};

export const store = createStore(INITIAL_STATE, { key: 'thaali.state', version: 3 });

export const actions = {
  updateHostel(patch) {
    store.update((s) => {
      Object.assign(s.profile.hostel, patch);
      s.firedNudges = {}; // timings changed, so re-plan today's nudges
    });
  },
  setMealTime(meal, time) {
    store.update((s) => { s.profile.hostel.mealTimes[meal] = time; s.firedNudges = {}; });
  },
  addToCart(restaurant, item) {
    store.update((s) => {
      if (s.cart.restaurantId && s.cart.restaurantId !== restaurant.id) {
        s.cart = { ...INITIAL_STATE.cart };
      }
      s.cart.restaurantId = restaurant.id;
      s.cart.restaurantName = restaurant.name;
      s.cart.eta = restaurant.eta;
      const line = s.cart.items.find((l) => l.id === item.id);
      if (line) line.qty += 1;
      else s.cart.items.push({ id: item.id, name: item.name, price: item.price, protein: item.protein ?? 0, groups: item.groups ?? {}, veg: item.veg, qty: 1 });
    });
  },
  changeQty(itemId, delta) {
    store.update((s) => {
      const line = s.cart.items.find((l) => l.id === itemId);
      if (!line) return;
      line.qty += delta;
      s.cart.items = s.cart.items.filter((l) => l.qty > 0);
      if (!s.cart.items.length) s.cart = { ...INITIAL_STATE.cart };
    });
  },
  // The top-up in the cart is for this mess meal today (counts toward its plate).
  setCartMeal(meal) {
    store.update((s) => { s.cart.forMeal = meal; });
  },
  // A yes / not-today answer to "Want a fruit top-up?". Feeds the ranking.
  answerTopUp(group, yes) {
    store.update((s) => {
      const h = (s.profile.topupHistory ??= {});
      const g = (h[group] ??= { yes: 0, no: 0 });
      g[yes ? 'yes' : 'no'] += 1;
    });
  },
  forgetTopUpHistory() {
    store.update((s) => { s.profile.topupHistory = {}; });
  },
  setDelivery(mode) {
    store.update((s) => { s.cart.delivery = mode; });
  },
  placeOrder(order) {
    store.update((s) => {
      s.orders.unshift(order);
      if (order.slotId) s.slotJoins[order.slotId] = (s.slotJoins[order.slotId] ?? 0) + 1;
      s.cart = { ...INITIAL_STATE.cart };
    });
  },
  saveMenu(week, source) {
    store.update((s) => { s.messMenu = { week, source, updatedAt: new Date().toISOString() }; s.firedNudges = {}; });
  },
  updateProfile(patch) {
    store.update((s) => { Object.assign(s.profile, patch); });
  },
  markInboxRead() {
    store.update((s) => { s.inbox.forEach((n) => { n.read = true; }); });
  },
  resetNudges() {
    store.update((s) => { s.firedNudges = {}; s.inbox = []; });
  },

  // ---- Events and pools ----
  addEvent(ev) {
    store.update((s) => { s.events[ev.id] = ev; });
  },
  deleteEvent(id) {
    store.update((s) => { delete s.events[id]; delete s.pools[`evt-${id}`]; });
  },
  // Anyone with the invite link can become a co-host; the host can remove them again.
  addCohost(id, person) {
    store.update((s) => {
      const ev = s.events[id];
      if (!ev || ev.cohosts.some((c) => c.id === person.id) || ev.hostId === person.id) return;
      ev.cohosts.push({ id: person.id, name: person.name });
      delete ev.replies[person.id]; // a co-host counts as a host, not as a guest
      ev.cohostInviteLog = [...(ev.cohostInviteLog ?? []), { id: person.id, at: new Date().toISOString() }];
    });
  },
  removeCohost(id, personId) {
    store.update((s) => { const ev = s.events[id]; if (ev) ev.cohosts = ev.cohosts.filter((c) => c.id !== personId); });
  },
  mutateEvent(id, fn) {
    store.update((s) => { const ev = s.events[id]; if (ev) fn(ev, s); });
  },
  // Creates the pool on first write, then applies fn to it.
  mutatePool(spec, fn) {
    store.update((s) => {
      s.pools[spec.id] ??= newPool(spec);
      fn(s.pools[spec.id], s);
    });
  },
  watchBatch(poolId, threshold) {
    store.update((s) => {
      s.watches ??= {};
      s.watches[poolId] = { threshold };
      for (const k of Object.keys(s.firedNudges)) if (k.startsWith(`watch:${poolId}:`)) delete s.firedNudges[k];
    });
  },
  unwatchBatch(poolId) {
    store.update((s) => { if (s.watches) delete s.watches[poolId]; });
  },
  logOrderReason(entry) {
    store.update((s) => { s.liveOrders.push(entry); });
  },
  updateEventDefaults(patch) {
    store.update((s) => { Object.assign(s.profile.eventDefaults, patch); });
  },
  resetEvents() {
    store.update((s) => { s.events = {}; s.pools = {}; s.liveOrders = []; });
  },
};
