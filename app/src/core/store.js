// Minimal persisted store: one state tree, mutations through update(), and
// subscribers notified after every change. Versioned so a schema change resets
// stale localStorage instead of crashing.
export function createStore(initialState, { key, version }) {
  const storageKey = `${key}.v${version}`;
  let state = load(storageKey) ?? structuredClone(initialState);
  const subscribers = new Set();

  // Other tabs (for example a friend's view of an event) write to the same key.
  window.addEventListener('storage', (e) => {
    if (e.key !== storageKey) return;
    if (e.newValue === null) state = structuredClone(initialState);
    else { try { state = JSON.parse(e.newValue); } catch { return; } }
    subscribers.forEach((fn) => fn(state));
  });

  // A background tab may miss a storage event, so also catch up when it is shown again.
  const catchUp = () => {
    const raw = localStorage.getItem(storageKey);
    if (raw && raw !== JSON.stringify(state)) {
      try { state = JSON.parse(raw); } catch { return; }
      subscribers.forEach((fn) => fn(state));
    }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) catchUp(); });
  window.addEventListener('focus', catchUp);
  setInterval(catchUp, 2000);

  return {
    get: () => state,
    update(mutator) {
      // Start from the newest saved copy so a write never erases another tab's change.
      state = load(storageKey) ?? state;
      const draft = structuredClone(state);
      mutator(draft);
      state = draft;
      localStorage.setItem(storageKey, JSON.stringify(state));
      subscribers.forEach((fn) => fn(state));
    },
    reset() {
      state = structuredClone(initialState);
      localStorage.removeItem(storageKey);
      subscribers.forEach((fn) => fn(state));
    },
    subscribe(fn) {
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
  };
}

function load(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
