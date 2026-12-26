import test from 'node:test';
import assert from 'node:assert/strict';
import { noktaEkle } from '../desen.js';

const yap = (...n) => n.reduce(noktaEkle, []);
test('ortadaki atlanan nokta eklenir', () => {
  assert.deepEqual(yap(0, 2), [0, 1, 2]);
  assert.deepEqual(yap(0, 8), [0, 4, 8]);
  assert.deepEqual(yap(1, 0, 2), [1, 0, 2]);
  assert.deepEqual(yap(0, 5), [0, 5]);
  assert.deepEqual(yap(0, 1, 0), [0, 1]);
});
