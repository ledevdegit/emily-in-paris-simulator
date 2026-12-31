import test from 'node:test';
import assert from 'node:assert/strict';
import { places, stations, metroLines, metroRoutes, walkingEdges } from '../data.js';
import { findWalkingRoute, findMetroRoute } from '../routing.js';

const placeIds = new Set(places.map((place) => place.id));

test('toutes les lignes référencent des stations existantes', () => {
  for (const line of metroLines) {
    assert.ok(line.stations.length >= 2, `la ligne ${line.id} est trop courte`);
    for (const stationId of line.stations) {
      assert.ok(stations[stationId], `station inconnue ${stationId} sur la ligne ${line.id}`);
    }
  }
});

test('toutes les routes référencent des lignes et des stations existantes', () => {
  const lineIds = new Set(metroLines.map((line) => line.id));
  for (const route of metroRoutes) {
    assert.ok(lineIds.has(route.line), `ligne inconnue ${route.line}`);
    assert.ok(route.stations.length >= 2);
    for (const stationId of route.stations) {
      assert.ok(stations[stationId], `station inconnue ${stationId} sur la route ${route.line}`);
    }
  }
});

test('toutes les arêtes piétonnes référencent des lieux existants', () => {
  for (const [from, to] of walkingEdges) {
    assert.ok(placeIds.has(from), `lieu inconnu ${from}`);
    assert.ok(placeIds.has(to), `lieu inconnu ${to}`);
  }
});

test('calcule un trajet à pied entre deux lieux', () => {
  const route = findWalkingRoute('chatelet', 'louvre');
  assert.equal(route.type, 'walk');
  assert.equal(route.placeIds[0], 'chatelet');
  assert.equal(route.placeIds.at(-1), 'louvre');
  assert.ok(route.distance > 0);
  assert.ok(route.minutes > 0);
});

test('calcule un trajet à pied avec correspondance entre les rues', () => {
  const route = findWalkingRoute('montmartre', 'bastille');
  assert.ok(route.placeIds.length >= 2);
  assert.equal(route.placeIds[0], 'montmartre');
  assert.equal(route.placeIds.at(-1), 'bastille');
});

test('retourne un trajet nul pour un même point à pied', () => {
  const route = findWalkingRoute('louvre', 'louvre');
  assert.equal(route.distance, 0);
  assert.deepEqual(route.placeIds, ['louvre']);
});

test('calcule une ligne de métro directe', () => {
  const route = findMetroRoute('chatelet', 'bastille');
  assert.equal(route.type, 'metro');
  assert.equal(route.stationIds[0], 'chatelet');
  assert.equal(route.stationIds.at(-1), 'bastille');
  assert.ok(route.segments.some((segment) => segment.line === '1'));
  assert.ok(route.minutes > 0);
});

test('calcule un trajet en métro avec correspondance', () => {
  const route = findMetroRoute('trocadero', 'bastille');
  assert.ok(route);
  assert.equal(route.stationIds[0], 'trocadero');
  assert.equal(route.stationIds.at(-1), 'bastille');
  assert.ok(route.transfers >= 1);
});

test('relie aussi le petit réseau 7bis au reste du réseau', () => {
  const route = findMetroRoute('pre-saint-gervais', 'bastille');
  assert.ok(route);
  assert.equal(route.stationIds.at(-1), 'bastille');
});

test('retourne null pour une station inconnue', () => {
  assert.equal(findMetroRoute('chatelet', 'station-inexistante'), null);
  assert.equal(findWalkingRoute('lieu-inexistant', 'louvre'), null);
});
