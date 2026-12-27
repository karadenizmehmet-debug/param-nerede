import test from 'node:test';
import assert from 'node:assert/strict';
import { esle } from '../iade.js';

const i = (tarih, isyeri, tutar, taksit = null, tamTutar = null) => ({ tarih, isyeri, tutar, taksit, tamTutar, say: true, tur: tutar < 0 ? 'iade' : 'harcama' });
const netler = (...e) => esle(e.map(islemler => ({ banka: 'X', islemler }))).map(e => e.islemler.map(s => s.net));

test('tam iade alışverişi sıfırlar, aylar arasında da', () =>
  assert.deepEqual(netler([i('2030-01-05', 'A SHOP', 1000), i('2030-01-06', 'B', 500)], [i('2030-02-01', 'A SHOP', -1000)]), [[0, 500], [0]]));
test('iki parça iade', () =>
  assert.deepEqual(netler([i('2030-01-05', 'A', 70000, [2, 3]), i('2030-01-01', 'A', 150000, [2, 3]), i('2030-01-08', 'A', -15000, [2, 3]), i('2030-01-09', 'A', -60000, [2, 3]), i('2030-01-10', 'A', -90000, [2, 3])]), [[55000, 0, 0, 0, 0]]));
test('karşılığı olmayan iade düşülmez', () => {
  const [e] = esle([{ banka: 'X', islemler: [i('2030-01-05', 'A', 1000), i('2030-01-06', 'B', -400), i('2030-01-04', 'A', -1000)] }]);
  assert.deepEqual(e.islemler.map(s => s.net), [1000, 0, 0]);
  assert.deepEqual([e.islemler[1].es, e.islemler[2].es], [null, null]);
});
test('taksitli alışverişin tek seferde iadesi yalnız yüklü taksitleri siler', () => {
  const t = n => i('2030-01-05', 'A', 1000, [n, 3], 3000);
  assert.deepEqual(netler([t(1)], [t(2), i('2030-02-01', 'A', -3000)]), [[0], [0, 0]]);
});
test('başka banka eşleşmez', () => {
  const r = esle([{ banka: 'X', islemler: [i('2030-01-05', 'A', 1000)] }, { banka: 'Y', islemler: [i('2030-01-06', 'A', -1000)] }]);
  assert.deepEqual([r[0].islemler[0].net, r[1].islemler[0].es], [1000, null]);
});
test('tek iade birkaç alışverişi kapsar', () => {
  assert.deepEqual(netler([i('2030-01-01', 'ORNEK HAVA TAS.', 50000), i('2030-01-01', 'ORNEK HAVA TAS.', 50000), i('2030-01-02', 'ORNEK HAVA TAS.', 70000), i('2030-01-05', 'ORNEK HAVA TAS.', -100000)]), [[0, 0, 70000, 0]]);
  assert.deepEqual(netler([i('2030-01-01', 'A', 300), i('2030-01-02', 'A', 300), i('2030-01-05', 'A', -500)]), [[100, 0, 0]]);
  assert.deepEqual(netler([i('2030-01-01', 'A', 300), i('2030-01-05', 'A', -500)]), [[300, 0]]);
});
test('iade biraz farklı adla yazılmışsa', () => {
  assert.deepEqual(netler([i('2030-01-01', 'ORNEKTUR SEYAHAT', 1000), i('2030-01-05', 'ORNEKTUR.COM', -1000)]), [[0, 0]]);
  assert.deepEqual(netler([i('2030-01-01', 'ORNEKTUR SEYAHAT', 1000), i('2030-01-05', 'ORNEKTUR.COM', -900)]), [[1000, 0]]);
  assert.deepEqual(netler([i('2030-01-01', 'HEPSIPAY /HEPSIBU', 30000, [1, 3]), i('2030-01-05', 'Hepsiburada', -30000, [1, 3])]), [[0, 0]]);
});
