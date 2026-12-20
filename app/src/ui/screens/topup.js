// Mess Top-Up: the mess menu checked against a balanced plate, and small Swiggy
// add-ons for what is missing, delivered with the gate batch before the mess opens.
//   #/topup                today's plate, top-ups for it, meals and the week
//   #/topup/upload         paste / upload the weekly mess menu
//   #/topup/<meal>[/<grp>] what a meal is missing and the top-ups for it
import { h, rupees } from '../dom.js';
import { icon } from '../icons.js';
import { topBar, groupChips, vegMark, snackbar } from '../components.js';
import { photo } from '../../data/images.js';
import { actions } from '../../state.js';
import { DAYS, DAY_LABELS, MEALS, MEAL_LABELS, formatClock, minutesOfDay, toMinutes, dayKey } from '../../domain/time.js';
import { analyseDay, dishGroups, gapTitle, GROUPS, GROUP_IDS, MAIN_MEALS, preference } from '../../domain/plate.js';
import { estimateDish } from '../../domain/nutrition.js';
import { parseMessMenu } from '../../domain/messMenu.js';
import { suggestForGap } from '../../domain/suggest.js';
import { habitualDrops, autoPoolId, poolPhase, poolCount, feeFor, cutoffOf, POOL, GATE } from '../../domain/pool.js';
import { poolSpec, getPool } from '../../domain/poolSpec.js';
import { isoDate } from '../../domain/slots.js';
import { SAMPLE_MENU_TEXT } from '../../data/sampleMessMenu.js';
import { readMenuFile, aiAvailable } from '../../services/menuImport.js';
import { navigate } from '../../core/router.js';

const SOURCE = 'Compared with ICMR-NIN\'s "My Plate for the Day" (per day: 85 g pulses/eggs/meat, 400 g vegetables, 100 g fruit, 300 ml milk or curd, 35 g nuts & seeds). Read from dish names: good enough to spot a missing group, not a lab report.';
// Stock photo per group, for live dishes that come without a picture.
const GROUP_PHOTO = { protein: 'eggToast', veg: 'vegBowl', fruit: 'fruitBowl', dairy: 'curd', nuts: 'dryFruits' };
// Which product tab is open on the overview (kept across re-renders).
const view = { tab: 'for-you' };

export function renderTopUp(ctx) {
  const [sub, group] = ctx.route.params;
  if (sub === 'upload') return renderUpload(ctx);
  if (MEALS.includes(sub)) return renderMeal(ctx, sub, group);
  return renderOverview(ctx);
}

// ---------- shared pieces ----------

// Whole-day coverage for all five groups (protein summed over the main meals).
function dayGroups(today, profile) {
  const proteinHave = MAIN_MEALS.reduce((s, m) => s + today.analyses[m].groups.protein.have, 0);
  return { ...today.plate, protein: { have: proteinHave, coverage: Math.min(1, proteinHave / (profile.dailyProteinTarget * 0.95)) } };
}

// The gate batch that lands just before this mess meal (lunch and dinner only), with its live fee.
function mealBatch(ctx, meal) {
  const nowMin = minutesOfDay(ctx.now);
  const d = habitualDrops(ctx.hostel).find((x) => x.kind === meal);
  if (!d) return null;
  const spec = poolSpec(ctx.state, autoPoolId(isoDate(ctx.now), d.dropMin));
  const pool = getPool(ctx.state, spec);
  const count = poolCount(pool, nowMin);
  const mine = pool.members.some((m) => m.id === ctx.me?.id);
  return { drop: d.dropMin, cutoff: cutoffOf(d.dropMin), count, open: poolPhase(pool, nowMin) === 'open', fee: feeFor(count + (mine ? 0 : 1)) };
}

const status = (c) => (c >= 0.9 ? 'full' : c >= 0.4 ? 'part' : 'missing');
const STATUS_WORD = { full: 'Covered', part: 'A little', missing: 'Missing' };

