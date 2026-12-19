// Runtime configuration.
//   catalogProvider 'mcp'  → live Swiggy data through proxy/swiggy_mcp_proxy.py
//   catalogProvider 'mock' → bundled sample data (no proxy needed)
// The app falls back to sample data automatically if the proxy is not running.
export const APP_CONFIG = {
  appName: 'Campus Plans', // working name for the combined prototype
  catalogProvider: 'mcp',
  mcp: {
    endpoint: 'http://localhost:8787/mcp/food',
    // Campus location used for live search. Set this to your college's gate.
    location: { lat: 25.5357, lng: 84.8512 }, // IIT Patna, Bihta
    // Dish searches that feed the live Protein Top-Up list.
    // Kept short: each query is one Swiggy call (cached 10 min by the proxy).
    topUpQueries: ['boiled egg', 'egg bhurji', 'paneer bhurji', 'paneer tikka', 'chicken tikka', 'sprouts'],
  },
};
