// Cart: line items, what the top-up adds to the plate, delivery choice (standard vs hostel batch
// slot), curfew check, and order placement.
import { h, rupees } from '../dom.js';
import { topBar, emptyState, section, vegMark } from '../components.js';
import { groupsOf, GROUPS } from '../../domain/plate.js';
import { actions } from '../../state.js';
import { minutesOfDay, MEAL_LABELS, formatClock } from '../../domain/time.js';
import {
  nextOpenSlot, batchFeePerOrder, canBeatCurfew, curfewDeadline, STANDARD_DELIVERY_FEE,
} from '../../domain/delivery.js';
import { navigate } from '../../core/router.js';

// Deterministic "other students already in this slot" count for the demo.
const seededJoins = (slotId) => 3 + ([...slotId].reduce((a, c) => a + c.charCodeAt(0), 0) % 6);

export function renderCart(ctx) {
  const { cart, slotJoins } = ctx.state;
  if (!cart.items.length) {
    return h('div', { class: 'screen' }, topBar({ title: 'Cart' }),
      emptyState('Your cart is empty', 'Add a top-up for your next mess meal, or browse restaurants.',
        { route: 'topup', label: 'Plan a top-up' }));
  }

  const nowMin = minutesOfDay(ctx.now);
  const subtotal = cart.items.reduce((s, l) => s + l.price * l.qty, 0);
  const protein = cart.items.reduce((s, l) => s + (l.protein ?? 0) * l.qty, 0);
  const adds = groupsOf(cart.items);
  const addsText = [protein >= 6 ? `~${protein}g protein` : null,
    ...Object.keys(adds).filter((id) => id !== 'protein' && GROUPS[id]).map((id) => GROUPS[id].label.toLowerCase())].filter(Boolean);
  const eta = cart.eta ?? 30;

  const slot = nextOpenSlot(ctx.hostel, nowMin);
  const joined = slot ? seededJoins(slot.id) + (slotJoins[slot.id] ?? 0) : 0;
  const batchFee = slot ? batchFeePerOrder(joined + 1) : null;
  const delivery = cart.delivery === 'batch' && slot ? 'batch' : 'standard';
  const fee = delivery === 'batch' ? batchFee : STANDARD_DELIVERY_FEE;
  const arrives = delivery === 'batch' ? slot.drop : nowMin + eta;
  const lateForCurfew = delivery === 'standard' && !canBeatCurfew(ctx.hostel.curfew, eta, nowMin);

  const option = (mode, title, sub, price, disabled) => h('label', { class: `delivery-opt ${delivery === mode ? 'selected' : ''} ${disabled ? 'disabled' : ''}` },
    h('input', { type: 'radio', name: 'delivery', checked: delivery === mode, disabled, onchange: () => actions.setDelivery(mode) }),
    h('div', { class: 'delivery-text' }, h('strong', {}, title), h('span', {}, sub)),
    h('span', { class: 'delivery-fee' }, price));

  const place = () => {
    actions.placeOrder({
      id: `o${Date.now()}`,
      restaurantName: cart.restaurantName,
      items: cart.items,
      total: subtotal + fee,
      protein,
      forMeal: cart.forMeal ?? null,
      delivery,
      slotId: delivery === 'batch' ? slot.id : null,
      placedAt: ctx.now.toISOString(),
      arrivesAt: arrives,
    });
    navigate('orders');
  };

  return h('div', { class: 'screen cart' },
    topBar({ title: 'Cart' }),
    section(cart.restaurantName,
      cart.items.map((l) => h('div', { class: 'cart-line' },
        h('div', { class: 'cart-line-name' }, vegMark(l.veg), l.name,
          l.protein ? h('span', { class: 'muted' }, ` · ${l.protein * l.qty}g`) : null),
        h('div', { class: 'stepper' },
          h('button', { onclick: () => actions.changeQty(l.id, -1), 'aria-label': `Remove one ${l.name}` }, '−'),
          h('span', {}, l.qty),
          h('button', { onclick: () => actions.changeQty(l.id, 1), 'aria-label': `Add one ${l.name}` }, '+')),
        h('div', { class: 'cart-line-price' }, rupees(l.price * l.qty))))),

    addsText.length ? h('div', { class: 'protein-total' }, `Adds to ${cart.forMeal ? `today's ${MEAL_LABELS[cart.forMeal].toLowerCase()}` : 'your plate'}: ${addsText.join(' · ')}`) : null,

    section('Delivery',
      option('batch', slot ? `Hostel drop · ${MEAL_LABELS[slot.meal]}` : 'Hostel drop',
        slot ? `Arrives ${formatClock(slot.drop)} with ${joined} others · order by ${formatClock(slot.cutoff)}` : 'No more drops today',
        slot ? rupees(batchFee) : '—', !slot),
      option('standard', 'Standard delivery', `Arrives ~${formatClock(nowMin + eta)}`, rupees(STANDARD_DELIVERY_FEE), false)),

    lateForCurfew ? h('div', { class: 'alert' },
      `This won't arrive before your hostel closes at ${formatClock(ctx.hostel.curfew)}. `,
      `Last safe order time for this restaurant was ${formatClock(curfewDeadline(ctx.hostel.curfew, eta))}.`) : null,

    section('Bill',
      h('div', { class: 'bill-row' }, h('span', {}, 'Item total'), h('span', {}, rupees(subtotal))),
      h('div', { class: 'bill-row' }, h('span', {}, delivery === 'batch' ? 'Delivery (shared trip)' : 'Delivery'), h('span', {}, rupees(fee))),
      delivery === 'batch' ? h('div', { class: 'bill-row save' }, h('span', {}, 'You save vs standard'), h('span', {}, rupees(STANDARD_DELIVERY_FEE - fee))) : null,
      h('div', { class: 'bill-row total' }, h('span', {}, 'To pay'), h('span', {}, rupees(subtotal + fee)))),

    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary block', disabled: lateForCurfew, onclick: place },
        lateForCurfew ? 'Pick the hostel drop or another restaurant' : `Place order · ${rupees(subtotal + fee)}`)));
}
