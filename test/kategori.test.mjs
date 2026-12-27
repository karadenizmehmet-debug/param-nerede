import test from 'node:test';
import assert from 'node:assert/strict';
import { anahtar, kategori } from '../kategori.js';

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