// Five food-group tiles with a fill bar each.
function plateTracker(groups, { dark = false } = {}) {
  return h('div', { class: `tu-plate ${dark ? 'on-brand' : ''}`, role: 'list', 'aria-label': 'Food groups on today\'s plate' },
    GROUP_IDS.map((id) => {
      const c = Math.max(0, Math.min(1, groups[id]?.coverage ?? 0));
      const st = status(c);
      return h('div', { class: `tu-tile ${st}`, role: 'listitem', 'aria-label': `${GROUPS[id].label}: ${STATUS_WORD[st].toLowerCase()}` },
        h('div', { class: 'tu-tile-top' }, h('span', { class: 'tu-tile-ic', 'aria-hidden': 'true' }, GROUPS[id].icon), h('span', { class: 'tu-tile-st' }, STATUS_WORD[st])),
        h('div', { class: 'tu-tile-name' }, GROUPS[id].label),
        h('div', { class: 'tu-bar' }, h('i', { style: { width: `${Math.round(Math.max(c, 0.04) * 100)}%` } })),
        h('div', { class: 'tu-tile-goal' }, GROUPS[id].amount));
    }));
}

const dots = (groups) => h('div', { class: 'tu-dots', 'aria-hidden': 'true' },
  GROUP_IDS.map((id) => h('span', { class: `tu-dot ${status(groups[id]?.coverage ?? 0)}`, title: GROUPS[id].label }, GROUPS[id].icon)));

// Live search can return the same dish twice (two listings at one restaurant).
function uniqueDishes(items) {
  const seen = new Set();
  return items.filter((i) => {
    const k = `${i.restaurantName}|${i.name}`.toLowerCase();
    return seen.has(k) ? false : seen.add(k);
  });
}

// A product card for one Swiggy dish.
function pickCard(item, { group, badge, onAdd }) {
  const imgBox = h('div', { class: 'tu-pick-img' });
  const img = h('img', { src: item.imageUrl || photo(GROUP_PHOTO[group] ?? 'saladBowl', 500), alt: '', loading: 'lazy', decoding: 'async' });
  img.addEventListener('error', () => { img.src = photo(GROUP_PHOTO[group] ?? 'saladBowl', 500); });
  imgBox.append(img);
  if (badge) imgBox.append(h('span', { class: 'tu-badge' }, badge));
  return h('article', { class: 'tu-pick' },
    imgBox,
    h('div', { class: 'tu-pick-body' },
      h('div', { class: 'tu-pick-name' }, vegMark(item.veg), h('span', {}, item.name)),
      h('div', { class: 'tu-pick-from' }, item.restaurantName, item.eta ? ` · ${item.eta} min` : ''),
      h('div', { class: 'tu-pick-tags' }, groupChips(item)),
      h('div', { class: 'tu-pick-foot' },
        h('span', { class: 'tu-price' }, rupees(item.price)),
        h('button', { class: 'tu-add', onclick: onAdd, 'aria-label': `Add ${item.name}, ${rupees(item.price)}` }, 'ADD', icon('plus', 14)))));
}

function addTopUp(ctx, item, meal, group) {
  // Stay on the page: say it was added, with a shortcut to the cart.
  const before = ctx.state.cart;
  const fresh = before.restaurantId && before.restaurantId !== item.restaurantId && before.items.length;
  if (group) actions.answerTopUp(group, true);
  actions.addToCart({ id: item.restaurantId, name: item.restaurantName, eta: item.eta }, item);
  if (meal) actions.setCartMeal(meal);
  const b = meal ? mealBatch(ctx, meal) : null;
  if (b?.open) actions.setDelivery('batch');
  snackbar(fresh ? `${item.name} added. New cart from ${item.restaurantName} (one restaurant per order)` : `${item.name} added to cart`,
    { label: 'View cart', onClick: () => navigate('cart') });
}

