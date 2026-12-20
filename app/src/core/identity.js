// Who is using this browser tab. The host is the app owner; a friend opens a
// link in another tab (the "?as=guest" switch is a prototype shortcut) and has
// their own identity kept in sessionStorage, while event data is shared.
const KEY = 'cp.identity';
let current = null;

export function initIdentity() {
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(KEY)); } catch { saved = null; }
  if (!saved && new URLSearchParams(location.search).get('as') === 'guest') {
    saved = { role: 'guest', id: `g_${Math.random().toString(36).slice(2, 8)}`, name: '', loggedIn: false };
    sessionStorage.setItem(KEY, JSON.stringify(saved));
  }
  current = saved;
}

export const isGuest = () => current?.role === 'guest';
export const me = (profile) => current ?? { role: 'host', id: 'u_host', name: profile.name, loggedIn: true };

export function updateGuest(patch) {
  current = { ...current, ...patch };
  sessionStorage.setItem(KEY, JSON.stringify(current));
}

export function forgetGuest() {
  sessionStorage.removeItem(KEY);
  current = null;
}

export const appBase = () => `${location.origin}${location.pathname}`;
export const guestLink = (path) => `${appBase()}?as=guest#/${path}`;
