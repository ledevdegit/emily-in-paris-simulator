import { places, stations, metroLines } from './data.js';
import { findMetroRoute, getPlace, getStation, getLine, getLinesAtStation } from './routing.js';
import { clampToMap, distanceBetween, findNearest, moveToward } from './game.js';
import { formatDepartureTime, getUpcomingDepartures, loadMetroSchedule } from './schedules.js';

const svgNamespace = 'http://www.w3.org/2000/svg';
const map = document.querySelector('#map');
const baseLayer = document.querySelector('#base-layer');
const geographyLayer = document.querySelector('#geography-layer');
const linesLayer = document.querySelector('#lines-layer');
const locationsLayer = document.querySelector('#locations-layer');
const routeLayer = document.querySelector('#route-layer');
const travelerLayer = document.querySelector('#traveler-layer');
const destinationSelect = document.querySelector('#destination');
const destinationField = document.querySelector('#destination-field');
const actionButton = document.querySelector('#action-button');
const cancelButton = document.querySelector('#cancel-button');
const liteCheckbox = document.querySelector('#lite');
const locationName = document.querySelector('#location-name');
const locationDetail = document.querySelector('#location-detail');
const nearbyStation = document.querySelector('#nearby-station');
const metroInfo = document.querySelector('#metro-info');
const schedulePanel = document.querySelector('#schedule-panel');
const discoveryProgress = document.querySelector('#discovery-progress');
const discoveryList = document.querySelector('#discovery-list');
const status = document.querySelector('#status');
const mapTitle = document.querySelector('#map-title');
const mapMode = document.querySelector('#map-mode');

const stationItems = Object.entries(stations).map(([id, station]) => ({ id, ...station }));
const majorStations = new Set([
  'la-defense', 'charles-de-gaulle-etoile', 'champs-elysees-clemenceau', 'concord',
  'palais-royal', 'louvre-rivoli', 'chatelet', 'hotel-de-ville', 'bastille', 'nation',
  'trocadero', 'gare-du-nord', 'republique', 'montparnasse-bienvenue', 'gare-de-lyon',
  'gare-d-austerlitz', 'odeon', 'opera', 'place-d-italie', 'jussieu', 'bibliotheque-francois-mitterrand'
]);

const state = {
  mode: 'walk',
  lite: true,
  player: { x: stations.chatelet.x, y: stations.chatelet.y },
  nearbyStationId: 'chatelet',
  clickTarget: null,
  keys: new Set(),
  discoveredPlaces: new Set(['chatelet']),
  visitedStations: new Set(['chatelet']),
  metro: null,
  geography: null,
  geographyLoaded: false,
  scheduleCache: null,
  scheduleRequest: 0,
  animationFrame: null,
  lastFrame: 0
};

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

function setStatus(message) {
  status.textContent = message;
}

function renderBase() {
  baseLayer.replaceChildren(
    svgElement('rect', { x: 0, y: 0, width: 1000, height: 700, rx: 24, class: 'map-background' })
  );
}

function renderGeography() {
  geographyLayer.replaceChildren();
  const geography = state.geography;
  if (!geography) return;

  const addPath = (d, className) => {
    if (d) geographyLayer.append(svgElement('path', { d, class: className }));
  };
  addPath(geography.water, 'geography-water');
  addPath(geography.parks.grass, 'geography-park grass');
  addPath(geography.parks.wood, 'geography-park wood');
  addPath(geography.parks.cemetery, 'geography-park cemetery');
  addPath((state.lite ? geography.roads.major : geography.roads.all).join(''), 'geography-road');
  if (!state.lite) {
    const heritagePath = geography.heritage.map((point) => `M${point.x - 1},${point.y}a1,1 0 1,0 2,0a1,1 0 1,0 -2,0`).join('');
    addPath(heritagePath, 'geography-heritage');
  }
  for (const district of geography.districts) {
    geographyLayer.append(svgElement('text', { x: district.x, y: district.y, class: 'district-label' }, district.name));
  }
}

async function loadGeography() {
  if (state.geographyLoaded) return;
  state.geographyLoaded = true;
  try {
    const { atlasGeography } = await import('./geography.js');
    state.geography = atlasGeography;
    renderGeography();
  } catch {
    state.geographyLoaded = false;
    setStatus('La géographie Atlas n’a pas pu être chargée.');
  }
}

