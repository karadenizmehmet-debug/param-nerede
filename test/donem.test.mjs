import test from 'node:test';
import assert from 'node:assert/strict';
import { aralik, donemAdi, kaydir, komsu } from '../donem.js';

test('kaydırma yıl sınırını geçer', () => {
  assert.equal(kaydir('2030-01', -1), '2029-12');
  assert.equal(kaydir('2030-12', 1), '2031-01');
});
test('aralık', () => {
  assert.deepEqual(aralik('2030-02', '1'), ['2030-02', '2030-02']);
  assert.deepEqual(aralik('2030-02', '3'), ['2029-12', '2030-02']);
  assert.deepEqual(aralik('2030-02', '6'), ['2029-09', '2030-02']);
  assert.deepEqual(aralik('2030-02', '12'), ['2029-03', '2030-02']);
});
test('komşu dönem boş aya düşmez', () => {
  const a = ['2029-05', '2029-12', '2030-01', '2030-02', '2030-03'];
  assert.equal(komsu(a, '2029-12', '1', -1), '2029-05');
  assert.equal(komsu(a, '2029-05', '1', 1), '2029-12');
  assert.equal(komsu(a, '2030-03', '3', -1), '2029-12');
  assert.equal(komsu(a, '2029-12', '3', 1), '2030-03');
  assert.equal(komsu(a, '2030-03', '12', -1), null);
  assert.equal(komsu(a, '2030-03', 'tum', -1), null);
  assert.equal(komsu(a, '2030-03', 'tum', 1), null);
});
test('dönem adı kapsanan günleri yazar', () => {
  const t = ['2030-10-16', '2030-12-15', '2031-01-15'];
  assert.equal(donemAdi(t, '2030-12', '2030-12'), '15 Kas – 15 Ara 2030');
  assert.equal(donemAdi(t, '2031-01', '2031-01'), '15 Ara 2030 – 15 Oca 2031');
  assert.equal(donemAdi(t, '2030-11', '2031-01'), '16 Eki 2030 – 15 Oca 2031');
});
