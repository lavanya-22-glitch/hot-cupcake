// Picks top-up items that close a protein gap at the lowest price.
// Score favours covering the gap without overshooting much, then protein per rupee.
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