function renderLines() {
  linesLayer.replaceChildren();
  for (const line of metroLines) {
    const validStations = line.stations.map((id) => stations[id]).filter(Boolean);
    if (validStations.length < 2) continue;
    const points = validStations.map((station) => `${station.x},${station.y}`).join(' ');
    linesLayer.append(svgElement('polyline', {
      points,
      stroke: line.color,
      class: `metro-line ${state.mode}`,
      'data-line': line.id
    }));
  }
}

function walkTo(target, label = '') {
  if (state.mode !== 'walk') return;
  state.clickTarget = { x: target.x, y: target.y };
  setStatus(label ? `Direction : ${label}.` : 'Direction choisie sur la carte.');
  requestTick();
}

function handleStationClick(id) {
  if (state.mode === 'walk') {
    walkTo(stations[id], stations[id].name);
    return;
  }
  if (state.mode === 'metro' && state.metro?.status === 'choosing') {
    destinationSelect.value = id;
    setStatus(`Destination choisie : ${stations[id].name}.`);
  }
}

function renderLocations() {
  locationsLayer.replaceChildren();

  if (state.mode === 'walk') {
    for (const place of places) {
      const group = svgElement('g', {
        class: `place-marker${state.discoveredPlaces.has(place.id) ? ' discovered' : ''}`,
        transform: `translate(${place.x} ${place.y})`,
        tabindex: '0',
        role: 'button',
        'aria-label': `Marcher vers ${place.name}`,
        'data-place-id': place.id
      });
      group.append(
        svgElement('circle', { r: 10, class: 'place-dot' }),
        svgElement('text', { x: 15, y: 5, class: 'place-label' }, place.name),
        svgElement('title', {}, place.description)
      );
      group.addEventListener('click', () => walkTo(place, place.name));
      group.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          walkTo(place, place.name);
        }
      });
      locationsLayer.append(group);
    }
  }

  for (const station of stationItems) {
    const lines = getLinesAtStation(station.id);
    const group = svgElement('g', {
      class: `station-marker${majorStations.has(station.id) ? ' major' : ''}${state.nearbyStationId === station.id ? ' nearby' : ''}`,
      transform: `translate(${station.x} ${station.y})`,
      tabindex: state.mode === 'metro' && state.metro?.status !== 'choosing' ? '-1' : '0',
      role: 'button',
      'aria-label': state.mode === 'walk' ? `Marcher vers ${station.name}` : `Choisir ${station.name} comme destination`,
      'data-station-id': station.id
    });
    group.append(
      svgElement('circle', { r: majorStations.has(station.id) ? 7 : 4, class: 'station-dot' }),
      svgElement('title', {}, `${station.name} — lignes ${lines.map((line) => line.id).join(', ')}`)
    );
    if (majorStations.has(station.id)) {
      group.append(svgElement('text', { x: 11, y: 4, class: 'station-label' }, station.name));
    }
    group.addEventListener('click', () => handleStationClick(station.id));
    group.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleStationClick(station.id);
      }
    });
    locationsLayer.append(group);
  }
}

function currentLeg() {
  return state.metro?.legs[state.metro.legIndex] ?? null;
}

function nextMetroStation() {
  const leg = currentLeg();
  if (!leg || !state.metro) return null;
  return getStation(leg.stationIds[state.metro.stationIndex + 1]);
}

function renderRoute() {
  routeLayer.replaceChildren();
  if (state.mode !== 'metro' || !state.metro?.legs.length) return;

  state.metro.legs.forEach((leg, index) => {
    const line = getLine(leg.line);
    const points = leg.stationIds.map((id) => stations[id]).filter(Boolean).map((station) => `${station.x},${station.y}`).join(' ');
    routeLayer.append(svgElement('polyline', {
      points,
      stroke: line?.color ?? '#333',
      class: `route-line metro-route${index === state.metro.legIndex ? ' current-leg' : ''}`
    }));
  });
}

