// Shared UI pieces used across screens.
import { h, rupees } from './dom.js';
import { navigate } from '../core/router.js';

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
    tab('plans', '▦', 'Plans'),
    tab('pools', '⛭', 'Pools', cartCount || null),
    tab('inbox', '✉', 'Alerts', unread || null),
    tab('profile', '☺', 'Profile'));
}

// ---- Shared pieces for plans and pools ----

// A selectable chip: pressed state is visible and announced.
export const optChip = (label, on, onclick, extra = '') =>
  h('button', { type: 'button', class: `opt ${on ? 'on' : ''} ${extra}`, 'aria-pressed': String(Boolean(on)), onclick }, label);

export function copyButton(text, label = 'Copy link') {
  const btn = h('button', { type: 'button', class: 'btn small', onclick: async () => {
    try { await navigator.clipboard.writeText(text); btn.textContent = 'Copied ✓'; } catch { btn.textContent = 'Copy failed'; }
    setTimeout(() => { btn.textContent = label; }, 1800);
  } }, label);
  return btn;
}

// Placeholder QR: a pattern drawn from the link, not a scannable code.
export function qrPlaceholder(seed) {
  let x = 0;
  for (const c of String(seed)) x = (Math.imul(x, 31) + c.charCodeAt(0)) >>> 0;
  const n = 17;
  let cells = '';
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      x = (Math.imul(x, 1103515245) + 12345) >>> 0;
      const finder = (r < 5 && c < 5) || (r < 5 && c >= n - 5) || (r >= n - 5 && c < 5);
      if (finder || (x >> 16) & 1) cells += `<rect x="${c}" y="${r}" width="1" height="1"/>`;
    }
  }
  return h('div', { class: 'qr', role: 'img', 'aria-label': 'Placeholder QR code' },
    h('div', { html: `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" fill="#1c1917">${cells}</svg>` }),
    h('small', {}, 'QR placeholder'));
}

// One row of the settings toggles (events and profile defaults).
export function settingRow(meta, value, onchange) {
  if (meta.type === 'bool') {
    return h('label', { class: 'field toggle' }, h('span', {}, meta.label), h('input', { type: 'checkbox', checked: Boolean(value), onchange: (e) => onchange(e.target.checked) }),
      meta.hint ? h('small', {}, meta.hint) : null);
  }
  if (meta.type === 'number') {
    return h('label', { class: 'field' }, h('span', {}, meta.label), h('input', { type: 'number', min: meta.min, max: meta.max, value, onchange: (e) => onchange(Math.min(meta.max, Math.max(meta.min, Number(e.target.value) || meta.min))) }),
      meta.hint ? h('small', {}, meta.hint) : null);
  }
  return h('label', { class: 'field' }, h('span', {}, meta.label),
    h('select', { onchange: (e) => { const opt = meta.options.find(([v]) => String(v) === e.target.value); onchange(opt[0]); } },
      meta.options.map(([v, l]) => h('option', { value: String(v), selected: String(v) === String(value) }, l))),
    meta.hint ? h('small', {}, meta.hint) : null);
}

// Header for the friend's page: it looks like a plain web page, no app chrome.
export const guestBar = (note = 'Friend view · no app needed') =>
  h('header', { class: 'guest-bar' }, h('strong', {}, 'Campus Plans'), h('span', { class: 'chip' }, note));

export const vegMark = (veg) => h('span', { class: `veg-mark ${veg ? 'veg' : 'nonveg'}`, title: veg ? 'Veg' : 'Non-veg' });

export const proteinChip = (grams, extra = '') =>
  h('span', { class: `chip protein ${extra}` }, `${grams}g protein`);

export function levelChip(level, gap) {
  if (level === 'none') return h('span', { class: 'chip muted' }, 'No menu');
  if (level === 'ok') return h('span', { class: 'chip ok' }, 'Protein OK');
  return h('span', { class: `chip ${level}` }, `${gap}g short`);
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
      item.topup ? h('span', { class: 'item-ribbon' }, '◐ Protein Top-Up') : null,
      h('div', { class: 'item-name' }, item.name),
      h('div', { class: 'item-price' }, rupees(item.price)),
      h('div', { class: 'item-tags' },
        item.protein ? proteinChip(item.protein, item.proteinEstimated ? 'est' : '') : null),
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
