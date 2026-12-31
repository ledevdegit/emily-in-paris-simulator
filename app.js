import { places, stations, metroLines } from './data.js';
import { findWalkingRoute, findMetroRoute, getPlace, getStation, getLine, getLinesAtStation } from './routing.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const map = document.querySelector('#map');
const baseLayer = document.querySelector('#base-layer');
const linesLayer = document.querySelector('#lines-layer');
const locationsLayer = document.querySelector('#locations-layer');
const routeLayer = document.querySelector('#route-layer');
const travelerLayer = document.querySelector('#traveler-layer');
const originSelect = document.querySelector('#origin');
const destinationSelect = document.querySelector('#destination');
const calculateButton = document.querySelector('#calculate');
const liteCheckbox = document.querySelector('#lite');
const itinerary = document.querySelector('#itinerary');
const status = document.querySelector('#status');
const mapTitle = document.querySelector('#map-title');
const mapMode = document.querySelector('#map-mode');
const modeButtons = [...document.querySelectorAll('[data-mode]')];

const state = {
  mode: 'walk',
  lite: true,
  route: null,
  animationFrame: null,
  selections: {
    walk: { origin: 'chatelet', destination: 'tour-eiffel' },
    metro: { origin: 'chatelet', destination: 'bastille' }
  }
};

const majorStations = new Set([
  'la-defense', 'charles-de-gaulle-etoile', 'champs-elysees-clemenceau', 'concord',
  'palais-royal', 'louvre-rivoli', 'chatelet', 'hotel-de-ville', 'bastille', 'nation',
  'trocadero', 'gare-du-nord', 'republique', 'montparnasse-bienvenue', 'gare-de-lyon',
  'gare-d-austerlitz', 'odeon', 'opera', 'place-d-italie', 'jussieu', 'bibliotheque-francois-mitterrand'
]);

function svgElement(tag, attributes = {}, text = '') {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  if (text) element.textContent = text;
  return element;
}

function htmlElement(tag, className = '', text = '') {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function pointFor(id) {
  if (state.mode === 'walk') return getPlace(id);
  return getStation(id);
}

function pointsFor(ids) {
  return ids.map(pointFor).filter(Boolean).map((point) => `${point.x},${point.y}`).join(' ');
}

function renderBase() {
  baseLayer.replaceChildren();
  baseLayer.append(
    svgElement('rect', { x: 0, y: 0, width: 1000, height: 700, rx: 24, class: 'map-background' }),
    svgElement('path', { d: 'M-20 480 C170 390 280 470 420 390 S700 290 1020 410', class: 'seine' }),
    svgElement('path', { d: 'M-20 500 C170 410 280 490 420 410 S700 310 1020 430', class: 'seine-bank' }),
    svgElement('circle', { cx: 500, cy: 95, r: 72, class: 'park' }),
    svgElement('circle', { cx: 820, cy: 110, r: 58, class: 'park' }),
    svgElement('rect', { x: 430, y: 250, width: 90, height: 48, rx: 12, class: 'park' }),
    svgElement('text', { x: 710, y: 405, class: 'river-label' }, 'LA SEINE'),
    svgElement('text', { x: 460, y: 82, class: 'district-label' }, 'MONTMARTRE'),
    svgElement('text', { x: 300, y: 585, class: 'district-label' }, 'MONTPARNASSE')
  );

  const streets = [
    'M80 180 L900 520', 'M120 570 L850 100', 'M100 260 L900 260',
    'M180 80 L180 630', 'M350 60 L350 650', 'M525 40 L525 650',
    'M700 60 L700 640', 'M850 100 L850 600', 'M70 410 L930 410',
    'M250 200 L750 550', 'M250 550 L750 200'
  ];
  for (const d of streets) baseLayer.append(svgElement('path', { d, class: 'street' }));
}

function renderLines() {
  linesLayer.replaceChildren();
  if (state.mode !== 'metro') return;

  for (const line of metroLines) {
    const validStations = line.stations.map((id) => stations[id]).filter(Boolean);
    if (validStations.length < 2) continue;
    const points = validStations.map((station) => `${station.x},${station.y}`).join(' ');
    linesLayer.append(svgElement('polyline', {
      points,
      stroke: line.color,
      class: 'metro-line',
      'data-line': line.id
    }));
  }
}

function selectLocation(id) {
  state.selections[state.mode].destination = id;
  destinationSelect.value = id;
  clearRoute();
  renderMap();
  renderItineraryPlaceholder();
  status.textContent = `${pointFor(id)?.name ?? 'Lieu'} sélectionné comme destination.`;
}

function renderLocations() {
  locationsLayer.replaceChildren();
  const selection = state.selections[state.mode];

  if (state.mode === 'walk') {
    for (const place of places) {
      const group = svgElement('g', {
        class: `place-marker${selection.origin === place.id || selection.destination === place.id ? ' selected' : ''}`,
        transform: `translate(${place.x} ${place.y})`,
        tabindex: '0',
        role: 'button',
        'aria-label': `Choisir ${place.name} comme destination`,
        'data-place-id': place.id
      });
      group.append(
        svgElement('circle', { r: 10, class: 'place-dot' }),
        svgElement('text', { x: 15, y: 5, class: 'place-label' }, place.name),
        svgElement('title', {}, place.description)
      );
      group.addEventListener('click', () => selectLocation(place.id));
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          selectLocation(place.id);
        }
      });
      locationsLayer.append(group);
    }
    return;
  }

  for (const [id, station] of Object.entries(stations)) {
    const lines = getLinesAtStation(id);
    const group = svgElement('g', {
      class: `station-marker${selection.origin === id || selection.destination === id ? ' selected' : ''}${majorStations.has(id) ? ' major' : ''}`,
      transform: `translate(${station.x} ${station.y})`,
      tabindex: '0',
      role: 'button',
      'aria-label': `Choisir ${station.name} comme destination`,
      'data-station-id': id
    });
    group.append(
      svgElement('circle', { r: majorStations.has(id) ? 7 : 4, class: 'station-dot' }),
      svgElement('title', {}, `${station.name} — lignes ${lines.map((line) => line.id).join(', ')}`)
    );
    if (majorStations.has(id)) {
      group.append(svgElement('text', { x: 11, y: 4, class: 'station-label' }, station.name));
    }
    group.addEventListener('click', () => selectLocation(id));
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectLocation(id);
      }
    });
    locationsLayer.append(group);
  }
}

