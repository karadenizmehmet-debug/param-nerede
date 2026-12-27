import test from 'node:test';
import assert from 'node:assert/strict';
import { anahtar, isyeriGrubu, kategori } from '../kategori.js';

test('hazır kurallar', () => {
  const b = { 'MİGROS 1234 AKŞEHİR': 'market', 'ŞOK-55': 'market', 'A101 MAGAZA': 'market', 'TRENDYOL.COM': 'alisveris', 'TRENDYOL YEMEK': 'yemek',
    'TRENDYOL PLUS': 'abonelik', 'IYZICO/AmazonPrimeTR': 'abonelik', 'IYZICO/ORNEK KITAP': 'egitim', 'SHELL ORNEK': 'ulasim', 'ORNEK ECZANESI': 'saglik',
    'ORNEK ELEKTRIK': 'fatura', 'ORNEK SIGORTA': 'sigorta', 'XYZ LTD': 'diger', 'Okul taksiti': 'egitim', 'İngilizce kursu': 'egitim', 'ORNEK TAKSI': 'ulasim' };
  for (const [ad, k] of Object.entries(b)) assert.equal(kategori(ad), k, ad);
});
test('düzeltme öncelikli ve numaradan bağımsız', () => {
  const d = { [anahtar('XYZ LTD 001')]: 'ev' };
  assert.equal(kategori('Xyz Ltd 002', d), 'ev');
  assert.equal(kategori('MİGROS', { migros: 'yok' }), 'market');
  assert.equal(kategori('__proto__', {}), 'diger');
  assert.equal(kategori('MİGROS', { migros: 'o1' }, [{ id: 'o1', ad: 'Ev market', renk: 0 }]), 'o1');
  assert.equal(kategori('MİGROS', { migros: 'o1' }, []), 'market');
});
test('zincir şubeleri birleşir, benzer adlar birleşmez', () => {
  const g = s => isyeriGrubu(s).anahtar;
  assert.equal(g('BIM U135 MERKEZ'), g('BİM L9 SANAYI'));
  assert.equal(g('9900-1000-A101-ORNEK'), g('9900 K100 A101 X'));
  assert.notEqual(g('SOKAK LEZZETI'), g('SOK 10001'));
  assert.notEqual(g('TRENDYOL YEMEK'), g('TRENDYOL.COM'));
});
test('noktalama farkı aynı iş yeridir, eski düzeltmeler geçerli kalır', () => {
  const g = s => isyeriGrubu(s).anahtar;
  assert.equal(g('GOOGLE *Claude by Anth'), g('Google Claude by Anth'));
  assert.equal(g('ORNEK *Dergi'), g('Ornek Dergi'));
  assert.notEqual(g('ORNEK *Dergi'), g('ORNEK *Depo'));
  assert.equal(kategori('Ornek Dergi', { 'ornek *dergi': 'egitim' }), 'egitim');
  assert.equal(kategori('ORNEK *Dergi', { 'ornek *dergi': 'egitim', 'ornek dergi': 'ev' }), 'ev');
  assert.equal(kategori('9900-1000-ORNEK SUBE', { sube: 'ev' }), 'ev');
});
