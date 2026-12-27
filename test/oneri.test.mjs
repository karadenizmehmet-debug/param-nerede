import test from 'node:test';
import assert from 'node:assert/strict';
import { oneriler } from '../oneri.js';

const i = (k, isyeri, net, taksit = null) => ({ k, isyeri, net, taksit });
const cok = (n, ...x) => Array.from({ length: n }, () => i(...x));
const bak = (...aylar) => oneriler(aylar.map((islemler, n) => ({ ay: `2030-0${n + 1}`, islemler })), x => x.k);
const bul = (s, tur) => s.liste.find(o => o.tur === tur);

test('az harcamada öneri çıkmaz, tek ayda kıyas yapılmaz', () => {
  assert.deepEqual(bak([i('market', 'X', 50000)]).liste, []);
});
test('ortalama ve kısılabilir pay', () => {
  const s = bak([i('market', 'X', 60000), i('yemek', 'Y', 20000)], [i('market', 'X', 40000)]);
  assert.deepEqual([s.ort, s.kisilabilir, s.n], [60000, 10000, 2]);
});
test('yemek: haftada bir eksik; tasarrufu olan önce gelir', () => {
  const s = bak([...cok(8, 'yemek', 'Y', 40000), ...cok(15, 'market', 'M', 30000)]);
  assert.deepEqual(s.liste.map(o => [o.tur, o.tasarruf]), [['yemek', 160000], ['market', 0]]);
});
test('artış yalnız belirginse', () => {
  assert.equal(bul(bak([i('giyim', 'G', 100000)], [i('giyim', 'G', 200000)]), 'artis').k, 'giyim');
  assert.equal(bul(bak([i('giyim', 'G', 1000000)], [i('giyim', 'G', 1100000)]), 'artis'), undefined);
});
test('zam, abonelik, taksit ve faiz', () => {
  const s = bak([i('fatura', 'NET', 40000)], [i('fatura', 'NET', 40000)], [i('fatura', 'NET', 60000), i('abonelik', 'A', 10000), i('abonelik', 'B', 20000), i('ev', 'E', 200000, [1, 3]), i('banka', 'GECIKME FAIZI', 5000)]);
  assert.match(bul(s, 'zam').baslik, /NET arttı/);
  assert.match(bul(s, 'abonelik').metin, /300 TL.*3\.600 TL.*B 200 TL, A 100 TL/);
  assert.ok(bul(s, 'taksit') && bul(s, 'faiz'));
});
