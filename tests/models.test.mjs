import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const manifest = JSON.parse(fs.readFileSync(new URL('../models/landmarks.json', import.meta.url), 'utf8'));

test('tous les models originaux et textures sont présents', () => {
  assert.equal(manifest.length, 24);
  const textures = new Set();

  for (const item of manifest) {
    const modelPath = new URL(`../models/${path.basename(item.file)}`, import.meta.url);
    assert.ok(fs.existsSync(modelPath), `model manquant ${item.file}`);
    const data = fs.readFileSync(modelPath);
    assert.equal(data.toString('utf8', 0, 4), 'glTF');
    const jsonLength = data.readUInt32LE(12);
    const document = JSON.parse(data.subarray(20, 20 + jsonLength).toString('utf8'));
    for (const image of document.images ?? []) {
      if (image.uri) textures.add(path.basename(image.uri));
    }
  }

  for (const texture of textures) {
    assert.ok(fs.existsSync(new URL(`../models/surfaces/${texture}`, import.meta.url)), `texture manquante ${texture}`);
  }
  assert.equal(textures.size, 76);
});
