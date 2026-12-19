// Splitting money between people, in whole rupees.
export function splitEqual(total, ids) {
  if (!ids.length) return {};
  const t = Math.max(0, Math.round(total));
  const base = Math.floor(t / ids.length);
  let rest = t - base * ids.length;
  const out = {};
  for (const id of ids) { out[id] = base + (rest > 0 ? 1 : 0); rest -= 1; }
  return out;
}

export const sumShares = (shares) => Object.values(shares).reduce((a, b) => a + (Number(b) || 0), 0);

// Custom shares are valid when they add up to the total.
export function checkCustom(total, shares) {
  const diff = Math.round(total) - sumShares(shares);
  return { ok: diff === 0, diff };
}
