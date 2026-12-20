// Shared UI pieces used across screens.
import { h, rupees } from './dom.js';
import { icon } from './icons.js';
import { photoEl } from '../data/images.js';
import { navigate } from '../core/router.js';
import { GROUPS, GROUP_IDS } from '../domain/plate.js';

export const BRAND = { name: 'Saath', tag: 'a Swiggy concept' }; // working name, to be decided by the team

export const brandMark = (size = 20) => h('span', { class: 'brand-mark' }, icon('utensils', size));

export function topBar({ title, back, right } = {}) {
  return h('header', { class: 'topbar' },
    back ? h('button', { class: 'icon-btn', 'aria-label': 'Back', onclick: typeof back === 'function' ? back : () => history.back() }, icon('arrowLeft', 18)) : null,
    h('h1', { class: 'topbar-title' }, title),
    right ?? null);
}

export const NAV = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'plans', label: 'Plans', icon: 'plans' },
  { route: 'pools', label: 'Batches', icon: 'drop' },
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
function qrFallback(seed) {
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

// A real, scannable QR code (qrcode-generator from a CDN). Until it loads, or if the
// network is down, the drawn pattern above is shown instead.
let qrLib = null;
const loadQr = () => qrLib ??= new Promise((resolve, reject) => {
  if (window.qrcode) return resolve(window.qrcode);
  const sc = document.createElement('script');
  sc.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js';
  sc.onload = () => resolve(window.qrcode);
  sc.onerror = reject;
  document.head.append(sc);
});
export function qrPlaceholder(text) {
  const box = h('div', { class: 'qr-wrap' }, qrFallback(text));
  loadQr().then((qrcode) => {
    const q = qrcode(0, 'M');
    q.addData(String(text));
    q.make();
    const real = h('div', { class: 'qr', role: 'img', 'aria-label': 'QR code for the link' });
    real.innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    box.replaceChildren(real);
  }).catch(() => { qrLib = null; });
  return box;
}

// Share a link the way students actually do: WhatsApp, the phone's share sheet, or copy.
export function shareRow(url, message) {
  const text = `${message} ${url}`;
  return h('div', { class: 'row-gap' },
    h('a', { class: 'btn small wa', href: `https://wa.me/?text=${encodeURIComponent(text)}`, target: '_blank', rel: 'noopener' }, icon('share', 14), 'WhatsApp'),
    navigator.share ? h('button', { type: 'button', class: 'btn small', onclick: () => navigator.share({ text: message, url }).catch(() => {}) }, icon('share', 14), 'More') : null,
    copyButton(url));
}

// Overlapping initials, like the people in a group chat. Anonymous unless names are given.
const AV_COLORS = ['#ff5200', '#0eaf79', '#3b6fd4', '#8e44ad', '#e0a100', '#d93f3f'];
const AV_LETTERS = 'ARSKMPDNVTHJ';
export function avatarStack(count, { max = 5, you = false, size = 30, names = [] } = {}) {
  const shown = Math.min(count, max);
  const faces = Array.from({ length: shown }, (_, i) => {
    const isYou = you && i === 0;
    const label = isYou ? 'You' : (names[i]?.[0] ?? AV_LETTERS[i % AV_LETTERS.length]);
    return h('span', { class: `av ${isYou ? 'you' : ''}`, style: { background: isYou ? '#282c3f' : AV_COLORS[i % AV_COLORS.length], width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.42)}px` }, title: isYou ? 'You' : 'A student in this batch' }, isYou ? 'You'.slice(0, 1) : label);
  });
  const more = count - shown;
  return h('span', { class: 'av-stack' }, faces, more > 0 ? h('span', { class: 'av more', style: { width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.38)}px` } }, `+${more}`) : null);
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
export const guestBar = (note = 'Friend view', institute = null) =>
  h('header', { class: 'guest-bar' }, h('strong', {}, brandMark(16), BRAND.name, institute ? h('small', { class: 'guest-inst' }, institute) : null), h('span', { class: 'chip brand' }, note));

export const vegMark = (veg) => h('span', { class: `veg-mark ${veg ? 'veg' : 'nonveg'}`, title: veg ? 'Veg' : 'Non-veg' });
export const proteinChip = (grams, extra = '') => h('span', { class: `chip protein ${extra}` }, `${grams}g protein`);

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
  // Native append prints null as text, so drop the empty ones (live Swiggy data has no offer text).
  img.append(...[h('div', { class: 'rcard-shade' }),
    drop ? h('span', { class: 'rcard-flag' }, icon('drop', 12), 'Batch order') : null,
    (badge || r.offer) ? h('div', { class: 'rcard-offer' }, badge || r.offer) : null].filter(Boolean));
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
      item.topup ? h('span', { class: 'item-ribbon' }, '◐ Mess Top-Up') : null,
      h('div', { class: 'item-name' }, item.name),
      h('div', { class: 'item-price' }, rupees(item.price)),
      h('div', { class: 'item-tags' }, groupChips(item)),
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

// A short "added to cart" style message at the bottom of the screen, with an optional action.
export function snackbar(text, action) {
  document.querySelector('.snackbar')?.remove();
  const bar = h('div', { class: 'snackbar', role: 'status' }, h('span', {}, text),
    action ? h('button', { onclick: () => { bar.remove(); action.onClick(); } }, action.label) : null);
  document.body.append(bar);
  setTimeout(() => bar.classList.add('leaving'), 3200);
  setTimeout(() => bar.remove(), 3600);
}
