// Dine-out provider. Sample data for now; the interface mirrors what the Swiggy
// Dineout MCP gives (search, slots per day, deals), so a live provider can replace it.
import { PLACES } from '../data/dineout.js';
import { hashStr } from '../domain/rng.js';
import { estimateDineout } from '../domain/event.js';

export const label = 'Sample Dineout data (shaped like the Swiggy Dineout MCP, not live)';

// Deterministic: roughly one hour in four is fully booked.
export function hoursAvailable(place, date) {
  const seed = hashStr(place.id + date);
  return Array.from({ length: 10 }, (_, i) => 12 + i).filter((h) => ((seed >> (h % 24)) & 3) !== 0);
}

export function searchPlaces({ people, budgetPerHead, date, startHour }) {
  return PLACES
    .filter((p) => people <= p.maxGroup)
    .map((p) => {
      const hours = hoursAvailable(p, date);
      const free = estimateDineout(p, people, 'free');
      const pack = estimateDineout(p, people, 'pack');
      return {
        place: p, free, pack,
        available: hours.includes(startHour),
        nearestHours: hours.filter((h) => h !== startHour).sort((a, b) => Math.abs(a - startHour) - Math.abs(b - startHour)).slice(0, 2),
        fits: Math.min(free.perHead, pack.perHead) <= budgetPerHead,
      };
    })
    .sort((a, b) => Number(b.fits) - Number(a.fits) || Number(b.available) - Number(a.available) || b.place.rating - a.place.rating);
}
