// "My hostel": the student pins their hostel on a map (or uses their current
// location), sets their own curfew and mess timings. The pin drives live
// Swiggy search; the timings drive top-up nudges, batch drops and curfew alerts.
import { h } from '../dom.js';
import { topBar, section } from '../components.js';
import { icon } from '../icons.js';
import { actions } from '../../state.js';
import { MEAL_LABELS, formatClock } from '../../domain/time.js';
import { HOSTELS, GATES, hostelById, hostelLabel } from '../../data/iitpatna.js';

// Leaflet + OpenStreetMap tiles, loaded only when this screen first opens.
const LEAFLET = 'https://unpkg.com/leaflet@1.9.4/dist/';
let leafletReady = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  leafletReady ??= new Promise((resolve, reject) => {
    document.head.append(h('link', { rel: 'stylesheet', href: `${LEAFLET}leaflet.css`, crossorigin: '' }));
    const script = h('script', { src: `${LEAFLET}leaflet.js`, crossorigin: '' });
    script.onload = () => resolve(window.L);
    script.onerror = () => { leafletReady = null; reject(new Error('Leaflet failed to load')); };
    document.head.append(script);
  });
  return leafletReady;
}

// The map's DOM node and Leaflet instance survive re-renders of this screen.
let mapEl = null;
let map = null;
let marker = null;

const commitPin = ({ lat, lng }, label = 'Pinned on map') =>
  actions.updateHostel({ lat: +lat.toFixed(6), lng: +lng.toFixed(6), locationLabel: label });

function mapView(hostel) {
  if (!mapEl) {
    mapEl = h('div', { class: 'map', role: 'application', 'aria-label': 'Map: tap or drag the pin to your hostel gate' },
      h('div', { class: 'map-loading' }, 'Loading map…'));
    loadLeaflet().then((L) => {
      mapEl.replaceChildren();
      map = L.map(mapEl, { zoomControl: true }).setView([hostel.lat, hostel.lng], 16);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, attribution: '© OpenStreetMap contributors',
      }).addTo(map);
      marker = L.marker([hostel.lat, hostel.lng], { draggable: true, title: 'Your hostel' }).addTo(map);
      marker.on('dragend', () => commitPin(marker.getLatLng()));
      map.on('click', (e) => { marker.setLatLng(e.latlng); commitPin(e.latlng); });
    }).catch(() => {
      mapEl.replaceChildren(h('div', { class: 'map-loading' }, 'Map could not load (offline?). Use your current location or type coordinates below.'));
    });
  } else if (map) {
    requestAnimationFrame(() => map.invalidateSize());
  }
  return mapEl;
}

function moveMapTo(lat, lng) {
  if (map && marker) { marker.setLatLng([lat, lng]); map.setView([lat, lng], 16); }
}

function useMyLocation(statusEl) {
  if (!('geolocation' in navigator)) { statusEl.textContent = 'This browser can\'t share location.'; return; }
  statusEl.textContent = 'Finding you…';
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      moveMapTo(coords.latitude, coords.longitude);
      commitPin({ lat: coords.latitude, lng: coords.longitude }, 'My current location');
    },
    (err) => { statusEl.textContent = err.code === 1 ? 'Location permission was denied. Drop the pin on the map instead.' : 'Couldn\'t get your location. Drop the pin on the map instead.'; },
    { enableHighAccuracy: true, timeout: 10_000 },
  );
}

