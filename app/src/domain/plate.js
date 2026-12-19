// Balanced-plate check for the mess menu, based on ICMR-NIN's "My Plate for
// the Day" (2,000 kcal): per day, pulses/eggs/meat 85 g, milk/curd 300 ml,
// vegetables incl. greens 400 g (potato excluded), fruit 100 g (fresh fruit
// preferred over juice), nuts & seeds 35 g. Source: ICMR-NIN policy brief
// "Promotion of My Plate for the Day", 2023.
//
// Dish names can't tell us vitamins or minerals, but they do show which food
// groups are on the plate. So we count servings per group, compare with the
// plate, and ask about the biggest missing group only.
import { analyseMeal as analyseProtein, MEAL_SHARE } from './proteinGap.js';

// One serving is 100 g veg, 100 g fruit, 150 ml milk/curd or ~30 g nuts.
// scope 'meal': should be in every main meal (protein). scope 'day': the plate
// gives a daily amount, so it is judged against the whole day's menu and asked
// about once a day.
export const GROUPS = {
  protein: { label: 'Protein', ask: 'protein', plate: 'pulses, eggs & meat', icon: '🥚', why: 'keeps you full and builds muscle', amount: '85 g pulses, eggs or meat', scope: 'meal', weight: 1.0 },
  veg: { label: 'Vegetables', ask: 'veg', plate: 'vegetables & greens', icon: '🥦', why: 'fibre and minerals', amount: '400 g vegetables incl. greens', scope: 'day', weight: 1.0, daily: 4 },
  fruit: { label: 'Fruit', ask: 'fruit', plate: 'fruit', icon: '🍎', why: 'vitamins', amount: '100 g fresh fruit', scope: 'day', weight: 0.9, daily: 1 },
  dairy: { label: 'Milk & curd', ask: 'curd or milk', plate: 'milk & curd', icon: '🥛', why: 'calcium', amount: '300 ml milk or curd', scope: 'day', weight: 0.8, daily: 2 },
  nuts: { label: 'Nuts & seeds', ask: 'nuts', plate: 'nuts & seeds', icon: '🥜', why: 'good fats', amount: '35 g nuts & seeds', scope: 'day', weight: 0.5, daily: 1 },
};
export const GROUP_IDS = Object.keys(GROUPS);
export const MAIN_MEALS = ['breakfast', 'lunch', 'dinner'];

const VEG_WORDS = /palak|saag|sarson|methi|spinach|greens|mix(ed)? ?veg|sabzi|sabji|bhindi|okra|gobi|cauliflower|cabbage|patta|lauki|tinda|baingan|brinjal|beans|kaddu|pumpkin|tori|turai|parwal|carrot|gajar|capsicum|karela|beetroot|mushroom|kofta|avial|poriyal|thoran|veg(etable)? (curry|kurma|korma)/;

// Food-group servings in one mess serving of a dish, from its name.
export function dishGroups(name) {
  const k = String(name).toLowerCase();
  const g = { veg: 0, fruit: 0, dairy: 0, nuts: 0 };
  const potato = /aloo|potato/.test(k);
  // ICMR-NIN counts vegetables excluding potato: "Aloo Sabzi" is no veg,
  // "Aloo Gobi" is half.
  if (VEG_WORDS.test(potato ? k.replace(/sabzi|sabji|curry/g, '') : k)) g.veg = potato ? 0.5 : 1;
  else if (/matar|peas/.test(k)) g.veg = 0.5;
  else if (/salad|soup|sambar|sambhar|rasam|kachumber/.test(k)) g.veg = 0.5;
  if (/fruit|banana|apple|orange|papaya|guava|watermelon|melon|pineapple|pomegranate|mango|grapes|chikoo/.test(k)) g.fruit = /custard|juice/.test(k) ? 0.5 : 1;
  else if (/juice/.test(k)) g.fruit = 0.5;
  if (/curd|dahi|raita|lassi|chaas|chhach|buttermilk|yogurt|yoghurt|\bmilk\b|haldi doodh/.test(k)) g.dairy = 1;
  else if (/kheer|payasam|custard|paneer|kadhi|shrikhand|rabri/.test(k)) g.dairy = 0.5;
  else if (/\btea\b|chai|coffee/.test(k)) g.dairy = 0.25;
  if (/peanut|groundnut|chikki|almond|badam|cashew|kaju|walnut|dry ?fruit|nuts|seeds|makhana|til\b/.test(k)) g.nuts = 1;
  else if (/poha/.test(k)) g.nuts = 0.25; // usually has a few peanuts
  return g;
}

const sumGroups = (items) => items.reduce((acc, item) => {
  const g = dishGroups(item);
  for (const id of Object.keys(acc)) acc[id] += g[id];
  return acc;
}, { veg: 0, fruit: 0, dairy: 0, nuts: 0 });

// How much a student is likely to want a top-up from this group, learned from
// their earlier answers (took it / said not today). 1 = no history yet.
export function preference(history = {}, group) {
  const { yes = 0, no = 0 } = history[group] ?? {};
  return Math.min(1.6, Math.max(0.4, ((yes + 1) / (yes + no + 2)) * 2));
}

// Food groups from top-ups already ordered for a meal today.
const addOrdered = (have, ordered = []) => {
  for (const o of ordered) for (const [id, amount] of Object.entries(o.groups ?? {})) {
    if (id === 'protein') continue;
    have[id] = (have[id] ?? 0) + amount;
  }
  return have;
};