const liveTag = (ctx) => {
  const live = ctx.catalog?.live === true;
  return h('span', { class: `chip ${live ? 'ok' : ''}` }, live ? h('span', { class: 'tu-live-dot' }) : null, live ? 'Live from Swiggy' : 'Sample items');
};

// ---------- #/topup ----------

function renderOverview(ctx) {
  const { state, today, hostel, now } = ctx;
  const p = state.profile;
  const items = uniqueDishes((ctx.topUpItems ?? []).filter((i) => i.inStock !== false));
  const nowMin = minutesOfDay(now);
  const day = dayGroups(today, p);
  const missing = GROUP_IDS.filter((id) => day[id].coverage < 0.4);
  const nextMeal = MAIN_MEALS.find((m) => toMinutes(hostel.mealTimes[m]) > nowMin) ?? null;

  // Each missing group, tied to the meal that asks about it (the next meal first).
  const gapOf = {};
  for (const m of [nextMeal, ...MAIN_MEALS].filter(Boolean)) {
    for (const g of today.analyses[m].gaps) gapOf[g.group] ??= { gap: g, meal: m, a: today.analyses[m] };
  }
  const opts = { vegOnly: p.vegOnly, dislikes: p.dislikes };
  const picksFor = (id, limit) => {
    const hit = gapOf[id];
    const a = hit?.a ?? today.analyses[nextMeal ?? 'dinner'];
    const gap = hit?.gap ?? { group: id };
    // A covered group can still be browsed: protein then means a normal portion (12 g).
    const analysis = id === 'protein' && !hit ? { ...a, groups: { ...a.groups, protein: { ...a.groups.protein, gap: 12 } } } : a;
    return suggestForGap(items, gap, analysis, { ...opts, limit }).map((item) => ({ item, group: id, meal: hit?.meal ?? nextMeal }));
  };
  const asked = GROUP_IDS.filter((id) => gapOf[id]).sort((x, y) => gapOf[y].gap.score - gapOf[x].gap.score);
  const tabs = [{ id: 'for-you', label: 'For you' }, ...GROUP_IDS.map((id) => ({ id, label: `${GROUPS[id].icon} ${GROUPS[id].label}` }))];
  if (!tabs.some((t) => t.id === view.tab)) view.tab = 'for-you';
  const shown = view.tab === 'for-you'
    ? asked.flatMap((id) => picksFor(id, 3)).filter((x, i, all) => all.findIndex((y) => y.item.id === x.item.id) === i).slice(0, 8)
    : picksFor(view.tab, 8);

  const next = nextMeal ? today.analyses[nextMeal] : null;
  const nb = nextMeal ? mealBatch(ctx, nextMeal) : null;
  const nextPick = next?.ask ? picksFor(next.ask.group, 1)[0] : null;

  return h('div', { class: 'screen topup tu fade-in' },
    topBar({ title: 'Mess Top-Up', right: h('button', { class: 'btn small', onclick: () => navigate('topup/upload') }, icon('edit', 15), 'Mess menu') }),
    h('div', { class: 'tu-wrap' },

      // Hero: what today's plate is missing, plus the next decision.
      h('section', { class: 'tu-hero' },
        h('div', { class: 'tu-hero-main' },
          h('div', { class: 'eyebrow' }, icon('utensils', 14), `${hostel.name} mess · ${now.toLocaleDateString([], { weekday: 'long' })}`),
          h('h2', { class: 'tu-hero-title' }, missing.length
            ? h('span', {}, 'Today\'s plate is missing ', h('em', {}, listWords(missing.map((id) => GROUPS[id].label.toLowerCase()))))
            : 'Today\'s mess covers the plate'),
          h('p', { class: 'tu-hero-meta' }, 'We check your mess menu against ICMR-NIN\'s balanced plate, ask once before a light meal, and bring the missing part with your gate batch.'),
          plateTracker(day, { dark: true })),
        h('aside', { class: 'tu-next' },
          next && next.level !== 'none'
            ? [
              h('div', { class: 'tu-next-eyebrow' }, `Next mess meal · ${MEAL_LABELS[nextMeal]} ${formatClock(hostel.mealTimes[nextMeal])}`),
              h('div', { class: 'tu-next-title' }, next.ask ? gapTitle(MEAL_LABELS[nextMeal], next.ask, next) : `${MEAL_LABELS[nextMeal]} looks balanced`),
              h('div', { class: 'tu-next-items' }, next.items.join(' · ')),
              nb ? h('div', { class: 'tu-next-batch' }, icon('drop', 14),
                nb.open ? h('span', {}, `Gate batch ${formatClock(nb.drop)} · `, h('b', {}, `₹${nb.fee}`), h('s', {}, `₹${POOL.TRIP_COST}`), ` · order by ${formatClock(nb.cutoff)}`)
                  : h('span', {}, `Gate batch at ${formatClock(nb.drop)} has closed`)) : null,
              next.ask
                ? h('button', { class: 'btn primary block', onclick: () => navigate(`topup/${nextMeal}`) },
                  `Add ${GROUPS[next.ask.group].ask}${nextPick ? ` · from ${rupees(nextPick.item.price)}` : ''}`, icon('arrowRight', 16))
                : h('button', { class: 'btn block', onclick: () => navigate(`topup/${nextMeal}`) }, 'See the plate'),
            ]
            : [
              h('div', { class: 'tu-next-eyebrow' }, nextMeal ? 'No menu for the next meal' : 'Mess is done for today'),
              h('div', { class: 'tu-next-title' }, nextMeal ? 'Add this week\'s menu' : 'Plan tomorrow\'s top-ups'),
              h('button', { class: 'btn block', onclick: () => navigate('topup/upload') }, 'Update mess menu'),
            ])),

      // Live Swiggy products for the missing groups.
      h('section', { class: 'tu-block' },
        h('div', { class: 'tu-block-head' },
          h('div', {}, h('h2', {}, 'Top-ups for today'), h('p', {}, 'Small portions under ₹150 from restaurants near your gate.')),
          liveTag(ctx)),
        h('div', { class: 'tu-tabs', role: 'tablist' }, tabs.map((t) => h('button', {
          role: 'tab', 'aria-selected': String(view.tab === t.id),
          class: `opt ${view.tab === t.id ? 'on' : ''} ${t.id !== 'for-you' && missing.includes(t.id) ? 'needs' : ''}`,
          onclick: () => { view.tab = t.id; ctx.rerender(); },
        }, t.label))),
        ctx.topUpItems === undefined
          ? h('div', { class: 'tu-grid' }, [0, 1, 2, 3].map(() => h('div', { class: 'tu-pick skeleton' })))
          : shown.length
            ? h('div', { class: 'tu-grid' }, shown.map(({ item, group, meal }, i) => pickCard(item, {
              group,
              badge: view.tab === 'for-you' ? `For ${GROUPS[group].label.toLowerCase()}` : i === 0 ? 'Best pick' : null,
              onAdd: () => addTopUp(ctx, item, meal, gapOf[group] ? group : null),
            })))
            : h('div', { class: 'tu-empty' }, view.tab === 'for-you'
              ? 'Nothing missing today, so nothing to suggest. Browse a food group above.'
              : `No ${GROUPS[view.tab].label.toLowerCase()} top-ups near your gate right now.`)),

      // Today's three mess meals.
      h('section', { class: 'tu-block' },
        h('div', { class: 'tu-block-head' }, h('div', {}, h('h2', {}, 'Today\'s mess'), h('p', {}, 'Tap a meal to see how we read it.'))),
        h('div', { class: 'tu-meals' }, MAIN_MEALS.map((meal) => {
          const a = today.analyses[meal];
          const past = toMinutes(hostel.mealTimes[meal]) <= nowMin;
          const st = a.level === 'none' ? 'none' : a.ask ? 'gap' : 'ok';
          return h('button', { class: `tu-meal ${st} ${past ? 'past' : ''}`, onclick: () => navigate(`topup/${meal}`) },
            h('div', { class: 'tu-meal-head' },
              h('div', {}, h('div', { class: 'tu-meal-name' }, MEAL_LABELS[meal]), h('div', { class: 'tu-meal-time' }, formatClock(hostel.mealTimes[meal]), past ? ' · done' : '')),
              h('span', { class: `chip ${st === 'ok' ? 'ok' : st === 'gap' ? 'brand' : ''}` },
                st === 'none' ? 'No menu' : st === 'ok' ? 'Balanced' : `${GROUPS[a.ask.group].icon} Needs ${GROUPS[a.ask.group].ask}`)),
            h('div', { class: 'tu-meal-items' }, a.items.length ? a.items.map((x) => h('span', { class: 'tu-dish' }, x)) : h('span', { class: 'muted' }, 'Not on the menu')),
            a.items.length ? dots(a.own) : null);
        }))),

      h('div', { class: 'tu-cols' },
        // The week at a glance.
        h('section', { class: 'tu-block card' },
          h('div', { class: 'tu-block-head' }, h('div', {}, h('h2', {}, 'This week'), h('p', {}, state.messMenu.source === 'sample' ? 'Sample menu. Upload yours from Mess menu.' : `Menu updated ${new Date(state.messMenu.updatedAt).toLocaleDateString()}.`))),
          h('div', { class: 'tu-week', role: 'table' },
            h('div', { class: 'tu-week-row head', role: 'row' }, h('span', {}), MAIN_MEALS.map((m) => h('span', { role: 'columnheader' }, MEAL_LABELS[m]))),
            DAYS.map((d) => {
              const plate = analyseDay(state.messMenu.week[d] ?? {}, p);
              return h('div', { class: `tu-week-row ${d === today.dayKey ? 'today' : ''}`, role: 'row' },
                h('span', { class: 'tu-week-day', role: 'rowheader' }, DAY_LABELS[d]),
                MAIN_MEALS.map((m) => {
                  const a = plate.meals[m];
                  const title = !a.items.length ? 'No menu' : a.ask ? `${a.items.join(', ')}: needs ${GROUPS[a.ask.group].label.toLowerCase()}` : `${a.items.join(', ')}: balanced`;
                  return h('span', { class: `tu-week-cell ${!a.items.length ? 'none' : a.ask ? 'gap' : 'ok'}`, role: 'cell', title, 'aria-label': title },
                    !a.items.length ? '–' : a.ask ? GROUPS[a.ask.group].icon : icon('check', 14));
                }));
            }))),

        // Settings and what it has learned, in one place.
        h('section', { class: 'tu-block card' },
          h('div', { class: 'tu-block-head' }, h('div', {}, h('h2', {}, 'Your top-up settings'), h('p', {}, 'Change these any time.'))),
          toggleRow('Top-up nudges', `Asked ${p.leadMinutes} min before a light mess meal`, p.notifications.topup,
            (v) => actions.updateProfile({ notifications: { ...p.notifications, topup: v } })),
          toggleRow('Veg only', 'Only suggest vegetarian top-ups', p.vegOnly, (v) => actions.updateProfile({ vegOnly: v })),
          h('div', { class: 'tu-learn' },
            h('div', { class: 'tu-learn-head' }, icon('sparkle', 15), 'Learned from your answers'),
            h('div', { class: 'tu-learn-row' }, GROUP_IDS.map((id) => {
              const { yes = 0, no = 0 } = p.topupHistory?.[id] ?? {};
              const pref = preference(p.topupHistory, id);
              return h('span', { class: `tu-learn-chip ${pref > 1.05 ? 'up' : pref < 0.95 ? 'down' : ''}`, title: yes + no ? `Took ${yes} of ${yes + no}` : 'No answers yet' },
                GROUPS[id].icon, ' ', pref > 1.05 ? 'asked first' : pref < 0.95 ? 'asked less' : 'neutral');
            }))),
          h('a', { class: 'tu-link', href: '#/profile' }, 'Dishes you avoid, protein target and more', icon('chevronRight', 15)))),

      h('details', { class: 'tu-how' },
        h('summary', {}, icon('info', 15), 'How we check the plate', icon('chevronDown', 15)),
        h('ol', {},
          h('li', {}, 'Your hostel\'s weekly mess menu is read once (PDF, photo or pasted text).'),
          h('li', {}, 'Each dish is mapped to food groups: pulses, eggs and meat; vegetables; fruit; milk and curd; nuts and seeds.'),
          h('li', {}, `About ${p.leadMinutes} minutes before a light meal you get one question, like "No fruit today. Want a fruit top-up?"`),
          h('li', {}, `A yes rides the ${GATE.name} batch, so delivery is a share of one trip. A "not today" teaches it to ask less.`)),
        h('p', { class: 'hint' }, SOURCE))));
}

