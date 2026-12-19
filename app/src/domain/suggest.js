// Picks top-up items for a plate gap.
import { isJuice } from './dishProtein.js';

// Protein: close the gap in grams at the lowest price, without overshooting much.
export function suggestTopUps(items, gap, { vegOnly = false, maxPrice = 120, limit = 3 } = {}) {
  if (gap <= 0) return [];
  return items
    .filter((i) => i.topup && i.protein > 0 && i.price <= maxPrice && (!vegOnly || i.veg))
    .map((i) => {
      const coverage = Math.min(1, i.protein / gap);
      const overshoot = Math.max(0, i.protein - gap) / gap;
      const perRupee = i.protein / i.price;
      return { item: i, score: coverage * 2 - overshoot * 0.5 + perRupee * 2 };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}

const dislikedBy = (dislikes) => (item) =>
  dislikes.some((d) => d && item.name.toLowerCase().includes(d.toLowerCase()));

/**
 * Top-ups for one gap from plate.js ({ group }), cheapest sensible first.
 * Fresh fruit ranks above juice (ICMR-NIN: prefer fresh fruit), but pressed
 * juice is still offered.
 */
export function suggestForGap(items, gap, analysis, { vegOnly = false, dislikes = [], limit = 3 } = {}) {
  if (!gap) return [];
  const pool = items.filter((i) => i.topup && (!vegOnly || i.veg) && !dislikedBy(dislikes)(i));
  if (gap.group === 'protein') return suggestTopUps(pool, analysis.groups.protein.gap, { limit });
  return pool
    .filter((i) => (i.groups?.[gap.group] ?? 0) > 0 && i.price <= 150)
    .map((i) => {
      const alsoFills = (analysis.gaps ?? []).filter((g) => g.group !== gap.group && (g.group === 'protein' ? i.protein >= 6 : i.groups?.[g.group])).length;
      // Whole fruit always ranks above juice; juice is still offered.
      return { item: i, score: (100 / i.price + alsoFills * 0.4) * (isJuice(i.name) ? 0.5 : 1) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}