/**
 * Analyse one day of the mess menu against the plate.
 * @param menuDay  { breakfast: [...], lunch: [...], snacks: [...], dinner: [...] }
 * @param profile  { dailyProteinTarget, topupHistory }
 * @param ordered  { [meal]: [{ groups: { fruit: 1, protein: 12, ... } }] } top-ups already ordered today
 * @returns { meals: { [meal]: analysis }, day: { [group]: { have, target, coverage } } }
 */
export function analyseDay(menuDay = {}, profile = {}, ordered = {}) {
  const dailyProtein = profile.dailyProteinTarget ?? 60;
  const history = profile.topupHistory ?? {};
  const meals = {};

  // Whole-day totals for the once-a-day groups.
  const dayHave = addOrdered(sumGroups(Object.values(menuDay).flat()), Object.values(ordered).flat());
  const day = {};
  for (const id of GROUP_IDS.filter((g) => GROUPS[g].daily)) {
    const target = GROUPS[id].daily;
    day[id] = { have: round(dayHave[id]), target, coverage: Math.min(1, dayHave[id] / target) };
  }

  for (const meal of ['breakfast', 'lunch', 'snacks', 'dinner']) {
    const items = menuDay[meal] ?? [];
    const protein = analyseProtein(meal, items, dailyProtein);
    const orderedProtein = (ordered[meal] ?? []).reduce((s, o) => s + (o.groups?.protein ?? 0), 0);
    const have = addOrdered(sumGroups(items), ordered[meal]);
    const proteinGap = Math.max(0, protein.gap - orderedProtein);

    const proteinGroup = { have: protein.grams + orderedProtein, target: protein.target, coverage: protein.target ? Math.min(1, (protein.grams + orderedProtein) / protein.target) : 1, gap: proteinGap };
    // What the questions are judged on: protein for this meal, the rest for the day.
    const groups = { protein: proteinGroup, veg: day.veg, fruit: day.fruit, dairy: day.dairy, nuts: day.nuts };
    // What this meal's own dishes bring, against its share of the plate (for display).
    const own = { protein: proteinGroup };
    for (const id of Object.keys(day)) {
      const target = GROUPS[id].daily * (MEAL_SHARE[meal] || 0.05);
      own[id] = { have: round(have[id]), target: round(target), coverage: Math.min(1, have[id] / target) };
    }

    // Rank what's missing. Snacks and empty meals never ask.
    const main = MAIN_MEALS.includes(meal) && items.length > 0;
    const gaps = !main ? [] : GROUP_IDS
      .map((id) => {
        // Protein is judged in grams: a 6g gap matters, a 2g one doesn't.
        const shortfall = id === 'protein' ? Math.min(1, proteinGap / 12) : 1 - groups[id].coverage;
        return { group: id, shortfall: round(shortfall), score: round(shortfall * GROUPS[id].weight * preference(history, id), 3) };
      })
      .filter((g) => g.shortfall >= 0.4 && g.score >= 0.35)
      .sort((a, b) => b.score - a.score);

    meals[meal] = { meal, items, groups, own, gaps, ask: null, level: items.length ? 'ok' : 'none', protein: { ...protein, gap: proteinGap } };
  }

  // One question per meal: its biggest gap. A once-a-day group (veg, fruit,
  // milk, nuts) is asked about only once, at dinner first, since evening is
  // when students order anyway; then lunch, then breakfast.
  const askedToday = new Set();
  for (const meal of ['dinner', 'lunch', 'breakfast']) {
    const m = meals[meal];
    m.ask = m.gaps.find((g) => GROUPS[g.group].scope === 'meal' || !askedToday.has(g.group)) ?? null;
    if (m.ask) askedToday.add(m.ask.group);
    if (m.items.length) m.level = !m.ask ? 'ok' : m.ask.score >= 0.75 ? 'high' : 'medium';
  }
  return { meals, day };
}

// Headline for the question, e.g. "No fruit in today's mess".
export function gapTitle(mealLabel, gap, analysis) {
  if (!gap) return '';
  const g = GROUPS[gap.group];
  if (gap.group === 'protein') return `${mealLabel} is light on protein today`;
  if (g.scope === 'day') return `${analysis.groups[gap.group].have === 0 ? 'No' : 'Little'} ${g.label.toLowerCase()} in today's mess`;
  return `${mealLabel} is light on ${g.label.toLowerCase()}`;
}

// Sum the plate groups a cart or order adds ({ protein: grams, fruit: servings, ... }).
export function groupsOf(lines = []) {
  const out = {};
  for (const l of lines) {
    const qty = l.qty ?? 1;
    if (l.protein) out.protein = (out.protein ?? 0) + l.protein * qty;
    for (const [id, n] of Object.entries(l.groups ?? {})) out[id] = (out[id] ?? 0) + n * qty;
  }
  return out;
}

// Top-ups already ordered today, by mess meal, for analyseDay().
export function orderedToday(orders = [], date) {
  const out = {};
  for (const o of orders) {
    if (!o.forMeal || new Date(o.placedAt).toDateString() !== date.toDateString()) continue;
    (out[o.forMeal] ??= []).push({ groups: groupsOf(o.items) });
  }
  return out;
}

const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
