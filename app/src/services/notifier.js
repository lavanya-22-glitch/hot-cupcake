// Fires due nudges: writes them to the in-app inbox, shows a toast, and uses
// the browser Notification API when the user has allowed it. In production
// this logic runs server-side and sends push notifications instead.
import { dueNudges } from '../domain/nudges.js';
import { minutesOfDay } from '../domain/time.js';

export function createNotifier({ store, getTodayNudges, showToast }) {
  return function tick(now) {
    const state = store.get();
    const due = dueNudges(getTodayNudges(), minutesOfDay(now), state.firedNudges);
    if (!due.length) return;

    store.update((s) => {
      for (const n of due) {
        s.firedNudges[n.id] = true;
        s.inbox.unshift({ id: n.id, type: n.type, title: n.title, body: n.body, action: n.action, at: now.toISOString(), read: false });
      }
    });

    for (const n of due) {
      showToast(n);
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification(n.title, { body: n.body }); } catch { /* some browsers need a service worker */ }
      }
    }
  };
}
