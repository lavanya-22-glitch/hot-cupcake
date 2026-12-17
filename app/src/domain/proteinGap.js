// Turns a meal's estimated protein into a target, a gap and a severity level.
import { estimateMeal } from './nutrition.js';

// Share of the daily protein target each mess meal is expected to carry.
export const MEAL_SHARE = { breakfast: 0.25, lunch: 0.35, snacks: 0.05, dinner: 0.35 };

export function mealTarget(meal, dailyTarget) {
  return Math.round(dailyTarget * (MEAL_SHARE[meal] ?? 0));
}

export function analyseMeal(meal, items, dailyTarget) {
  const estimate = estimateMeal(items);
  const target = mealTarget(meal, dailyTarget);
  const gap = Math.max(0, target - estimate.grams);
  const level = !items.length ? 'none' : gap >= 10 ? 'high' : gap >= 5 ? 'medium' : 'ok';
  return { meal, items, target, gap, level, ...estimate };
}

// 0–100 "how good does tonight's mess look" score: protein coverage, minus a
// penalty for each dish the student has told us they dislike.
export function messScore(analysis, dislikes = []) {
  if (!analysis.items.length) return null;
  const coverage = analysis.target ? Math.min(1, analysis.grams / analysis.target) : 1;
  const disliked = analysis.items.filter((item) =>
    dislikes.some((d) => d && item.toLowerCase().includes(d.toLowerCase())),
  ).length;
  return Math.max(0, Math.round(coverage * 100 - disliked * 30));
}

export const isWeakMess = (score) => score !== null && score < 50;
