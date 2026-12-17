// Hash router: "#/restaurant/r1" -> { name: 'restaurant', params: ['r1'] }.
export function parseRoute(hash = location.hash) {
  const [name = 'home', ...params] = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  return { name, params };
}

export const navigate = (path) => {
  location.hash = path.startsWith('#') ? path : `#/${path.replace(/^\//, '')}`;
};

export function onRouteChange(fn) {
  window.addEventListener('hashchange', () => fn(parseRoute()));
}
