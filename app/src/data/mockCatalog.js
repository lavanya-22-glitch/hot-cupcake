// Mock restaurant catalog used when no live MCP connection is configured.
// Items marked topup:true are small portions sold for the mess add-on: protein,
// fruit, veg, milk & curd or nuts (plate groups come from the dish name).
// protein = grams per portion (estimate shown to users).
export const RESTAURANTS = [
  {
    id: 'r-anda', name: 'Anda Junction', cuisine: 'Eggs · Rolls', rating: 4.4, eta: 18, distanceKm: 0.8,
    priceForTwo: 150, hue: 42, emoji: '🍳', tags: ['Top-Up partner'],
    menu: [
      { id: 'anda-boiled-4', name: '4 Boiled Eggs', price: 48, veg: false, protein: 24, topup: true, desc: 'With salt & chaat masala' },
      { id: 'anda-bhurji', name: 'Egg Bhurji (no pav)', price: 60, veg: false, protein: 18, topup: true, desc: '3-egg bhurji, light oil' },
      { id: 'anda-omelette', name: 'Double Omelette', price: 45, veg: false, protein: 12, topup: true, desc: '2 eggs, onion, chilli' },
      { id: 'anda-roll', name: 'Double Egg Roll', price: 90, veg: false, protein: 16, desc: 'Paratha roll with onions' },
    ],
  },
  {
    id: 'r-paneer', name: 'Paneer Point', cuisine: 'North Indian', rating: 4.2, eta: 25, distanceKm: 1.4,
    priceForTwo: 250, hue: 140, emoji: '🧀', tags: ['Top-Up partner', 'Pure veg'],
    menu: [
      { id: 'pp-bhurji-100', name: 'Paneer Bhurji 100g', price: 70, veg: true, protein: 18, topup: true, desc: 'Just the bhurji, no roti' },
      { id: 'pp-tikka-6', name: 'Paneer Tikka (6 pcs)', price: 95, veg: true, protein: 20, topup: true, desc: 'Tandoor grilled' },
      { id: 'pp-soya-bowl', name: 'Soya Chunks Masala Bowl', price: 55, veg: true, protein: 17, topup: true, desc: 'Spicy soya, 150g' },
      { id: 'pp-sprouts', name: 'Sprouts Chaat', price: 40, veg: true, protein: 9, topup: true, desc: 'Moong + chana sprouts' },
      { id: 'pp-thali', name: 'Paneer Thali', price: 180, veg: true, protein: 22, desc: 'Paneer, dal, rice, 3 roti' },
    ],
  },
  {
    id: 'r-grill', name: 'Campus Grill House', cuisine: 'Tandoor · Kebabs', rating: 4.3, eta: 32, distanceKm: 2.6,
    priceForTwo: 350, hue: 12, emoji: '🍗', tags: ['Top-Up partner'],
    menu: [
      { id: 'cg-tikka-q', name: 'Chicken Tikka (quarter)', price: 99, veg: false, protein: 26, topup: true, desc: '6 pieces, mint chutney' },
      { id: 'cg-breast', name: 'Grilled Chicken Breast', price: 110, veg: false, protein: 30, topup: true, desc: '150g, pepper rub' },
      { id: 'cg-biryani', name: 'Chicken Biryani', price: 220, veg: false, protein: 28, desc: 'Half plate, raita' },
      { id: 'cg-rolls', name: 'Chicken Seekh Roll', price: 140, veg: false, protein: 22, desc: 'Rumali roll' },
    ],
  },
  {
    id: 'r-dairy', name: 'Gaushala Dairy Bar', cuisine: 'Dairy · Shakes', rating: 4.5, eta: 15, distanceKm: 0.6,
    priceForTwo: 120, hue: 200, emoji: '🥛', tags: ['Top-Up partner', 'Pure veg'],
    menu: [
      { id: 'gd-greek', name: 'Greek Yogurt Cup', price: 50, veg: true, protein: 10, topup: true, desc: '150g, unsweetened' },
      { id: 'gd-lassi', name: 'Protein Lassi', price: 65, veg: true, protein: 15, topup: true, desc: 'Whey-fortified, 300ml' },
      { id: 'gd-shake', name: 'Peanut Butter Shake', price: 80, veg: true, protein: 14, topup: true, desc: 'Banana + PB + milk' },
      { id: 'gd-cold-coffee', name: 'Cold Coffee', price: 70, veg: true, protein: 6, desc: 'Classic, 300ml' },
    ],
  },
  {
    id: 'r-fresh', name: 'Fresh Press Juice & Salad Bar', cuisine: 'Juices · Salads · Soups', rating: 4.3, eta: 20, distanceKm: 1.1,
    priceForTwo: 180, hue: 120, emoji: '🥗', tags: ['Top-Up partner', 'Pure veg'],
    menu: [
      { id: 'fp-fruit-bowl', name: 'Seasonal Fruit Bowl', price: 60, veg: true, protein: 1, topup: true, desc: 'Papaya, banana, apple, pomegranate · 200g' },
      { id: 'fp-juice', name: 'Cold-Pressed Orange Juice', price: 70, veg: true, protein: 1, topup: true, desc: 'Pressed fresh, no added sugar · 250ml' },
      { id: 'fp-soup', name: 'Mixed Veg Soup', price: 55, veg: true, protein: 3, topup: true, desc: 'Carrot, beans, peas · 250ml' },
      { id: 'fp-salad', name: 'Sprouts & Cucumber Salad', price: 65, veg: true, protein: 7, topup: true, desc: 'Moong sprouts, cucumber, tomato, lemon' },
      { id: 'fp-curd', name: 'Fresh Curd Cup', price: 30, veg: true, protein: 5, topup: true, desc: 'Set curd · 200g' },
      { id: 'fp-nuts', name: 'Dry Fruits Pack', price: 45, veg: true, protein: 5, topup: true, desc: 'Almonds, cashews, raisins · 30g' },
      { id: 'fp-makhana', name: 'Roasted Makhana', price: 40, veg: true, protein: 3, topup: true, desc: 'Lightly salted · 30g' },
    ],
  },
  {
    id: 'r-maggi', name: 'Midnight Maggi Co.', cuisine: 'Snacks · Chinese', rating: 4.0, eta: 28, distanceKm: 1.9,
    priceForTwo: 200, hue: 280, emoji: '🍜', tags: ['Late night'],
    menu: [
      { id: 'mm-cheese', name: 'Cheese Maggi', price: 80, veg: true, protein: 8, desc: 'Double masala, cheese' },
      { id: 'mm-egg', name: 'Egg Maggi', price: 85, veg: false, protein: 12, desc: 'With 1 egg' },
      { id: 'mm-noodles', name: 'Veg Hakka Noodles', price: 120, veg: true, protein: 6, desc: 'Full plate' },
      { id: 'mm-momos', name: 'Chicken Momos (8)', price: 110, veg: false, protein: 14, desc: 'Steamed, red chutney' },
    ],
  },
  {
    id: 'r-biryani', name: 'Hyderabad Biryani Ghar', cuisine: 'Biryani', rating: 4.1, eta: 45, distanceKm: 4.8,
    priceForTwo: 400, hue: 25, emoji: '🍛', tags: [],
    menu: [
      { id: 'hb-chicken', name: 'Chicken Dum Biryani', price: 240, veg: false, protein: 30, desc: 'Full, with salan' },
      { id: 'hb-veg', name: 'Veg Biryani', price: 180, veg: true, protein: 9, desc: 'Full, with raita' },
      { id: 'hb-egg', name: 'Egg Biryani', price: 200, veg: false, protein: 20, desc: '2 eggs' },
    ],
  },
];
