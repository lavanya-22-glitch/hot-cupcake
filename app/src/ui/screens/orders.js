// Orders with a simulated status timeline driven by the (demo) clock.
import { h, rupees } from '../dom.js';
import { topBar, emptyState, section } from '../components.js';
import { groupsOf, GROUPS } from '../../domain/plate.js';
import { formatClock, minutesOfDay } from '../../domain/time.js';

const STEPS = ['Placed', 'Preparing', 'Picked up', 'Delivered'];

function stepFor(order, now) {
  const placed = new Date(order.placedAt);
  if (now.toDateString() !== placed.toDateString()) return 3;
  const nowMin = minutesOfDay(now);
  const start = minutesOfDay(placed);
  const end = order.arrivesAt;
  if (nowMin >= end) return 3;
  const progress = (nowMin - start) / Math.max(1, end - start);
  return progress < 0.2 ? 0 : progress < 0.6 ? 1 : 2;
}

export function renderOrders(ctx) {
  const { orders } = ctx.state;
  if (!orders.length) {
    return h('div', { class: 'screen' }, topBar({ title: 'Orders', back: true }),
      emptyState('No orders yet', 'Orders you place show up here, with live status.', { route: 'home', label: 'Browse food' }, 'receipt'));
  }
  return h('div', { class: 'screen orders' },
    topBar({ title: 'Orders', back: true }),
    orders.map((o) => {
      const step = stepFor(o, ctx.now);
      return section(null, h('div', { class: 'order' },
        h('div', { class: 'order-head' },
          h('strong', {}, o.restaurantName),
          h('span', { class: `chip ${o.delivery === 'batch' ? 'brand' : ''}` }, o.delivery === 'batch' ? 'Batch order' : 'Standard')),
        h('div', { class: 'muted' }, o.items.map((l) => `${l.qty} × ${l.name}`).join(', ')),
        h('ol', { class: 'timeline' }, STEPS.map((s, i) => h('li', { class: i <= step ? 'done' : '' }, s))),
        h('div', { class: 'order-foot' },
          h('span', {}, step === 3 ? 'Delivered' : `Arriving ${formatClock(o.arrivesAt)}`),
          h('span', {}, Object.keys(groupsOf(o.items)).map((id) => GROUPS[id]?.icon ?? '').join(' ')),
          h('span', {}, rupees(o.total)))));
    }));
}
