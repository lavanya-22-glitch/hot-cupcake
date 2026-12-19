// Friction meter: counts taps and seconds for a flow so testers can see how
// much effort a task really took. Typing is not counted, only taps and clicks.
const active = {};
let installed = false;

function install() {
  if (installed) return;
  installed = true;
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    if (t.matches('input') && t.closest('label')) return; // the label click was already counted
    if (!t.closest('button, a, label, summary, select, input, [role=button]')) return;
    for (const k of Object.keys(active)) active[k].taps += 1;
  }, true);
}

export function start(key) {
  install();
  if (!active[key]) active[key] = { t0: performance.now(), taps: 0 };
}
export const isActive = (key) => Boolean(active[key]);
export function cancel(key) { delete active[key]; }
export function stop(key) {
  const a = active[key];
  if (!a) return null;
  delete active[key];
  return { taps: a.taps, sec: Math.max(1, Math.round((performance.now() - a.t0) / 1000)) };
}
