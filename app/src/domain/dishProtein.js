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

// Which plate groups a restaurant portion tops up, in servings (see plate.js):
// 1 serving = 100 g fruit or veg, 150 ml milk/curd, ~30 g nuts. Sugary drinks
// and desserts don't count, even with fruit or milk in the name.
const SWEET = /lime|lemon|nimbu|shikanji|jaljeera|shake|ice ?cream|sundae|cake|pastry|brownie|kulfi|falooda|mocktail|soda|cola|mojito|tetra|packaged|frooti|maaza|slice|jam|halwa|gulab|jalebi|waffle|custard|cold coffee|frappe/;
const CURRY = /curry|masala|biryani|pulao|gravy|korma|kurma|butter|makhani|kadai|fried rice|noodles/;

export function dishTopUpGroups(name) {
  const k = String(name).toLowerCase();
  const groups = {};
  if (SWEET.test(k)) return groups;
  if (/fruit|papaya|watermelon|melon|pineapple|pomegranate|anar|banana|apple|guava|kiwi|berries/.test(k) || /juice|cold[- ]?pressed/.test(k)) {
    if (!CURRY.test(k) && !/dry ?fruit/.test(k)) groups.fruit = 1;
  }
  if (!/fruit/.test(k) && /salad|soup|sauteed|saut[eé]ed|stir[- ]?fr(y|ied) veg|grilled veg|steamed veg|broccoli|veg(gie)? bowl|kachumber|green bowl/.test(k)) groups.veg = 1;
  if (/lassi|chaas|chaach|chhach|buttermilk|curd|dahi|yogh?urt|raita|badam milk|haldi milk|\bmilk\b/.test(k)) groups.dairy = 1;
  if (/dry ?fruit|mixed nuts|\bnuts\b|trail mix|almond|badam|cashew|walnut|peanut|chikki|makhana|seeds/.test(k) && !CURRY.test(k)) groups.nuts = 1;
  return groups;
}

export const isJuice = (name) => /juice|cold[- ]?pressed/i.test(name) && !/fruit (bowl|cup|plate|salad|chaat)/i.test(name);

// A dish is a sensible "top-up" if it fills a plate gap (protein or another
// food group) without being a full meal.
const FULL_MEAL = /biryani|rice|thali|combo|meal|noodles|pizza|burger|roll|wrap|shawarma|sandwich|parotta|paratha|naan|kulcha|masala$/i;

export function isTopUpCandidate(item, maxPrice = 150) {
  const fillsGroup = item.protein >= 6 || Object.keys(item.groups ?? dishTopUpGroups(item.name)).length > 0;
  return item.price > 0 && item.price <= maxPrice && fillsGroup && !FULL_MEAL.test(item.name.trim());
}
