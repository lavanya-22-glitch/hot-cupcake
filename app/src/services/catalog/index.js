// Picks the catalog provider from config. If the live provider fails (proxy
// not running, signed out, Swiggy error) or returns nothing, it falls back to
// sample data and says so on the Profile screen, so a demo never breaks.
import { APP_CONFIG } from '../../config.js';
import { createMockProvider } from './mockProvider.js';
import { createMcpProvider } from './mcpProvider.js';

export function createCatalog(getLocation = () => APP_CONFIG.mcp.location) {
  const mock = createMockProvider();
  if (APP_CONFIG.catalogProvider !== 'mcp') return mock;

  const live = createMcpProvider({ ...APP_CONFIG.mcp, getLocation });
  // live: true only once Swiggy has actually answered, so screens never claim live data early.
  const catalog = { id: 'mcp', label: live.label, lastError: null, live: false };

  const withFallback = (fn, isEmpty) => async (...args) => {
    try {
      const value = await live[fn](...args);
      if (isEmpty(value)) throw new Error('no live results');
      catalog.label = live.label;
      catalog.live = true;
      return value;
    } catch (err) {
      console.warn(`[catalog] Swiggy MCP ${fn} failed, using sample data:`, err.message);
      catalog.label = 'Sample data (Swiggy MCP unreachable; is the proxy running?)';
      catalog.lastError = err.message;
      catalog.live = false;
      return mock[fn](...args);
    }
  };

  catalog.listRestaurants = withFallback('listRestaurants', (v) => !v?.length && false);
  catalog.getRestaurant = withFallback('getRestaurant', (v) => !v || !v.menu?.length);
  catalog.listTopUpItems = withFallback('listTopUpItems', (v) => !v?.length);
  // Night kit: live Instamart items, or null so the screen keeps the sample kit.
  catalog.listNightKit = async () => {
    try { const kit = await live.listNightKit(); return kit.menu.length ? kit : null; } catch { return null; }
  };
  return catalog;
}
