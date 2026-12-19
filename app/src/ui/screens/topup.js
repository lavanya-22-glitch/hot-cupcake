// Mess Top-Up hub.
//   #/topup                today's plate, meals and the week grid
//   #/topup/upload         paste / upload the weekly mess menu
//   #/topup/<meal>[/<grp>] what a meal is missing and the top-ups for it
import { h, rupees } from '../dom.js';
import { topBar, section, levelChip, plateRow, groupChips, vegMark } from '../components.js';
import { actions } from '../../state.js';
import { DAYS, DAY_LABELS, MEALS, MEAL_LABELS, formatClock, minutesOfDay } from '../../domain/time.js';
import { analyseDay, dishGroups, gapTitle, GROUPS, GROUP_IDS, MAIN_MEALS } from '../../domain/plate.js';
import { estimateDish } from '../../domain/nutrition.js';
import { parseMessMenu } from '../../domain/messMenu.js';
import { suggestForGap } from '../../domain/suggest.js';
import { batchSlots } from '../../domain/delivery.js';
import { SAMPLE_MENU_TEXT } from '../../data/sampleMessMenu.js';
import { readMenuFile, aiAvailable } from '../../services/menuImport.js';
import { navigate } from '../../core/router.js';

const SOURCE = 'Compared with ICMR-NIN\'s "My Plate for the Day" (per day: 85 g pulses/eggs/meat, 400 g vegetables, 100 g fruit, 300 ml milk or curd, 35 g nuts & seeds). Read from dish names: good enough to spot a missing group, not a lab report.';

export function renderTopUp(ctx) {
  const [sub, group] = ctx.route.params;
  if (sub === 'upload') return renderUpload(ctx);
  if (MEALS.includes(sub)) return renderMeal(ctx, sub, group);
  return renderOverview(ctx);
}

// Whole-day coverage for all five groups (protein summed over the main meals).
function dayGroups(today, profile) {
  const proteinHave = MAIN_MEALS.reduce((s, m) => s + today.analyses[m].groups.protein.have, 0);
  return { ...today.plate, protein: { have: proteinHave, coverage: Math.min(1, proteinHave / (profile.dailyProteinTarget * 0.95)) } };
}

function renderOverview(ctx) {
  const { state, today, hostel } = ctx;
  // Only this module's nudges; batch and night-kit alerts live on their own screens.
  const nudges = ctx.nudges.filter((n) => n.type === 'topup' || n.type === 'curfew');
  const todayMeals = MAIN_MEALS;
  const day = dayGroups(today, state.profile);
  const missing = GROUP_IDS.filter((id) => day[id].coverage < 0.4);

  return h('div', { class: 'screen topup' },
    topBar({ title: 'Mess Top-Up', right: h('button', { class: 'btn small ghost', onclick: () => navigate('topup/upload') }, 'Edit menu') }),

    h('div', { class: 'day-summary' },
      h('div', { class: 'eyebrow' }, `Today · ${hostel.name}`),
      h('div', { class: 'day-summary-num' }, missing.length
        ? `Missing: ${missing.map((id) => GROUPS[id].label.toLowerCase()).join(', ')}`
        : 'Today\'s mess covers the plate'),
      h('div', { class: 'day-summary-sub' }, 'Your mess menu vs a balanced plate'),
      plateRow(day)),

    section('Today\'s meals',
      todayMeals.map((meal) => {
        const a = today.analyses[meal];
        return h('button', { class: `meal-row level-${a.level}`, onclick: () => navigate(`topup/${meal}`) },
          h('div', { class: 'meal-row-head' },
            h('strong', {}, MEAL_LABELS[meal]),
            h('span', { class: 'muted' }, formatClock(hostel.mealTimes[meal])),
            levelChip(a.level, a.ask)),
          h('div', { class: 'meal-row-items' }, a.items.length ? a.items.join(' · ') : 'No menu for this meal'),
          a.items.length ? plateRow(a.own, { compact: true }) : null);
      })),

    nudges.length ? section('Scheduled nudges for today',
      nudges.map((n) => h('div', { class: `nudge-plan ${n.type}` },
        h('span', { class: 'nudge-time' }, formatClock(n.fireAt)),
        h('span', {}, n.type === 'curfew' ? 'Curfew alert' : `${MEAL_LABELS[n.meal]} · ${GROUPS[n.group].label.toLowerCase()}`),
        h('span', { class: 'muted' }, ctx.state.firedNudges[n.id] ? 'sent' : 'scheduled')))) : null,

    section('This week',
      h('div', { class: 'week-grid', role: 'table' },
        h('div', { class: 'wg-row wg-head', role: 'row' }, h('span', {}), todayMeals.map((m) => h('span', { role: 'columnheader' }, MEAL_LABELS[m]))),
        DAYS.map((d) => {
          const plate = analyseDay(state.messMenu.week[d] ?? {}, state.profile);
          return h('div', { class: `wg-row ${d === today.dayKey ? 'is-today' : ''}`, role: 'row' },
            h('span', { class: 'wg-day', role: 'rowheader' }, DAY_LABELS[d]),
            todayMeals.map((m) => {
              const a = plate.meals[m];
              const label = !a.items.length ? '—' : a.ask ? GROUPS[a.ask.group].icon : '✓';
              const title = !a.items.length ? 'No menu' : a.ask ? `${a.items.join(', ')}: needs ${GROUPS[a.ask.group].label.toLowerCase()}` : `${a.items.join(', ')}: balanced`;
              return h('span', { class: `wg-cell level-${a.level}`, role: 'cell', title, 'aria-label': title }, label);
            }));
        })),
      h('p', { class: 'hint' }, state.messMenu.source === 'sample'
        ? 'Showing a sample menu. Tap Edit menu to upload your hostel\'s.'
        : `Menu updated ${new Date(state.messMenu.updatedAt).toLocaleDateString()}.`),
      h('p', { class: 'hint' }, SOURCE)));
}

