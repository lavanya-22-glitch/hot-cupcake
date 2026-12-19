// Mess Top-Up hub.
//   #/topup          today's meals + the week grid
//   #/topup/upload   paste / edit the weekly mess menu
//   #/topup/<meal>   protein gap for one meal and the suggested add-ons
import { h, rupees } from '../dom.js';
import { topBar, section, levelChip, proteinMeter, proteinChip, vegMark } from '../components.js';
import { actions } from '../../state.js';
import { DAYS, DAY_LABELS, MEALS, MEAL_LABELS, formatClock, minutesOfDay } from '../../domain/time.js';
import { analyseMeal } from '../../domain/proteinGap.js';
import { parseMessMenu } from '../../domain/messMenu.js';
import { suggestTopUps } from '../../domain/suggest.js';
import { batchSlots } from '../../domain/delivery.js';
import { SAMPLE_MENU_TEXT } from '../../data/sampleMessMenu.js';
import { readMenuFile, aiAvailable } from '../../services/menuImport.js';
import { navigate } from '../../core/router.js';

export function renderTopUp(ctx) {
  const sub = ctx.route.params[0];
  if (sub === 'upload') return renderUpload(ctx);
  if (MEALS.includes(sub)) return renderMeal(ctx, sub);
  return renderOverview(ctx);
}

function renderOverview(ctx) {
  const { state, today, hostel, nudges } = ctx;
  const target = state.profile.dailyProteinTarget;
  const todayMeals = MEALS.filter((m) => m !== 'snacks');
  const dayTotal = todayMeals.reduce((s, m) => s + today.analyses[m].grams, 0);

  return h('div', { class: 'screen topup' },
    topBar({ title: 'Mess Top-Up', right: h('button', { class: 'btn small ghost', onclick: () => navigate('topup/upload') }, 'Edit menu') }),

    h('div', { class: 'day-summary' },
      h('div', { class: 'eyebrow' }, `Today · ${hostel.name}`),
      h('div', { class: 'day-summary-num' }, `~${dayTotal}g`, h('span', {}, ` of ${target}g protein from the mess`)),
      proteinMeter(dayTotal, target)),

    section('Today\'s meals',
      todayMeals.map((meal) => {
        const a = today.analyses[meal];
        return h('button', { class: `meal-row level-${a.level}`, onclick: () => navigate(`topup/${meal}`) },
          h('div', { class: 'meal-row-head' },
            h('strong', {}, MEAL_LABELS[meal]),
            h('span', { class: 'muted' }, formatClock(hostel.mealTimes[meal])),
            levelChip(a.level, a.gap)),
          h('div', { class: 'meal-row-items' }, a.items.length ? a.items.join(' · ') : 'No menu for this meal'),
          h('div', { class: 'meal-row-foot' }, `~${a.grams}g / ${a.target}g`));
      })),

    nudges.length ? section('Scheduled nudges for today',
      nudges.map((n) => h('div', { class: `nudge-plan ${n.type}` },
        h('span', { class: 'nudge-time' }, formatClock(n.fireAt)),
        h('span', {}, n.type === 'curfew' ? 'Curfew alert' : `${MEAL_LABELS[n.meal]} top-up`),
        h('span', { class: 'muted' }, ctx.state.firedNudges[n.id] ? 'sent' : 'scheduled')))) : null,

    section('This week',
      h('div', { class: 'week-grid', role: 'table' },
        h('div', { class: 'wg-row wg-head', role: 'row' }, h('span', {}), todayMeals.map((m) => h('span', { role: 'columnheader' }, MEAL_LABELS[m]))),
        DAYS.map((d) => h('div', { class: `wg-row ${d === today.dayKey ? 'is-today' : ''}`, role: 'row' },
          h('span', { class: 'wg-day', role: 'rowheader' }, DAY_LABELS[d]),
          todayMeals.map((m) => {
            const a = analyseMeal(m, state.messMenu.week[d]?.[m] ?? [], target);
            return h('span', { class: `wg-cell level-${a.level}`, role: 'cell', title: a.items.join(', ') },
              a.items.length ? `${a.grams}g` : '—');
          })))),
      h('p', { class: 'hint' }, state.messMenu.source === 'sample'
        ? 'Showing a sample menu. Tap Edit menu to paste your hostel\'s.'
        : `Menu updated ${new Date(state.messMenu.updatedAt).toLocaleDateString()}.`)));
}

function renderMeal(ctx, meal) {
  const { state, today, hostel, topUpItems, now } = ctx;
  const a = today.analyses[meal];
  const slot = batchSlots(hostel).find((s) => s.meal === meal);
  const open = slot && minutesOfDay(now) <= slot.cutoff;
  const picks = suggestTopUps(topUpItems ?? [], a.gap, { vegOnly: state.profile.vegOnly, limit: 4 });

  const add = (item) => {
    actions.addToCart({ id: item.restaurantId, name: item.restaurantName, eta: item.eta }, item);
    if (open) actions.setDelivery('batch');
    navigate('cart');
  };

  return h('div', { class: 'screen topup-meal' },
    topBar({ title: `${MEAL_LABELS[meal]} top-up`, back: true }),
    h('div', { class: `meal-hero level-${a.level}` },
      h('div', { class: 'eyebrow' }, `Mess ${MEAL_LABELS[meal].toLowerCase()} · ${formatClock(hostel.mealTimes[meal])}`),
      h('div', { class: 'meal-hero-items' }, a.items.join(' · ') || 'No menu'),
      proteinMeter(a.grams, a.target),
      h('div', { class: 'meal-hero-foot' }, `~${a.grams}g of ${a.target}g`, levelChip(a.level, a.gap))),

    section('How we estimated it',
      a.breakdown.map((d) => h('div', { class: 'breakdown-row' },
        h('span', {}, d.name), h('span', { class: d.known ? '' : 'muted' }, `${d.grams}g${d.known ? '' : ' (guess)'}`))),
      h('p', { class: 'hint' }, 'Estimates for one mess serving. Good enough to spot a gap, not a lab report.')),

    a.gap > 0 ? section(open ? `Arrives ${formatClock(slot.drop)}, before the mess opens` : 'Top-ups for this meal',
      !open ? h('p', { class: 'hint warn' }, 'The hostel batch for this meal has closed. You can still order with standard delivery.') : null,
      picks.length ? picks.map((item) => h('div', { class: 'pick' },
        h('div', { class: 'pick-info' },
          h('div', { class: 'item-name' }, vegMark(item.veg), item.name),
          h('div', { class: 'muted' }, item.restaurantName),
          h('div', { class: 'item-tags' }, proteinChip(item.protein),
            h('span', { class: 'chip' }, item.protein >= a.gap ? 'Closes the gap' : `Covers ${Math.round((item.protein / a.gap) * 100)}%`))),
        h('button', { class: 'btn primary small', onclick: () => add(item) }, `Add · ${rupees(item.price)}`)))
        : h('p', { class: 'hint' }, 'No top-up partners match your filters right now.'))
      : h('div', { class: 'ok-box' }, 'This meal already covers your target. No top-up needed.'));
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
