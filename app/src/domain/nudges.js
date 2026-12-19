// Plans today's nudges. Pure function: given the day, hostel, mess menu,
// profile and top-up catalog, returns the nudges and when each should fire.
// The notifier service decides which are due; this file only decides what.
import { MEAL_LABELS, toMinutes, fromMinutes, formatClock } from './time.js';
import { analyseMeal, messScore, isWeakMess } from './proteinGap.js';
import { suggestForGap } from './suggest.js';
import { analyseDay, gapTitle, GROUPS } from './plate.js';
import { batchSlots, curfewDeadline } from './delivery.js';

export const TYPICAL_ETA_MIN = 35;

export function planNudges({ dateKey, day, hostel, menuDay, profile, topUpItems, ordered = {} }) {
  if (!menuDay || !hostel) return [];
  const nudges = [];
  const lead = profile.leadMinutes ?? 90;

  // 1. Top-up: one question per mess meal, about its biggest plate gap
  // (protein, vegetables, fruit, milk & curd or nuts), timed before the
  // hostel drop for that meal closes.
  if (profile.notifications?.topup !== false) {
    const plate = analyseDay(menuDay, profile, ordered);
    for (const slot of batchSlots(hostel)) {
      const analysis = plate.meals[slot.meal];
      const gap = analysis?.ask;
      if (!gap) continue;
      const [best] = suggestForGap(topUpItems, gap, analysis, { vegOnly: profile.vegOnly, dislikes: profile.dislikes });
      if (!best) continue;
      const mealAt = toMinutes(hostel.mealTimes[slot.meal]);
      const fireAt = Math.min(mealAt - lead, slot.cutoff - 15);
      const g = GROUPS[gap.group];
      const what = gap.group === 'protein'
        ? `${analysis.items.slice(0, 3).join(', ')} gives about ${analysis.protein.grams}g, so you're ~${analysis.protein.gap}g short. Add ${best.name} (+${best.protein}g) for ₹${best.price}?`
        : `${g.scope === 'day' ? 'Today\'s mess' : `${MEAL_LABELS[slot.meal]} (${analysis.items.slice(0, 3).join(', ')})`} is missing ${g.plate}, for ${g.why}. Want a ${g.ask} top-up? ${best.name} is ₹${best.price}.`;
      nudges.push({
        id: `${dateKey}:topup:${slot.meal}`,
        type: 'topup',
        meal: slot.meal,
        group: gap.group,
        fireAt,
        expiresAt: slot.cutoff,
        title: gapTitle(MEAL_LABELS[slot.meal], gap, analysis),
        body: `${what} It arrives with the ${formatClock(slot.drop)} hostel drop.`,
        action: { route: `topup/${slot.meal}`, label: `Add ${g.ask}` },
        decline: { group: gap.group, label: 'Not today' },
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
