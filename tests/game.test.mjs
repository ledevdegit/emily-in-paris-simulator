import test from 'node:test';
import assert from 'node:assert/strict';
import { clampToMap, distanceBetween, findNearest, moveToward } from '../game.js';

test('moveToward avance sans dépasser la cible', () => {
  const moved = moveToward({ x: 0, y: 0 }, { x: 10, y: 0 }, 4);
  assert.equal(moved.x, 4);
  assert.equal(moved.y, 0);
  assert.equal(moved.arrived, false);
});

test('moveToward s’arrête exactement sur la cible', () => {
  const moved = moveToward({ x: 0, y: 0 }, { x: 10, y: 0 }, 20);
  assert.equal(moved.x, 10);
  assert.equal(moved.arrived, true);
});

test('clampToMap garde le joueur dans la carte', () => {
  assert.deepEqual(clampToMap({ x: -10, y: 800 }), { x: 20, y: 680 });
  assert.deepEqual(clampToMap({ x: 1200, y: 300 }), { x: 980, y: 300 });
});

test('findNearest ne retourne que les éléments dans le rayon', () => {
  const items = [{ id: 'proche', x: 5, y: 0 }, { id: 'loin', x: 100, y: 0 }];
  const nearest = findNearest({ x: 0, y: 0 }, items, 10);
  assert.equal(nearest.id, 'proche');
  assert.equal(distanceBetween({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
  assert.equal(findNearest({ x: 0, y: 0 }, items, 2), null);
});
