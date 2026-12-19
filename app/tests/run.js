// Zero-dependency test runner for the pure domain modules. Open tests/index.html
// through the dev server. window.__TEST_RESULT__ is set for automated checks.
import { estimateDish, estimateMeal } from '../src/domain/nutrition.js';
import { parseMessMenu, splitItems } from '../src/domain/messMenu.js';
import { analyseMeal, messScore, isWeakMess } from '../src/domain/proteinGap.js';
import { suggestTopUps, suggestForGap } from '../src/domain/suggest.js';
import { dishGroups, analyseDay, preference, orderedToday } from '../src/domain/plate.js';
import { curfewDeadline, canBeatCurfew, batchSlots, nextOpenSlot, batchFeePerOrder } from '../src/domain/delivery.js';
import { planNudges, dueNudges } from '../src/domain/nudges.js';
import { toMinutes, fromMinutes, dayKey, formatClock } from '../src/domain/time.js';
import { estimatePortionProtein, isTopUpCandidate, dishTopUpGroups, isJuice } from '../src/domain/dishProtein.js';
import { SAMPLE_MENU_TEXT } from '../src/data/sampleMessMenu.js';
import { HOSTELS } from '../src/data/hostels.js';
import { RESTAURANTS } from '../src/data/mockCatalog.js';

const results = [];
const test = (name, fn) => {
  try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, error: e.message }); }
};
const eq = (a, b, msg = '') => {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
};
const ok = (v, msg) => { if (!v) throw new Error(msg ?? 'expected truthy'); };

const [kaveri, ganga, narmada] = HOSTELS;
const topUpItems = RESTAURANTS.flatMap((r) => r.menu.filter((i) => i.topup).map((i) => ({ ...i, groups: dishTopUpGroups(i.name), restaurantId: r.id, restaurantName: r.name })));
const profile = { dailyProteinTarget: 60, leadMinutes: 90, dislikes: ['Tinda'], notifications: { topup: true, curfew: true } };

// time
test('time: HH:MM round trip', () => { eq(toMinutes('19:30'), 1170); eq(fromMinutes(1170), '19:30'); eq(fromMinutes(-30), '23:30'); });
test('time: formatClock', () => { eq(formatClock('20:00'), '8:00 PM'); eq(formatClock('00:15'), '12:15 AM'); eq(formatClock(750), '12:30 PM'); });
test('time: dayKey maps Sunday', () => { eq(dayKey(new Date(2026, 11, 20)), 'sun'); eq(dayKey(new Date(2026, 11, 21)), 'mon'); });

// nutrition
test('nutrition: specific beats generic (paneer butter masala)', () => eq(estimateDish('Paneer Butter Masala').grams, 12));
test('nutrition: egg curry is not plain curry', () => eq(estimateDish('Egg Curry').grams, 16));
test('nutrition: unknown dish is flagged', () => { const d = estimateDish('Mystery Kofta'); eq(d.known, false); eq(d.grams, 2); });
test('nutrition: meal sums and confidence', () => {
  const m = estimateMeal(['Aloo Tinda', 'Dal', 'Roti', 'Rice']);
  eq(m.grams, 16); eq(m.confidence, 1);
});

// mess menu parsing
test('menu: parses the sample week', () => {
  const { week, filledMeals, warnings } = parseMessMenu(SAMPLE_MENU_TEXT);
  eq(filledMeals, 21); eq(warnings.length, 0);
  eq(week.mon.dinner, ['Aloo Tinda', 'Dal', 'Roti', 'Rice']);
});
test('menu: inline day + pipe format', () => {
  const { week } = parseMessMenu('Tue | Dinner | aloo gobi + dal + roti\nWed Lunch - chole, rice');
  eq(week.tue.dinner, ['Aloo gobi', 'Dal', 'Roti']); eq(week.wed.lunch, ['Chole', 'Rice']);
});
test('menu: meal line without a day is reported, not guessed', () => {
  const { warnings, filledMeals } = parseMessMenu('Lunch: rajma, rice');
  eq(filledMeals, 0); eq(warnings.length, 1);
});
test('menu: splitItems handles "and" and slashes', () => eq(splitItems('roti and dal / rice'), ['Roti', 'Dal', 'Rice']));

