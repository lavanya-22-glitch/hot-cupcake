// Mock restaurant catalog used when no live MCP connection is configured.
// Items marked topup:true are small portions sold for the mess add-on: protein,
// fruit, veg, milk & curd or nuts (plate groups come from the dish name).
// protein = grams per portion (estimate shown to users).
// Photos are stock images; see data/images.js.
import { photo } from './images.js';

const withPhotos = (list) => list.map((r) => ({
  ...r,
  imageUrl: photo(r.image, 900),
  menu: r.menu.map((i) => ({ ...i, imageUrl: i.image ? photo(i.image, 400) : undefined })),
}));

const RAW = [
  {
    id: 'r-anda', image: 'eggToast', offer: 'Items at ₹45', locality: 'Main Gate Road', name: 'Anda Junction', cuisine: 'Eggs, Rolls, Sandwiches', rating: 4.4, eta: 32, distanceKm: 0.8,
    priceForTwo: 150, hue: 42, emoji: '🍳', tags: ['Top-Up partner'],
    menu: [
      { id: 'anda-boiled-4', image: 'eggToast', name: '4 Boiled Eggs', price: 48, veg: false, protein: 24, topup: true, desc: 'With salt & chaat masala' },
      { id: 'anda-bhurji', image: 'eggAvocado', name: 'Egg Bhurji (no pav)', price: 60, veg: false, protein: 18, topup: true, desc: '3-egg bhurji, light oil' },
      { id: 'anda-omelette', image: 'breakfast', name: 'Double Omelette', price: 45, veg: false, protein: 12, topup: true, desc: '2 eggs, onion, chilli' },
      { id: 'anda-roll', image: 'sandwich', name: 'Double Egg Roll', price: 90, veg: false, protein: 16, desc: 'Paratha roll with onions' },
    ],
  },
  {
    id: 'r-paneer', image: 'paneerSizzler', offer: '20% off up to ₹50', locality: 'Library Chowk', name: 'Paneer Point', cuisine: 'North Indian, Tandoor', rating: 4.2, eta: 35, distanceKm: 1.4,
    priceForTwo: 250, hue: 140, emoji: '🧀', tags: ['Top-Up partner', 'Pure veg'],
    menu: [
      { id: 'pp-bhurji-100', image: 'paneerPan', name: 'Paneer Bhurji 100g', price: 70, veg: true, protein: 18, topup: true, desc: 'Just the bhurji, no roti' },
      { id: 'pp-tikka-6', image: 'paneerSizzler', name: 'Paneer Tikka (6 pcs)', price: 95, veg: true, protein: 20, topup: true, desc: 'Tandoor grilled' },
      { id: 'pp-soya-bowl', image: 'curryBowls', name: 'Soya Chunks Masala Bowl', price: 55, veg: true, protein: 17, topup: true, desc: 'Spicy soya, 150g' },
      { id: 'pp-sprouts', image: 'vegBowl', name: 'Sprouts Chaat', price: 40, veg: true, protein: 9, topup: true, desc: 'Moong + chana sprouts' },
      { id: 'pp-thali', image: 'thali', name: 'Paneer Thali', price: 180, veg: true, protein: 22, desc: 'Paneer, dal, rice, 3 roti' },
    ],
  },
  {
    id: 'r-grill', image: 'tandoori', offer: 'Free delivery on ₹299+', locality: 'Sector 4 Market', name: 'Tandoor Tales', cuisine: 'Tandoor, Kebabs, Biryani', rating: 4.3, eta: 38, distanceKm: 2.6,
    priceForTwo: 350, hue: 12, emoji: '🍗', tags: ['Top-Up partner'],
    menu: [
      { id: 'cg-tikka-q', image: 'tandoori', name: 'Chicken Tikka (quarter)', price: 99, veg: false, protein: 26, topup: true, desc: '6 pieces, mint chutney' },
      { id: 'cg-breast', image: 'grillPlatter', name: 'Grilled Chicken Breast', price: 110, veg: false, protein: 30, topup: true, desc: '150g, pepper rub' },
      { id: 'cg-biryani', image: 'chickenBiryani', name: 'Chicken Biryani', price: 220, veg: false, protein: 28, desc: 'Half plate, raita' },
      { id: 'cg-rolls', image: 'seekh', name: 'Chicken Seekh Roll', price: 140, veg: false, protein: 22, desc: 'Rumali roll' },
    ],
  },
  {
    id: 'r-dairy', image: 'smoothie', offer: 'Buy 1 get 1 on shakes', locality: 'Main Gate Road', name: 'Gaushala Dairy Bar', cuisine: 'Shakes, Lassi, Desserts', rating: 4.5, eta: 30, distanceKm: 0.6,
    priceForTwo: 120, hue: 200, emoji: '🥛', tags: ['Top-Up partner', 'Pure veg'],
    menu: [
      { id: 'gd-greek', image: 'smoothie', name: 'Greek Yogurt Cup', price: 50, veg: true, protein: 10, topup: true, desc: '150g, unsweetened' },
      { id: 'gd-lassi', image: 'smoothie', name: 'Protein Lassi', price: 65, veg: true, protein: 15, topup: true, desc: 'Whey-fortified, 300ml' },
      { id: 'gd-shake', image: 'chocShake', name: 'Peanut Butter Shake', price: 80, veg: true, protein: 14, topup: true, desc: 'Banana + PB + milk' },
      { id: 'gd-cold-coffee', image: 'oreoShake', name: 'Cold Coffee', price: 70, veg: true, protein: 6, desc: 'Classic, 300ml' },
    ],
  },
  {
    id: 'r-fresh', image: 'saladBowl', offer: 'Fruit bowls at ₹60', locality: 'Library Chowk', name: 'Fresh Press Juice & Salad Bar', cuisine: 'Juices, Salads, Soups', rating: 4.3, eta: 20, distanceKm: 1.1,
    priceForTwo: 180, hue: 120, emoji: '🥗', tags: ['Top-Up partner', 'Pure veg'],
    menu: [
      { id: 'fp-fruit-bowl', image: 'saladBowl', name: 'Seasonal Fruit Bowl', price: 60, veg: true, protein: 1, topup: true, desc: 'Papaya, banana, apple, pomegranate · 200g' },
      { id: 'fp-juice', image: 'smoothie', name: 'Cold-Pressed Orange Juice', price: 70, veg: true, protein: 1, topup: true, desc: 'Pressed fresh, no added sugar · 250ml' },
      { id: 'fp-soup', image: 'curryBowls', name: 'Mixed Veg Soup', price: 55, veg: true, protein: 3, topup: true, desc: 'Carrot, beans, peas · 250ml' },
      { id: 'fp-salad', image: 'vegBowl', name: 'Sprouts & Cucumber Salad', price: 65, veg: true, protein: 7, topup: true, desc: 'Moong sprouts, cucumber, tomato, lemon' },
      { id: 'fp-curd', image: 'smoothie', name: 'Fresh Curd Cup', price: 30, veg: true, protein: 5, topup: true, desc: 'Set curd · 200g' },
      { id: 'fp-nuts', image: 'vegBowl', name: 'Dry Fruits Pack', price: 45, veg: true, protein: 5, topup: true, desc: 'Almonds, cashews, raisins · 30g' },
      { id: 'fp-makhana', image: 'vegBowl', name: 'Roasted Makhana', price: 40, veg: true, protein: 3, topup: true, desc: 'Lightly salted · 30g' },
    ],
  },
  {
    id: 'r-maggi', image: 'ramen', offer: 'Open till 2 AM', locality: 'Hostel Lane', name: 'Midnight Maggi Co.', cuisine: 'Noodles, Chinese, Snacks', rating: 4.0, eta: 36, distanceKm: 1.9,
    priceForTwo: 200, hue: 280, emoji: '🍜', tags: ['Late night'],
    menu: [
      { id: 'mm-cheese', image: 'ramen', name: 'Cheese Maggi', price: 80, veg: true, protein: 8, desc: 'Double masala, cheese' },
      { id: 'mm-egg', image: 'ramen', name: 'Egg Maggi', price: 85, veg: false, protein: 12, desc: 'With 1 egg' },
      { id: 'mm-noodles', image: 'friedRice', name: 'Veg Hakka Noodles', price: 120, veg: true, protein: 6, desc: 'Full plate' },
      { id: 'mm-momos', image: 'pho', name: 'Chicken Momos (8)', price: 110, veg: false, protein: 14, desc: 'Steamed, red chutney' },
    ],
  },
  {
    id: 'r-biryani', image: 'biryaniPlate', offer: '₹100 off above ₹449', locality: 'Old Town', name: 'Hyderabad Biryani Ghar', cuisine: 'Biryani, Hyderabadi', rating: 4.1, eta: 45, distanceKm: 4.8,
    priceForTwo: 400, hue: 25, emoji: '🍛', tags: [],
    menu: [
      { id: 'hb-chicken', image: 'chickenBiryani', name: 'Chicken Dum Biryani', price: 240, veg: false, protein: 30, desc: 'Full, with salan' },
      { id: 'hb-veg', image: 'biryaniHandi', name: 'Veg Biryani', price: 180, veg: true, protein: 9, desc: 'Full, with raita' },
      { id: 'hb-egg', image: 'biryaniPlate', name: 'Egg Biryani', price: 200, veg: false, protein: 20, desc: '2 eggs' },
    ],
  },
  {
    id: 'r-dosa', image: 'dosa', offer: 'Items at ₹79', locality: 'Library Chowk', name: 'Dosa Plaza Express', cuisine: 'South Indian, Dosa, Idli', rating: 4.5, eta: 34, distanceKm: 1.1,
    priceForTwo: 200, hue: 48, emoji: '', tags: ['Pure veg'],
    menu: [
      { id: 'dp-masala', image: 'dosa', name: 'Masala Dosa', price: 89, veg: true, desc: 'Crisp, potato masala, sambar, two chutneys' },
      { id: 'dp-idli', image: 'idli', name: 'Idli Vada Combo', price: 79, veg: true, desc: '2 idli, 1 vada, sambar' },
      { id: 'dp-paper', image: 'dosa', name: 'Paper Dosa', price: 99, veg: true, desc: 'Extra thin, 24 inch' },
      { id: 'dp-thali', image: 'papadThali', name: 'Mini South Meal', price: 129, veg: true, desc: 'Rice, sambar, rasam, poriyal, curd' },
    ],
  },
  {
    id: 'r-burger', image: 'burger', offer: 'Flat ₹60 off', locality: 'Sector 4 Market', name: 'The Burger Barn', cuisine: 'Burgers, Fries, Shakes', rating: 4.2, eta: 34, distanceKm: 1.7,
    priceForTwo: 300, hue: 22, emoji: '', tags: [],
    menu: [
      { id: 'bb-classic', image: 'burger2', name: 'Classic Cheeseburger', price: 149, veg: false, desc: 'Double patty, cheddar, house sauce' },
      { id: 'bb-crunch', image: 'burger4', name: 'Crispy Veg Burger', price: 119, veg: true, desc: 'Aloo tikki, slaw, mint mayo' },
      { id: 'bb-combo', image: 'burger3', name: 'Burger and Fries Combo', price: 219, veg: false, desc: 'Any burger, fries, soft drink' },
      { id: 'bb-shake', image: 'chocShake', name: 'Chocolate Shake', price: 129, veg: true, desc: 'Thick, 350 ml' },
    ],
  },
  {
    id: 'r-pizza', image: 'pizza3', offer: '2 pizzas at ₹299', locality: 'Old Town', name: 'Slice Society', cuisine: 'Pizza, Pasta, Garlic Bread', rating: 4.1, eta: 38, distanceKm: 2.8,
    priceForTwo: 450, hue: 8, emoji: '', tags: [],
    menu: [
      { id: 'ss-margherita', image: 'pizza2', name: 'Margherita', price: 199, veg: true, desc: '8 inch, fresh mozzarella, basil' },
      { id: 'ss-farm', image: 'pizza', name: 'Farmhouse', price: 289, veg: true, desc: 'Peppers, olives, onion, corn' },
      { id: 'ss-pepperoni', image: 'pizza3', name: 'Pepperoni Feast', price: 329, veg: false, desc: 'Double pepperoni' },
      { id: 'ss-pasta', image: 'paneerSizzler', name: 'Creamy Alfredo Pasta', price: 229, veg: true, desc: 'Penne, white sauce, herbs' },
    ],
  },
  {
    id: 'r-bakery', image: 'chocCake', offer: 'Free brownie on ₹249+', locality: 'Main Gate Road', name: 'Sweet Tooth Bakery', cuisine: 'Cakes, Desserts, Shakes', rating: 4.6, eta: 32, distanceKm: 0.9,
    priceForTwo: 250, hue: 330, emoji: '', tags: ['Pure veg'],
    menu: [
      { id: 'st-choc', image: 'chocCake', name: 'Chocolate Truffle Cake (500 g)', price: 449, veg: true, desc: 'Eggless, serves 4 to 5' },
      { id: 'st-berry', image: 'berryCake', name: 'Berry Cheesecake Slice', price: 129, veg: true, desc: 'Baked, raspberry compote' },
      { id: 'st-donut', image: 'donut', name: 'Donut Box (6)', price: 299, veg: true, desc: 'Assorted glazes' },
      { id: 'st-pancake', image: 'pancakes', name: 'Pancake Stack', price: 159, veg: true, desc: 'Maple syrup, butter' },
    ],
  },
  {
    id: 'r-thali', image: 'papadThali', offer: 'Thali at ₹149', locality: 'Hostel Lane', name: 'The Thali Co.', cuisine: 'Thali, North Indian, Home style', rating: 4.3, eta: 36, distanceKm: 1.3,
    priceForTwo: 280, hue: 35, emoji: '', tags: ['Pure veg'],
    menu: [
      { id: 'tc-veg', image: 'papadThali', name: 'Veg Thali', price: 149, veg: true, desc: '2 sabzi, dal, rice, 4 roti, sweet' },
      { id: 'tc-paneer', image: 'thali', name: 'Paneer Special Thali', price: 189, veg: true, desc: 'Paneer, dal makhani, rice, naan' },
      { id: 'tc-curry', image: 'curryBowls', name: 'Dal Makhani Bowl', price: 119, veg: true, desc: 'Slow cooked, with 2 phulka' },
      { id: 'tc-pav', image: 'pavBhaji', name: 'Pav Bhaji', price: 109, veg: true, desc: 'Butter pav, masala bhaji' },
    ],
  },
  {
    id: 'r-wok', image: 'friedRice', offer: '15% off up to ₹75', locality: 'Sector 4 Market', name: 'Wok and Roll', cuisine: 'Chinese, Noodles, Momos', rating: 4.0, eta: 36, distanceKm: 2.0,
    priceForTwo: 320, hue: 355, emoji: '', tags: ['Late night'],
    menu: [
      { id: 'wr-rice', image: 'friedRice', name: 'Schezwan Fried Rice', price: 139, veg: true, desc: 'Full plate, spicy' },
      { id: 'wr-ramen', image: 'ramen', name: 'Chicken Ramen Bowl', price: 189, veg: false, desc: 'Egg, greens, chilli oil' },
      { id: 'wr-momo', image: 'pho', name: 'Chicken Momos (8)', price: 119, veg: false, desc: 'Steamed, red chutney' },
      { id: 'wr-manch', image: 'orangeCurry', name: 'Veg Manchurian', price: 149, veg: true, desc: 'Dry or gravy' },
    ],
  },
];

export const RESTAURANTS = withPhotos(RAW);