function renderPlayer() {
  travelerLayer.replaceChildren();

  if (state.mode === 'walk') {
    const group = svgElement('g', { transform: `translate(${state.player.x} ${state.player.y})`, class: 'traveler player' });
    group.append(
      svgElement('circle', { r: 15, class: 'traveler-halo' }),
      svgElement('circle', { r: 9, class: 'player-dot' }),
      svgElement('text', { x: 18, y: -14, class: 'traveler-label' }, 'Toi')
    );
    travelerLayer.append(group);
    return;
  }

  if (!state.metro?.position) return;
  const leg = currentLeg();
  const line = leg ? getLine(leg.line) : null;
  const group = svgElement('g', {
    transform: `translate(${state.metro.position.x} ${state.metro.position.y})`,
    class: 'traveler train'
  });
  group.append(
    svgElement('rect', { x: -17, y: -11, width: 34, height: 22, rx: 7, fill: line?.color ?? '#52665a', class: 'train-body' }),
    svgElement('circle', { cx: -9, cy: 12, r: 3, class: 'train-wheel' }),
    svgElement('circle', { cx: 9, cy: 12, r: 3, class: 'train-wheel' }),
    svgElement('text', { x: 22, y: -14, class: 'traveler-label' }, leg ? `Ligne ${leg.line}` : 'Métro')
  );
  travelerLayer.append(group);
}

function renderMap() {
  renderLines();
  renderLocations();
  renderRoute();
  renderPlayer();
}

function updateDiscovery() {
  discoveryProgress.textContent = `${state.discoveredPlaces.size}/${places.length} lieux · ${state.visitedStations.size} stations`;
  discoveryList.replaceChildren();
  const recent = [...state.discoveredPlaces].slice(-4).reverse();
  if (!recent.length) {
    discoveryList.append(htmlElement('li', '', 'Approche-toi des monuments pour les découvrir.'));
    return;
  }
  for (const id of recent) {
    const place = getPlace(id);
    if (place) discoveryList.append(htmlElement('li', '', place.name));
  }
}

function hideSchedule() {
  state.scheduleRequest += 1;
  schedulePanel.hidden = true;
  schedulePanel.replaceChildren();
}

async function showSchedule(stationId) {
  const request = ++state.scheduleRequest;
  const station = getStation(stationId);
  schedulePanel.hidden = false;
  schedulePanel.textContent = 'Chargement des prochains départs…';

  try {
    if (!state.scheduleCache) state.scheduleCache = await loadMetroSchedule();
    if (request !== state.scheduleRequest) return;
    const { network, service } = state.scheduleCache;
    const now = new Date();
    const date = now.toISOString().slice(0, 10);
    const nowSeconds = now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds();
    const departures = getUpcomingDepartures(network, service, station.group, date, 4, nowSeconds);
    schedulePanel.replaceChildren(htmlElement('p', 'eyebrow', 'PROCHAINS DÉPARTS'));

    if (!departures.length) {
      schedulePanel.append(htmlElement('p', '', 'Aucun départ disponible pour cette date.'));
      return;
    }

    const list = htmlElement('ul', 'schedule-list');
    for (const departure of departures) {
      const item = htmlElement('li');
      const badge = htmlElement('span', 'line-badge', `Ligne ${departure.line}`);
      const line = getLine(departure.line);
      if (line) badge.style.backgroundColor = line.color;
      item.append(
        badge,
        htmlElement('span', '', departure.destination),
        htmlElement('time', '', formatDepartureTime(departure.departure))
      );
      list.append(item);
    }
    schedulePanel.append(list);
  } catch {
    if (request === state.scheduleRequest) schedulePanel.textContent = 'Horaires indisponibles.';
  }
}

function updateNearby() {
  const stationNear = findNearest(state.player, stationItems, 38);
  const nextStationId = stationNear?.id ?? null;
  if (nextStationId !== state.nearbyStationId) {
    state.nearbyStationId = nextStationId;
    renderLocations();
  }

  const placeNear = findNearest(state.player, places, 48);
  if (placeNear && !state.discoveredPlaces.has(placeNear.id)) {
    state.discoveredPlaces.add(placeNear.id);
    setStatus(`Découverte : ${placeNear.item.name}.`);
    updateDiscovery();
    renderLocations();
  }
}