// protein gap
test('gap: dinner target is 35% of daily', () => {
  const a = analyseMeal('dinner', ['Aloo Tinda', 'Dal', 'Roti', 'Rice'], 60);
  eq(a.target, 21); eq(a.gap, 5); eq(a.level, 'medium');
});
test('gap: high-protein dinner is ok', () => eq(analyseMeal('dinner', ['Chicken Curry', 'Paneer Butter Masala', 'Roti'], 60).level, 'ok'));
test('gap: empty meal is "none"', () => eq(analyseMeal('lunch', [], 60).level, 'none'));
test('mess score: dislikes make the mess weak', () => {
  const a = analyseMeal('dinner', ['Aloo Tinda', 'Dal', 'Roti', 'Rice'], 60);
  const s = messScore(a, ['Tinda']);
  ok(isWeakMess(s), `score ${s} should be weak`);
  ok(!isWeakMess(messScore(a, [])), 'without dislikes it is not weak');
});

// suggestions
test('suggest: nothing when there is no gap', () => eq(suggestTopUps(topUpItems, 0), []));
test('suggest: veg filter is respected', () => ok(suggestTopUps(topUpItems, 15, { vegOnly: true }).every((i) => i.veg)));
test('suggest: prefers cheap protein that covers the gap', () => {
  const [best] = suggestTopUps(topUpItems, 15);
  ok(best.protein >= 15 && best.price <= 70, `${best.name} ₹${best.price} ${best.protein}g`);
});

// delivery
test('curfew: deadline = curfew − eta − buffer', () => eq(curfewDeadline('20:00', 35), toMinutes('19:15')));
test('curfew: no curfew always ok', () => ok(canBeatCurfew(null, 60, toMinutes('23:50'))));
test('curfew: too-slow restaurant is blocked', () => ok(!canBeatCurfew('20:00', 45, toMinutes('19:20'))));
test('slots: dinner drop never after curfew', () => {
  const dinner = batchSlots({ ...kaveri, mealTimes: { ...kaveri.mealTimes, dinner: '20:30' } }).find((s) => s.meal === 'dinner');
  eq(fromMinutes(dinner.drop), '19:50');
});
test('slots: next open slot', () => {
  eq(nextOpenSlot(ganga, toMinutes('11:00')).meal, 'lunch');
  eq(nextOpenSlot(ganga, toMinutes('19:05')).meal, 'dinner'); // drop 19:50, cutoff 19:10
  eq(nextOpenSlot(ganga, toMinutes('19:15')), null);
});
test('fees: shared trip gets cheaper, floor ₹5', () => { eq(batchFeePerOrder(1), 35); eq(batchFeePerOrder(5), 7); eq(batchFeePerOrder(50), 5); });

