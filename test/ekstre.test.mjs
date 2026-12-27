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

// ---- VakıfBank (uydurma) ----
const vbas = [
  s('Kredi Kartı Hesap Özeti (TL)'),
  s('Dönem Borcunuz', ':', '2.901,00 TL'),
  s('Son Ödeme Tarihi', ':', '25.03.2030', 'Son Ödeme Tarihi: 25.03.2030'),
  s('Kart No', ':', '4111 11** **** 1234', 'DENEME MAH.'),
  s('Hesap Kesim Tarihi', ':', '15.03.2030'),
  s('Bir Sonraki Hesap Kesim Tarihi', ':', '15.04.2030'),
  s('Kartınla Kazan\'a VakıfBank Mobil'),
  s('15.02.2030', 'ÖNCEKİ DÖNEM HESAP ÖZETİ BAKİYENİZ', '1.000,00')
];
test('VakıfBank: satır biçimleri ve toplam', () => {
  const e = ekstreOku([...vbas,
    s('16.02.2030', 'ORNEK MARKET 10008', '500,50', '0,01'),
    s('17.02.2030', 'ORNEK GIYIM', '1. Taksit', '300,00', '5x298,00'),
    s('18.02.2030', 'ORNEK HASTANESI 2.Taksit', '399,00', '3x399,00', '12,20'),
    s('19.02.2030', 'ORNEK YAKIT/AFYONKARAHİSA', '1.750,50'),
    s('20.02.2030', 'ODEME A/ORNEKSITE.C', '1,00'),
    s('21.02.2030', 'ÖDEMENİZ İÇİN TEŞEKKÜRLER', '+1.000,00'),
    s('22.02.2030', 'ORNEK GIYIM', '+50,00'),
    s('23.02.2030', 'ornek sofrası', '0,00', '0,15 *')]);
  assert.deepEqual([e.banka, e.tarih, e.sonOdeme, e.borc, e.fark, e.kart, e.okunamayan.length], ['VakıfBank', '2030-03-15', '2030-03-25', 290100, 0, '1234', 0]);
  assert.deepEqual(e.islemler.map(i => i.tur), ['harcama', 'harcama', 'harcama', 'harcama', 'harcama', 'odeme', 'iade']);
  assert.deepEqual([e.islemler[1].taksit, e.islemler[2].taksit, e.islemler[2].isyeri], [[1, 6], [2, 5], 'ORNEK HASTANESI']);
  assert.deepEqual([e.islemler[3].isyeri, e.islemler[3].yer, e.islemler[4].isyeri], ['ORNEK YAKIT', 'AFYONKARAHİSA', 'ODEME A/ORNEKSITE.C']);
});
test('VakıfBank: 1,234.56 biçimi ve tam sayı puan', () => {
  const e = ekstreOku([
    s('Kredi Kartı Hesap Özeti (TL)'), s('Dönem Borcunuz', ':', '1,710.20 TL'), s('Son Ödeme Tarihi', ':', '25.10.2030'), s('Kart No', ':', '4111 11** **** 1234'),
    s('Hesap Kesim Tarihi', ':', '15.10.2030'), s('VakıfBank Mobil'),
    s('15.09.2030', 'ÖNCEKİ DÖNEM HESAP ÖZETİ BAKİYENİZ', '50,000.50'),
    s('16.09.2030', 'ornek kirtasiye', '1,200.00', '2 *'), s('19.09.2030', '9900 K100 ORNEK', '310.20', '8'),
    s('25.09.2030', 'ÖDEMENİZ İÇİN TEŞEKKÜRLER', '+50,000.50'), s('26.09.2030', 'ORNEK GIYIM', '1. Taksit', '200.00', '2x200.00', '13'),
    s('05.10.2030', '2030 Eylül Gıda Kampanyası', '0.00', '20000'), s('09.10.2030', 'Puan Gerial', '+0.00', '40000')]);
  assert.deepEqual([e.borc, e.fark, e.okunamayan.length, e.tarih], [171020, 0, 0, '2030-10-15']);
  assert.deepEqual(e.islemler.map(i => i.tutar), [120000, 31020, -5000050, 20000]);
});
test('VakıfBank: "Son Taksit" yazan satır okunur', () => {
  const s = (...p) => ({ metin: p.join(' '), parcalar: p });
  const e = ekstreOku([
    s('VakıfBank'), s('Kredi Kartı Hesap Özeti (TL)'), s('Dönem Borcunuz', ':', '1,600.00 TL'), s('Hesap Kesim Tarihi', ':', '15.09.2030'),
    s('15.08.2030', 'ÖNCEKİ DÖNEM HESAP ÖZETİ BAKİYENİZ', '100.00'),
    s('25.05.2030', 'ORNEK GIYIM', '4. Taksit', '300.00', 'Son Taksit'),
    s('04.07.2030', 'ORNEK MAGAZA 3. Taksit', '1,000.00', 'Son Taksit\uf04a'),
    s('05.07.2030', 'ORNEK MARKET', '3. Taksit', '200.00', 'Son Taksit \u263a', '2', '*')
  ]);
  assert.deepEqual([e.okunamayan, e.fark], [[], 0]);
  assert.deepEqual(e.islemler.map(i => [i.isyeri, i.tutar, i.taksit]), [['ORNEK GIYIM', 30000, [4, 4]], ['ORNEK MAGAZA', 100000, [3, 3]], ['ORNEK MARKET', 20000, [3, 3]]]);
});
