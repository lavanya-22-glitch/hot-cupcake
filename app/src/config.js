// Runtime configuration.
//   catalogProvider 'mcp'  → live Swiggy data through proxy/swiggy_mcp_proxy.py
//   catalogProvider 'mock' → bundled sample data (no proxy needed)
// The app falls back to sample data automatically if the proxy is not running.
export const APP_CONFIG = {
  appName: 'Saath', // working name for the combined prototype
  catalogProvider: 'mcp',
  mcp: {
    endpoint: 'http://localhost:8787/mcp/food',
    // Campus location used for live search. Set this to your college's gate.
    location: { lat: 25.5357, lng: 84.8512 }, // IIT Patna, Bihta
    // Dish searches that feed the live Mess Top-Up list, per plate group.
    // Kept short: each query is one Swiggy call (cached 10 min by the proxy).
    topUpQueries: {
      // 8 searches in all; Swiggy rate-limits bursts, so add with care.
      protein: ['boiled egg', 'paneer tikka', 'sprouts'],
      fruit: ['fruit bowl', 'fresh juice'],
      veg: ['veg soup'],
      dairy: ['lassi'],
      nuts: ['dry fruits'],
    },
  },
};
