import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasGeography } from '../geography.js';

test('contient les géométries Atlas et les districts', () => {
  assert.ok(atlasGeography.roads.all.length > 16000);
  assert.ok(atlasGeography.roads.major.length > 0);
  assert.ok(atlasGeography.water.length > 0);
  assert.equal(atlasGeography.districts.length, 20);
  assert.equal(atlasGeography.heritage.length, 2192);
});