function toggleRow(title, sub, on, onchange) {
  return h('label', { class: 'tu-toggle' },
    h('span', {}, h('b', {}, title), h('small', {}, sub)),
    h('input', { type: 'checkbox', checked: on, onchange: (e) => onchange(e.target.checked) }));
}

const listWords = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// ---------- #/topup/<meal> ----------

function renderMeal(ctx, meal, groupParam) {
  const { state, today, hostel } = ctx;
  const p = state.profile;
  const a = today.analyses[meal];
  const items = uniqueDishes((ctx.topUpItems ?? []).filter((i) => i.inStock !== false));
  const batch = mealBatch(ctx, meal);
  // The question is about the meal's top gap; the tabs switch to the others.
  const gap = a.gaps.find((g) => g.group === groupParam) ?? a.ask;
  const g = gap ? GROUPS[gap.group] : null;
  const picks = gap ? suggestForGap(items, gap, a, { vegOnly: p.vegOnly, dislikes: p.dislikes, limit: 6 }) : [];
  const notToday = () => { actions.answerTopUp(gap.group, false); navigate('topup'); };

  const why = !gap ? '' : gap.group === 'protein'
    ? `This meal gives about ${a.protein.grams} g of protein against ${a.protein.target} g, so it is about ${a.protein.gap} g short.`
    : `Today's mess menu has ${a.groups[gap.group].have ? 'only a little' : 'no'} ${g.plate}. A balanced day has ${g.amount}, for ${g.why}.`;

  return h('div', { class: 'screen topup-meal tu fade-in' },
    topBar({ title: `${MEAL_LABELS[meal]} top-up`, back: true }),
    h('div', { class: 'tu-wrap' },
      h('section', { class: 'tu-mealhero' },
        h('div', { class: 'tu-mealhero-main' },
          h('div', { class: 'eyebrow' }, icon('utensils', 14), `Mess ${MEAL_LABELS[meal].toLowerCase()} · ${formatClock(hostel.mealTimes[meal])} · ${hostel.name}`),
          h('div', { class: 'tu-meal-items big' }, a.items.length ? a.items.map((x) => h('span', { class: 'tu-dish' }, x)) : h('span', {}, 'No menu for this meal')),
          a.items.length ? plateTracker(a.own) : null),
        h('aside', { class: 'tu-deliver' },
          h('div', { class: 'tu-next-eyebrow' }, 'Delivery'),
          batch && batch.open
            ? [h('div', { class: 'tu-deliver-fee' }, h('b', {}, `₹${batch.fee}`), h('s', {}, `₹${POOL.TRIP_COST}`)),
              h('div', { class: 'tu-deliver-line' }, icon('drop', 14), `Gate batch lands ${formatClock(batch.drop)}, before the mess opens`),
              h('div', { class: 'tu-deliver-line' }, icon('clock', 14), `Order by ${formatClock(batch.cutoff)}`),
              h('div', { class: 'tu-deliver-line' }, icon('users', 14), `${batch.count} students in this batch`)]
            : batch
              ? [h('div', { class: 'tu-deliver-fee' }, h('b', {}, '₹35')),
                h('div', { class: 'tu-deliver-line' }, icon('clock', 14), `The ${formatClock(batch.drop)} gate batch has closed. Standard delivery still works.`)]
              : [h('div', { class: 'tu-deliver-fee' }, h('b', {}, '₹35')),
                h('div', { class: 'tu-deliver-line' }, icon('info', 14), `No gate batch for ${MEAL_LABELS[meal].toLowerCase()}. Batches run for lunch and dinner.`)])),

      gap ? h('section', { class: 'tu-block' },
        a.gaps.length > 1 ? h('div', { class: 'tu-tabs', role: 'tablist' }, a.gaps.map((x) => h('button', {
          role: 'tab', 'aria-selected': String(x.group === gap.group), class: `opt ${x.group === gap.group ? 'on' : ''}`,
          onclick: () => navigate(`topup/${meal}/${x.group}`),
        }, `${GROUPS[x.group].icon} ${GROUPS[x.group].label}`))) : null,
        h('div', { class: 'tu-ask' },
          h('div', {},
            h('div', { class: 'tu-ask-eyebrow' }, gapTitle(MEAL_LABELS[meal], gap, a)),
            h('h2', { class: 'tu-ask-q' }, `Want a ${g.ask} top-up?`),
            h('p', { class: 'tu-ask-why' }, why)),
          h('div', { class: 'tu-ask-side' }, liveTag(ctx), h('button', { class: 'btn', onclick: notToday }, 'Not today'))),
        ctx.topUpItems === undefined
          ? h('div', { class: 'tu-grid' }, [0, 1, 2].map(() => h('div', { class: 'tu-pick skeleton' })))
          : picks.length
            ? h('div', { class: 'tu-grid' }, picks.map((item, i) => pickCard(item, { group: gap.group, badge: i === 0 ? 'Best pick' : null, onAdd: () => addTopUp(ctx, item, meal, gap.group) })))
            : h('div', { class: 'tu-empty' }, `No ${g.label.toLowerCase()} top-ups near your gate match your settings right now.`))
        : a.items.length ? h('div', { class: 'tu-balanced' }, icon('check', 18), 'This meal covers the plate. No top-up needed.') : null,

      a.items.length ? h('details', { class: 'tu-how' },
        h('summary', {}, icon('info', 15), 'How we read this meal', icon('chevronDown', 15)),
        h('div', { class: 'tu-break' }, a.items.map((name) => {
          const groups = dishGroups(name);
          const tags = [`~${estimateDish(name).grams} g protein`, ...Object.entries(groups).filter(([, n]) => n > 0).map(([id]) => GROUPS[id].label.toLowerCase())];
          return h('div', { class: 'tu-break-row' }, h('span', {}, name), h('span', { class: 'muted' }, tags.join(' · ')));
        })),
        h('p', { class: 'hint' }, SOURCE)) : null));
}

