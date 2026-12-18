// App state shape, initial values and the actions screens call.
import { createStore } from './core/store.js';
import { parseMessMenu } from './domain/messMenu.js';
import { SAMPLE_MENU_TEXT } from './data/sampleMessMenu.js';

const sample = parseMessMenu(SAMPLE_MENU_TEXT).week;

export const INITIAL_STATE = {
  profile: {
    name: 'Ananya',
    // The student's own hostel: pinned on a map, curfew and mess times set by them.
    hostel: {
      id: 'my-hostel',
      name: 'My Hostel',
      type: 'Hostel',
      lat: 12.9716,
      lng: 77.5946,
      locationLabel: 'Central Bangalore',
      curfew: '20:00',
      mealTimes: { breakfast: '07:30', lunch: '12:30', snacks: '17:00', dinner: '19:30' },
    },
    dailyProteinTarget: 60,
    vegOnly: false,
    leadMinutes: 90,
    dislikes: ['Tinda', 'Lauki', 'Cabbage'],
    notifications: { topup: true, curfew: true },
  },
  messMenu: { week: sample, source: 'sample', updatedAt: null },
  cart: { restaurantId: null, restaurantName: '', items: [], delivery: 'standard' },
  orders: [],
  inbox: [],
  firedNudges: {},
  slotJoins: {}, // simulated other students per slot id, for the demo
};

export const store = createStore(INITIAL_STATE, { key: 'thaali.state', version: 2 });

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
      else s.cart.items.push({ id: item.id, name: item.name, price: item.price, protein: item.protein ?? 0, veg: item.veg, qty: 1 });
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
};