function updateHud() {
  updateDiscovery();
  mapMode.textContent = state.mode === 'walk' ? 'À PIED' : 'MÉTRO';
  mapTitle.textContent = state.mode === 'walk' ? 'Explore Paris à pied' : 'Prends le métro';

  if (state.mode === 'walk') {
    const placeNear = findNearest(state.player, places, 48);
    const stationNear = findNearest(state.player, stationItems, 38);
    locationName.textContent = placeNear?.item.name ?? stationNear?.item.name ?? 'Rue de Paris';
    locationDetail.textContent = placeNear?.item.description
      ?? (stationNear ? `Lignes ${getLinesAtStation(stationNear.id).map((line) => line.id).join(', ')}` : 'Utilise les flèches, le WASD ou un clic pour marcher.');
    nearbyStation.textContent = stationNear ? `Station ${stationNear.item.name} à portée` : '';
    actionButton.textContent = stationNear ? `Monter au métro ${stationNear.item.name}` : 'Approche d’une station';
    actionButton.disabled = false;
    destinationField.hidden = true;
    cancelButton.hidden = true;
    metroInfo.hidden = true;
    return;
  }

  const metro = state.metro;
  if (!metro) return;
  const currentStation = getStation(metro.currentStationId);
  const nextStation = nextMetroStation();
  locationName.textContent = currentStation?.name ?? 'Métro';
  nearbyStation.textContent = metro.status === 'choosing' ? 'Choisis ta destination' : `Station ${currentStation?.name ?? ''}`;
  destinationField.hidden = metro.status !== 'choosing';
  cancelButton.hidden = metro.status !== 'choosing';
  cancelButton.textContent = 'Rester à pied';
  actionButton.disabled = false;

  if (metro.status === 'choosing') {
    locationDetail.textContent = 'Choisis une station d’arrivée, puis lance le train.';
    actionButton.textContent = 'Lancer le train';
    metroInfo.hidden = true;
    return;
  }

  const leg = currentLeg();
  const line = leg ? getLine(leg.line) : null;
  locationDetail.textContent = line ? `Tu voyages sur la ligne ${line.id}.` : 'Tu es dans le métro.';
  metroInfo.hidden = false;
  metroInfo.replaceChildren();
  if (leg) {
    metroInfo.append(
      htmlElement('p', 'eyebrow', `LIGNE ${leg.line}`),
      htmlElement('h3', '', currentStation?.name ?? 'En route')
    );
  }

  if (metro.status === 'moving') {
    actionButton.textContent = 'Train en route';
    actionButton.disabled = true;
    metroInfo.append(htmlElement('p', '', nextStation ? `Prochain arrêt : ${nextStation.name}.` : 'Le train avance.'));
  } else if (metro.status === 'transfer') {
    actionButton.textContent = 'Correspondance…';
    actionButton.disabled = true;
    metroInfo.append(htmlElement('p', '', `Changement de ligne à ${currentStation?.name ?? 'cette station'}.`));
  } else if (metro.status === 'dwelling' || metro.status === 'arrived') {
    actionButton.textContent = `Descendre à ${currentStation?.name ?? 'cette station'}`;
    actionButton.disabled = false;
    metroInfo.append(htmlElement('p', '', metro.status === 'arrived' ? 'Tu es arrivé à destination. Tu peux descendre.' : 'Le train est à l’arrêt. Tu peux descendre ou attends le départ.'));
  }
}

function stopAnimation() {
  if (state.animationFrame !== null) cancelAnimationFrame(state.animationFrame);
  state.animationFrame = null;
}

function beginMetro(stationId) {
  stopAnimation();
  state.mode = 'metro';
  state.keys.clear();
  state.clickTarget = null;
  state.nearbyStationId = stationId;
  state.metro = {
    status: 'choosing',
    originId: stationId,
    currentStationId: stationId,
    destinationId: null,
    legs: [],
    legIndex: 0,
    stationIndex: 0,
    position: { x: stations[stationId].x, y: stations[stationId].y },
    travel: 0,
    dwell: 0
  };

  destinationSelect.replaceChildren();
  const options = stationItems.filter((station) => station.id !== stationId).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  for (const station of options) {
    const option = document.createElement('option');
    option.value = station.id;
    option.textContent = station.name;
    destinationSelect.append(option);
  }
  destinationSelect.value = stationId === 'bastille' ? 'louvre-rivoli' : 'bastille';
  renderMap();
  updateHud();
  setStatus(`Tu es à ${stations[stationId].name}. Choisis ta destination puis lance le train.`);
  showSchedule(stationId);
}

