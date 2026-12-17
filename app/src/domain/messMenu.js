// Parses a pasted or typed weekly mess menu into { mon: { lunch: [...] }, ... }.
// Accepts the common shapes students actually share:
//   "Monday" on its own line, then "Lunch: rajma, rice, roti"
//   "Mon Lunch - rajma, rice, roti" on one line
//   "Tue | Dinner | aloo tinda + dal + roti"
import { DAYS, MEALS } from './time.js';

const DAY_PATTERNS = {
  mon: /^mon(day)?\b/i, tue: /^tue(s|sday)?\b/i, wed: /^wed(nesday)?\b/i,
  thu: /^thu(r|rs|rsday)?\b/i, fri: /^fri(day)?\b/i, sat: /^sat(urday)?\b/i, sun: /^sun(day)?\b/i,
};
const MEAL_PATTERN = /^(breakfast|lunch|snacks?|high ?tea|evening snacks?|dinner)\b\s*[:\-–|]*\s*(.*)$/i;

const normaliseMeal = (word) => {
  const w = word.toLowerCase();
  if (w.startsWith('break')) return 'breakfast';
  if (w.startsWith('lunch')) return 'lunch';
  if (w.startsWith('dinner')) return 'dinner';
  return 'snacks';
};

export const splitItems = (text) =>
  text.split(/,|\+|\/|&|\band\b/i).map((s) => s.trim()).filter(Boolean)
    .map((s) => s.replace(/\s+/g, ' ').replace(/^./, (c) => c.toUpperCase()));

export function emptyWeek() {
  return Object.fromEntries(DAYS.map((d) => [d, Object.fromEntries(MEALS.map((m) => [m, []]))]));
}

export function parseMessMenu(text) {
  const week = emptyWeek();
  const warnings = [];
  let currentDay = null;

  text.split(/\r?\n/).forEach((rawLine, i) => {
    let line = rawLine.trim().replace(/^[-*•]\s*/, '');
    if (!line) return;

    const day = DAYS.find((d) => DAY_PATTERNS[d].test(line));
    if (day) {
      currentDay = day;
      line = line.replace(DAY_PATTERNS[day], '').replace(/^\s*[:\-–|]*\s*/, '');
      if (!line) return;
    }

    const meal = line.match(MEAL_PATTERN);
    if (!meal) {
      warnings.push(`Line ${i + 1} skipped: "${rawLine.trim()}"`);
      return;
    }
    if (!currentDay) {
      warnings.push(`Line ${i + 1} has no day above it: "${rawLine.trim()}"`);
      return;
    }
    week[currentDay][normaliseMeal(meal[1])] = splitItems(meal[2].replace(/^\s*[:\-–|]\s*/, ''));
  });

  const filled = DAYS.flatMap((d) => MEALS.map((m) => week[d][m].length)).filter(Boolean).length;
  return { week, warnings, filledMeals: filled };
}