function renderMeal(ctx, meal, groupParam) {
  const { state, today, hostel, topUpItems, now } = ctx;
  const a = today.analyses[meal];
  const slot = batchSlots(hostel).find((s) => s.meal === meal);
  const open = slot && minutesOfDay(now) <= slot.cutoff;
  // The question is about the meal's top gap; tapping "also missing" switches it.
  const gap = a.gaps.find((g) => g.group === groupParam) ?? a.ask;
  const g = gap ? GROUPS[gap.group] : null;
  const picks = gap ? suggestForGap(topUpItems ?? [], gap, a, { vegOnly: state.profile.vegOnly, dislikes: state.profile.dislikes, limit: 3 }) : [];
  const others = a.gaps.filter((x) => x.group !== gap?.group);

  const add = (item) => {
    actions.answerTopUp(gap.group, true);
    actions.addToCart({ id: item.restaurantId, name: item.restaurantName, eta: item.eta }, item);
    actions.setCartMeal(meal);
    if (open) actions.setDelivery('batch');
    navigate('cart');
  };
  const notToday = () => { actions.answerTopUp(gap.group, false); navigate('topup'); };

  const why = !gap ? '' : gap.group === 'protein'
    ? `This meal gives about ${a.protein.grams}g of protein against ${a.protein.target}g, so it's ~${a.protein.gap}g short.`
    : g.scope === 'day'
      ? `Today's mess menu has ${a.groups[gap.group].have ? 'only a little' : 'no'} ${g.plate}. A balanced day has ${g.amount}, for ${g.why}.`
      : `This meal has ${a.groups[gap.group].have ? 'only a little' : 'no'} ${g.plate}. A balanced day has ${g.amount}, for ${g.why}.`;

  return h('div', { class: 'screen topup-meal' },
    topBar({ title: `${MEAL_LABELS[meal]} top-up`, back: true }),
    h('div', { class: `meal-hero level-${a.level}` },
      h('div', { class: 'eyebrow' }, `Mess ${MEAL_LABELS[meal].toLowerCase()} · ${formatClock(hostel.mealTimes[meal])}`),
      h('div', { class: 'meal-hero-items' }, a.items.join(' · ') || 'No menu'),
      a.items.length ? plateRow(a.own) : null),

    gap ? h('section', { class: 'ask-card' },
      h('div', { class: 'ask-eyebrow' }, gapTitle(MEAL_LABELS[meal], gap, a)),
      h('h2', { class: 'ask-q' }, `Want a ${g.ask} top-up?`),
      h('p', { class: 'ask-why' }, why),
      !open ? h('p', { class: 'hint warn' }, 'The hostel batch for this meal has closed. You can still order with standard delivery.')
        : h('p', { class: 'hint' }, `Arrives ${formatClock(slot.drop)} with the gate batch, before the mess opens.`),
      picks.length ? picks.map((item) => h('div', { class: 'pick' },
        h('div', { class: 'pick-info' },
          h('div', { class: 'item-name' }, vegMark(item.veg), item.name),
          h('div', { class: 'muted' }, item.restaurantName),
          h('div', { class: 'item-tags' }, groupChips(item))),
        h('button', { class: 'btn primary small', onclick: () => add(item) }, `Add · ${rupees(item.price)}`)))
        : h('p', { class: 'hint' }, `No ${g.label.toLowerCase()} top-ups nearby match your filters right now.`),
      h('button', { class: 'btn ghost block', onclick: notToday }, 'Not today'),
      others.length ? h('div', { class: 'also' },
        h('span', { class: 'muted' }, 'Also missing: '),
        others.map((x) => h('button', { class: 'chip also-chip', onclick: () => navigate(`topup/${meal}/${x.group}`) },
          `${GROUPS[x.group].icon} ${GROUPS[x.group].label}`))) : null)
      : a.items.length ? h('div', { class: 'ok-box' }, 'This meal looks balanced. No top-up needed.') : null,

    a.items.length ? section('How we read the plate',
      a.items.map((name) => {
        const groups = dishGroups(name);
        const tags = [`~${estimateDish(name).grams}g protein`, ...Object.entries(groups).filter(([, n]) => n > 0).map(([id]) => GROUPS[id].label.toLowerCase())];
        return h('div', { class: 'breakdown-row' }, h('span', {}, name), h('span', { class: 'muted' }, tags.join(' · ')));
      }),
      h('p', { class: 'hint' }, SOURCE)) : null);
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
