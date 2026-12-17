// Minimal persisted store: one state tree, mutations through update(), and
// subscribers notified after every change. Versioned so a schema change resets
// stale localStorage instead of crashing.
export function createStore(initialState, { key, version }) {
  const storageKey = `${key}.v${version}`;
  let state = load(storageKey) ?? structuredClone(initialState);
  const subscribers = new Set();

  return {
    get: () => state,
    update(mutator) {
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
