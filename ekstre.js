// Banka ekstresi okuyucuları. DOM'a dokunmaz. Tutarlar kuruş (tam sayı) olarak tutulur.
// Girdi: [{metin, parcalar: [metin, ...]}] (sayfa sırasıyla satırlar; parça = sütun)
import { sadele } from './maske.js';

const TUTAR = '(-\\s*)?(\\d{1,3}(?:\\.\\d{3})*,\\d{2})\\s*TL';
export const kurus = (eksi, s) => (eksi ? -1 : 1) * Number(s.replace(/[.,]/g, ''));
const iso = s => s.split('/').reverse().join('-');

const OKUYUCULAR = [{ ad: 'Enpara', tanir: enparaMi, oku: enpara }];

export function ekstreOku(satirlar) {
  const tum = satirlar.map(s => s.metin).join('\n');
  const o = OKUYUCULAR.find(b => b.tanir(tum));
  return o ? { banka: o.ad, ...o.oku(satirlar, tum) } : null;
}

function enparaMi(tum) {
  return /Enpara Bank/i.test(tum) && /Kredi Kartı Ekstresi/i.test(tum);
}

function enpara(satirlar, tum) {
  const tarih = re => { const m = tum.match(re); return m ? iso(m[1]) : null; };
  const tutar = re => { const m = tum.match(new RegExp(re + '\\s+' + TUTAR)); return m ? kurus(m[1], m[2]) : null; };
  const satirRe = new RegExp(`^(\\d{2}/\\d{2}/\\d{4})\\s+(.+?)(?:\\s+(\\d{1,2})/(\\d{1,2}))?\\s+${TUTAR}$`);
  const islemler = [], okunamayan = [];

  for (const s of satirlar) {
    const metin = s.metin.trim();
    if (!/^\d{2}\/\d{2}\/\d{4}/.test(metin)) continue;
    const m = metin.match(satirRe);
    if (!m) { okunamayan.push(metin); continue; }
    const [, gun, aciklama, no, adet, eksi, sayi] = m;
    const miktar = kurus(eksi, sayi);
    const tam = aciklama.match(/\((?:İşlem tutarı:\s*)?(\d[\d.]*,\d{2}) TL\)/);
    const temiz = t => t.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    // İkinci sütun iş yeri, sonrakiler şehir/ülke.
    let isyeri = temiz(s.parcalar[1] || '');
    const hepsi = temiz(aciklama);
    if (!isyeri || !hepsi.startsWith(isyeri)) isyeri = hepsi;
    islemler.push({
      tarih: iso(gun),
      isyeri: isyeri.replace(/^\d+ - /, '').replace(/ - ODEME?$/, ''), // fatura: abone no ve ek düşer
      yer: hepsi.slice(isyeri.length).replace(/\s*\bTR$/, '').trim(),
      tutar: miktar,
      taksit: no ? [Number(no), Number(adet)] : null,
      tamTutar: tam ? kurus('', tam[1]) : null,
      tur: miktar >= 0 ? 'harcama' : sadele(isyeri).startsWith('odeme') ? 'odeme' : 'iade'
    });
  }

  const onceki = tutar('Bir önceki ekstre bakiyeniz'), borc = tutar('Ekstre borcu');
  const toplam = islemler.reduce((t, i) => t + i.tutar, 0);
  const kart = tum.match(/Kart numarası[^\n]*?(\d{4})(?!\S)[^\d\n]*(?:\n|$)/);
  return {
    kart: kart ? kart[1] : '',
    tarih: tarih(/Ekstre tarihi\s+(\d{2}\/\d{2}\/\d{4})/),
    sonOdeme: tarih(/Son ödeme tarihi\s+(\d{2}\/\d{2}\/\d{4})/),
    borc,
    // 0 ise hiçbir satır atlanmamış demektir; null ise denetlenemedi.
    fark: onceki === null || borc === null ? null : onceki + toplam - borc,
    islemler,
    okunamayan
  };
}
