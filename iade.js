// İadeleri alışverişleriyle eşleştirir. DOM'a dokunmaz, kayda yazmaz; her çizimde yeniden hesaplanır.
// Sonuç: aynı ekstreler; her satırda net (sayılacak tutar), alışverişte iadeTutar, iadede es ({tarih, tutar} | null).
import { anahtar } from './kategori.js';

export function esle(ekstreler) {
  const sonuc = ekstreler.map(e => ({ ...e, islemler: e.islemler.map(i => ({ ...i, banka: e.banka, net: i.say && i.tutar > 0 ? i.tutar : 0, iadeTutar: 0 })) }));
  const satirlar = sonuc.flatMap(e => e.islemler).filter(i => i.say);

  // Alışveriş = tek satır veya aynı alışverişin yüklü taksitleri.
  const gruplar = new Map();
  satirlar.filter(i => i.tutar > 0).forEach((i, n) => {
    const isyeri = i.banka + '|' + anahtar(i.isyeri);
    const k = i.taksit ? [isyeri, i.tarih, i.taksit[1], i.tamTutar].join('|') : 'tek' + n;
    if (!gruplar.has(k)) gruplar.set(k, { isyeri, tarih: i.tarih, tam: i.tamTutar, satirlar: [] });
    gruplar.get(k).satirlar.push(i);
  });
  const alisverisler = [...gruplar.values()];
  const kalan = g => g.satirlar.reduce((t, i) => t + i.net, 0);

  for (const r of satirlar.filter(i => i.tur === 'iade').sort((a, b) => a.tarih < b.tarih ? -1 : 1)) {
    const tutar = -r.tutar;
    const ayniTaksit = i => r.taksit && i.taksit && i.taksit[0] === r.taksit[0] && i.taksit[1] === r.taksit[1];
    const adaylar = alisverisler.filter(g => g.isyeri === r.banka + '|' + anahtar(r.isyeri) && g.tarih <= r.tarih && kalan(g) > 0)
      .sort((a, b) => a.tarih < b.tarih ? 1 : -1); // iadeye en yakın alışveriş önce
    const g = adaylar.find(g => g.satirlar.some(i => i.net === tutar && (!r.taksit || ayniTaksit(i))))
      || adaylar.find(g => kalan(g) === tutar || g.tam === tutar)
      || adaylar.find(g => g.satirlar.some(i => ayniTaksit(i) && i.net >= tutar))
      || adaylar.find(g => kalan(g) >= tutar)
      || adaylar.find(g => g.tam >= tutar); // taksitlerin bir kısmı henüz yüklü değil
    r.es = g ? { tarih: g.tarih, tutar: g.tam ?? g.satirlar.reduce((t, i) => t + i.tutar, 0) } : null;
    if (!g) continue;
    let dus = tutar;
    for (const i of [...g.satirlar].sort((a, b) => ayniTaksit(b) - ayniTaksit(a) || (a.taksit?.[0] ?? 0) - (b.taksit?.[0] ?? 0))) {
      const x = Math.min(dus, i.net);
      i.net -= x;
      i.iadeTutar += x;
      dus -= x;
    }
  }
  return sonuc;
}
