// Rough protein estimate for one serving of a typical Indian hostel mess dish.
// First matching rule wins, so more specific / protein-rich words come first.
// These are deliberately conservative estimates, shown to users as "~Xg".
const RULES = [
  [/chicken|murgh|keema/, 20],
  [/fish|prawn|mutton|egg ?curry|anda ?curry/, 16],
  [/paneer|tofu/, 12],
  [/egg|anda|omelette|bhurji/, 12],
  [/soya|soy|nutrela|chunks/, 12],
  [/rajma|kidney/, 8],
  [/chole|chana|chickpea|kala chana|lobia/, 8],
  [/dal|daal|sambar|sambhar|moong|masoor|toor|arhar/, 6],
  [/sprout/, 6],
  [/curd|dahi|raita|lassi|chaas|buttermilk/, 4],
  [/milk|kheer/, 5],
  [/idli|dosa|uttapam|vada/, 4],
  [/paratha/, 4],
  [/roti|chapati|chapatti|phulka|naan/, 5], // 2 pieces
  [/biryani|pulao|khichdi/, 6],
  [/rice/, 3],
  [/poha|upma|sevai|vermicelli/, 3],
  [/bread|pav|toast/, 3],
  [/aloo|potato|gobi|cabbage|lauki|tinda|bhindi|baingan|brinjal|mix veg|sabzi|sabji|matar|kaddu|tori|parwal|beans/, 2],
  [/salad|fruit|banana|papad|pickle|achar|tea|coffee|chai/, 0.5],
];

const UNKNOWN_GRAMS = 2;

export function estimateDish(name) {
  const key = String(name).toLowerCase().trim();
  for (const [pattern, grams] of RULES) {
    if (pattern.test(key)) return { name, grams, known: true };
  }
  return { name, grams: UNKNOWN_GRAMS, known: false };
}

export function estimateMeal(items = []) {
  const breakdown = items.filter(Boolean).map(estimateDish);
  const grams = Math.round(breakdown.reduce((sum, d) => sum + d.grams, 0));
  const knownCount = breakdown.filter((d) => d.known).length;
  return {
    grams,
    breakdown,
    confidence: breakdown.length ? knownCount / breakdown.length : 0,
  };
}
