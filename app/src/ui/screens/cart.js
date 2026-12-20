// Cart: line items, what the top-up adds to the plate, delivery choice (standard vs hostel batch
// slot), curfew check, and order placement.
import { h, rupees } from '../dom.js';
import { topBar, emptyState, section, vegMark } from '../components.js';
import { icon } from '../icons.js';
import { groupsOf, GROUPS } from '../../domain/plate.js';
import { actions } from '../../state.js';
import { minutesOfDay, MEAL_LABELS, formatClock } from '../../domain/time.js';
import { canBeatCurfew, curfewDeadline, STANDARD_DELIVERY_FEE } from '../../domain/delivery.js';
import { habitualDrops, autoPoolId, poolPhase, poolCount, feeFor, cutoffOf } from '../../domain/pool.js';
import { poolSpec, getPool } from '../../domain/poolSpec.js';
import { isoDate } from '../../domain/slots.js';
import { navigate } from '../../core/router.js';


export function renderCart(ctx) {
  const { cart, slotJoins } = ctx.state;
  if (!cart.items.length) {
    return h('div', { class: 'screen' }, topBar({ title: 'Cart' }),
      emptyState('Your cart is empty', 'Add something from a restaurant, or join a batch order to save on delivery.',
        { route: 'home', label: 'Browse restaurants' }));
  }

  const nowMin = minutesOfDay(ctx.now);
  const subtotal = cart.items.reduce((s, l) => s + l.price * l.qty, 0);
  const protein = cart.items.reduce((s, l) => s + (l.protein ?? 0) * l.qty, 0);
  const adds = groupsOf(cart.items);
  const addsText = [protein >= 6 ? `~${protein}g protein` : null,
    ...Object.keys(adds).filter((id) => id !== 'protein' && GROUPS[id]).map((id) => GROUPS[id].label.toLowerCase())].filter(Boolean);
  const eta = cart.eta ?? 30;

  // The batch offered here is the same one shown under Batches, so counts and fees agree.
  const today = isoDate(ctx.now);
  const open = habitualDrops(ctx.hostel)
    .map((d) => ({ d, spec: poolSpec(ctx.state, autoPoolId(today, d.dropMin)) }))
    .find((x) => poolPhase(getPool(ctx.state, x.spec), nowMin) === 'open');
  const dropPool = open ? getPool(ctx.state, open.spec) : null;
  const joined = dropPool ? poolCount(dropPool, nowMin) : 0;
  const slot = open ? { id: open.spec.id, drop: open.d.dropMin, cutoff: cutoffOf(open.d.dropMin), label: open.d.label } : null;
  const batchFee = slot ? feeFor(joined + 1) : null;
  const delivery = cart.delivery === 'batch' && slot ? 'batch' : 'standard';
  const fee = delivery === 'batch' ? batchFee : STANDARD_DELIVERY_FEE;
  const arrives = delivery === 'batch' ? slot.drop : nowMin + eta;
  const lateForCurfew = delivery === 'standard' && !canBeatCurfew(ctx.hostel.curfew, eta, nowMin);

  const option = (mode, title, sub, price, disabled) => h('label', { class: `delivery-opt ${delivery === mode ? 'selected' : ''} ${disabled ? 'disabled' : ''}` },
    h('input', { type: 'radio', name: 'delivery', checked: delivery === mode, disabled, onchange: () => actions.setDelivery(mode) }),
    h('div', { class: 'delivery-text' }, h('strong', {}, title), h('span', {}, sub)),
    h('span', { class: 'delivery-fee' }, price));

  const place = () => {
    if (delivery === 'batch') {
      actions.mutatePool(open.spec, (p) => {
        p.members = p.members.filter((m) => m.id !== ctx.me.id);
        p.members.push({
          id: ctx.me.id, name: ctx.me.name, restaurantName: cart.restaurantName,
          items: cart.items.map((l) => ({ id: l.id, name: l.name, price: l.price, qty: l.qty })),
          itemsTotal: subtotal, lockedFee: batchFee, joinedMin: nowMin,
        });
      });
    }
    actions.placeOrder({
      id: `o${Date.now()}`,
      restaurantName: cart.restaurantName,
      items: cart.items,
      total: subtotal + fee,
      protein,
      forMeal: cart.forMeal ?? null,
      delivery,
      slotId: null,
      placedAt: ctx.now.toISOString(),
      arrivesAt: arrives,
    });
    navigate(delivery === 'batch' ? `pool/${slot.id}` : 'orders');
  };

  return h('div', { class: 'screen cart' },
    topBar({ title: 'Cart', back: true }),
    h('div', { class: 'cols' },
    h('div', { class: 'col-main' },
    section(cart.restaurantName,
      cart.items.map((l) => h('div', { class: 'cart-line' },
        h('div', { class: 'cart-line-name' }, vegMark(l.veg), l.name,
          l.protein >= 6 ? h('span', { class: 'muted' }, ` · ${l.protein * l.qty}g protein`) : null),
        h('div', { class: 'stepper' },
          h('button', { onclick: () => actions.changeQty(l.id, -1), 'aria-label': `Remove one ${l.name}` }, icon('minus', 16)),
          h('span', {}, l.qty),
          h('button', { onclick: () => actions.changeQty(l.id, 1), 'aria-label': `Add one ${l.name}` }, icon('plus', 16))),
        h('div', { class: 'cart-line-price' }, rupees(l.price * l.qty))))),

    addsText.length ? h('div', { class: 'protein-total' }, `Adds to ${cart.forMeal ? `today's ${MEAL_LABELS[cart.forMeal].toLowerCase()}` : 'your plate'}: ${addsText.join(' · ')}`) : null,

    section('Delivery',
      option('batch', slot ? `Batch order · ${slot.label}` : 'Batch order',
        slot ? `Arrives ${formatClock(slot.drop)} with ${joined} ${joined === 1 ? "other" : "others"} · order by ${formatClock(slot.cutoff)}` : 'No more batches today',
        slot ? rupees(batchFee) : '—', !slot),
      option('standard', 'Standard delivery', `Arrives ~${formatClock(nowMin + eta)}`, rupees(STANDARD_DELIVERY_FEE), false)),

    lateForCurfew ? h('div', { class: 'alert', style: { margin: '12px 0 0' } },
      `This won't arrive before your hostel closes at ${formatClock(ctx.hostel.curfew)}. `,
      `Last safe order time for this restaurant was ${formatClock(curfewDeadline(ctx.hostel.curfew, eta))}.`) : null,

    ),
    h('div', { class: 'col-side' },
    section('Bill',
      h('div', { class: 'bill-row' }, h('span', {}, 'Item total'), h('span', {}, rupees(subtotal))),
      h('div', { class: 'bill-row' }, h('span', {}, delivery === 'batch' ? 'Delivery (shared trip)' : 'Delivery'), h('span', {}, rupees(fee))),
      delivery === 'batch' ? h('div', { class: 'bill-row save' }, h('span', {}, 'You save vs standard'), h('span', {}, rupees(STANDARD_DELIVERY_FEE - fee))) : null,
      h('div', { class: 'bill-row total' }, h('span', {}, 'To pay'), h('span', {}, rupees(subtotal + fee)))),

    h('div', { class: 'sticky-cta' },
      h('button', { class: 'btn primary green block', disabled: lateForCurfew, onclick: place },
        lateForCurfew ? 'Pick the batch order or another restaurant' : `Place order · ${rupees(subtotal + fee)}`)),
    h('div', { class: 'pad' }, h('button', { class: 'btn block', onclick: () => (history.length > 1 ? history.back() : navigate('home')) }, icon('arrowLeft', 16), 'Continue shopping')),
    h('p', { class: 'hint pad' }, 'Prototype: no real order is placed.'))));
}