function renderRoute() {
  routeLayer.replaceChildren();
  if (!state.route) return;

  if (state.route.type === 'walk') {
    routeLayer.append(svgElement('polyline', {
      points: pointsFor(state.route.placeIds),
      class: 'route-line walking-route'
    }));
    return;
  }

  for (const segment of state.route.segments) {
    const line = getLine(segment.line);
    routeLayer.append(svgElement('polyline', {
      points: pointsFor(segment.stationIds),
      stroke: line?.color ?? '#333',
      class: 'route-line metro-route'
    }));
  }
}

function setTraveler(point, label = 'Vous') {
  travelerLayer.replaceChildren();
  if (!point) return;
  const group = svgElement('g', { transform: `translate(${point.x} ${point.y})`, class: 'traveler' });
  group.append(
    svgElement('circle', { r: 14, class: 'traveler-halo' }),
    svgElement('circle', { r: 8, class: 'traveler-dot' }),
    svgElement('text', { x: 18, y: -14, class: 'traveler-label' }, label)
  );
  travelerLayer.append(group);
}

function renderMap() {
  renderLines();
  renderLocations();
  renderRoute();
  if (!state.route) setTraveler(pointFor(state.selections[state.mode].origin));
}

function renderItineraryPlaceholder() {
  itinerary.replaceChildren();
  const title = htmlElement('h3', '', state.mode === 'walk' ? 'Préparez votre balade' : 'Préparez votre trajet');
  const text = htmlElement('p', '', state.mode === 'walk'
    ? 'Choisissez un point de départ et une destination, puis lancez le calcul.'
    : 'Choisissez deux stations. Le calculateur indiquera les lignes et les correspondances.');
  itinerary.append(title, text);
}

function formatMinutes(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return remaining ? `${hours} h ${String(remaining).padStart(2, '0')}` : `${hours} h`;
}

function renderItinerary() {
  itinerary.replaceChildren();
  if (!state.route) {
    renderItineraryPlaceholder();
    return;
  }

  if (state.route.type === 'walk') {
    itinerary.append(
      htmlElement('p', 'eyebrow', 'ITINÉRAIRE À PIED'),
      htmlElement('h3', '', `${state.route.distance.toFixed(1).replace('.', ',')} km · ${formatMinutes(state.route.minutes)}`),
      htmlElement('p', '', 'Durée indicative à 4,5 km/h. Suivez la ligne pointillée sur la carte.')
    );
    const list = htmlElement('ol', 'route-steps');
    for (const id of state.route.placeIds) {
      const place = getPlace(id);
      if (place) list.append(htmlElement('li', '', place.name));
    }
    itinerary.append(list);
    return;
  }

  itinerary.append(
    htmlElement('p', 'eyebrow', 'ITINÉRAIRE EN MÉTRO'),
    htmlElement('h3', '', `${formatMinutes(state.route.minutes)} · ${state.route.transfers} correspondance${state.route.transfers > 1 ? 's' : ''}`),
    htmlElement('p', '', 'Temps indicatifs, correspondances comprises.')
  );

  if (!state.route.segments.length) {
    itinerary.append(htmlElement('p', '', 'Vous êtes déjà à la station de destination.'));
    return;
  }

  const list = htmlElement('ol', 'route-steps metro-steps');
  for (const segment of state.route.segments) {
    const line = getLine(segment.line);
    const from = getStation(segment.fromStation);
    const to = getStation(segment.toStation);
    const item = htmlElement('li');
    const badge = htmlElement('span', 'line-badge', `Ligne ${segment.line}`);
    if (line) badge.style.backgroundColor = line.color;
    item.append(
      badge,
      htmlElement('span', '', `${from?.name ?? segment.fromStation} → ${to?.name ?? segment.toStation}`),
      htmlElement('small', '', formatMinutes(segment.minutes))
    );
    list.append(item);
  }
  itinerary.append(list);
}

