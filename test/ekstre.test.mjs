// Tüm veriler uydurmadır.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ekstreOku } from '../ekstre.js';

const s = (...parcalar) => ({ metin: parcalar.join(' '), parcalar });
const bas = [
  s('Kredi Kartı Ekstresi'),
  s('Ekstre tarihi', '15/03/2030', 'Ad soyad', 'DENEME KİŞİ'),
  s('Ekstre borcu', '1.400,00 TL', 'Kart numarası', '5400 12** **** 9876'),
  s('Son ödeme tarihi', '25/03/2030', 'Kullanılabilir kart limiti', '5.000,00 TL'),
  s('Bir önceki ekstre bakiyeniz', '2.000,00 TL'),
  s('01/03/2030', 'Ödeme - Enpara.com Cep Şubesi', '- 2.000,00 TL')
];
const satirlar = [
  s('29/01/2030', 'ORNEK SIGORTA', 'ANTALYA', 'TR (9.000,00 TL)', '5/9', '1.000,00 TL'),
  s('02/02/2030', 'TAMİ ÖDEME/ORNEK (İşlem tutarı: 1.500,00 TL)', '3/6', '250,00 TL'),
  s('(Faiz oranı: %0,00)'),
  s('03/03/2030', 'ORNEK.COM', 'ISTANBUL (iade)', '2/3', '- 100,00 TL'),
  s('04/03/2030', 'ORNEK PLUS', '249,98 TL'),
  s('05/03/2030', 'BULUT P6X23X', '0,02 TL')
];
const son = [s('Enpara Bank A.Ş. | Deneme')];

test('satırlar, türler, taksit ve toplam denetimi', () => {
  const e = ekstreOku([...bas, ...satirlar, ...son]);
  assert.deepEqual([e.banka, e.tarih, e.sonOdeme, e.borc, e.fark, e.kart, e.okunamayan.length], ['Enpara', '2030-03-15', '2030-03-25', 140000, 0, '9876', 0]);
  assert.deepEqual(e.islemler.map(i => i.tur), ['odeme', 'harcama', 'harcama', 'iade', 'harcama', 'harcama']);
  assert.deepEqual(e.islemler[1], { tarih: '2030-01-29', isyeri: 'ORNEK SIGORTA', yer: 'ANTALYA', tutar: 100000, taksit: [5, 9], tamTutar: 900000, tur: 'harcama' });
  assert.equal(e.islemler[2].isyeri, 'TAMİ ÖDEME/ORNEK');
  assert.equal(e.islemler[2].tamTutar, 150000);
  assert.equal(e.islemler[3].yer, 'ISTANBUL');
});
test('faturada abone numarası düşer', () => {
  assert.equal(ekstreOku([...bas, s('09/03/2030', '1234567 - ORNEK ELEKTRIK - ODEM', '10,00 TL'), ...son]).islemler[1].isyeri, 'ORNEK ELEKTRIK');
});
test('eksik satır farkla yakalanır', () => {
  assert.equal(ekstreOku([...bas, ...satirlar.slice(1), ...son]).fark, -100000);
});
test('okunamayan tarihli satır bildirilir', () => {
  assert.equal(ekstreOku([...bas, s('09/03/2030', 'BOZUK SATIR'), ...son]).okunamayan.length, 1);
});
test('tanınmayan belge null döner', () => assert.equal(ekstreOku([s('Başka banka')]), null));
