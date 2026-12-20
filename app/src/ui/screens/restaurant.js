// Restaurant page: cover photo, info card with delivery check, then the menu.
import { h } from '../dom.js';
import { icon } from '../icons.js';
import { menuItemRow, ratingDot } from '../components.js';
import { actions } from '../../state.js';
import { minutesOfDay, formatClock } from '../../domain/time.js';
import { canBeatCurfew } from '../../domain/delivery.js';

const backBtn = () => h('button', { class: 'icon-btn back-float', 'aria-label': 'Back', onclick: () => history.back() }, icon('arrowLeft', 18));

export function renderRestaurant(ctx) {
  const id = ctx.route.params[0];
  const r = ctx.cache.restaurant[id];
  if (r === undefined) {
    ctx.loadRestaurant(id);
    return h('div', { class: 'screen restaurant' },
      h('div', { class: 'rcover shimmer' }, backBtn()),
      h('div', { class: 'rhero' }, h('div', { class: 'sk-line shimmer w70' }), h('div', { class: 'sk-line shimmer w40' })),
      h('section', { class: 'menu-section' }, [1, 2, 3].map(() => h('div', { class: 'item-row' },
        h('div', { class: 'item-info' }, h('div', { class: 'sk-line shimmer w70' }), h('div', { class: 'sk-line shimmer w40' })),
        h('div', { class: 'item-media' }, h('div', { class: 'item-photo shimmer' }))))));
  }
  if (r === null) return h('div', { class: 'screen' }, h('div', { class: 'rcover' }, backBtn()), h('div', { class: 'empty' }, h('div', { class: 'empty-title' }, 'Restaurant not found')));

  const qtyOf = (itemId) => ctx.state.cart.restaurantId === r.id
    ? ctx.state.cart.items.find((l) => l.id === itemId)?.qty ?? 0 : 0;
  const late = !canBeatCurfew(ctx.hostel.curfew, r.eta, minutesOfDay(ctx.now));
  const topups = r.menu.filter((i) => i.topup);
  const rest = r.menu.filter((i) => !i.topup);
  const row = (i) => menuItemRow(i, {
    qty: qtyOf(i.id), onAdd: () => actions.addToCart(r, i), onRemove: () => actions.changeQty(i.id, -1),
  });

  const cover = h('div', { class: 'rcover' }, backBtn());
  if (r.imageUrl) {
    const img = h('img', { src: r.imageUrl, alt: '' });
    img.addEventListener('error', () => img.remove());
    cover.prepend(img);
  }

  return h('div', { class: 'screen restaurant fade-in' },
    cover,
    h('div', { class: 'rhero' },
      h('div', { class: 'rhero-name' }, r.name),
      h('div', { class: 'rhero-stats' }, ratingDot(), `${r.rating.toFixed(1)}`, h('span', { class: 'muted' }, '·'), r.priceForTwo ? `₹${r.priceForTwo} for two` : ''),
      h('div', { class: 'rhero-cuisine' }, r.cuisine),
      h('div', { class: 'rhero-delivery' }, icon('clock', 18), `${r.eta}–${r.eta + 5} mins`, h('span', { class: 'muted' }, `· ${r.distanceKm} km to ${ctx.hostel.name}`)),
      r.offer ? h('div', { class: 'rhero-ok' }, icon('tag', 16), r.offer) : null,
      late
        ? h('div', { class: 'rcard-warn' }, `Won't arrive before your ${formatClock(ctx.hostel.curfew)} gate closes`)
        : ctx.hostel.curfew ? h('div', { class: 'rhero-ok' }, icon('check', 16), `Arrives before your gate closes at ${formatClock(ctx.hostel.curfew)}`) : null),

    topups.length ? h('section', { class: 'menu-section topup-section' },
      h('h2', { class: 'menu-heading' }, `Mess Top-Ups (${topups.length})`),
      h('p', { class: 'hint' }, 'Small portions that ride the hostel drop to your mess meal.'),
      topups.map(row)) : null,
    h('section', { class: 'menu-section' },
      h('h2', { class: 'menu-heading' }, `${topups.length ? 'More on the menu' : 'Recommended'} (${rest.length})`),
      rest.length ? rest.map(row) : h('p', { class: 'hint' }, 'No other dishes found.')),
    ctx.cartBar());
}
