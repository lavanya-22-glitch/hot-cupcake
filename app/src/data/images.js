// Stock photography, hot-linked from Unsplash (free to use under the Unsplash licence).
// Each key names what the photo shows. If a photo fails to load the UI falls back
// to a colour block, so the app still works offline.
const PHOTOS = {
  // dishes
  eggToast: '1525351484163-7529414344d8',
  eggAvocado: '1482049016688-2d3e1b311543',
  breakfast: '1493770348161-369560ae357d',
  sandwich: '1509722747041-616f39b57569',
  paneerSizzler: '1567188040759-fb8a883dc6d8',
  paneerPan: '1604908176997-125f25cc6f3d',
  curryBowls: '1585937421612-70a008356fbe',
  vegBowl: '1512621776951-a57141f2eefd',
  thali: '1567337710282-00832b415979',
  papadThali: '1546833999-b9f581a1996d',
  tandoori: '1617692855027-33b14f061079',
  grillPlatter: '1555939594-58d7cb561ad1',
  seekh: '1599487488170-d11ec9c172f0',
  chickenBiryani: '1631515243349-e0cb75fb8d3a',
  biryaniPlate: '1589302168068-964664d93dc0',
  biryaniHandi: '1563379091339-03b21ab4a4f8',
  smoothie: '1579954115545-a95591f28bfc',
  chocShake: '1553787499-6f9133860278',
  oreoShake: '1572490122747-3968b75cc699',
  ramen: '1569718212165-3a8278d5f624',
  friedRice: '1596560548464-f010549b84d7',
  pho: '1582878826629-29b7ad1cdc43',
  dosa: '1668236543090-82eba5ee5976',
  idli: '1630383249896-424e482df921',
  samosa: '1601050690597-df0568f70950',
  pavBhaji: '1606491956689-2ea866880c84',
  butterChicken: '1631452180519-c014fe946bc7',
  orangeCurry: '1603894584373-5ac82b2ae398',
  curryNaan: '1565557623262-b51c2513a641',
  friedChicken: '1626082927389-6cd097cdc6ec',
  burger: '1568901346375-23c9450c58cd',
  burger2: '1571091718767-18b5b1457add',
  burger3: '1550547660-d9450f859349',
  burger4: '1551782450-a2132b4ba21d',
  pizza: '1565299624946-b28f40a0ae38',
  pizza2: '1513104890138-7c749659a591',
  pizza3: '1574071318508-1cdbab80d002',
  pancakes: '1567620905732-2d1ec7ab7445',
  donut: '1551024601-bec78aea704b',
  chocCake: '1578985545062-69928b1d9587',
  berryCake: '1565958011703-44f9829ba187',
  saladBowl: '1546069901-ba9599a7e63c',
  steakFries: '1600891964092-4316c288032e',
  // healthy top-ups (each photo shows the dish it is used for)
  fruitBowl: '1760881592698-abbf44a47872',
  orangeJuice: '1613478223719-2ab802602423',
  vegSoup: '1741796105489-33ea406ac1b7',
  sprouts: '1577110563838-e408b455c91d',
  curd: '1571212515416-fef01fc43637',
  dryFruits: '1543158181-1274e5362710',
  makhana: '1710421576768-ff985fa63b60',
  // places and moments
  cafe: '1521017432531-fbd92d768814',
  cafeWindow: '1445116572660-236099ec97a0',
  diningRoom: '1517248135467-4c7edcad34c4',
  restaurant: '1555396273-367ea4eb4db5',
  fineDining: '1414235077428-338989a2e8c0',
  friendsDinner: '1528605248644-14dd04022da1',
  crowd: '1517457373958-b7bdd4587205',
  toast: '1519671482749-fd09be7ccebf',
  balloons: '1530103862676-de8c9debad1d',
  partyCake: '1464349095431-e9a21285b5f3',
  confetti: '1513151233558-d860c5398176',
  delivery: '1526367790999-0150786686a2',
  books: '1456513080510-7bf3a84b82f8',
  lecture: '1519452575417-564c1401ecc0',
  notes: '1517842645767-c639042777db',
};

export const photo = (key, w = 600, q = 70) => {
  const id = PHOTOS[key];
  return id ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=${q}` : '';
};

// <img> that removes itself if the network or the photo fails, revealing the colour block behind it.
export function photoEl(key, { w = 600, alt = '', cls = '', lazy = true } = {}) {
  const img = document.createElement('img');
  img.src = photo(key, w);
  img.alt = alt;
  img.loading = lazy ? 'lazy' : 'eager';
  img.decoding = 'async';
  if (cls) img.className = cls;
  img.addEventListener('error', () => img.remove());
  return img;
}
