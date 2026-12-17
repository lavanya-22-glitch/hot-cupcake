// Time helpers. Times of day are stored as "HH:MM" strings and compared as
// minutes since midnight.
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
export const DAY_LABELS = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
export const MEALS = ['breakfast', 'lunch', 'snacks', 'dinner'];
export const MEAL_LABELS = { breakfast: 'Breakfast', lunch: 'Lunch', snacks: 'Snacks', dinner: 'Dinner' };

export function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(total) {
  const t = ((total % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export const minutesOfDay = (date) => date.getHours() * 60 + date.getMinutes();

export function dayKey(date) {
  return DAYS[(date.getDay() + 6) % 7]; // JS Sunday=0 -> 'sun'
}

export function atMinutes(date, minutes) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  d.setMinutes(minutes);
  return d;
}

export function formatClock(hhmmOrMinutes) {
  const mins = typeof hhmmOrMinutes === 'number' ? hhmmOrMinutes : toMinutes(hhmmOrMinutes);
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${suffix}`;
}
