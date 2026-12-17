// Curfew deadlines and hostel batch slots.
import { toMinutes } from './time.js';

export const CURFEW_BUFFER_MIN = 10;

// Latest time (minutes of day) an order can be placed and still arrive
// CURFEW_BUFFER_MIN minutes before the hostel closes.
export function curfewDeadline(curfew, etaMinutes) {
  if (!curfew) return null;
  return toMinutes(curfew) - etaMinutes - CURFEW_BUFFER_MIN;
}

export function canBeatCurfew(curfew, etaMinutes, nowMinutes) {
  const deadline = curfewDeadline(curfew, etaMinutes);
  return deadline === null || nowMinutes <= deadline;
}

// One batch slot per mess meal: the drop lands 10 minutes before the mess opens,
// orders close 40 minutes before the drop. Never later than curfew.
export const SLOT_DROP_BEFORE_MEAL = 10;
export const SLOT_ORDER_WINDOW = 40;

export function batchSlots(hostel) {
  return Object.entries(hostel.mealTimes)
    .filter(([meal]) => meal !== 'snacks')
    .map(([meal, time]) => {
      let drop = toMinutes(time) - SLOT_DROP_BEFORE_MEAL;
      if (hostel.curfew) drop = Math.min(drop, toMinutes(hostel.curfew) - CURFEW_BUFFER_MIN);
      return { id: `${hostel.id}-${meal}`, meal, drop, cutoff: drop - SLOT_ORDER_WINDOW };
    });
}

export function nextOpenSlot(hostel, nowMinutes) {
  return batchSlots(hostel).find((s) => nowMinutes <= s.cutoff) ?? null;
}

// The rider's trip cost is shared by everyone in the slot.
export const BATCH_TRIP_FEE = 35;
export const STANDARD_DELIVERY_FEE = 35;
export const batchFeePerOrder = (ordersInSlot) =>
  Math.max(5, Math.ceil(BATCH_TRIP_FEE / Math.max(1, ordersInSlot)));
