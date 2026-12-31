import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { formatDepartureTime, getUpcomingDepartures } from '../schedules.js';

const network = JSON.parse(fs.readFileSync(new URL('../data/network.json', import.meta.url), 'utf8'));
const service = JSON.parse(fs.readFileSync(new URL('../data/service.json', import.meta.url), 'utf8'));

test('formatDepartureTime gère les heures après minuit', () => {
  assert.equal(formatDepartureTime(0), '00:00');
  assert.equal(formatDepartureTime(3661), '01:01');
  assert.equal(formatDepartureTime(86400 + 3600), '01:00');
});

test('calcule les prochains départs depuis les données GTFS réelles', () => {
  const date = Object.keys(service.calendar)[0];
  const departures = getUpcomingDepartures(network, service, 71264, date, 6);
  assert.ok(departures.length > 0);
  assert.ok(departures.every((departure) => departure.line && departure.destination));
  assert.deepEqual(departures, [...departures].sort((a, b) => a.departure - b.departure));
});

test('retourne une liste vide pour une date absente du calendrier', () => {
  assert.deepEqual(getUpcomingDepartures(network, service, 71264, '1999-01-01', 6), []);
});
