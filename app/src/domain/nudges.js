// Plans today's nudges. Pure function: given the day, hostel, mess menu,
// profile and top-up catalog, returns the nudges and when each should fire.
// The notifier service decides which are due; this file only decides what.
import { MEAL_LABELS, toMinutes, fromMinutes, formatClock } from './time.js';
import { analyseMeal, messScore, isWeakMess } from './proteinGap.js';
import { suggestTopUps } from './suggest.js';
import { batchSlots, curfewDeadline } from './delivery.js';

export const TYPICAL_ETA_MIN = 35;

export function planNudges({ dateKey, day, hostel, menuDay, profile, topUpItems }) {
  if (!menuDay || !hostel) return [];
  const nudges = [];
  const lead = profile.leadMinutes ?? 90;

  // 1. Protein top-up: one per mess meal with a real gap, timed before the slot closes.
  if (profile.notifications?.topup !== false) {
    for (const slot of batchSlots(hostel)) {
      const analysis = analyseMeal(slot.meal, menuDay[slot.meal] ?? [], profile.dailyProteinTarget);
      if (analysis.level !== 'high' && analysis.level !== 'medium') continue;
      const [best] = suggestTopUps(topUpItems, analysis.gap, { vegOnly: profile.vegOnly });
      if (!best) continue;
      const mealAt = toMinutes(hostel.mealTimes[slot.meal]);
      const fireAt = Math.min(mealAt - lead, slot.cutoff - 15);
      nudges.push({
        id: `${dateKey}:topup:${slot.meal}`,
        type: 'topup',
        meal: slot.meal,
        fireAt,
        expiresAt: slot.cutoff,
        title: `${MEAL_LABELS[slot.meal]} is light on protein today`,
        body: `${analysis.items.slice(0, 3).join(', ')} gives about ${analysis.grams}g, so you're ~${analysis.gap}g short. Add ${best.name} (+${best.protein}g) for ₹${best.price}? It arrives with the ${formatClock(slot.drop)} hostel drop.`,
        action: { route: `topup/${slot.meal}`, label: 'Add top-up' },
      });
    }
  }

  // 2. Curfew: if tonight's mess looks weak and the hostel closes early, say
  // when the last safe order time is, an hour ahead of it.
  if (hostel.curfew && profile.notifications?.curfew !== false) {
    const dinner = analyseMeal('dinner', menuDay.dinner ?? [], profile.dailyProteinTarget);
    const score = messScore(dinner, profile.dislikes);
    if (isWeakMess(score)) {
      const deadline = curfewDeadline(hostel.curfew, TYPICAL_ETA_MIN);
      nudges.push({
        id: `${dateKey}:curfew`,
        type: 'curfew',
        meal: 'dinner',
        fireAt: deadline - 60,
        expiresAt: deadline,
        title: `Dinner looks weak tonight (${score}/100)`,
        body: `Mess has ${dinner.items.slice(0, 3).join(', ')}. Your hostel closes at ${formatClock(hostel.curfew)}, so order by ${formatClock(deadline)} to get food in time.`,
        action: { route: 'home/curfew', label: 'See what makes it in time' },
      });
    }
  }

  return nudges.sort((a, b) => a.fireAt - b.fireAt).map((n) => ({ ...n, fireAtLabel: fromMinutes(n.fireAt), day }));
}

export const dueNudges = (nudges, nowMinutes, fired = {}) =>
  nudges.filter((n) => !fired[n.id] && nowMinutes >= n.fireAt && nowMinutes <= n.expiresAt);
