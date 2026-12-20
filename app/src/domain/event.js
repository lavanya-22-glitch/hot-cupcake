// Events: one object carries people, time, place, money and memory.
import { dateRange } from './slots.js';
import { splitEqual } from './split.js';

export const OCCASIONS = [
  { id: 'birthday', label: 'Birthday', icon: 'cake', photo: 'partyCake' },
  { id: 'internship', label: 'Internship / job', icon: 'briefcase', photo: 'cafeWindow' },
  { id: 'result', label: 'Results or exams over', icon: 'cap', photo: 'confetti' },
  { id: 'farewell', label: 'Farewell', icon: 'heart', photo: 'toast' },
  { id: 'justus', label: 'Just us', icon: 'smile', photo: 'pizza2' },
];
export const occasionById = (id) => OCCASIONS.find((o) => o.id === id) ?? OCCASIONS[0];

// Every setting has a default so creating an event needs almost no decisions.
export const EVENT_DEFAULTS = {
  expectedGuests: 10,
  durationHours: 2,
  guestLogin: false,
  replyHours: 24,
  closeEarlyPct: 80,
  confirmStep: true,
  bookAfterQuorum: true,
  format: 'auto',
  payMode: 'cohosts_equal',
  showNames: 'hosts',
  memories: true,
  memoryKeep: '1y',
};

export const SETTING_META = [
  { key: 'expectedGuests', label: 'About how many friends', type: 'number', min: 2, max: 30 },
  { key: 'durationHours', label: 'Plan length', type: 'select', options: [[2, '2 hours'], [3, '3 hours']] },
  { key: 'guestLogin', label: 'Friends need a Swiggy login to reply', type: 'bool', hint: 'Off keeps replying one tap away.' },
  { key: 'replyHours', label: 'Reply deadline', type: 'select', options: [[6, '6 hours'], [24, '24 hours'], [48, '48 hours']] },
  { key: 'closeEarlyPct', label: 'Offer to close early when replies reach', type: 'select', options: [[0, 'Never'], [60, '60%'], [80, '80%'], [100, '100%']] },
  { key: 'confirmStep', label: 'Ask friends to confirm "I\'m in"', type: 'bool' },
  { key: 'bookAfterQuorum', label: 'Book only after enough people confirm', type: 'bool' },
  { key: 'format', label: 'Format', type: 'select', options: [['auto', 'Auto (by free window)'], ['dineout', 'Dine out'], ['orderin', 'Order in']] },
  { key: 'payMode', label: 'Who pays', type: 'select', options: [['cohosts_equal', 'Co-hosts split equally'], ['cohosts_custom', 'Co-hosts, custom split'], ['everyone', 'Everyone splits'], ['one', 'One host pays']] },
  { key: 'showNames', label: 'Friends can see who replied', type: 'select', options: [['hosts', 'Hosts only'], ['everyone', 'Everyone']] },
  { key: 'memories', label: 'Memory notes after the event', type: 'bool' },
  { key: 'memoryKeep', label: 'Keep notes for', type: 'select', options: [['30d', '30 days'], ['1y', '1 year'], ['forever', 'Forever']] },
];

export const STATUS_LABELS = {
  collecting: 'Collecting times', shortlist: 'Pick a time', place: 'Pick a place',
  confirming: 'Confirming', booked: 'Booked', done: 'Done', cancelled: 'Cancelled',
};

export const defaultTitle = (occasionId, hostName) => {
  const o = occasionById(occasionId);
  if (occasionId === 'birthday') return `${hostName}'s birthday`;
  if (occasionId === 'justus') return `${hostName}'s plan`;
  return `${hostName}'s ${o.label.toLowerCase()} treat`;
};