function clearRoute() {
  if (state.animationFrame) cancelAnimationFrame(state.animationFrame);
  state.animationFrame = null;
  state.route = null;
  routeLayer.replaceChildren();
  travelerLayer.replaceChildren();
}

function pointAlongPolyline(points, progress) {
  if (points.length === 1) return points[0];
  const lengths = [];
  let total = 0;
  for (let index = 0; index < points.length - 1; index += 1) {
    const length = Math.hypot(points[index + 1].x - points[index].x, points[index + 1].y - points[index].y);
    lengths.push(length);
    total += length;
  }
  let target = total * progress;
  for (let index = 0; index < lengths.length; index += 1) {
    if (target <= lengths[index] || index === lengths.length - 1) {
      const ratio = lengths[index] ? Math.min(1, target / lengths[index]) : 1;
      return {
        x: points[index].x + (points[index + 1].x - points[index].x) * ratio,
        y: points[index].y + (points[index + 1].y - points[index].y) * ratio
      };
    }
    target -= lengths[index];
  }
  return points.at(-1);
}

function animateRoute() {
  if (!state.route) return;
  const ids = state.route.type === 'walk' ? state.route.placeIds : state.route.stationIds;
  const points = ids.map(pointFor).filter(Boolean);
  if (!points.length) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (state.lite || reducedMotion || points.length === 1) {
    setTraveler(points.at(-1));
    return;
  }

  setTraveler(points[0]);
  const start = performance.now();
  const duration = 1400;
  const frame = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    setTraveler(pointAlongPolyline(points, progress));
    if (progress < 1) state.animationFrame = requestAnimationFrame(frame);
  };
  state.animationFrame = requestAnimationFrame(frame);
}

function calculateRoute() {
  clearRoute();
  const selection = state.selections[state.mode];
  const route = state.mode === 'walk'
    ? findWalkingRoute(selection.origin, selection.destination)
    : findMetroRoute(selection.origin, selection.destination);

  if (!route) {
    renderItineraryPlaceholder();
    status.textContent = 'Aucun trajet trouvé avec les stations sélectionnées.';
    renderMap();
    return;
  }

  state.route = route;
  renderMap();
  renderItinerary();
  status.textContent = state.mode === 'walk' ? 'Itinéraire à pied calculé.' : 'Itinéraire en métro calculé.';
  animateRoute();
}

function populateSelects() {
  const selection = state.selections[state.mode];
  const items = state.mode === 'walk'
    ? places.map((place) => ({ id: place.id, name: place.name }))
    : Object.entries(stations).map(([id, station]) => ({ id, name: station.name })).sort((a, b) => a.name.localeCompare(b.name, 'fr'));

  for (const [select, key] of [[originSelect, 'origin'], [destinationSelect, 'destination']]) {
    select.replaceChildren();
    for (const item of items) {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.name;
      select.append(option);
    }
    select.value = selection[key];
  }
}

function setMode(mode) {
  if (state.mode === mode) return;
  clearRoute();
  state.mode = mode;
  for (const button of modeButtons) {
    const active = button.dataset.mode === mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
  mapTitle.textContent = mode === 'walk' ? 'Explorez Paris à pied' : 'Prenez le métro';
  mapMode.textContent = mode === 'walk' ? 'MODE MARCHE' : 'MODE MÉTRO';
  originSelect.previousElementSibling.textContent = mode === 'walk' ? 'Point de départ' : 'Station de départ';
  destinationSelect.previousElementSibling.textContent = mode === 'walk' ? 'Destination' : 'Station de destination';
  calculateButton.textContent = mode === 'walk' ? 'Calculer la balade' : 'Calculer le trajet';
  populateSelects();
  renderMap();
  renderItineraryPlaceholder();
  status.textContent = mode === 'walk' ? 'Cliquez sur un lieu de la carte ou choisissez une destination.' : 'Cliquez sur une station ou choisissez une destination.';
}

for (const button of modeButtons) button.addEventListener('click', () => setMode(button.dataset.mode));
originSelect.addEventListener('change', () => {
  state.selections[state.mode].origin = originSelect.value;
  clearRoute();
  renderMap();
  renderItineraryPlaceholder();
});
destinationSelect.addEventListener('change', () => {
  state.selections[state.mode].destination = destinationSelect.value;
  clearRoute();
  renderMap();
  renderItineraryPlaceholder();
});
calculateButton.addEventListener('click', calculateRoute);
liteCheckbox.addEventListener('change', () => {
  state.lite = liteCheckbox.checked;
  document.body.classList.toggle('lite', state.lite);
  if (state.route) animateRoute();
});

renderBase();
populateSelects();
renderMap();
renderItineraryPlaceholder();
mapTitle.textContent = 'Explorez Paris à pied';
mapMode.textContent = 'MODE MARCHE';
document.body.classList.toggle('lite', state.lite);
