// Sample dine-out places near the demo campus. Shaped like Swiggy Dineout MCP
// results (cost for two, deals with a free flag or a cover charge) but NOT live data.
import { photo } from './images.js';

const RAW = [
  {
    id: 'd-dosa', image: 'restaurant', name: 'Dosa Corner Deluxe', cuisine: 'South Indian', rating: 4.4, costForTwo: 400,
    travelMin: 10, distanceKm: 1.6, maxGroup: 16, hue: 50,
    deals: [
      { id: 'free', title: 'Table booking · free', isFree: true },
      { id: 'pack', title: 'Student group meal · prepaid', isFree: false, coverCharge: 229, desc: 'Starter, dosa or thali, filter coffee' },
    ],
  },
  {
    id: 'd-chai', image: 'cafeWindow', name: 'Chai & Chaat Terrace', cuisine: 'Cafe · Snacks', rating: 4.1, costForTwo: 350,
    travelMin: 12, distanceKm: 2.1, maxGroup: 12, hue: 30,
    deals: [
      { id: 'free', title: 'Table booking · free', isFree: true },
      { id: 'pack', title: 'Snack platter + drink · prepaid', isFree: false, coverCharge: 199, desc: '2 snacks and a drink each' },
    ],
  },
  {
    id: 'd-pizza', image: 'cafe', name: 'Slice Society', cuisine: 'Pizza · Pasta', rating: 4.0, costForTwo: 700,
    travelMin: 15, distanceKm: 2.8, maxGroup: 20, hue: 5,
    deals: [
      { id: 'free', title: 'Table booking · free', isFree: true },
      { id: 'pack', title: 'Pizza party pack · prepaid', isFree: false, coverCharge: 349, desc: 'Shared pizzas, pasta, 1 drink' },
    ],
  },
  {
    id: 'd-biryani', image: 'diningRoom', name: 'Dum Biryani House', cuisine: 'Biryani · Mughlai', rating: 4.3, costForTwo: 600,
    travelMin: 18, distanceKm: 3.4, maxGroup: 20, hue: 25,
    deals: [
      { id: 'free', title: 'Table booking · free', isFree: true },
      { id: 'pack', title: 'Biryani feast · prepaid', isFree: false, coverCharge: 399, desc: 'Biryani, kebab, raita, dessert' },
    ],
  },
  {
    id: 'd-grill', image: 'grillPlatter', name: 'Smoke & Skewers', cuisine: 'Barbecue', rating: 4.2, costForTwo: 900,
    travelMin: 25, distanceKm: 4.9, maxGroup: 12, hue: 12,
    deals: [
      { id: 'free', title: 'Table booking · free', isFree: true },
      { id: 'pack', title: 'Grill set · prepaid', isFree: false, coverCharge: 549, desc: 'Unlimited starters for 90 minutes' },
    ],
  },
];

export const PLACES = RAW.map((p) => ({ ...p, imageUrl: photo(p.image, 700) }));
