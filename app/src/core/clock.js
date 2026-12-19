// Demo-aware clock. Everything time-based (nudges, slots, curfew) reads now()
// from here so a presenter can jump to "6:00 PM" without changing the OS clock.
const KEY = 'topup.clockOffsetMs';
let offset = Number(localStorage.getItem(KEY) || 0);
const listeners = new Set();

const emit = () => {
  localStorage.setItem(KEY, String(offset));
  listeners.forEach((fn) => fn(now()));
};

// A time jump in one tab applies to the others too.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  offset = Number(e.newValue || 0);
  listeners.forEach((fn) => fn(now()));
});

export const now = () => new Date(Date.now() + offset);
export const isShifted = () => offset !== 0;

export function setTimeOfDay(hours, minutes) {
  const real = new Date();
  const target = new Date(real);
  target.setHours(hours, minutes, 0, 0);
  offset = target.getTime() - real.getTime();
  emit();
}

// Jump to a specific date and time, for demos that need a particular weekday.
export function setDateTime(date) {
  offset = date.getTime() - Date.now();
  emit();
}

export function advanceMinutes(minutes) {
  offset += minutes * 60_000;
  emit();
}

export function resetClock() {
  offset = 0;
  emit();
}

export function onClockChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
