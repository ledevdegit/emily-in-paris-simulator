import { places, stations, metroLines, metroRoutes, walkingEdges } from './data.js';

const placeById = new Map(places.map((place) => [place.id, place]));
const stationById = new Map(Object.entries(stations).map(([id, station]) => [id, station]));
const lineById = new Map(metroLines.map((line) => [line.id, line]));

const walkingGraph = new Map(places.map((place) => [place.id, []]));
for (const [from, to, distance] of walkingEdges) {
  walkingGraph.get(from)?.push({ id: to, distance });
  walkingGraph.get(to)?.push({ id: from, distance });
}

function distanceBetween(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) / 100;
}

function reconstructPath(previous, start, end) {
  const path = [end];
  let current = end;
  while (current !== start) {
    current = previous.get(current);
    if (!current) return null;
    path.unshift(current);
  }
  return path;
}

export function findWalkingRoute(startId, endId) {
  if (!placeById.has(startId) || !placeById.has(endId)) return null;
  if (startId === endId) {
    return { type: 'walk', placeIds: [startId], distance: 0, minutes: 0 };
  }

  const distances = new Map([[startId, 0]]);
  const previous = new Map();
  const queue = [{ id: startId, distance: 0 }];

  while (queue.length) {
    queue.sort((a, b) => a.distance - b.distance);
    const current = queue.shift();
    if (current.distance !== distances.get(current.id)) continue;
    if (current.id === endId) break;

    for (const edge of walkingGraph.get(current.id) ?? []) {
      const nextDistance = current.distance + edge.distance;
      if (nextDistance < (distances.get(edge.id) ?? Infinity)) {
        distances.set(edge.id, nextDistance);
        previous.set(edge.id, current.id);
        queue.push({ id: edge.id, distance: nextDistance });
      }
    }
  }

  if (!distances.has(endId)) return null;
  const placeIds = reconstructPath(previous, startId, endId);
  const distance = distances.get(endId);
  return {
    type: 'walk',
    placeIds,
    distance: Math.round(distance * 10) / 10,
    minutes: Math.max(1, Math.round((distance / 4.5) * 60))
  };
}

const metroGraph = new Map();

function addMetroEdge(from, to, edge) {
  if (!metroGraph.has(from)) metroGraph.set(from, []);
  metroGraph.get(from).push({ to, ...edge });
}

for (const route of metroRoutes) {
  for (let index = 0; index < route.stations.length - 1; index += 1) {
    const fromStation = route.stations[index];
    const toStation = route.stations[index + 1];
    const from = stations[fromStation];
    const to = stations[toStation];
    if (!from || !to) continue;
    const minutes = Math.max(1, Math.round((distanceBetween(from, to) / 28) * 60));
    const fromState = `${fromStation}|${route.line}`;
    const toState = `${toStation}|${route.line}`;
    addMetroEdge(fromState, toState, { type: 'ride', line: route.line, fromStation, toStation, minutes });
    addMetroEdge(toState, fromState, { type: 'ride', line: route.line, fromStation: toStation, toStation: fromStation, minutes });
  }
}

const linesByStation = new Map();
for (const route of metroRoutes) {
  for (const stationId of route.stations) {
    if (!linesByStation.has(stationId)) linesByStation.set(stationId, new Set());
    linesByStation.get(stationId).add(route.line);
  }
}

for (const [stationId, lineIds] of linesByStation) {
  const ids = [...lineIds];
  for (let first = 0; first < ids.length; first += 1) {
    for (let second = first + 1; second < ids.length; second += 1) {
      addMetroEdge(`${stationId}|${ids[first]}`, `${stationId}|${ids[second]}`, { type: 'transfer', station: stationId, minutes: 4 });
      addMetroEdge(`${stationId}|${ids[second]}`, `${stationId}|${ids[first]}`, { type: 'transfer', station: stationId, minutes: 4 });
    }
  }
}

function compressMetroEdges(edges, startId) {
  const segments = [];
  const stationIds = [startId];
  let transfers = 0;
  let minutes = 0;

  for (const edge of edges) {
    minutes += edge.minutes;
    if (edge.type === 'transfer') {
      transfers += 1;
      continue;
    }
    stationIds.push(edge.toStation);
    const last = segments.at(-1);
    if (last && last.line === edge.line && last.toStation === edge.fromStation) {
      last.stationIds.push(edge.toStation);
      last.toStation = edge.toStation;
      last.minutes += edge.minutes;
    } else {
      segments.push({
        line: edge.line,
        fromStation: edge.fromStation,
        toStation: edge.toStation,
        stationIds: [edge.fromStation, edge.toStation],
        minutes: edge.minutes
      });
    }
  }

  return { segments, stationIds, transfers, minutes };
}

export function findMetroRoute(startId, endId) {
  if (!stationById.has(startId) || !stationById.has(endId)) return null;
  if (startId === endId) {
    return { type: 'metro', stationIds: [startId], segments: [], transfers: 0, minutes: 0 };
  }

  const startLines = linesByStation.get(startId) ?? new Set();
  if (!startLines.size) return null;

  const distances = new Map();
  const previous = new Map();
  const previousEdges = new Map();
  const queue = [];

  for (const lineId of startLines) {
    const state = `${startId}|${lineId}`;
    distances.set(state, 0);
    queue.push({ state, distance: 0 });
  }

  let targetState = null;
  while (queue.length) {
    queue.sort((a, b) => a.distance - b.distance);
    const current = queue.shift();
    if (current.distance !== distances.get(current.state)) continue;
    const [stationId] = current.state.split('|');
    if (stationId === endId) {
      targetState = current.state;
      break;
    }

    for (const edge of metroGraph.get(current.state) ?? []) {
      const nextDistance = current.distance + edge.minutes;
      if (nextDistance < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, nextDistance);
        previous.set(edge.to, current.state);
        previousEdges.set(edge.to, edge);
        queue.push({ state: edge.to, distance: nextDistance });
      }
    }
  }

  if (!targetState) return null;
  const states = [targetState];
  let currentState = targetState;
  while (previous.has(currentState)) {
    currentState = previous.get(currentState);
    states.unshift(currentState);
  }

  const edges = states.slice(1).map((state) => previousEdges.get(state));
  return { type: 'metro', ...compressMetroEdges(edges, startId) };
}

export function getPlace(id) {
  return placeById.get(id) ?? null;
}

export function getStation(id) {
  return stationById.get(id) ?? null;
}

export function getLine(id) {
  return lineById.get(id) ?? null;
}

export function getLinesAtStation(stationId) {
  return [...(linesByStation.get(stationId) ?? [])].map((id) => lineById.get(id)).filter(Boolean);
}