// Kept across re-renders (a nudge or clock tick re-renders the screen).
const upload = { text: '', status: '', busy: false, useAi: true, aiReady: null };

function dropZone(ctx, textarea, runParse) {
  if (upload.aiReady === null) {
    upload.aiReady = false;
    aiAvailable().then((ok) => { upload.aiReady = ok; ctx.rerender(); });
  }
  const input = h('input', { type: 'file', accept: 'application/pdf,image/*', hidden: true, onchange: (e) => handle(e.target.files[0]) });

  async function handle(file) {
    if (!file || upload.busy) return;
    upload.busy = true;
    const setStatus = (s) => { upload.status = s; statusEl.textContent = s; };
    setStatus(`Reading ${file.name}…`);
    zone.classList.add('busy');
    try {
      const res = await readMenuFile(file, { useAi: upload.aiReady && upload.useAi, onStatus: setStatus });
      upload.text = res.text;
      textarea.value = res.text;
      setStatus(`Read with ${res.method}. Check the text below, fix anything odd, then tap Read menu.${res.warning ? ` (${res.warning})` : ''}`);
      runParse();
    } catch (err) {
      setStatus(`Couldn't read that file: ${err.message}`);
    } finally {
      upload.busy = false;
      zone.classList.remove('busy', 'over');
    }
  }

  const statusEl = h('p', { class: 'drop-status', 'aria-live': 'polite' }, upload.status);
  const zone = h('div', {
    class: `drop-zone ${upload.busy ? 'busy' : ''}`, role: 'button', tabindex: '0',
    'aria-label': 'Upload your mess menu as a PDF or photo',
    onclick: () => input.click(),
    onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } },
    ondragover: (e) => { e.preventDefault(); zone.classList.add('over'); },
    ondragleave: () => zone.classList.remove('over'),
    ondrop: (e) => { e.preventDefault(); handle(e.dataTransfer.files[0]); },
  },
  h('div', { class: 'drop-icon', 'aria-hidden': 'true' }, '⇪'),
  h('strong', {}, 'Drop your mess menu PDF or photo'),
  h('span', { class: 'muted' }, 'or tap to choose a file · PDF, JPG, PNG'),
  input);

  return h('div', {},
    zone,
    h('label', { class: 'ai-toggle' },
      h('input', { type: 'checkbox', checked: upload.useAi && upload.aiReady, disabled: !upload.aiReady, onchange: (e) => { upload.useAi = e.target.checked; } }),
      h('span', {}, upload.aiReady
        ? 'Tidy messy tables with AI (Gemma)'
        : 'AI tidy-up is off: no AI key set in the proxy. Text and OCR reading still work.')),
    statusEl);
}