// nudges
const monday = parseMessMenu(SAMPLE_MENU_TEXT).week.mon;
test('nudges: Monday at Kaveri = one question per meal, then curfew alert at 6:15 PM', () => {
  // The day has little veg (asked at dinner) and no milk or curd beyond tea
  // (asked at lunch); the poha breakfast is far short on protein.
  const n = planNudges({ dateKey: 'd', day: 'mon', hostel: kaveri, menuDay: monday, profile, topUpItems });
  eq(n.map((x) => x.id), ['d:topup:breakfast', 'd:topup:lunch', 'd:topup:dinner', 'd:curfew']);
  eq(n.filter((x) => x.type === 'topup').map((x) => x.group), ['protein', 'dairy', 'veg']);
  eq(fromMinutes(n[2].fireAt), '18:00');
  const curfew = n.find((x) => x.type === 'curfew');
  eq(fromMinutes(curfew.expiresAt), '19:15'); eq(fromMinutes(curfew.fireAt), '18:15');
});
test('nudges: top-up fires before the slot closes', () => {
  const n = planNudges({ dateKey: 'd', day: 'mon', hostel: kaveri, menuDay: monday, profile, topUpItems });
  n.filter((x) => x.type === 'topup').forEach((x) => ok(x.fireAt < x.expiresAt, x.id));
});
test('nudges: no curfew alert for hostel without curfew', () => {
  const n = planNudges({ dateKey: 'd', day: 'mon', hostel: narmada, menuDay: monday, profile, topUpItems });
  ok(!n.some((x) => x.type === 'curfew'));
});
test('nudges: respects notification toggles', () => {
  const n = planNudges({ dateKey: 'd', day: 'mon', hostel: kaveri, menuDay: monday, profile: { ...profile, notifications: { topup: false, curfew: false } }, topUpItems });
  eq(n.length, 0);
});
test('nudges: due only inside window and once', () => {
  const n = planNudges({ dateKey: 'd', day: 'mon', hostel: kaveri, menuDay: monday, profile, topUpItems });
  const c = n.find((x) => x.type === 'curfew');
  eq(dueNudges([c], c.fireAt - 1).length, 0);
  eq(dueNudges([c], c.fireAt).length, 1);
  eq(dueNudges([c], c.fireAt, { [c.id]: true }).length, 0);
  eq(dueNudges([c], c.expiresAt + 1).length, 0);
});

// balanced plate (ICMR-NIN food groups)
test('plate: potato is not a vegetable (ICMR-NIN)', () => {
  eq(dishGroups('Aloo Sabzi').veg, 0); eq(dishGroups('Aloo Gobi').veg, 0.5); eq(dishGroups('Bhindi').veg, 1);
});
test('plate: one dish can fill several groups', () => {
  const g = dishGroups('Palak Paneer'); eq(g.veg, 1); eq(g.dairy, 0.5);
  eq(dishGroups('Banana').fruit, 1); eq(dishGroups('Curd').dairy, 1); eq(dishGroups('Poha').nuts, 0.25);
});
const friday = parseMessMenu(SAMPLE_MENU_TEXT).week.fri;
test('plate: Friday has no fruit all day, asked once, at dinner', () => {
  const { meals, day } = analyseDay(friday, profile);
  eq(day.fruit.have, 0);
  eq(meals.dinner.ask.group, 'fruit');
  ok(!['lunch', 'breakfast'].some((m) => meals[m].ask?.group === 'fruit'), 'fruit asked only once');
  eq(meals.lunch.ask.group, 'veg'); // only sambar and aloo matar all day
});
test('plate: a balanced meal asks nothing', () => {
  const { meals } = analyseDay({ breakfast: ['Banana', 'Milk', 'Almonds'], dinner: ['Palak Paneer', 'Dal', 'Mix Veg', 'Roti', 'Salad'] }, profile);
  eq(meals.dinner.ask, null); eq(meals.dinner.level, 'ok');
});
test('plate: a fruit top-up ordered today closes the fruit gap', () => {
  const date = new Date(2026, 11, 18, 17, 0);
  const ordered = orderedToday([{ forMeal: 'dinner', placedAt: date.toISOString(), items: [{ name: 'Fruit Bowl', qty: 1, groups: { fruit: 1 } }] }], date);
  const { meals } = analyseDay(friday, profile, ordered);
  ok(meals.dinner.ask?.group !== 'fruit', `still asks ${meals.dinner.ask?.group}`);
});
test('learning: preference starts neutral and follows answers', () => {
  eq(preference({}, 'fruit'), 1);
  ok(preference({ fruit: { yes: 0, no: 4 } }, 'fruit') < 0.5);
  ok(preference({ dairy: { yes: 4, no: 0 } }, 'dairy') > 1.5);
});
test('learning: someone who skips fruit but takes curd is asked about curd', () => {
  const learned = { ...profile, topupHistory: { fruit: { yes: 0, no: 4 }, dairy: { yes: 3, no: 0 } } };
  const menu = { ...friday, lunch: ['Kala Chana', 'Rice', 'Roti', 'Bhindi'] }; // no curd now
  eq(analyseDay(menu, profile).meals.dinner.ask.group, 'fruit');
  eq(analyseDay(menu, learned).meals.dinner.ask.group, 'dairy');
});

