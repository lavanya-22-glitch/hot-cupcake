// Protein estimate for one restaurant portion, from the dish name. Used for
// live Swiggy menu items, which carry no nutrition data. Restaurant portions
// are bigger than a mess serving, so these differ from nutrition.js.
const RULES = [
  [/grilled chicken|chicken breast/, 30],
  [/tandoori chicken|chicken tikka|tikka kebab|chicken kebab|seekh|malai tikka|reshmi/, 25],
  [/chicken/, 20],
  [/fish|prawn|mutton/, 20],
  [/paneer tikka/, 20],
  [/paneer bhurji|paneer burji/, 18],
  [/paneer/, 14],
  [/egg ?bhurji|egg ?burji|anda ?bhurji/, 18],
  [/omelette|omlette|omelet/, 12],
  [/egg|anda/, 6], // per egg; multiplied by the count below
  [/soya|soy chunk|nutrela/, 15],
  [/greek yogurt|greek yoghurt/, 10],
  [/sprout/, 9],
  [/chana|chickpea|chole/, 9],
  [/lassi|protein shake|whey/, 8],
  [/curd|dahi|raita/, 5],
];

const COUNT = /(\d+)\s*(?:pcs?|pieces?|no\.?|nos|eggs?)\b|\((\d+)\s*(?:no|nos|pcs?)?\)|\b(two|three|four)\b/i;
const WORDS = { two: 2, three: 3, four: 4 };

export function estimatePortionProtein(name) {
  const key = String(name).toLowerCase();
  const rule = RULES.find(([pattern]) => pattern.test(key));
  if (!rule) return 0;
  let grams = rule[1];
  if (/\begg|anda/.test(key) && !/bhurji|burji|omelet|omlette/.test(key)) {
    const m = key.match(COUNT);
    const count = m ? Number(m[1] ?? m[2]) || WORDS[m[3]?.toLowerCase()] || 1 : 1;
    grams *= Math.min(count, 6);
  }
  if (/\bhalf\b/.test(key)) grams = Math.round(grams * 1.4);
  return grams;
}

// A dish is a sensible "top-up" if it adds protein without being a full meal.
const FULL_MEAL = /biryani|rice|thali|combo|meal|noodles|pizza|burger|roll|wrap|shawarma|sandwich|parotta|paratha|naan|kulcha|masala$/i;

export function isTopUpCandidate(item, maxPrice = 150) {
  return item.price > 0 && item.price <= maxPrice && item.protein >= 6 && !FULL_MEAL.test(item.name.trim());
}
