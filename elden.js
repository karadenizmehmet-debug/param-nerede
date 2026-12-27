// Elden (nakit/havale) harcamalar. DOM'a dokunmaz.
// Kayıt: {id, ad, tutar (kuruş, bir ödeme), tarih (ilk ödeme), adet (kaç ay; 1 = tek sefer),
//         zamlar?: [{n, tutar}]} -> n. ödemeden (0'dan başlar) itibaren yeni tutar
import { kaydir } from './donem.js';

export const EN_COK_AY = 60;

// "1.500", "1500,50", "1.500,50", "1,500.50" -> kuruş; anlaşılmazsa null.
export function tutarOku(s) {
  const t = s.replace(/\s|TL|₺/gi, '');
  let m;
  if ((m = t.match(/^(\d{1,3}(?:([.,])\d{3})+)(?:([.,])(\d{1,2}))?$/)) && m[2] !== m[3]) return sonuc(m[1].replace(/[.,]/g, ''), m[4]);
  if ((m = t.match(/^(\d{1,8})(?:[.,](\d{1,2}))?$/))) return sonuc(m[1], m[2]);
  return null;
}
const sonuc = (tam, kr = '') => {
  const k = Number(tam) * 100 + Number(kr.padEnd(2, '0'));
  return k > 0 && k < 1e10 ? k : null;
};

// n. ödemenin günü (0'dan başlar); 31'i olmayan ayda ayın son günü.
export function odemeGunu(tarih, n) {
  const ay = kaydir(tarih.slice(0, 7), n), [y, a] = ay.split('-').map(Number);
  return `${ay}-${String(Math.min(Number(tarih.slice(8)), new Date(y, a, 0).getDate())).padStart(2, '0')}`;
}

// n. ödemenin tutarı: o ana kadarki son fiyat değişikliği.
export const odemeTutari = (k, n) => (k.zamlar ?? []).filter(z => z.n <= n).sort((x, y) => x.n - y.n).at(-1)?.tutar ?? k.tutar;
export const toplamTutar = k => Array.from({ length: k.adet }, (_, n) => odemeTutari(k, n)).reduce((t, x) => t + x, 0);

// Harcamanın düştüğü ekstre ayı: kesim gününden sonrası bir sonraki aydır. Ekstre yoksa takvim ayı.
export function donemAyi(tarih, kesimler) {
  const ay = tarih.slice(0, 7), sirali = [...kesimler].sort();
  if (!sirali.length) return ay;
  const kesim = sirali.filter(k => k.startsWith(ay)).at(-1) ?? sirali.at(-1);
  return tarih.slice(8) <= kesim.slice(8) ? ay : kaydir(ay, 1);
}

// Günü gelmiş ödemeler, ekstre satırı biçiminde ve aylara toplanmış.
export function eldenAylar(kayitlar, kesimler, bugun) {
  const aylar = new Map();
  for (const k of kayitlar) {
    for (let n = 0; n < k.adet; n++) {
      const tarih = odemeGunu(k.tarih, n);
      if (tarih > bugun) break;
      const ay = donemAyi(tarih, kesimler);
      if (!aylar.has(ay)) aylar.set(ay, { elden: true, banka: 'Elden', tarih: ay, islemler: [] });
      aylar.get(ay).islemler.push({ tarih, isyeri: k.ad, yer: '', banka: 'Elden', tutar: odemeTutari(k, n), net: odemeTutari(k, n), iadeTutar: 0,
        taksit: k.adet > 1 ? [n + 1, k.adet] : null, tamTutar: null, tur: 'harcama', say: true });
    }
  }
  return [...aylar.values()];
}