function cancelMetro() {
  if (!state.metro) return;
  const stationId = state.metro.originId;
  stopAnimation();
  state.mode = 'walk';
  state.metro = null;
  state.player = { x: stations[stationId].x, y: stations[stationId].y };
  state.nearbyStationId = stationId;
  renderMap();
  updateHud();
  setStatus(`Tu restes à pied à ${stations[stationId].name}.`);
  hideSchedule();
}

function startMetro() {
  if (!state.metro || state.metro.status !== 'choosing') return;
  const originId = state.metro.originId;
  const destinationId = destinationSelect.value;
  if (originId === destinationId) {
    setStatus('Choisis une autre station que ta position actuelle.');
    return;
  }
  const route = findMetroRoute(originId, destinationId);
  if (!route?.segments.length) {
    setStatus('Aucun trajet en métro n’a été trouvé pour cette destination.');
    return;
  }

  state.metro = {
    ...state.metro,
    status: 'moving',
    destinationId,
    legs: route.segments.map((segment) => ({ line: segment.line, stationIds: [...segment.stationIds] })),
    legIndex: 0,
    stationIndex: 0,
    currentStationId: originId,
    position: { x: stations[originId].x, y: stations[originId].y },
    travel: 0,
    dwell: 0
  };
  state.visitedStations.add(originId);
  renderMap();
  updateHud();
  updateDiscovery();
  setStatus(`Départ de ${stations[originId].name} vers ${stations[destinationId].name}.`);
  hideSchedule();
  requestTick();
}

function exitMetro() {
  if (!state.metro) return;
  const stationId = state.metro.currentStationId;
  const station = getStation(stationId);
  stopAnimation();
  state.visitedStations.add(stationId);
  state.player = { x: station.x, y: station.y };
  state.mode = 'walk';
  state.metro = null;
  state.clickTarget = null;
  state.nearbyStationId = stationId;
  renderMap();
  updateHud();
  updateDiscovery();
  setStatus(`Tu es descendu à ${station.name}. Tu peux continuer à pied.`);
  hideSchedule();
}

function handleAction() {
  if (state.mode === 'walk') {
    const stationNear = findNearest(state.player, stationItems, 38);
    if (stationNear) beginMetro(stationNear.id);
    else setStatus('Marche jusqu’à une station pour pouvoir monter dans le métro.');
    return;
  }

  if (!state.metro) return;
  if (state.metro.status === 'choosing') startMetro();
  else if (state.metro.status === 'dwelling' || state.metro.status === 'arrived') exitMetro();
  else setStatus('Attends que le train soit à l’arrêt pour descendre.');
}

function updateWalk(delta) {
  let horizontal = 0;
  let vertical = 0;
  if (state.keys.has('arrowleft') || state.keys.has('a')) horizontal -= 1;
  if (state.keys.has('arrowright') || state.keys.has('d')) horizontal += 1;
  if (state.keys.has('arrowup') || state.keys.has('w')) vertical -= 1;
  if (state.keys.has('arrowdown') || state.keys.has('s')) vertical += 1;

  if (horizontal || vertical) {
    state.clickTarget = null;
    const length = Math.hypot(horizontal, vertical);
    state.player = clampToMap({
      x: state.player.x + (horizontal / length) * 95 * delta,
      y: state.player.y + (vertical / length) * 95 * delta
    });
  } else if (state.clickTarget) {
    const moved = moveToward(state.player, state.clickTarget, 95 * delta);
    state.player = clampToMap(moved);
    if (moved.arrived) state.clickTarget = null;
  }

  updateNearby();
  updateHud();
  return state.keys.size > 0 || Boolean(state.clickTarget);
}

