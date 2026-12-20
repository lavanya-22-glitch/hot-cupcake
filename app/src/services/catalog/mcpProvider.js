// Catalog provider backed by the live Swiggy Food MCP server.
//
// Swiggy's MCP uses OAuth, so the browser never calls it directly: it calls
// the local proxy in proxy/swiggy_mcp_proxy.py, which holds the token and only
// forwards read-only browsing tools. Tools used (from Swiggy Food tools/list):
//   search_restaurants(latitude, longitude, query)
//   search_menu(latitude, longitude, query, restaurantIdOfAddedItem, vegFilter)
// get_restaurant_menu needs a saved-address id, so menus are built from
// restaurant-scoped dish searches instead, to keep the user's addresses out.
import { estimatePortionProtein, dishTopUpGroups, isTopUpCandidate } from '../../domain/dishProtein.js';

let rpcId = 0;

async function callTool(endpoint, name, args) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method: 'tools/call', params: { name, arguments: args } }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.error) throw new Error(body.error?.message ?? `MCP proxy returned ${res.status}`);
  const result = body.result ?? {};
  if (result.isError) throw new Error(result.content?.[0]?.text?.slice(0, 200) ?? 'MCP tool error');
  return result.structuredContent ?? {};
}

const HUES = [12, 25, 42, 140, 200, 280, 330];
const hueFor = (id) => HUES[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
const parseRupees = (s) => Number(String(s ?? '').replace(/[^\d]/g, '')) || 0;
const clean = (s) => String(s ?? '').replace(/\s*\(Ad\)\s*$/i, '').replace(/\s+/g, ' ').trim();

export function mapRestaurant(r) {
  return {
    id: String(r.id),
    name: clean(r.name),
    cuisine: (r.cuisines ?? []).slice(0, 3).join(' · '),
    cuisines: r.cuisines ?? [],
    rating: Number(r.avgRating ?? 0),
    eta: Number(r.deliveryTimeMinutes ?? 35),
    distanceKm: Number(r.distanceKm ?? 0),
    priceForTwo: parseRupees(r.costForTwo),
    imageUrl: r.imageUrl ?? null,
    open: (r.availabilityStatus ?? 'OPEN') === 'OPEN',
    hue: hueFor(r.id),
    emoji: '🍽️',
    tags: r.veg ? ['Pure veg'] : [],
    live: true,
  };
}

export function mapDish(i) {
  const name = clean(i.name);
  return {
    id: String(i.menu_item_id),
    name,
    price: Number(i.price ?? 0),
    veg: Boolean(i.isVeg),
    protein: estimatePortionProtein(name),
    proteinEstimated: true,
    groups: dishTopUpGroups(name),
    imageUrl: i.imageUrl ?? null,
    inStock: i.inStock !== 0,
    restaurantId: String(i.restaurant_id),
    restaurantName: clean(i.restaurant_name),
    eta: Number(i.deliveryTimeMinutes ?? 35),
    desc: [i.restaurant_area, i.distanceKm ? `${i.distanceKm} km` : null].filter(Boolean).join(' · '),
  };
}

// Instamart products. Field names vary a little between Swiggy responses, so read the
// common ones. A product has variants (pack sizes); the first in-stock one is used.
const first = (...xs) => xs.find((x) => x !== undefined && x !== null && x !== '');
export function mapProduct(p) {
  const v = (p.variants ?? []).find((x) => x.inStock !== false && x.isInStock !== false) ?? p.variants?.[0] ?? p;
  const price = parseRupees(first(v.offerPrice, v.price?.offerPrice, v.price?.sellingPrice, v.sellingPrice, v.price, p.price));
  const pack = first(v.quantity, v.quantityDescription, v.weight, v.packSize, '');
  const img = first(v.imageUrl, v.images?.[0], p.imageUrl, p.images?.[0], null);
  return {
    id: `im-${first(v.spinId, v.id, v.variantId, p.productId, p.id)}`,
    name: clean(first(p.displayName, p.name, v.displayName, v.name, 'Item')) + (pack ? ` · ${pack}` : ''),
    price,
    mrp: parseRupees(first(v.mrp, v.price?.mrp, p.mrp)) || null,
    veg: !/egg|chicken|meat|fish/i.test(first(p.displayName, p.name, '')),
    imageUrl: typeof img === 'string' && img.startsWith('http') ? img : null,
    inStock: first(v.inStock, v.isInStock, p.inStock, true) !== false,
  };
}

export function createMcpProvider({ endpoint, location, getLocation = () => location, topUpQueries }) {
  // Read the pin on every call, so moving the hostel pin moves the search.
  const geoOf = () => { const l = getLocation(); return { latitude: l.lat, longitude: l.lng }; };
  const restaurantCache = new Map();

  return {
    id: 'mcp',
    label: 'Swiggy MCP (live)',

    async listRestaurants({ query = '' } = {}) {
      const data = await callTool(endpoint, 'search_restaurants', { ...geoOf(), query: query || 'food' });
      const list = (data.restaurants ?? []).map(mapRestaurant).filter((r) => r.open);
      list.forEach((r) => restaurantCache.set(r.id, r));
      return list;
    },

    async getRestaurant(id) {
      const base = restaurantCache.get(id) ?? { id, name: 'Restaurant', cuisine: '', cuisines: [], rating: 0, eta: 35, distanceKm: 0, hue: hueFor(id), emoji: '🍽️', tags: [], live: true };
      // Restaurant-scoped dish searches: its cuisines plus a protein sweep.
      const queries = [...new Set([...base.cuisines.slice(0, 2), 'paneer', 'egg'])].slice(0, 3);
      const results = await Promise.allSettled(queries.map((q) =>
        callTool(endpoint, 'search_menu', { ...geoOf(), query: q, restaurantIdOfAddedItem: id })));
      const seen = new Set();
      const menu = results.flatMap((r) => (r.status === 'fulfilled' ? r.value.items ?? [] : []))
        .map(mapDish)
        .filter((d) => d.restaurantId === id && d.inStock && !seen.has(d.id) && seen.add(d.id))
        .map((d) => ({ ...d, topup: isTopUpCandidate(d) }));
      if (!restaurantCache.has(id) && menu[0]) base.name = menu[0].restaurantName;
      return { ...base, menu };
    },

    // Exam-night kit from Instamart: a few late-night staples, top three of each.
    // The proxy adds the saved address; the browser never sees it.
    async listNightKit(queries = ['instant noodles', 'coffee', 'biscuits', 'namkeen']) {
      const imEndpoint = endpoint.replace(/\/food$/, '/im');
      const menu = [];
      let note = null;
      for (const q of queries) { // one at a time: Swiggy rate-limits bursts
        try {
          const data = await callTool(imEndpoint, 'search_products', { query: q });
          note = data.addressNote ?? note;
          menu.push(...(data.products ?? []).map(mapProduct).filter((p) => p.inStock && p.price > 0).slice(0, 3));
        } catch (err) { console.warn('[instamart]', q, err.message); }
      }
      const seen = new Set();
      return { menu: menu.filter((m) => !seen.has(m.id) && seen.add(m.id)), note };
    },

    // Live top-ups: search Swiggy near campus for small portions that fill
    // each plate group (protein, fruit, veg, milk & curd, nuts).
    async listTopUpItems() {
      const queries = Object.values(topUpQueries).flat();
      const results = await Promise.allSettled(queries.map((q) =>
        callTool(endpoint, 'search_menu', { ...geoOf(), query: q })));
      const seen = new Set();
      return results.flatMap((r) => (r.status === 'fulfilled' ? (r.value.items ?? []).slice(0, 6) : []))
        .map(mapDish)
        .filter((d) => d.inStock && isTopUpCandidate(d) && !seen.has(d.id) && seen.add(d.id))
        .map((d) => ({ ...d, topup: true }));
    },
  };
}