function renderUpload(ctx) {
  let preview = null;
  const out = h('div', { class: 'parse-out' });
  const textarea = h('textarea', {
    class: 'menu-input', rows: 14, value: upload.text,
    placeholder: 'Monday\nBreakfast: Poha, Tea\nLunch: Rajma, Rice, Roti\nDinner: Aloo Tinda, Dal, Roti',
    oninput: (e) => { upload.text = e.target.value; },
  });

  const runParse = () => {
    preview = parseMessMenu(textarea.value);
    out.replaceChildren(
      h('div', { class: preview.filledMeals ? 'ok-box' : 'alert' }, `Found ${preview.filledMeals} meals across the week.`),
      preview.warnings.length ? h('details', { class: 'warnings' },
        h('summary', {}, `${preview.warnings.length} lines skipped`),
        preview.warnings.map((w) => h('div', { class: 'muted' }, w))) : null,
      preview.filledMeals ? h('button', { class: 'btn primary block', onclick: () => { actions.saveMenu(preview.week, 'user'); navigate('topup'); } }, 'Save menu') : null);
  };

  return h('div', { class: 'screen topup-upload' },
    topBar({ title: 'Your mess menu', back: true }),
    h('div', { class: 'upload-block' }, dropZone(ctx, textarea, () => runParse())),
    h('div', { class: 'or-divider' }, h('span', {}, 'or type / paste it')),
    h('p', { class: 'hint' }, 'One day per heading, one meal per line.'),
    textarea,
    h('div', { class: 'row-gap' },
      h('button', { class: 'btn primary', onclick: runParse }, 'Read menu'),
      h('button', { class: 'btn ghost', onclick: () => { textarea.value = upload.text = SAMPLE_MENU_TEXT; runParse(); } }, 'Use sample')),
    out);
}