function updateMetro(delta) {
  const metro = state.metro;
  if (!metro || metro.status === 'choosing' || metro.status === 'arrived') return false;

  if (metro.status === 'dwelling' || metro.status === 'transfer') {
    metro.dwell -= delta;
    if (metro.dwell > 0) return true;
    if (metro.status === 'transfer') {
      metro.legIndex += 1;
      metro.stationIndex = 0;
      metro.travel = 0;
      const leg = currentLeg();
      setStatus(`Correspondance terminée. Tu prends la ligne ${leg?.line ?? ''}.`);
    } else {
      const nextStation = nextMetroStation();
      setStatus(nextStation ? `Prochain arrêt : ${nextStation.name}.` : 'Le train repart.');
    }
    metro.status = 'moving';
    updateHud();
    return true;
  }

  if (metro.status !== 'moving') return false;
  const leg = currentLeg();
  if (!leg) {
    metro.status = 'arrived';
    updateHud();
    return false;
  }

  const fromId = leg.stationIds[metro.stationIndex];
  const toId = leg.stationIds[metro.stationIndex + 1];
  if (!toId) {
    metro.status = 'arrived';
    updateHud();
    return false;
  }
  const from = stations[fromId];
  const to = stations[toId];
  const total = distanceBetween(from, to) || 1;
  metro.travel += 125 * delta;
  const ratio = Math.min(1, metro.travel / total);
  metro.position = {
    x: from.x + (to.x - from.x) * ratio,
    y: from.y + (to.y - from.y) * ratio
  };

  if (ratio < 1) return true;
  metro.stationIndex += 1;
  metro.currentStationId = toId;
  metro.travel = 0;
  state.visitedStations.add(toId);

  if (metro.stationIndex >= leg.stationIds.length - 1) {
    if (metro.legIndex >= metro.legs.length - 1) {
      metro.status = 'arrived';
      setStatus(`Arrivée à ${to.name}. Tu peux descendre avec E.`);
    } else {
      metro.status = 'transfer';
      metro.dwell = 1.4;
      setStatus(`Correspondance à ${to.name}.`);
    }
  } else {
    metro.status = 'dwelling';
    metro.dwell = 2.2;
    setStatus(`Arrêt à ${to.name}. Tu peux descendre avec E.`);
  }
  updateHud();
  updateDiscovery();
  return metro.status !== 'arrived';
}

function tick(now) {
  const interval = state.lite ? 50 : 33;
  if (now - state.lastFrame < interval) {
    state.animationFrame = requestAnimationFrame(tick);
    return;
  }
  const delta = Math.min(0.1, Math.max(0, (now - state.lastFrame) / 1000));
  state.lastFrame = now;
  const active = state.mode === 'walk' ? updateWalk(delta) : updateMetro(delta);
  renderPlayer();
  if (active) state.animationFrame = requestAnimationFrame(tick);
  else state.animationFrame = null;
}

function requestTick() {
  if (state.animationFrame !== null) return;
  state.lastFrame = performance.now();
  state.animationFrame = requestAnimationFrame(tick);
}

const movementKeys = new Set(['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd']);
document.addEventListener('keydown', (event) => {
  if (['SELECT', 'INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
  const key = event.key.toLowerCase();
  if (movementKeys.has(key) && state.mode === 'walk') {
    event.preventDefault();
    state.keys.add(key);
    requestTick();
  }
  if (key === 'e') {
    event.preventDefault();
    handleAction();
  }
});
document.addEventListener('keyup', (event) => state.keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => state.keys.clear());

for (const button of document.querySelectorAll('[data-direction]')) {
  const direction = button.dataset.direction;
  const stop = () => state.keys.delete(direction);
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (state.mode !== 'walk') return;
    const amount = 12;
    const horizontal = direction === 'arrowleft' ? -amount : direction === 'arrowright' ? amount : 0;
    const vertical = direction === 'arrowup' ? -amount : direction === 'arrowdown' ? amount : 0;
    state.player = clampToMap({ x: state.player.x + horizontal, y: state.player.y + vertical });
    updateNearby();
    updateHud();
    renderPlayer();
    state.keys.add(direction);
    requestTick();
  });
  button.addEventListener('pointerup', stop);
  button.addEventListener('pointerleave', stop);
  button.addEventListener('pointercancel', stop);
}

map.addEventListener('click', (event) => {
  if (state.mode !== 'walk' || event.target.closest('[data-place-id], [data-station-id]')) return;
  const point = map.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  const local = point.matrixTransform(map.getScreenCTM().inverse());
  walkTo(clampToMap({ x: local.x, y: local.y }));
});

actionButton.addEventListener('click', handleAction);
cancelButton.addEventListener('click', cancelMetro);
liteCheckbox.addEventListener('change', () => {
  state.lite = liteCheckbox.checked;
  document.body.classList.toggle('lite', state.lite);
  if (state.geography) renderGeography();
});

document.querySelector('#open-viewer')?.addEventListener('click', async () => {
  const { openViewer } = await import('./viewer3d.js');
  await openViewer();
});

renderBase();
loadGeography();
renderMap();
updateHud();
updateDiscovery();
document.body.classList.toggle('lite', state.lite);
