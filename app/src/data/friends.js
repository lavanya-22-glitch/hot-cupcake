// Demo friends used to simulate replies when testing alone.
import { mulberry32, hashStr } from '../domain/rng.js';
import { WINDOWS, windowCells, isWeekend } from '../domain/slots.js';

export const FRIENDS = [
  { id: 'f_riya', name: 'Riya', curfew: '22:00' },
  { id: 'f_aman', name: 'Aman', curfew: null },
  { id: 'f_kabir', name: 'Kabir', curfew: null },
  { id: 'f_meera', name: 'Meera', curfew: '21:00' },
  { id: 'f_sana', name: 'Sana', curfew: '21:00' },
  { id: 'f_dev', name: 'Dev', curfew: null },
  { id: 'f_tara', name: 'Tara', curfew: '22:00' },
  { id: 'f_ishaan', name: 'Ishaan', curfew: null },
  { id: 'f_naina', name: 'Naina', curfew: '21:00' },
  { id: 'f_rohan', name: 'Rohan', curfew: null },
  { id: 'f_zoya', name: 'Zoya', curfew: '22:00' },
  { id: 'f_arjun', name: 'Arjun', curfew: null },
];

const FREE_ODDS = {
  weekday: { morning: 0.1, lunch: 0.3, evening: 0.35, dinner: 0.55 },
  weekend: { morning: 0.4, lunch: 0.7, evening: 0.6, dinner: 0.8 },
};

// Different branches, different timetables: each friend is free in a few windows.
export function demoReply(friend, eventId, dates, placeOptions = []) {
  const rng = mulberry32(hashStr(friend.id + eventId));
  const cells = [];
  for (const date of dates) {
    if (rng() < 0.2) continue; // a fully busy day
    const odds = FREE_ODDS[isWeekend(date) ? 'weekend' : 'weekday'];
    for (const w of WINDOWS) if (rng() < odds[w.id]) cells.push(...windowCells(date, w));
  }
  // Demo friends vote for one or two of the host's places, if there are any.
  const votes = placeOptions.filter(() => rng() < 0.45).map((o) => o.id);
  if (placeOptions.length && !votes.length) votes.push(placeOptions[Math.floor(rng() * placeOptions.length)].id);
  return { id: friend.id, name: friend.name, cells, curfew: friend.curfew, votes, demo: true, at: new Date().toISOString() };
}
