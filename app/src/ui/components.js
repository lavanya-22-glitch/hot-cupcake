// Shared UI pieces used across screens.
import { h, rupees } from './dom.js';
import { icon } from './icons.js';
import { photoEl } from '../data/images.js';
import { navigate } from '../core/router.js';

export const BRAND = { name: 'Campus', tag: 'a Swiggy concept' };

export const brandMark = (size = 20) => h('span', { class: 'brand-mark' }, icon('utensils', size));

export function topBar({ title, back, right } = {}) {
  return h('header', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: () => history.back() }, icon('arrowLeft', 18)) : null,
    h('h1', { class: 'topbar-title' }, title),
    right ?? null);
}

export const NAV = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'plans', label: 'Plans', icon: 'plans' },
  { route: 'pools', label: 'Gate drops', icon: 'drop' },
  { route: 'inbox', label: 'Alerts', icon: 'bell' },
  { route: 'profile', label: 'Profile', icon: 'user' },
];

export function bottomNav(active, { unread }) {
  return h('nav', { class: 'bottom-nav', 'aria-label': 'Main' },
    NAV.map((n) => h('a', {
      href: `#/${n.route}`, class: `tab ${active === n.route ? 'active' : ''}`, 'aria-current': active === n.route ? 'page' : null,
    }, icon(n.icon, 22), h('span', {}, n.label),
    n.route === 'inbox' && unread ? h('span', { class: 'tab-badge' }, unread) : null)));
}

// ---- Shared pieces for plans and pools ----
export const optChip = (label, on, onclick, extra = '') =>
  h('button', { type: 'button', class: `opt ${on ? 'on' : ''} ${extra}`, 'aria-pressed': String(Boolean(on)), onclick }, label);

export function copyButton(text, label = 'Copy link') {
  const btn = h('button', { type: 'button', class: 'btn small', onclick: async () => {
    try { await navigator.clipboard.writeText(text); btn.replaceChildren(icon('check', 14), 'Copied'); } catch { btn.textContent = 'Copy failed'; }
    setTimeout(() => { btn.replaceChildren(icon('copy', 14), label); }, 1800);
  } }, icon('copy', 14), label);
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
    h('div', { html: `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" fill="#282c3f">${cells}</svg>` }),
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

// Header for the friend's page: a plain web page, no app chrome.
export const guestBar = (note = 'Friend view') =>
  h('header', { class: 'guest-bar' }, h('strong', {}, brandMark(16), BRAND.name), h('span', { class: 'chip brand' }, note));

export const vegMark = (veg) => h('span', { class: `veg-mark ${veg ? 'veg' : 'nonveg'}`, title: veg ? 'Veg' : 'Non-veg' });
export const proteinChip = (grams, extra = '') => h('span', { class: `chip protein ${extra}` }, `${grams}g protein`);

export function levelChip(level, gap) {
  if (level === 'none') return h('span', { class: 'chip' }, 'No menu');
  if (level === 'ok') return h('span', { class: 'chip ok' }, 'Protein OK');
  return h('span', { class: `chip ${level}` }, `${gap}g short`);
}

export function proteinMeter(grams, target) {
  const pct = Math.min(100, Math.round((grams / Math.max(1, target)) * 100));
  return h('div', { class: 'meter', role: 'img', 'aria-label': `${grams} of ${target} grams` },
    h('div', { class: 'meter-fill', style: { width: `${pct}%` } }));
}

// Swiggy-style rating: a green dot with a star, then the number.
export const ratingDot = (rating) => h('span', { class: 'rating-dot' }, icon('star', 11));
export const ratingPill = (rating) => rating ? h('span', { class: 'rcard-meta' }, ratingDot(), rating.toFixed(1)) : null;

const imgBlock = (url, cls) => {
  const box = h('div', { class: cls });
  if (url) {
    const img = h('img', { src: url, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => img.remove());
    box.append(img);
  }
  return box;
};

export function restaurantCard(r, { warning, badge, drop } = {}) {
  const img = imgBlock(r.imageUrl, 'rcard-img');
  img.append(h('div', { class: 'rcard-shade' }),
    drop ? h('span', { class: 'rcard-flag' }, icon('drop', 12), 'Gate drop') : null,
    (badge || r.offer) ? h('div', { class: 'rcard-offer' }, badge || r.offer) : null);
  return h('a', { class: `rcard ${warning ? 'is-late' : ''}`, href: `#/restaurant/${r.id}` },
    img,
    h('div', { class: 'rcard-body' },
      h('div', { class: 'rcard-name' }, r.name),
      h('div', { class: 'rcard-meta' }, ratingDot(), `${r.rating?.toFixed(1) ?? ''} · ${r.eta}–${r.eta + 5} mins`),
      h('div', { class: 'rcard-cuisine' }, r.cuisine),
      h('div', { class: 'rcard-cuisine' }, `${r.locality ?? ''}${r.locality ? ' · ' : ''}${r.distanceKm} km`),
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
      h('button', { onclick: onRemove, 'aria-label': `Remove one ${item.name}` }, icon('minus', 16)),
      h('span', {}, qty),
      h('button', { onclick: onAdd, 'aria-label': `Add one ${item.name}` }, icon('plus', 16)))
    : h('button', { class: 'add-btn', onclick: onAdd, 'aria-label': `Add ${item.name}` }, 'ADD');

  return h('div', { class: 'item-row' },
    h('div', { class: 'item-info' },
      vegMark(item.veg),
      h('div', { class: 'item-name' }, item.name),
      h('div', { class: 'item-price' }, rupees(item.price)),
      item.protein && item.topup ? h('div', { class: 'item-tags' }, proteinChip(item.protein, item.proteinEstimated ? 'est' : '')) : null,
      item.desc ? h('div', { class: 'item-desc' }, item.desc) : null),
    h('div', { class: 'item-media' }, imgBlock(item.imageUrl, 'item-photo'), control));
}

export function emptyState(title, body, cta, iconName = 'bag') {
  return h('div', { class: 'empty' },
    h('span', { class: 'empty-ic' }, icon(iconName, 26)),
    h('div', { class: 'empty-title' }, title),
    h('p', {}, body),
    cta ? h('button', { class: 'btn primary', onclick: () => navigate(cta.route) }, cta.label) : null);
}

export function section(title, ...children) {
  return h('section', { class: 'section' }, title ? h('h2', { class: 'section-title' }, title) : null, ...children);
}

// Section heading with an optional "see all" action.
export const secHead = (title, action) => h('div', { class: 'sec-head' }, h('h2', {}, title),
  action ? h('a', { href: `#/${action.route}` }, action.label, icon('chevronRight', 14)) : null);

// A large photo card for the features this app adds to Swiggy.
export function featureCard({ photo, tag, tagIcon, title, body, cta, route }) {
  return h('button', { class: 'feature', onclick: () => navigate(route) },
    h('div', { class: 'feature-text' },
      h('span', { class: 'tag' }, icon(tagIcon, 13), tag),
      h('h3', {}, title),
      h('p', {}, body),
      h('span', { class: 'go' }, h('i', {}, icon('arrowRight', 16)), cta)),
    h('div', { class: 'feature-photo' }, photoEl(photo, { w: 400, lazy: false })));
}

// A small inline note box with an icon.
export const note = (kind, text) => h('div', { class: `hint-card ${kind === 'info' ? '' : kind}` },
  icon(kind === 'ok' ? 'check' : kind === 'warn' ? 'info' : 'info', 16), h('div', {}, text));
