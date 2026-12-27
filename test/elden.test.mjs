import test from 'node:test';
import assert from 'node:assert/strict';
import { donemAyi, eldenAylar, odemeGunu, toplamTutar, tutarOku } from '../elden.js';

test('tutar biçimleri', () => {
  const b = { '1.500': 150000, '1500': 150000, '1500,5': 150050, '1.500,50 TL': 150050, '1,500.50': 150050, '12.50': 1250, '1.234.567,89': 123456789, '0': null, 'abc': null, '-5': null, '1.50.0': null, '': null };
  for (const [s, k] of Object.entries(b)) assert.equal(tutarOku(s), k, s);
});
test('ay sonu ve yıl geçişi', () => {
  assert.equal(odemeGunu('2030-01-31', 1), '2030-02-28');
  assert.equal(odemeGunu('2030-12-05', 1), '2031-01-05');
});
test('kesim gününden sonrası sonraki ekstre ayı', () => {
  const k = ['2030-10-16', '2030-12-15'];
  assert.equal(donemAyi('2030-12-15', k), '2030-12');
  assert.equal(donemAyi('2030-12-16', k), '2031-01');
  assert.equal(donemAyi('2030-10-16', k), '2030-10');
  assert.equal(donemAyi('2030-12-20', []), '2030-12');
});
test('günü gelmeyen taksit eklenmez', () => {
  const a = eldenAylar([{ id: 'e1', ad: 'Okul', tutar: 500000, tarih: '2030-09-05', adet: 9 }], ['2030-12-15'], '2030-12-04');
  assert.deepEqual(a.map(x => [x.tarih, x.islemler[0].taksit]), [['2030-09', [1, 9]], ['2030-10', [2, 9]], ['2030-11', [3, 9]]]);
});
test('fiyat artışı yalnız seçilen aydan sonrasını değiştirir', () => {
  const k = { id: 'e1', ad: 'Kurs', tutar: 1000, tarih: '2030-01-05', adet: 5, zamlar: [{ n: 4, tutar: 3000 }, { n: 2, tutar: 2000 }] };
  assert.deepEqual(eldenAylar([k], [], '2030-12-31').map(a => a.islemler[0].tutar), [1000, 1000, 2000, 2000, 3000]);
  assert.equal(toplamTutar(k), 9000);
});