// top-up items for each group
test('dish groups: fruit, juice, veg, curd, nuts', () => {
  eq(dishTopUpGroups('Seasonal Fruit Bowl'), { fruit: 1 });
  eq(dishTopUpGroups('Cold-Pressed Orange Juice'), { fruit: 1 });
  eq(dishTopUpGroups('Mixed Veg Soup'), { veg: 1 });
  eq(dishTopUpGroups('Sweet Lassi'), { dairy: 1 });
  eq(dishTopUpGroups('Dry Fruits Pack'), { nuts: 1 });
  eq(dishTopUpGroups('Fruit Salad'), { fruit: 1 });
});
test('dish groups: shakes, desserts and curries do not count', () => {
  eq(dishTopUpGroups('Mango Shake'), {}); eq(dishTopUpGroups('Fruit Custard'), {});
  eq(dishTopUpGroups('Kaju Curry'), {}); eq(dishTopUpGroups('Mojito'), {});
  eq(dishTopUpGroups('Fresh Lime Juice'), {}); // sugar water, not fruit
});
test('suggest: fresh fruit ranks above pressed juice at a similar price', () => {
  ok(isJuice('Cold-Pressed Orange Juice') && !isJuice('Seasonal Fruit Bowl'));
  const { meals } = analyseDay(friday, profile);
  const picks = suggestForGap(topUpItems, meals.dinner.ask, meals.dinner);
  eq(picks[0].name, 'Seasonal Fruit Bowl');
  ok(picks.some((p) => p.name.includes('Juice')), 'juice is still offered');
});
test('suggest: never suggests a dish the student dislikes', () => {
  const { meals } = analyseDay(friday, profile);
  const picks = suggestForGap(topUpItems, meals.dinner.ask, meals.dinner, { dislikes: ['fruit bowl'] });
  ok(picks.length && picks.every((p) => !/fruit bowl/i.test(p.name)));
});

// live-dish protein (restaurant portions)
test('dish: egg counts multiply', () => {
  eq(estimatePortionProtein('Boiled Egg 2 Piece'), 12);
  eq(estimatePortionProtein('Boiled Egg (2no)'), 12);
  eq(estimatePortionProtein('Hard Boiled Egg'), 6);
});
test('dish: bhurji is not counted per egg', () => eq(estimatePortionProtein('Egg Burji'), 18));
test('dish: full meals are not top-ups', () => {
  ok(!isTopUpCandidate({ name: 'Egg Biryani', price: 140, protein: 6 }));
  ok(isTopUpCandidate({ name: 'Paneer Tikka', price: 120, protein: 20 }));
  ok(!isTopUpCandidate({ name: 'Paneer Tikka', price: 260, protein: 20 }), 'too expensive');
  ok(isTopUpCandidate({ name: 'Watermelon Juice', price: 80, protein: 0 }), 'fruit with no protein still counts');
});

const failed = results.filter((r) => !r.ok);
document.getElementById('summary').textContent = `${results.length - failed.length}/${results.length} passed`;
document.getElementById('summary').className = failed.length ? 'fail' : 'pass';
document.getElementById('results').replaceChildren(...results.map((r) => {
  const div = document.createElement('div');
  div.className = r.ok ? 'pass' : 'fail';
  div.textContent = `${r.ok ? '✓' : '✗'} ${r.name}${r.ok ? '' : ` — ${r.error}`}`;
  return div;
}));
window.__TEST_RESULT__ = { total: results.length, failed };
