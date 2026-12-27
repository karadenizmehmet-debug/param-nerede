// Banka ekstresi okuyucuları. DOM'a dokunmaz. Tutarlar kuruş (tam sayı) olarak tutulur.
// Girdi: [{metin, parcalar: [metin, ...]}] (sayfa sırasıyla satırlar; parça = sütun)
import { sadele } from './maske.js';

// Bankalar bazı aylar 1.234,56 bazı aylar 1,234.56 yazıyor; ikisi de okunur.
const SAYI = '(\\d{1,3}(?:[.,]\\d{3})*[.,]\\d{2})(?!\\d)';
const TUTAR = `(-\\s*)?${SAYI}\\s*TL`;
export const kurus = (eksi, s) => (eksi ? -1 : 1) * Number(s.replace(/[.,]/g, ''));
const iso = s => s.split(/[/.]/).reverse().join('-');

const OKUYUCULAR = [
  { ad: 'Enpara', tanir: enparaMi, oku: enpara },
  { ad: 'VakıfBank', tanir: vakifMi, oku: vakif }
];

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
    const tam = aciklama.match(/\((?:İşlem tutarı:\s*)?(\d[\d.,]*[.,]\d{2}) TL\)/);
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

// ---- VakıfBank ----
function vakifMi(tum) {
  return /Vak[ıi]fBank/i.test(tum) && /Kredi Kartı Hesap Özeti/i.test(tum);
}

const ILLER = `adana adiyaman afyonkarahisar agri aksaray amasya ankara antalya ardahan artvin aydin balikesir bartin batman bayburt
bilecik bingol bitlis bolu burdur bursa canakkale cankiri corum denizli diyarbakir duzce edirne elazig erzincan erzurum eskisehir
gaziantep giresun gumushane hakkari hatay igdir isparta istanbul izmir kahramanmaras karabuk karaman kars kastamonu kayseri kilis
kirikkale kirklareli kirsehir kocaeli konya kutahya malatya manisa mardin mersin mugla mus nevsehir nigde ordu osmaniye rize sakarya
samsun sanliurfa siirt sinop sirnak sivas tekirdag tokat trabzon tunceli usak van yalova yozgat zonguldak`.split(/\s+/);
const ilMi = s => ILLER.some(il => il === s || (s.length >= 4 && il.startsWith(s))); // ad kesilmiş olabilir

function vakif(satirlar, tum) {
  const T = SAYI;
  const tarih = ad => { const m = tum.match(new RegExp(`^${ad}\\s*:?\\s*(\\d{2}\\.\\d{2}\\.\\d{4})`, 'm')); return m ? iso(m[1]) : null; };
  // tarih, açıklama, [n. Taksit], tutar (+ = alacak), [kalan x tutar | Son Taksit ve gülen yüz], [puan: 0,01 veya 20000], [*]
  const re = new RegExp(`^(\\d{2}\\.\\d{2}\\.\\d{4})\\s+(.+?)(?:\\s+(\\d{1,2})\\.\\s?Taksit)?\\s+([+-]\\s*)?${T}(?:\\s+(?:(\\d{1,2})x${T}|Son\\s?Taksit[^\\d*+-]*))?(?:\\s+[+-]?[\\d.,]+)?(?:\\s*\\*)?$`);
  const islemler = [], okunamayan = [];
  let onceki = null;

  for (const s of satirlar) {
    const metin = s.metin.trim();
    if (!/^\d{2}\.\d{2}\.\d{4}\s/.test(metin)) continue;
    const m = metin.match(re);
    if (!m) { okunamayan.push(metin); continue; }
    const [, gun, aciklama, no, isaret, sayi, kalan, kalanTutar] = m;
    const miktar = kurus(isaret, sayi); // işaretli satır (+) borcu azaltır
    const sade = sadele(aciklama);
    if (sade.startsWith('onceki donem')) { onceki = miktar; continue; }
    if (miktar === 0) continue; // puan kampanyası bilgisi, para hareketi değil
    let isyeri = aciklama.replace(/\s+/g, ' ').trim(), yer = '';
    const i = isyeri.lastIndexOf('/');
    if (i > 0 && ilMi(sadele(isyeri.slice(i + 1)).trim())) { yer = isyeri.slice(i + 1).trim(); isyeri = isyeri.slice(0, i).trim(); }
    islemler.push({
      tarih: iso(gun), isyeri, yer, tutar: miktar,
      taksit: no ? [Number(no), Number(no) + Number(kalan || 0)] : null,
      tamTutar: null, // önceki taksitlerin tutarı ekstrede yok
      tur: miktar >= 0 ? 'harcama' : /^odeme/.test(sade) ? 'odeme' : 'iade'
    });
  }

  const b = tum.match(new RegExp(`^Dönem Borcunuz\\s*:?\\s*([+-]\\s*)?${T}`, 'm'));
  const borc = b ? kurus(b[1], b[2]) : null;
  const kart = tum.match(/^Kart No\s*:?\s*(?:[\dxX*]{4}\s?){3}(\d{4})/m);
  return {
    kart: kart ? kart[1] : '',
    tarih: tarih('Hesap Kesim Tarihi'),
    sonOdeme: tarih('Son Ödeme Tarihi'),
    borc,
    fark: onceki === null || borc === null ? null : onceki + islemler.reduce((t, x) => t + x.tutar, 0) - borc,
    islemler,
    okunamayan
  };
}