export function renderHostel(ctx) {
  const hostel = ctx.state.profile.hostel;
  const status = h('p', { class: 'hint', 'aria-live': 'polite' });
  const field = (label, input, hint) => h('label', { class: 'field' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
  const timeInput = (value, onchange, label) => h('input', { type: 'time', value, 'aria-label': label, onchange: (e) => e.target.value && onchange(e.target.value) });

  return h('div', { class: 'screen hostel fade-in' },
    topBar({ title: 'My hostel', back: true }),

    section('Institute and hostel',
      field('Institute', h('input', {
        value: hostel.institute ?? '', maxlength: 60, placeholder: 'e.g. IIT Patna',
        onchange: (e) => actions.updateHostel({ institute: e.target.value.trim() || 'IIT Patna' }),
      })),
      h('div', { class: 'two' },
        field('Hostel', h('select', { onchange: (e) => {
          const hh = hostelById(e.target.value);
          actions.updateHostel({ hostelKey: hh.id, block: hh.blocks[0] ?? null, name: hostelLabel(hh.id, hh.blocks[0] ?? null) });
        } }, HOSTELS.map((x) => h('option', { value: x.id, selected: x.id === (hostel.hostelKey ?? 'cv-raman') }, x.name)))),
        hostelById(hostel.hostelKey).blocks.length
          ? field('Block', h('select', { onchange: (e) => actions.updateHostel({ block: e.target.value, name: hostelLabel(hostel.hostelKey, e.target.value) }) },
            hostelById(hostel.hostelKey).blocks.map((bl) => h('option', { value: bl, selected: bl === hostel.block }, `Block ${bl}`))))
          : null),
      field('Campus gate for deliveries', h('select', { onchange: (e) => actions.updateHostel({ gate: e.target.value }) },
        GATES.map((g) => h('option', { value: g, selected: g === (hostel.gate ?? 'Gate 1') }, g))),
        'Riders come in through this gate and stop outside your hostel. Students at the same gate share a batch.')),

    section('Delivery location',
      h('p', { class: 'hint' }, 'Drop the pin on your hostel gate. Restaurants, delivery times and top-ups come from Swiggy for this spot.'),
      mapView(hostel),
      h('div', { class: 'row-gap wrap' },
        h('button', { class: 'btn small primary', onclick: () => useMyLocation(status) }, icon('pin', 14), 'Use my current location')),
      status,
      h('div', { class: 'coords' },
        h('label', {}, 'Lat', h('input', { type: 'number', step: '0.0001', value: hostel.lat,
          onchange: (e) => { const lat = Number(e.target.value); if (Math.abs(lat) <= 90) { moveMapTo(lat, hostel.lng); commitPin({ lat, lng: hostel.lng }, 'Typed coordinates'); } } })),
        h('label', {}, 'Lng', h('input', { type: 'number', step: '0.0001', value: hostel.lng,
          onchange: (e) => { const lng = Number(e.target.value); if (Math.abs(lng) <= 180) { moveMapTo(hostel.lat, lng); commitPin({ lat: hostel.lat, lng }, 'Typed coordinates'); } } }))),
      h('p', { class: 'hint' }, `${hostel.locationLabel ?? 'Pinned'} · ${hostel.lat.toFixed(4)}, ${hostel.lng.toFixed(4)}`)),

    section('Gate closing time',
      h('p', { class: 'hint' }, 'At IIT Patna, riders can deliver up to outside your hostel until 10 PM. After that the campus gates are closed: students cannot go out and nobody from outside can come in. Most hostels have no separate curfew.'),
      h('label', { class: 'field' },
        h('span', {}, 'Campus gates close for riders and exits'),
        h('input', { type: 'checkbox', checked: Boolean(hostel.curfew),
          onchange: (e) => actions.updateHostel({ curfew: e.target.checked ? (hostel.lastCurfew ?? '20:00') : null, lastCurfew: hostel.curfew ?? hostel.lastCurfew }) })),
      hostel.curfew
        ? field('Gates close at', timeInput(hostel.curfew, (t) => actions.updateHostel({ curfew: t }), 'Curfew time'),
          `We'll warn you before the last safe order time and flag restaurants that can't make it by ${formatClock(hostel.curfew)}.`)
        : h('p', { class: 'hint' }, 'Switched off: gate-closing alerts and filters are turned off.')),

    section('Mess timings',
      h('p', { class: 'hint' }, 'Batch orders land just before these times, so food is there when the mess opens.'),
      h('div', { class: 'meal-times' },
        Object.keys(MEAL_LABELS).map((meal) => field(MEAL_LABELS[meal],
          timeInput(hostel.mealTimes[meal], (t) => actions.setMealTime(meal, t), `${MEAL_LABELS[meal]} time`))))));
}
