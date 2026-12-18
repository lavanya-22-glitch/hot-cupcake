// Catalog provider backed by local sample data, with a little latency so the
// UI's loading states get exercised.
import { RESTAURANTS as RAW } from '../../data/mockCatalog.js';
import { dishTopUpGroups } from '../../domain/dishProtein.js';

// Same plate-group tags the live provider adds.
const RESTAURANTS = RAW.map((r) => ({ ...r, menu: r.menu.map((i) => ({ ...i, groups: i.groups ?? dishTopUpGroups(i.name) })) }));

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

export function createMockProvider() {
  return {
    id: 'mock',
    label: 'Sample data',
    async listRestaurants({ query = '' } = {}) {
      await delay(120);
      const q = query.trim().toLowerCase();
      return RESTAURANTS.filter((r) =>
        !q || r.name.toLowerCase().includes(q) || r.cuisine.toLowerCase().includes(q)
        || r.menu.some((i) => i.name.toLowerCase().includes(q)));
    },
    async getRestaurant(id) {
      await delay(80);
      return RESTAURANTS.find((r) => r.id === id) ?? null;
    },
    async listTopUpItems() {
      await delay(60);
      return RESTAURANTS.flatMap((r) => r.menu.filter((i) => i.topup)
        .map((i) => ({ ...i, restaurantId: r.id, restaurantName: r.name, eta: r.eta })));
    },
  };
}