export function newEvent({ id, occasion, title, host, cohosts = [], startDate, days, preference = 'dinner', settings, nowIso, placeOptions = [] }) {
  return {
    id, occasion, title,
    hostId: host.id, hostName: host.name, cohosts,
    cohostToken: Math.random().toString(36).slice(2, 8),
    dates: dateRange(startDate, days),
    preference,
    settings: { ...settings },
    status: 'collecting',
    createdAt: nowIso,
    replies: {}, shortlist: [], slot: null, format: null, place: null,
    // Places the host shortlisted for friends to vote on (optional). Votes live on each reply.
    placeOptions,
    // Order-in options the host can change at any time. A treat covers friends' food; a split does not.
    cover: { mode: settings.payMode === 'everyone' ? 'own' : 'all', cap: 250 },
    delivery: 'batch',   // 'batch' = cheaper shared trip at the event time, 'now' = order straight away
    orderBy: 'phones',   // 'phones' = each friend orders, 'common' = host orders for everyone
    confirmations: {}, booking: null,
    pay: { mode: settings.payMode, custom: {}, paid: {} },
    poolId: null, memories: [], metrics: {},
  };
}

export const hostIds = (ev) => [ev.hostId, ...ev.cohosts.map((c) => c.id)];
export const hostNames = (ev) => [ev.hostName, ...ev.cohosts.map((c) => c.name)];
export const repliesOf = (ev) => Object.values(ev.replies);
export const deadlineMs = (ev) => new Date(ev.createdAt).getTime() + ev.settings.replyHours * 3_600_000;

export function canCloseEarly(ev) {
  const pct = ev.settings.closeEarlyPct;
  if (!pct) return false;
  return repliesOf(ev).length >= Math.ceil((pct / 100) * ev.settings.expectedGuests);
}

// A window of three or more free hours is long enough to go out.
export function formatFor(ev, slot = ev.slot) {
  if (ev.settings.format !== 'auto') return ev.settings.format;
  return slot && slot.windowHours >= 3 ? 'dineout' : 'orderin';
}

export function formatReason(ev, slot = ev.slot) {
  if (ev.settings.format !== 'auto') return ev.settings.format === 'dineout' ? 'Dine out, as you chose when starting the party.' : 'Order in to the gate, as you chose when starting the party.';
  if (!slot) return '';
  return slot.windowHours >= 3
    ? `Everyone is free for about ${slot.windowHours} hours, long enough to go out.`
    : `The shared free window is only about ${slot.windowHours} hours, so ordering in is the safer plan.`;
}

export const yesIds = (ev) => Object.entries(ev.confirmations).filter(([, v]) => v === 'yes').map(([k]) => k);
export const headcount = (ev) => hostIds(ev).length + yesIds(ev).length;
export function quorum(ev) {
  const base = hostIds(ev).length + (ev.slot?.attendeeIds.length ?? 0);
  return Math.max(3, Math.ceil(0.6 * base));
}

export const STUDENT_DISCOUNT_FROM = 799; // 2025 coverage; verify in the app

// Cost of a dine-out plan for `people` diners, using a free booking or a prepaid pack.
export function estimateDineout(place, people, dealId) {
  const deal = place.deals.find((d) => d.id === dealId) ?? place.deals[0];
  const perHead = deal.isFree ? Math.round(place.costForTwo / 2) : deal.coverCharge;
  const total = perHead * people;
  const hint = deal.isFree && total >= STUDENT_DISCOUNT_FROM ? Math.round(total * 0.2) : 0;
  return { deal, perHead, total, discountHint: hint };
}

// What the hosts cover of a friend's order. Changeable by the host at any time.
//   own: everyone pays their own order   cap: hosts cover up to a limit per person   all: hosts cover everything
export const DEFAULT_COVER = { mode: 'own', cap: 250 };
export const coverOf = (ev) => ev.cover ?? (ev.cap ? { mode: 'cap', cap: ev.cap } : DEFAULT_COVER);
export function coveredAmount(ev, itemsTotal) {
  const c = coverOf(ev);
  if (c.mode === 'all') return itemsTotal;
  if (c.mode === 'cap') return Math.min(Math.max(0, c.cap), itemsTotal);
  return 0;
}
export function coverText(ev) {
  const c = coverOf(ev);
  return c.mode === 'all' ? 'The hosts pay for everyone\'s order'
    : c.mode === 'cap' ? `The hosts cover up to ₹${c.cap} of each friend's order` : 'Each friend pays for their own order';
}

