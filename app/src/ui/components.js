// Shared UI pieces used across screens.
import { h, rupees } from './dom.js';
import { navigate } from '../core/router.js';
import { GROUPS, GROUP_IDS } from '../domain/plate.js';

export function topBar({ title, back, right } = {}) {
  return h('header', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: () => history.back() }, '←') : null,
    h('h1', { class: 'topbar-title' }, title),
    right ?? null);
}

export function bottomNav(active, { cartCount, unread }) {
  const tab = (route, icon, label, badge) => h('a', {
    href: `#/${route}`, class: `tab ${active === route ? 'active' : ''}`,
    'aria-current': active === route ? 'page' : null,
  }, h('span', { class: 'tab-icon', 'aria-hidden': 'true' }, icon), h('span', {}, label),
  badge ? h('span', { class: 'tab-badge' }, badge) : null);

  return h('nav', { class: 'bottom-nav', 'aria-label': 'Main' },
    tab('home', '⌂', 'Home'),
    tab('topup', '◐', 'Mess Top-Up'),
    tab('cart', '◫', 'Cart', cartCount || null),
    tab('inbox', '✉', 'Alerts', unread || null),
    tab('profile', '☺', 'Profile'));
}

export const vegMark = (veg) => h('span', { class: `veg-mark ${veg ? 'veg' : 'nonveg'}`, title: veg ? 'Veg' : 'Non-veg' });

export const proteinChip = (grams, extra = '') =>
  h('span', { class: `chip protein ${extra}` }, `${grams}g protein`);

// level + the meal's top gap from plate.js (analysis.ask).
export function levelChip(level, ask) {
  if (level === 'none') return h('span', { class: 'chip muted' }, 'No menu');
  if (level === 'ok' || !ask) return h('span', { class: 'chip ok' }, 'Balanced');
  return h('span', { class: `chip ${level}` }, `${GROUPS[ask.group].icon} Needs ${GROUPS[ask.group].label.toLowerCase()}`);
}

// The ICMR-NIN plate as five icons: full, partly there, or missing.
export function plateRow(groups, { compact = false } = {}) {
  return h('div', { class: `plate-row ${compact ? 'compact' : ''}`, role: 'list', 'aria-label': 'Food groups on this plate' },
    GROUP_IDS.map((id) => {
      const c = groups[id]?.coverage ?? 0;
      const state = c >= 0.9 ? 'full' : c >= 0.4 ? 'part' : 'missing';
      const word = state === 'full' ? 'covered' : state === 'part' ? 'partly covered' : 'missing';
      return h('span', { class: `plate-dot ${state}`, role: 'listitem', title: `${GROUPS[id].label}: ${word}`, 'aria-label': `${GROUPS[id].label}: ${word}` },
        h('span', { 'aria-hidden': 'true' }, GROUPS[id].icon), compact ? null : h('small', {}, GROUPS[id].label));
    }));
}

// "+12g protein · fruit · curd" for a dish or a cart line.
export function groupChips(item) {
  const chips = [];
  if (item.protein >= 6) chips.push(proteinChip(item.protein, item.proteinEstimated ? 'est' : ''));
  for (const id of Object.keys(item.groups ?? {})) {
    if (GROUPS[id]) chips.push(h('span', { class: `chip group ${id}` }, `${GROUPS[id].icon} ${GROUPS[id].label}`));
  }
  return chips;
}

export function proteinMeter(grams, target) {
  const pct = Math.min(100, Math.round((grams / Math.max(1, target)) * 100));
  return h('div', { class: 'meter', role: 'img', 'aria-label': `${grams} of ${target} grams` },
    h('div', { class: 'meter-fill', style: { width: `${pct}%` } }));
}

const photoBg = (hue) => ({ background: `linear-gradient(135deg, hsl(${hue} 70% 62%), hsl(${hue + 30} 65% 42%))` });

export const ratingPill = (rating) => rating
  ? h('span', { class: `rating-pill ${rating >= 4 ? 'good' : ''}` }, `★ ${rating.toFixed(1)}`) : null;

export function restaurantCard(r, { warning, badge } = {}) {
  return h('a', { class: `rcard ${warning ? 'is-late' : ''}`, href: `#/restaurant/${r.id}` },
    h('div', { class: 'rcard-img', style: photoBg(r.hue) },
      r.imageUrl
        ? h('img', { src: r.imageUrl, alt: '', loading: 'lazy', class: 'rcard-photo', onerror: (e) => e.target.remove() })
        : h('span', { class: 'rcard-emoji', 'aria-hidden': 'true' }, r.emoji),
      h('div', { class: 'rcard-shade' }),
      r.tags?.includes('Top-Up partner') ? h('span', { class: 'rcard-flag' }, 'TOP-UP PARTNER') : null,
      badge ? h('span', { class: 'rcard-offer' }, badge) : null),
    h('div', { class: 'rcard-body' },
      h('div', { class: 'rcard-title-row' }, h('div', { class: 'rcard-name' }, r.name), ratingPill(r.rating)),
      h('div', { class: 'rcard-meta' }, `${r.eta} mins · ${r.distanceKm} km${r.priceForTwo ? ` · ${rupees(r.priceForTwo)} for two` : ''}`),
      h('div', { class: 'rcard-cuisine' }, r.cuisine),
      warning ? h('div', { class: 'rcard-warn' }, warning) : null));
}

export function skeletonCards(n) {
  return Array.from({ length: n }, () => h('div', { class: 'rcard skeleton', 'aria-hidden': 'true' },
    h('div', { class: 'rcard-img shimmer' }),
    h('div', { class: 'rcard-body' }, h('div', { class: 'sk-line shimmer w70' }), h('div', { class: 'sk-line shimmer w40' }))));
}

export function menuItemRow(item, { qty, onAdd, onRemove }) {
  const control = qty
    ? h('div', { class: 'stepper' },
      h('button', { onclick: onRemove, 'aria-label': `Remove one ${item.name}` }, '−'),
      h('span', {}, qty),
      h('button', { onclick: onAdd, 'aria-label': `Add one ${item.name}` }, '+'))
    : h('button', { class: 'add-btn', onclick: onAdd, 'aria-label': `Add ${item.name}` }, 'ADD');

  return h('div', { class: 'item-row' },
    h('div', { class: 'item-info' },
      vegMark(item.veg),
      item.topup ? h('span', { class: 'item-ribbon' }, '◐ Mess Top-Up') : null,
      h('div', { class: 'item-name' }, item.name),
      h('div', { class: 'item-price' }, rupees(item.price)),
      h('div', { class: 'item-tags' }, groupChips(item)),
      item.desc ? h('div', { class: 'item-desc' }, item.desc) : null),
    h('div', { class: 'item-media' },
      h('div', { class: 'item-photo', style: item.imageUrl ? {} : photoBg(item.veg ? 130 : 20) },
        item.imageUrl ? h('img', { src: item.imageUrl, alt: '', loading: 'lazy', onerror: (e) => e.target.remove() }) : null),
      control));
}

export function emptyState(title, body, cta) {
  return h('div', { class: 'empty' },
    h('div', { class: 'empty-title' }, title),
    h('p', {}, body),
    cta ? h('button', { class: 'btn primary', onclick: () => navigate(cta.route) }, cta.label) : null);
}

export function section(title, ...children) {
  return h('section', { class: 'section' }, title ? h('h2', { class: 'section-title' }, title) : null, ...children);
}
