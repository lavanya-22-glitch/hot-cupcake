// Restaurant page: hero info card, Protein Top-Ups first, then the menu.
import { h } from '../dom.js';
import { menuItemRow, ratingPill } from '../components.js';
import { actions } from '../../state.js';
import { minutesOfDay, formatClock } from '../../domain/time.js';
import { canBeatCurfew } from '../../domain/delivery.js';

const backBtn = () => h('button', { class: 'icon-btn back-float', 'aria-label': 'Back', onclick: () => history.back() }, '←');

export function renderRestaurant(ctx) {
  const id = ctx.route.params[0];
  const r = ctx.cache.restaurant[id];
  if (r === undefined) {
    ctx.loadRestaurant(id);
    return h('div', { class: 'screen restaurant' }, backBtn(),
      h('div', { class: 'rhero skeleton' }, h('div', { class: 'sk-line shimmer w70' }), h('div', { class: 'sk-line shimmer w40' })),
      h('section', { class: 'menu-section' }, [1, 2, 3].map(() => h('div', { class: 'item-row skeleton' },
        h('div', { class: 'item-info' }, h('div', { class: 'sk-line shimmer w70' }), h('div', { class: 'sk-line shimmer w40' })),
        h('div', { class: 'item-media' }, h('div', { class: 'item-photo shimmer' }))))));
  }
  if (r === null) return h('div', { class: 'screen' }, backBtn(), h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Restaurant not found')));

  const qtyOf = (itemId) => ctx.state.cart.restaurantId === r.id
    ? ctx.state.cart.items.find((l) => l.id === itemId)?.qty ?? 0 : 0;
  const late = !canBeatCurfew(ctx.hostel.curfew, r.eta, minutesOfDay(ctx.now));
  const topups = r.menu.filter((i) => i.topup);
  const rest = r.menu.filter((i) => !i.topup);
  const row = (i) => menuItemRow(i, {
    qty: qtyOf(i.id), onAdd: () => actions.addToCart(r, i), onRemove: () => actions.changeQty(i.id, -1),
  });

  return h('div', { class: 'screen restaurant fade-in' },
    h('div', { class: 'rtop' }, backBtn(), h('span', { class: 'rtop-title' }, r.name)),
    h('div', { class: 'rhero' },
      h('div', { class: 'rhero-name' }, r.name),
      h('div', { class: 'rhero-stats' }, ratingPill(r.rating), h('span', {}, r.priceForTwo ? `₹${r.priceForTwo} for two` : '')),
      h('div', { class: 'rhero-cuisine' }, r.cuisine),
      h('div', { class: 'rhero-delivery' },
        h('span', { class: 'dot' }), h('span', {}, `${r.eta} mins · ${r.distanceKm} km to ${ctx.hostel.name}`)),
      late
        ? h('div', { class: 'rcard-warn' }, `Won't arrive before your ${formatClock(ctx.hostel.curfew)} curfew`)
        : ctx.hostel.curfew ? h('div', { class: 'rhero-ok' }, `✓ Arrives before your ${formatClock(ctx.hostel.curfew)} curfew`) : null),

    topups.length ? h('section', { class: 'menu-section topup-section' },
      h('h2', { class: 'menu-heading' }, `Protein Top-Ups (${topups.length})`),
      h('p', { class: 'hint' }, 'Small portions that ride the hostel drop to your mess meal.'),
      topups.map(row)) : null,
    h('section', { class: 'menu-section' },
      h('h2', { class: 'menu-heading' }, `${topups.length ? 'More on the menu' : 'Menu'} (${rest.length})`),
      rest.length ? rest.map(row) : h('p', { class: 'hint' }, 'No other dishes found.')),
    ctx.cartBar());
}