// Who owes what. For order-in the hosts cover friends' orders by the cover rule;
// a host's own order and a group order placed for everyone count in full.
export function amountHostsOwe(ev, pool) {
  if (ev.format === 'dineout' && ev.place) return ev.place.total;
  if (ev.format === 'orderin' && pool) {
    const mine = new Set(hostIds(ev));
    return pool.members.reduce((sum, m) => sum + (m.group || mine.has(m.id) ? m.itemsTotal : coveredAmount(ev, m.itemsTotal)), 0);
  }
  return 0;
}

export function sharesFor(ev, total, confirmedGuestIds = []) {
  const mode = ev.pay.mode;
  if (mode === 'one') return { [ev.hostId]: Math.round(total) };
  // A fixed amount each (set by the host): those people pay it, the hosts cover what is left.
  const fixed = Number(ev.settings.perHead) || 0;
  if (fixed && (mode === 'everyone' || mode === 'cohosts_equal')) {
    const payers = mode === 'everyone' ? confirmedGuestIds : ev.cohosts.map((c) => c.id);
    const t = Math.max(0, Math.round(total));
    const each = Math.min(fixed, Math.floor(t / Math.max(1, payers.length + 1)));
    const out = Object.fromEntries(payers.map((id) => [id, each]));
    const left = t - each * payers.length;
    return { ...(mode === 'everyone' ? splitEqual(left, hostIds(ev)) : { [ev.hostId]: left }), ...out };
  }
  if (mode === 'everyone') return splitEqual(total, [...hostIds(ev), ...confirmedGuestIds]);
  if (mode === 'cohosts_custom' && ev.format === 'dineout') {
    const ids = hostIds(ev);
    const custom = ev.pay.custom ?? {};
    if (ids.every((id) => custom[id] !== undefined)) return Object.fromEntries(ids.map((id) => [id, Number(custom[id]) || 0]));
  }
  return splitEqual(total, hostIds(ev));
}

export const newEventId = () => Math.random().toString(36).slice(2, 7);

// Who pays, asked when the event is made. Shown to friends from the first screen so nobody is surprised.
export const PAY_CHOICES = [
  ['one', 'I\'m treating', 'You pay the whole bill.'],
  ['cohosts_equal', 'Split with co-hosts', 'You and any co-hosts share the bill. Friends pay nothing.'],
  ['everyone', 'Everyone pays their share', 'Friends chip in: an equal split, or a fixed amount each.'],
];
export function payText(ev) {
  const mode = ev.pay?.mode ?? ev.settings.payMode;
  const hosts = hostNames(ev);
  const fixed = Number(ev.settings.perHead) || 0;
  if (mode === 'everyone') return fixed ? `Everyone chips in up to ₹${fixed} each; ${ev.hostName} covers the rest` : 'Everyone splits the bill equally';
  if (mode === 'one') return `${ev.hostName} is treating`;
  if (fixed) return `Co-hosts chip in up to ₹${fixed} each; ${ev.hostName} covers the rest. Guests pay nothing`;
  return hosts.length > 1 ? `${hosts.join(' and ')} split the bill` : `${ev.hostName} is paying (co-hosts can join and split it)`;
}

// Friends' votes on the host's shortlist, most votes first.
export function voteTally(ev) {
  const opts = ev.placeOptions ?? [];
  const votes = Object.fromEntries(opts.map((o) => [o.id, []]));
  for (const r of repliesOf(ev)) for (const id of r.votes ?? []) votes[id]?.push(r.name);
  return opts.map((o) => ({ ...o, voters: votes[o.id] })).sort((a, b) => b.voters.length - a.voters.length);
}
